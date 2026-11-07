"""Security limits (docs/SECURITY.md): sign-in backoff per address and softer per account, sign-up allowance, the
cross-site check on API POSTs, Secure cookies behind HTTPS, relay admission (Origin, sockets per address), datagram and
broadcast buckets, published ports limited to the game range and not taken over by a non-official server."""
import json,os,socket,subprocess,sys,tempfile,time,urllib.request,urllib.error
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import ratelimit
from ratelimit import AuthLimiter,Limited
# --- sign-in backoff
L=AuthLimiter();t=1000.0
for i in range(5):L.check('1.1.1.1','zibi',t+i);L.failed('1.1.1.1','zibi',t+i)
try:L.check('1.1.1.1','zibi',t+5);raise SystemExit('6th try right away must wait')
except Limited as e:assert 1<=e.retry_after<=3,e.retry_after
L.check('1.1.1.1','zibi',t+8)  # after the delay it is allowed again
L.check('2.2.2.2','zibi',t+5)  # another address is not held back by this one's failures (account allowance is larger)
for i in range(40):L.failed('9.9.9.%d'%i,'victim',t)
try:L.check('3.3.3.3','victim',t+1);raise SystemExit('spread guessing must slow the account down')
except Limited as e:assert e.retry_after<=ratelimit.ACCOUNT_MAX_DELAY+1,e.retry_after
L.check('3.3.3.3','victim',t+ratelimit.ACCOUNT_MAX_DELAY+1)  # but never for longer than a minute
L.succeeded('1.1.1.1','zibi')
# --- sign-up allowance counts created accounts only
for i in range(ratelimit.REGISTER_PER_HOUR):L.register_check('5.5.5.5',t);L.registered('5.5.5.5',t)
try:L.register_check('5.5.5.5',t+10);raise SystemExit('sign-up allowance')
except Limited:pass
L.register_check('5.5.5.5',t+3601)
# --- HTTP: cross-site check, limits through nginx (X-Real-IP), Secure cookie
def free():
 s=socket.socket();s.bind(('127.0.0.1',0));p=s.getsockname()[1];s.close();return p
data=tempfile.mkdtemp();port=free()
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'serve-isolated.py'),'--port',str(port)],cwd=HERE,env={**os.environ,'AAC_DATA_DIR':data,'AAC_OWNER':'','AAC_GIF_KEY':''},stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
for _ in range(100):
 try:socket.create_connection(('127.0.0.1',port),timeout=.2).close();break
 except OSError:time.sleep(.1)
def post(path,body,headers=None,ctype='application/json'):
 h={'Content-Type':ctype,**(headers or {})}
 req=urllib.request.Request(f'http://127.0.0.1:{port}/api/{path}',data=json.dumps(body).encode(),headers=h)
 try:r=urllib.request.urlopen(req);return r.status,r.headers,json.loads(r.read() or b'{}')
 except urllib.error.HTTPError as e:return e.code,e.headers,json.loads(e.read() or b'{}')
try:
 nginx={'X-Real-IP':'198.51.100.7','X-Forwarded-Proto':'https','Host':'play.aao285.gg','Origin':'https://play.aao285.gg'}
 s,h,_=post('register',{'username':'Secure1','password':'haslo1234','terms':'2026-11-07','country':'pl','email':'secure1@example.com'},nginx);assert s==200 and '; Secure' in h['Set-Cookie'],(s,h.get('Set-Cookie'))
 s,h,_=post('register',{'username':'Plain1','password':'haslo1234','terms':'2026-11-07','country':'pl','email':'plain1@example.com'});assert s==200 and 'Secure' not in h['Set-Cookie']  # local http
 assert post('login',{'username':'Secure1','password':'x'},{**nginx,'Origin':'https://evil.example'})[0]==403  # other site
 assert post('login',{'username':'Secure1','password':'x'},{**nginx,'Sec-Fetch-Site':'cross-site'})[0]==403
 assert post('login',{'username':'Secure1','password':'x'},nginx,ctype='text/plain')[0]==403  # what an HTML form could send
 assert post('settings',{},{'Origin':'https://evil.example'})[0]==403
 assert post('tracker',{},{'Origin':'https://evil.example'},ctype='text/plain')[0]==403  # exempt from the check, still needs the key
 for i in range(5):assert post('login',{'username':'Secure1','password':'wrong'},nginx)[0]==401
 s,h,b=post('login',{'username':'Secure1','password':'haslo1234'},nginx);assert s==429 and int(h['Retry-After'])>=1 and b['retryAfter']>=1,(s,b)
 assert post('login',{'username':'Secure1','password':'haslo1234'},{**nginx,'X-Real-IP':'198.51.100.8'})[0]==200
 assert post('login',{'username':'Secure1','password':'haslo1234'})[0]==200  # direct local call: not limited
 assert post('login',b'x'.decode(),nginx)[0]==400
finally:srv.terminate();srv.wait()
# --- relay admission and buckets
from udp_relay import Relay
import udp_relay
class H:
 def __init__(s,headers,peer='127.0.0.1'):s.headers=headers;s.client_address=(peer,1);s.err=None
 def send_error(s,code):s.err=code
r=Relay();r._serve=lambda h:'served'
assert r.serve(H({'X-Real-IP':'203.0.113.1','Host':'play.aao285.gg','Origin':'https://evil.example'})) is None
h=H({'X-Real-IP':'203.0.113.1','Host':'play.aao285.gg','Origin':'https://evil.example'});r.serve(h);assert h.err==403
assert r.serve(H({'X-Real-IP':'203.0.113.1','Host':'play.aao285.gg','Origin':'https://play.aao285.gg'}))=='served' and not r.conns
assert r.serve(H({'Host':'127.0.0.1:8767'}))=='served'  # our own game server: no Origin, direct
r.conns['203.0.113.2']=udp_relay.MAX_CONN_PER_IP;h=H({'X-Real-IP':'203.0.113.2','Host':'play.aao285.gg'});r.serve(h);assert h.err==429
r=Relay();got=[]
a=r._assign();r.clients[a]=lambda op,p:None;b=r._assign();r.clients[b]=lambda op,p:got.append(p)
frame=lambda dst:bytes(dst)+(7777).to_bytes(2,'big')+(5).to_bytes(2,'big')+b'x'
for _ in range(500):r.route(a,frame((255,255,255,255)))
assert udp_relay.BCAST_BURST<=len(got)<=udp_relay.BCAST_BURST+5 and r.stats['limited']>0,len(got)
got.clear()
for _ in range(500):r.route(a,frame(b))
assert len(got)==500  # unicast well under the per-socket rate
r._tl.trusted=True;got.clear()
for _ in range(200):r.route(a,frame((255,255,255,255)))
assert len(got)==200;r._tl.trusted=False  # our own servers are not limited
# --- published ports
r=Relay();r.public_host='127.0.0.1';r.port_offset=42000;s1=r._assign();s2=r._assign()
assert r.publish(s1,{'name':'x','ports':[22,1716]})=={'22':'unavailable: port not allowed','1716':43716}
assert r.publish(s2,{'name':'fake','ports':[1716]})=={'1716':'unavailable: port in use'}
assert r.publish(s1,{'name':'x','ports':[1716]})=={'1716':43716}  # the same server again: replaces its own socket
# our own servers on this machine (trusted) don't take a port over either; each one publishes its own ports
r._tl.trusted=True;s3=r._assign()
assert r.publish(s3,{'name':'pl2','ports':[1716,1717,8777]})=={'1716':'unavailable: port in use','1717':42000+1717,'8777':42000+8777}
assert r.publish(s3,{'name':'pl2','ports':[1716,1717,8777],'portMap':{'1716':1718,'1717':1719,'8777':8778}})=={'1716':43718,'1717':43719,'8777':50778}
assert r.gateways[43716]['server']==s1 and r.gateways[43718]['server']==s3 and 43717 not in r.gateways  # republish dropped its old 1717
r.unpublish(s3);r._tl.trusted=False
r._tl.ip='203.0.113.9';r._tl.trusted=False
for i in range(udp_relay.MAX_SERVERS_PER_IP):x=r._assign();r.servers[x]={};r.pub_ip[x]='203.0.113.9'
assert str(r.publish(r._assign(),{'name':'y','ports':[]})).startswith('refused')
r.unpublish(s1)
print('PASS security: sign-in backoff (address, softer per account), sign-up allowance, cross-site POST check, Secure cookies over HTTPS, relay Origin and socket limits, broadcast bucket, game-port range and no port takeover')
