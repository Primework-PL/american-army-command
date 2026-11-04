// Virtual network backend for winsock.mjs: named hosts map to private virtual addresses and TCP connections to them
// are served by in-process services. Everything else behaves like closedNetwork (names unknown, connections refused).
//
// The guest's worker threads run to completion inside CreateThread, so a service must answer synchronously:
// service.open(connection) -> optional state; service.receive(state, bytes) -> Uint8Array|null (reply bytes, queued
// for the guest's next recv); service.close?.(state). A service may set state.closeAfterReply to end the stream.
import {cappedLog} from './capped-log.mjs';
import {closedNetwork,WSA} from './winsock.mjs';

// UDP: with a `datagrams` link (see udpRelayLink) datagrams travel through the launcher's relay to other players and
// game servers; without it UDP stays closed as before. Datagrams to the guest's own address or 127.x loop back locally.
export function virtualNetwork({events=cappedLog(),hostName='aa285-guest',guestAddress=[10,0,0,2],log=()=>{},datagrams=null}={}){
 const closed=closedNetwork(events);
 const hosts=new Map(),services=new Map(),streams=new Map(),missing=new Map();let nextHost=10;
 const key=(address,port)=>address.join('.')+':'+port;
 const hex=bytes=>Array.from(bytes.slice(0,48),b=>b.toString(16).padStart(2,'0')).join('');
 const net={name:'virtual network',
  // Register a service at hostName:port (port '*' accepts any port). Returns the virtual address.
  addService(name,port,service){let address=hosts.get(name.toLowerCase());if(!address){address=[10,77,0,nextHost++];hosts.set(name.toLowerCase(),address);}
   services.set(key(address,port),{name,service});return address;},
  resolve(name){const lower=String(name).toLowerCase();
   if(lower===hostName.toLowerCase()){events.push({operation:'resolve',name,result:guestAddress.join('.')});return guestAddress;}
   const address=hosts.get(lower);if(address){events.push({operation:'resolve',name,result:address.join('.')});log(`[net] resolve ${name} -> ${address.join('.')}`);return address;}
   // Names that are not found are remembered: the engine's DBAuth asks for the gone americasarmy.com hosts again and
   // again (stats upload STSRequest after each player leaves, auth requests: autheast.login.americasarmy.com several
   // times a second on pl1, PC 4 Nov). The answer stays an immediate "not found"; only the first miss of a name is
   // logged, then one summary line per name at most every 10 minutes.
   const miss=missing.get(lower)||{n:0,at:0};miss.n++;missing.set(lower,miss);const now=Date.now();
   if(miss.n===1){miss.at=now;log(`[net] resolve ${name} -> not found (repeats of this name are counted, not logged)`);}
   else if(now-miss.at>=600000){log(`[net] resolve ${name} -> not found, ${miss.n-1} more times since the first`);miss.at=now;}
   return closed.resolve(name);},
  connect(socket){const r=socket.remote;const entry=services.get(key(r.address,r.port))||services.get(key(r.address,'*'));
   if(!entry){log(`[net] connect ${key(r.address,r.port)} refused`);return closed.connect(socket);}
   const stream={entry,inbound:[],sent:0,received:0,closed:false,state:null};stream.state=entry.service.open?.({remote:r,port:r.port,log})??{};streams.set(socket.handle,stream);
   events.push({operation:'connect',to:r,result:'virtual '+entry.name});log(`[net] connect ${entry.name}:${r.port} accepted`);return {ok:true};},
  send(socket,bytes){const s=streams.get(socket.handle);if(!s)return closed.send(socket,bytes);if(s.closed)return {error:WSA.ENOTCONN};
   s.sent+=bytes.length;log(`[net] ${s.entry.name} <- ${bytes.length} bytes ${hex(bytes)}`);
   let reply=null;try{reply=s.entry.service.receive(s.state,bytes);}catch(error){log(`[net] ${s.entry.name} service error: ${error.message}`);s.closed=true;return bytes.length;}
   if(reply&&reply.length){s.inbound.push(reply);log(`[net] ${s.entry.name} -> ${reply.length} bytes ${hex(reply)}`);}
   if(s.state.closeAfterReply)s.closeWhenDrained=true;return bytes.length;},
  receive(socket,max){const s=streams.get(socket.handle);if(!s)return closed.receive(socket,max);
   if(!s.inbound.length){if(s.closed||s.closeWhenDrained)return {closed:true};return null;}
   const head=s.inbound[0];const n=Math.min(max,head.length);const out=head.slice(0,n);if(n===head.length)s.inbound.shift();else s.inbound[0]=head.slice(n);s.received+=n;return out;},
  available(socket){if(socket.type==='udp')return net.udpAvailable(socket);const s=streams.get(socket.handle);return s?s.inbound.reduce((t,b)=>t+b.length,0):0;},
  close(socket){const s=streams.get(socket.handle);if(s){s.entry.service.close?.(s.state);streams.delete(socket.handle);log(`[net] ${s.entry.name} closed (sent ${s.sent}, received ${s.received})`);}},
  sendTo(socket,bytes,address,port){if(!datagrams)return closed.sendTo(socket,bytes,address,port);
   const from=socket.local?.port||0;const local=address[0]===127||address.join('.')===guestAddress.join('.');
   if(local)deliver(guestAddress,from,port,bytes);else datagrams.send(address,port,from,bytes);
   if(!udpStats.sent++)log(`[net] udp first datagram ${guestAddress.join('.')}:${from} -> ${address.join('.')}:${port} (${bytes.length} bytes)`);return bytes.length;},
  receiveFrom(socket,max){const q=udpQueues.get(socket.local?.port);if(!q||!q.length)return null;const d=q.shift();return {data:d.data.slice(0,max),address:d.address,port:d.port};},
  udpAvailable(socket){const q=udpQueues.get(socket.local?.port);return q&&q.length?q[0].data.length:0;},
  streams,udpStats:()=>({...udpStats,queued:[...udpQueues.values()].reduce((n,q)=>n+q.length,0)})};
 // Incoming datagrams wait per local port until the guest's next recvfrom (the game polls its sockets every tick).
 const udpQueues=new Map(),udpStats={sent:0,received:0,dropped:0};
 function deliver(address,port,toPort,data){let q=udpQueues.get(toPort);if(!q){q=[];udpQueues.set(toPort,q);}
  if(q.length>=512){q.shift();udpStats.dropped++;}q.push({address,port,data});if(!udpStats.received++)log(`[net] udp first datagram in ${address.join('.')}:${port} -> :${toPort}`);}
 datagrams?.onReceive((address,port,toPort,data)=>deliver(address,port,toPort,data));
 return net;
}

// A service that records what the client sends and answers nothing: used to capture a protocol's first message.
export function recordingService(label,log){return {open:c=>({label,chunks:[]}),receive:(state,bytes)=>{state.chunks.push(bytes);log?.(`[net] ${label} recorded ${bytes.length} bytes: ${Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}`);state.closeAfterReply=true;return null;}};}

// Datagram link over the launcher relay (WebSocket /net on the same origin). Frames are binary:
// to relay  : dst ip (4) | dst port (2, big endian) | src port (2) | payload
// from relay: src ip (4) | src port (2)              | dst port (2) | payload
// The relay answers the connection with JSON {"address":[10,88,x,y]}: the guest's address for this session.
export async function udpRelayLink(url,{log=()=>{},timeoutMs=5000}={}){
 const ws=new WebSocket(url);ws.binaryType='arraybuffer';let receive=()=>{};
 const address=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(new Error('relay timeout')),timeoutMs);
  ws.onerror=()=>{clearTimeout(t);reject(new Error('relay unavailable'));};
  ws.onmessage=ev=>{if(typeof ev.data==='string'){const m=JSON.parse(ev.data);if(Array.isArray(m.address)){clearTimeout(t);resolve(m.address);}}};});
 let published=()=>{};
 ws.onmessage=ev=>{if(typeof ev.data==='string'){try{const m=JSON.parse(ev.data);if(m.published)published(m.published);}catch{}return;}const b=new Uint8Array(ev.data);if(b.length<8)return;
  receive([b[0],b[1],b[2],b[3]],(b[4]<<8)|b[5],(b[6]<<8)|b[7],b.slice(8));};
 ws.onclose=()=>log('[net] relay closed');
 log(`[net] relay connected, guest address ${address.join('.')}`);
 return {address,
  send(dst,port,fromPort,bytes){if(ws.readyState!==1)return;const f=new Uint8Array(8+bytes.length);f.set(dst,0);f[4]=port>>8;f[5]=port&255;f[6]=fromPort>>8;f[7]=fromPort&255;f.set(bytes,8);ws.send(f);},
  onReceive(fn){receive=fn;},close(){ws.close();},
  // Dedicated servers: announce name/map/ports; the relay answers with the public UDP ports for native clients.
  // names: who is connected; players (optional): rows for the server details {name, team, honor, kills, deaths, score}.
  names(list,players){if(ws.readyState===1)ws.send(JSON.stringify(players?{names:list,players}:{names:list}));},
  // kills: kill feed events {t, killer, killerTeam, victim, victimTeam, weapon, headshot, grenade, teamkill...} (kill-feed.mjs).
  kills(list){if(ws.readyState===1)ws.send(JSON.stringify({kills:list}));},
  publish(info){return new Promise(resolve=>{published=resolve;ws.send(JSON.stringify({publish:info}));setTimeout(()=>resolve(null),3000);});}};
}
