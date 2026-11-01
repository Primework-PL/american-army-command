// Virtual network backend for winsock.mjs: named hosts map to private virtual addresses and TCP connections to them
// are served by in-process services. Everything else behaves like closedNetwork (names unknown, connections refused).
//
// The guest's worker threads run to completion inside CreateThread, so a service must answer synchronously:
// service.open(connection) -> optional state; service.receive(state, bytes) -> Uint8Array|null (reply bytes, queued
// for the guest's next recv); service.close?.(state). A service may set state.closeAfterReply to end the stream.
import {closedNetwork,WSA} from './winsock.mjs';

export function virtualNetwork({events=[],hostName='aa285-guest',guestAddress=[10,0,0,2],log=()=>{}}={}){
 const closed=closedNetwork(events);
 const hosts=new Map(),services=new Map(),streams=new Map();let nextHost=10;
 const key=(address,port)=>address.join('.')+':'+port;
 const hex=bytes=>Array.from(bytes.slice(0,48),b=>b.toString(16).padStart(2,'0')).join('');
 const net={name:'virtual network',
  // Register a service at hostName:port (port '*' accepts any port). Returns the virtual address.
  addService(name,port,service){let address=hosts.get(name.toLowerCase());if(!address){address=[10,77,0,nextHost++];hosts.set(name.toLowerCase(),address);}
   services.set(key(address,port),{name,service});return address;},
  resolve(name){const lower=String(name).toLowerCase();
   if(lower===hostName.toLowerCase()){events.push({operation:'resolve',name,result:guestAddress.join('.')});return guestAddress;}
   const address=hosts.get(lower);if(address){events.push({operation:'resolve',name,result:address.join('.')});log(`[net] resolve ${name} -> ${address.join('.')}`);return address;}
   log(`[net] resolve ${name} -> not found`);return closed.resolve(name);},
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
  available(socket){const s=streams.get(socket.handle);return s?s.inbound.reduce((t,b)=>t+b.length,0):0;},
  close(socket){const s=streams.get(socket.handle);if(s){s.entry.service.close?.(s.state);streams.delete(socket.handle);log(`[net] ${s.entry.name} closed (sent ${s.sent}, received ${s.received})`);}},
  sendTo:closed.sendTo,receiveFrom:closed.receiveFrom,
  streams};
 return net;
}

// A service that records what the client sends and answers nothing: used to capture a protocol's first message.
export function recordingService(label,log){return {open:c=>({label,chunks:[]}),receive:(state,bytes)=>{state.chunks.push(bytes);log?.(`[net] ${label} recorded ${bytes.length} bytes: ${Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}`);state.closeAfterReply=true;return null;}};}
