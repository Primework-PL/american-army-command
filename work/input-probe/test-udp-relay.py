"""UDP relay routing without sockets: unicast, reply, broadcast, unknown destination, address assignment."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from udp_relay import Relay
r=Relay();got={}
a,b,c=r._assign(),None,None;r.clients[a]=lambda op,p:got.setdefault('a',[]).append(p)
b=r._assign();r.clients[b]=lambda op,p:got.setdefault('b',[]).append(p)
c=r._assign();r.clients[c]=lambda op,p:got.setdefault('c',[]).append(p)
assert (a,b,c)==((10,88,0,1),(10,88,0,2),(10,88,0,3))
frame=lambda dst,dport,sport,data:bytes(dst)+dport.to_bytes(2,'big')+sport.to_bytes(2,'big')+data
r.route(a,frame(b,7777,50000,b'hi'));assert got['b']==[bytes(a)+(50000).to_bytes(2,'big')+(7777).to_bytes(2,'big')+b'hi'] and 'a' not in got
r.route(a,frame((255,255,255,255),10777,50001,b'q'));assert len(got['b'])==2 and len(got['c'])==1 and 'a' not in got
r.route(b,frame((10,88,9,9),1,2,b'x'));assert r.stats['dropped']==1
# Cross-play: a published dedicated server gets real UDP ports; a native client's datagram reaches the server from its
# own virtual address and the server's reply leaves through the real socket to that client.
import socket,time
r2=Relay();r2.public_host='127.0.0.1';r2.port_offset=41000;srv=r2._assign();inbox=[]
r2.clients[srv]=lambda op,p:inbox.append(p)
pub=r2.publish(srv,{'name':'AAC Test','map':'Urban_Assault','ports':[1716]});assert pub=={'1716':42716},pub
assert r2.server_list()[0]['name']=='AAC Test' and r2.server_list()[0]['public']=={'1716':42716}
native=socket.socket(socket.AF_INET,socket.SOCK_DGRAM);native.bind(('127.0.0.1',0));native.settimeout(2)
native.sendto(b'hello server',('127.0.0.1',42716))
for _ in range(100):
 if inbox:break
 time.sleep(0.02)
assert inbox and inbox[0][8:]==b'hello server' and inbox[0][6:8]==(1716).to_bytes(2,'big'),inbox
virt=tuple(inbox[0][0:4]);assert virt[2]>=200 and r2.stats['native']==1
r2.route(srv,bytes(virt)+(native.getsockname()[1]).to_bytes(2,'big')+(1716).to_bytes(2,'big')+b'welcome')
data,addr=native.recvfrom(100);assert data==b'welcome' and addr==('127.0.0.1',42716)
# Kill feed events (kill-feed.mjs): only from a published server, cleaned, numbered, newest 30 kept, gone on unpublish.
r2.add_kills((10,88,7,7),[{'killer':'x','victim':'y'}]);assert r2.kill_events('10.88.7.7')==[]
r2.add_kills(srv,[{'t':1,'killer':'A'*40,'killerTeam':0,'victim':'B','victimTeam':5,'weapon':'M16<b>','headshot':1,'evil':'x'},{'killer':'A'},'junk'])
ev=r2.kill_events('.'.join(map(str,srv)));assert len(ev)==1 and ev[0]['killer']=='A'*24 and ev[0]['victimTeam'] is None and ev[0]['weapon']=='16b' and ev[0]['headshot'] is True and 'evil' not in ev[0],ev
[r2.add_kills(srv,[{'killer':'A','victim':str(i)} for i in range(20)]) for _ in range(3)];ev=r2.kill_events('.'.join(map(str,srv)));assert len(ev)==30 and ev[-1]['victim']=='15'
assert r2.kill_events('.'.join(map(str,srv)),since=ev[-2]['n'])==[ev[-1]]
# long poll: nothing -> empty after the timeout; a kill appended from another thread wakes the waiter at once
import threading as _th,time as _tm
t0=_tm.time();assert r2.wait_kills('.'.join(map(str,srv)),since=ev[-1]['n'],timeout=0.3)==[] and 0.25<=_tm.time()-t0<1.5
_th.Timer(0.2,lambda:r2.add_kills(srv,[{'killer':'late','victim':'z'}])).start();t0=_tm.time();late=r2.wait_kills('.'.join(map(str,srv)),since=ev[-1]['n'],timeout=5)
assert len(late)==1 and late[0]['killer']=='late' and _tm.time()-t0<1.5
assert r2.wait_kills('.'.join(map(str,srv)),since=0,timeout=5)[-1]['killer']=='late'  # something there: no waiting
r2.unpublish(srv);assert not r2.server_list() and virt not in r2.clients and r2.kill_events('.'.join(map(str,srv)))==[]
native.close()
print('PASS udp relay: address assignment, unicast with source rewrite, broadcast to others, unknown destination dropped, native client gateway for published servers, kill feed events, long poll')
