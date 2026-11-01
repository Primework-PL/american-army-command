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
print('PASS udp relay: address assignment, unicast with source rewrite, broadcast to others, unknown destination dropped')
