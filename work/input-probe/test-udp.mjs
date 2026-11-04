// UDP over the launcher relay: datagram queues per local port, loopback, relay link framing (no network needed).
import {virtualNetwork} from './virtual-network.mjs';
let receive;const sent=[];const link={send:(a,p,f,b)=>sent.push({to:a.join('.'),port:p,from:f,bytes:[...b]}),onReceive:fn=>receive=fn};
const net=virtualNetwork({guestAddress:[10,88,0,1],datagrams:link});const game={type:'udp',local:{port:7777}},other={type:'udp',local:{port:7778}};
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error(m+': '+JSON.stringify(a)+' != '+JSON.stringify(b));};
net.sendTo(game,new Uint8Array([1,2,3]),[10,88,0,2],7777);eq(sent,[{to:'10.88.0.2',port:7777,from:7777,bytes:[1,2,3]}],'unicast goes to the relay');
net.sendTo(game,new Uint8Array([9]),[127,0,0,1],7778);eq(sent.length,1,'loopback stays local');eq(net.available(other),1,'loopback queued on the target port');
receive([10,88,0,2],7777,7777,new Uint8Array([5,6,7]));eq(net.available(game),3,'incoming queued');
const r=net.receiveFrom(game,2);eq([[...r.data],r.address,r.port],[[5,6],[10,88,0,2],7777],'recvfrom truncates to the buffer');
eq(net.receiveFrom(game,10),null,'empty queue');
for(let i=0;i<600;i++)receive([10,88,0,3],1,7777,new Uint8Array([i&255]));eq(net.udpStats().dropped,88,'bounded queue drops oldest');
const closed=virtualNetwork({});eq(closed.receiveFrom(game,10),null,'without a relay UDP stays closed');
{const lines=[];const q=virtualNetwork({log:l=>lines.push(l)});for(let i=0;i<300;i++)eq(q.resolve('autheast.login.americasarmy.com'),null,'gone host not found');
 eq(lines.filter(l=>/autheast/.test(l)).length,1,'a name that is not found is logged once, not on every retry');}
console.log('PASS udp: relay framing, loopback, per-port queues, truncation, bounded queue, closed without relay, unknown names logged once');
