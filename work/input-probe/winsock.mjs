// Winsock 1.1/2.2 adapter for translated guest code (IpDrv: WSOCK32, libdbauth: WS2_32).
// Sockets live in a guest-visible handle space; all traffic goes through a pluggable `network` backend:
//   network.resolve(name) -> [a,b,c,d] | null
//   network.connect(socket) -> {ok:true} | {error:WSAECONNREFUSED|...}
//   network.send(socket, bytes) -> number | {error}
//   network.receive(socket, max) -> Uint8Array | null (no data yet) | {closed:true}
//   network.sendTo(socket, bytes, address, port), network.receiveFrom(socket, max) -> {data,address,port}|null
// The default backend is a closed virtual network: names do not resolve and connections are refused,
// so the original code takes its own offline paths while every request is recorded.
import {cappedLog} from './capped-log.mjs';
export const WSA={EWOULDBLOCK:10035,EINPROGRESS:10036,ENOTSOCK:10038,EINVAL:10022,EFAULT:10014,ECONNREFUSED:10061,ENOTCONN:10057,EAFNOSUPPORT:10047,HOST_NOT_FOUND:11001,NOTINITIALISED:10093,EADDRINUSE:10048};
const SOCKET_ERROR=0xffffffff,INVALID_SOCKET=0xffffffff;
export function closedNetwork(events=cappedLog()){
 return {name:'closed virtual network',
  resolve:name=>{events.push({operation:'resolve',name,result:'not found'});return null;},
  connect:s=>{events.push({operation:'connect',to:s.remote,result:'refused'});return {error:WSA.ECONNREFUSED};},
  send:()=>({error:WSA.ENOTCONN}),receive:()=>({closed:true}),
  sendTo:(s,bytes,address,port)=>{events.push({operation:'sendto',from:s.local,to:{address,port},bytes:bytes.length,result:'dropped: no route'});return bytes.length;},
  receiveFrom:()=>null};
}
export function createWinsock({view,network=closedNetwork(),events=cappedLog(),threadError=()=>{},firstHandle=0x7a000004}){
 const get=p=>view.getUint32(p,true),put=(p,v)=>view.setUint32(p,v>>>0,true),valid=(p,n=4)=>Number.isInteger(p)&&p>0&&p+n<=view.byteLength;
 const sockets=new Map();let next=firstHandle,started=0,ntoaBuffer=0,hostentBuffer=0;
 const ip=v=>[v&255,(v>>>8)&255,(v>>>16)&255,v>>>24];const fromIp=a=>(a[0]|(a[1]<<8)|(a[2]<<16)|(a[3]<<24))>>>0;
 const readAddr=p=>({family:view.getUint16(p,true),port:(view.getUint8(p+2)<<8)|view.getUint8(p+3),address:ip(get(p+4))});
 const writeAddr=(p,a)=>{view.setUint16(p,2,true);view.setUint8(p+2,a.port>>8);view.setUint8(p+3,a.port&255);put(p+4,fromIp(a.address));for(let i=8;i<16;i++)view.setUint8(p+i,0);};
 const fail=(code,bytes,value=SOCKET_ERROR)=>{threadError(code);return {value,bytes};};
 const ok=(value,bytes)=>({value:value>>>0,bytes});
 function call(symbol,a,scratch){
  const s=()=>sockets.get(a(0));
  switch(symbol){
   case 'WSAStartup':{const version=a(0)&0xffff,data=a(1);if(!valid(data,400))return ok(WSA.EFAULT,8);
    new Uint8Array(view.buffer,data,400).fill(0);const v=Math.min(version,0x0202);view.setUint16(data,v,true);view.setUint16(data+2,0x0202,true);
    const desc='WinSock 2.0 (browser virtual network)';for(let i=0;i<desc.length;i++)view.setUint8(data+4+i,desc.charCodeAt(i));view.setUint16(data+4+257+129,100,true);view.setUint16(data+4+257+129+2,65467,true);
    started++;events.push({operation:'WSAStartup',version:'0x'+version.toString(16),backend:network.name});return ok(0,8);}
   case 'WSACleanup':started=Math.max(0,started-1);return ok(0,0);
   case 'socket':{if(!started)return fail(WSA.NOTINITIALISED,12,INVALID_SOCKET);const family=a(0),type=a(1),protocol=a(2);if(family!==2)return fail(WSA.EAFNOSUPPORT,12,INVALID_SOCKET);
    const h=next;next+=4;sockets.set(h,{handle:h,type:type===1?'tcp':type===2?'udp':'raw'+type,protocol,nonBlocking:false,options:{},local:null,remote:null,connected:false,listening:false,pending:[]});events.push({operation:'socket',handle:h,type:sockets.get(h).type});return ok(h,12);}
   case 'closesocket':{const o=s();if(!o)return fail(WSA.ENOTSOCK,4);network.close?.(o);sockets.delete(a(0));return ok(0,4);}
   case 'shutdown':return s()?ok(0,8):fail(WSA.ENOTSOCK,8);
   case 'ioctlsocket':{const o=s();if(!o)return fail(WSA.ENOTSOCK,12);const cmd=a(1)>>>0,arg=a(2);
    if(cmd===0x8004667e){o.nonBlocking=!!get(arg);return ok(0,12);} // FIONBIO
    if(cmd===0x4004667f){put(arg,network.available?.(o)||0);return ok(0,12);} // FIONREAD
    return fail(WSA.EINVAL,12);}
   case 'setsockopt':{const o=s();if(!o)return fail(WSA.ENOTSOCK,20);o.options[a(1)+':'+a(2)]=valid(a(3))?get(a(3)):0;return ok(0,20);}
   case 'getsockopt':{const o=s();if(!o)return fail(WSA.ENOTSOCK,20);const key=a(1)+':'+a(2);if(valid(a(3))&&valid(a(4))){put(a(3),o.options[key]??(a(2)===0x1001||a(2)===0x1002?65536:0));put(a(4),4);}return ok(0,20);}
   case 'bind':{const o=s();if(!o)return fail(WSA.ENOTSOCK,12);if(!valid(a(1),16))return fail(WSA.EFAULT,12);const addr=readAddr(a(1));
    const port=addr.port||network.ephemeralPort?.(o)||(49152+((next>>2)&0x3fff));if([...sockets.values()].some(x=>x!==o&&x.local&&x.type===o.type&&x.local.port===port))return fail(WSA.EADDRINUSE,12);
    o.local={address:addr.address,port};events.push({operation:'bind',handle:o.handle,local:o.local});return ok(0,12);}
   case 'getsockname':{const o=s();if(!o)return fail(WSA.ENOTSOCK,12);if(!valid(a(1),16))return fail(WSA.EFAULT,12);writeAddr(a(1),o.local||{address:[0,0,0,0],port:0});if(valid(a(2)))put(a(2),16);return ok(0,12);}
   case 'getpeername':{const o=s();if(!o)return fail(WSA.ENOTSOCK,12);if(!o.connected)return fail(WSA.ENOTCONN,12);writeAddr(a(1),o.remote);if(valid(a(2)))put(a(2),16);return ok(0,12);}
   case 'listen':{const o=s();if(!o)return fail(WSA.ENOTSOCK,8);o.listening=true;network.listen?.(o);return ok(0,8);}
   case 'accept':{const o=s();if(!o)return fail(WSA.ENOTSOCK,12,INVALID_SOCKET);const incoming=network.accept?.(o);if(!incoming)return fail(WSA.EWOULDBLOCK,12,INVALID_SOCKET);const h=next;next+=4;sockets.set(h,{...incoming,handle:h,connected:true});if(valid(a(1),16))writeAddr(a(1),incoming.remote);if(valid(a(2)))put(a(2),16);return ok(h,12);}
   case 'connect':{const o=s();if(!o)return fail(WSA.ENOTSOCK,12);if(!valid(a(1),16))return fail(WSA.EFAULT,12);o.remote=readAddr(a(1));events.push({operation:'connect',handle:o.handle,remote:o.remote,nonBlocking:o.nonBlocking});
    const r=network.connect(o);if(r.error)return fail(r.error,12);o.connected=true;if(!o.local)o.local={address:[10,0,0,2],port:49152+((o.handle>>2)&0x3fff)};return ok(0,12);}
   case 'send':{const o=s();if(!o)return fail(WSA.ENOTSOCK,16);const n=a(2);if(!valid(a(1),n))return fail(WSA.EFAULT,16);const r=network.send(o,new Uint8Array(view.buffer.slice(a(1),a(1)+n)));if(r?.error)return fail(r.error,16);events.push({operation:'send',handle:o.handle,bytes:n});return ok(r,16);}
   case 'recv':{const o=s();if(!o)return fail(WSA.ENOTSOCK,16);const r=network.receive(o,a(2));if(r===null)return fail(WSA.EWOULDBLOCK,16);if(r.error)return fail(r.error,16);if(r.closed)return ok(0,16);new Uint8Array(view.buffer,a(1),r.length).set(r);return ok(r.length,16);}
   case 'sendto':{const o=s();if(!o)return fail(WSA.ENOTSOCK,24);const n=a(2);if(!o.local){o.local={address:[0,0,0,0],port:49152+((o.handle>>2)&0x3fff)};}const to=valid(a(4),16)?readAddr(a(4)):o.remote;const r=network.sendTo(o,new Uint8Array(view.buffer.slice(a(1),a(1)+n)),to.address,to.port);if(r?.error)return fail(r.error,24);return ok(n,24);}
   case 'recvfrom':{const o=s();if(!o)return fail(WSA.ENOTSOCK,24);const r=network.receiveFrom(o,a(2));if(!r)return fail(WSA.EWOULDBLOCK,24);new Uint8Array(view.buffer,a(1),r.data.length).set(r.data);if(valid(a(4),16))writeAddr(a(4),{address:r.address,port:r.port});if(valid(a(5)))put(a(5),16);return ok(r.data.length,24);}
   case 'select':{// fd_set: u_int fd_count; SOCKET fd_array[64]. Readable = data/connection pending, writable = connected.
    let total=0;const filter=(set,test)=>{if(!set||!valid(set,4))return;const n=get(set);const keep=[];for(let i=0;i<n;i++){const h=get(set+4+i*4);const o=sockets.get(h);if(o&&test(o))keep.push(h);}put(set,keep.length);keep.forEach((h,i)=>put(set+4+i*4,h));total+=keep.length;};
    filter(a(1),o=>(network.available?.(o)||0)>0||(o.listening&&network.pendingAccept?.(o)));filter(a(2),o=>o.connected||o.type==='udp');filter(a(3),()=>false);return ok(total,20);}
   case '__WSAFDIsSet':{const h=a(0),set=a(1);const n=get(set);for(let i=0;i<n;i++)if(get(set+4+i*4)===h)return ok(1,8);return ok(0,8);}
   case 'gethostbyname':{const name=scratch.ansi(a(0));const address=network.resolve(name);if(!address)return fail(WSA.HOST_NOT_FOUND,4,0);
    if(!hostentBuffer)hostentBuffer=scratch.allocate(64);const h=hostentBuffer,list=h+32,addr=h+48;put(h,scratch.copyString(name));put(h+4,list+8);put(list+8,0);view.setUint16(h+8,2,true);view.setUint16(h+10,4,true);put(h+12,list);put(list,addr);put(list+4,0);put(addr,fromIp(address));events.push({operation:'gethostbyname',name,address});return ok(h,4);}
   case 'inet_ntoa':{if(!ntoaBuffer)ntoaBuffer=scratch.allocate(16);const t=ip(a(0)).join('.');for(let i=0;i<=t.length;i++)view.setUint8(ntoaBuffer+i,i<t.length?t.charCodeAt(i):0);return ok(ntoaBuffer,4);}
  }
  return null;
 }
 return {call,sockets,events,network};
}
