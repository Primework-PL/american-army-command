"""Regional node (docs/REGIONS.md): the UDP relay and the game servers of one region (e.g. the USA) on their own
machine, close to the players there. The launcher, accounts, chat and stats stay on the central VDS.

On the node this process listens on 127.0.0.1:8767 like the launcher backend does on the VDS, so aa-server.mjs runs
unchanged (relay ws://127.0.0.1:8767/net, tracker http://127.0.0.1:8767/api/tracker):
  /net                 the region's own relay (udp_relay.Relay): game servers publish here, browser players connect
                       here through nginx (wss://us.play.aao285.gg/net?ticket=...), native PC players hit the public
                       UDP ports this relay opens.
  /api/game/identity   answered with this relay's knowledge of the socket (account from the ticket, native peer IP),
                       the rest (roles, bans, PAC) by the central launcher.
  /api/tracker/..., /api/servers, /api/mm/...   forwarded to the central launcher.
  /ping                204 for the launcher's ping measurement (CORS).
The central launcher is reached over an SSH tunnel (aac-tunnel.service: 127.0.0.1:8768 -> VDS 127.0.0.1:8767), so
every call arrives there as local and the server key is never on the public network.
Every REPORT_EVERY seconds the node sends its server list to the central (POST /api/region/report).

Environment: AAC_REGION (us), AAC_REGION_COUNTRY (us), AAC_REGION_HOST (public host or IP native players connect to),
AAC_REGION_RELAY (wss://us.play.aao285.gg/net), AAC_CENTRAL (http://127.0.0.1:8768), AAC_TRACKER_KEY,
AAC_LAUNCHER_HOST (play.aao285.gg: the Origin browser sockets carry), AAC_VIRTUAL_PREFIX (10.89: this region's
virtual addresses, distinct from the central 10.88)."""
import json,os,re,secrets,sys,threading,time,urllib.parse,urllib.request,urllib.error
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from udp_relay import Relay
from server_classes import ServerClasses
REGION=os.environ.get('AAC_REGION','us');COUNTRY=os.environ.get('AAC_REGION_COUNTRY',REGION)
HOST=os.environ.get('AAC_REGION_HOST','');RELAY_URL=os.environ.get('AAC_REGION_RELAY','')
CENTRAL=os.environ.get('AAC_CENTRAL','http://127.0.0.1:8768').rstrip('/');KEY=os.environ.get('AAC_TRACKER_KEY','')
LAUNCHER_HOST=os.environ.get('AAC_LAUNCHER_HOST','play.aao285.gg').lower()
PREFIX=tuple(int(x) for x in os.environ.get('AAC_VIRTUAL_PREFIX','10.89').split('.'))
REPORT_EVERY=float(os.environ.get('AAC_REPORT_EVERY','2'));FORWARD=('/api/tracker','/api/servers','/api/mm/','/api/game/','/api/server/act','/api/voice/talking')   # + Score page mutes / reports, radio icon of who talks (15 Nov 2026)
# Ranked match pool on this node (docs/REGIONS.md): AAC_REGION_MM="mm1,mm2" names the aac-game@mmN units reserved for
# matches here; the central queues match/matchstop requests and this node drops them for its own aac-control helper.
MM_POOL=[x.strip() for x in os.environ.get('AAC_REGION_MM','').split(',') if re.fullmatch(r'mm[0-9]{1,2}',x.strip())]
CONTROL_DIR=os.environ.get('AAC_CONTROL_DIR','/opt/aac/control')
def drop_control(reqs):
 for r in reqs:
  if not isinstance(r,dict) or r.get('action') not in ('match','matchstop') or str(r.get('id')) not in MM_POOL:continue
  os.makedirs(CONTROL_DIR,exist_ok=True);f=os.path.join(CONTROL_DIR,f"{int(time.time()*1000)}-{secrets.token_hex(4)}.json")
  tmp=f+'.part';open(tmp,'w').write(json.dumps(r));os.replace(tmp,f);print('control: '+r['action']+' '+r['id'],flush=True)
RELAY=Relay(prefix=PREFIX);RELAY.extra_origins={LAUNCHER_HOST}
CLASSES=ServerClasses(KEY)
RELAY.classify=lambda info,key=None:{**CLASSES.classify(info,key),'ours':CLASSES.operator_of(key)=='official'}

def central(method,path,body=None,headers=None,timeout=8):
 """One call to the central launcher over the tunnel, with the server key. Returns (status, bytes, content-type)."""
 h={'X-Tracker-Key':KEY,**(headers or {})}
 data=None
 if body is not None:data=body if isinstance(body,bytes) else json.dumps(body).encode();h.setdefault('Content-Type','application/json')
 req=urllib.request.Request(CENTRAL+path,data=data,headers=h,method=method)
 try:
  with urllib.request.urlopen(req,timeout=timeout) as r:return r.status,r.read(),r.headers.get('Content-Type','application/json')
 except urllib.error.HTTPError as e:return e.code,e.read(),e.headers.get('Content-Type','application/json')

def identify(handler):
 """Account behind a browser socket: the net ticket in the URL, verified by the central launcher (regions.py)."""
 q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(handler.path).query));t=q.get('ticket','')
 if not t or len(t)>64:return None
 try:
  st,b,_=central('GET','/api/net-ticket/verify?ticket='+urllib.parse.quote(t));return json.loads(b).get('username') if st==200 else None
 except Exception:return None
RELAY.identify=identify

def report_loop():
 last_err=None
 while True:
  try:
   servers=[]
   for x in RELAY.server_list():
    e={k:v for k,v in x.items() if k not in ('config',)};e['config']=x.get('config') or {}
    e['kills']=RELAY.kill_events(x['address'],0);servers.append(e)
   st,b,_=central('POST','/api/region/report',{'region':REGION,'country':COUNTRY,'host':HOST,'relay':RELAY_URL,'servers':servers,'mm':MM_POOL})
   if st!=200:raise RuntimeError(f'{st} {b[:120]!r}')
   try:drop_control(json.loads(b).get('control') or [])
   except Exception as e:print('control: '+str(e),flush=True)
   if last_err:print('report: central reachable again',flush=True);last_err=None
  except Exception as e:
   if str(e)!=last_err:print('report: '+str(e),flush=True);last_err=str(e)
  time.sleep(REPORT_EVERY)

class Handler(BaseHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,fmt,*a):
  if self.path.split('?')[0] not in ('/net','/ping'):sys.stderr.write('%s %s\n'%(self.command,self.path.split('?')[0]))
 def end_headers_plain(self):super().end_headers()  # the handshake headers sit in the buffer until end_headers writes them
 def _json(self,status,body):
  data=json.dumps(body).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def _cors(self):
  self.send_header('Access-Control-Allow-Origin','https://'+LAUNCHER_HOST);self.send_header('Vary','Origin');self.send_header('Cache-Control','no-store')
 def _key_ok(self):
  import hmac;return bool(KEY) and hmac.compare_digest(self.headers.get('X-Tracker-Key',''),KEY)
 def do_HEAD(self):
  if self.path.split('?')[0]=='/ping':self.send_response(204);self._cors();self.send_header('Content-Length','0');self.end_headers();return
  self.send_error(404)
 def do_OPTIONS(self):
  self.send_response(204);self._cors();self.send_header('Access-Control-Allow-Methods','HEAD, GET, OPTIONS');self.send_header('Content-Length','0');self.end_headers()
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/net':self.close_connection=True;return RELAY.serve(self)
  if path=='/ping':self.send_response(204);self._cors();self.send_header('Content-Length','0');self.end_headers();return
  if path=='/api/net/status':
   if self.client_address[0] not in ('127.0.0.1','::1'):return self.send_error(403)
   return self._json(200,{**RELAY.status(),'region':REGION})
  if path=='/api/game/identity':
   # Our game servers ask who holds a virtual address on this relay; the central decides roles, bans and PAC.
   if not self._key_ok():return self._json(403,{'error':'forbidden'})
   q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));addr=q.get('address','')
   native=RELAY.is_native(addr);extra={'region':REGION,'owner':RELAY.owner_of(addr) or '','native':'1' if native else '0','peer':(RELAY.native_peer_ip(addr) if native else None) or ''}
   return self._forward(dict(q,**extra))
  if path.startswith(FORWARD):return self._forward()
  self.send_error(404)
 def do_POST(self):
  path=self.path.split('?')[0]
  if path.startswith(FORWARD):return self._forward()
  self.send_error(404)
 def _forward(self,query=None):
  """Forward to the central launcher over the tunnel (the caller's key header travels with it)."""
  path=self.path.split('?')[0]
  if query is not None:path+='?'+urllib.parse.urlencode(query)
  elif '?' in self.path:path=self.path
  n=int(self.headers.get('Content-Length','0') or 0)
  if not 0<=n<=1048576:return self.send_error(413)
  body=self.rfile.read(n) if self.command=='POST' else None
  h={'X-Tracker-Key':self.headers.get('X-Tracker-Key','')} if self.headers.get('X-Tracker-Key') else {}
  if self.headers.get('Content-Type'):h['Content-Type']=self.headers['Content-Type']
  try:st,b,ct=central(self.command,path,body if self.command=='POST' else None,h,timeout=15)
  except Exception as e:return self._json(502,{'error':'central unreachable: '+str(e)})
  self.send_response(st);self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)

if __name__=='__main__':
 import argparse
 ap=argparse.ArgumentParser();ap.add_argument('--port',type=int,default=8767);ap.add_argument('--bind',default='127.0.0.1')
 ap.add_argument('--udp-host',default=os.environ.get('AAC_UDP_HOST','0.0.0.0'));ap.add_argument('--udp-offset',type=int,default=int(os.environ.get('AAC_UDP_OFFSET','0')))
 a=ap.parse_args();RELAY.public_host=a.udp_host;RELAY.port_offset=a.udp_offset
 for k,v in (('AAC_REGION_HOST',HOST),('AAC_REGION_RELAY',RELAY_URL),('AAC_TRACKER_KEY',KEY)):
  if not v:print(f'{k} not set',file=sys.stderr);sys.exit(2)
 threading.Thread(target=report_loop,daemon=True).start()
 httpd=ThreadingHTTPServer((a.bind,a.port),Handler);httpd.daemon_threads=True
 print(f'relay node {REGION} ({COUNTRY}) on {a.bind}:{a.port}, relay {RELAY_URL}, native host {HOST}, central {CENTRAL}',flush=True)
 httpd.serve_forever()
