"""Local-only development server with isolation required by worker waits, plus the launcher account API."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from http.cookies import SimpleCookie
from pathlib import Path
import argparse,json,os,re
from accounts import Accounts,AccountError
from oauth import OAuth,OAuthError
from udp_relay import Relay
from chat import Chat,ChatError
from reports import Reports,ReportError
from stats_api import Stats
from tracker import Tracker,TrackerError
from admin import AdminConsole,AdminError
import hmac
import html,urllib.parse
ROOT=Path(__file__).resolve().parent
# Data directory (accounts, chat, reports, stats, admins, audit): outputs/ by default; AAC_DATA_DIR for a throwaway local copy.
DATA=Path(os.environ.get('AAC_DATA_DIR') or ROOT.parents[1]/'outputs')
ACCOUNTS=Accounts(DATA/'aa-accounts.json')
COOKIE='aa_session'
GAME_ROOT=os.path.realpath(os.environ['AAC_GAME_ROOT']) if os.environ.get('AAC_GAME_ROOT') else ''
RELAY=Relay()
CHAT=Chat(str(DATA/'aa-chat.json'))
REPORTS=Reports(str(DATA/'aa-reports.json'))
STATS=Stats(DATA/'aa-stats.json',ACCOUNTS)
TRACKER=Tracker(STATS)
# Game servers post their players' counters with this key (environment only, never in git); without it the tracker
# endpoint is closed.
TRACKER_KEY=os.environ.get('AAC_TRACKER_KEY','')
ADMIN=AdminConsole(DATA,ACCOUNTS,CHAT,REPORTS,STATS,RELAY,TRACKER)
OAUTH=OAuth(str(DATA/'oauth.json'))
# Cookies: the session stays SameSite=Strict; the OAuth state and the pending sign-up must survive the redirect back
# from Google/Discord (a cross-site top-level GET), so they are SameSite=Lax, HttpOnly and short-lived.
def cookie_header(name,value,max_age,same_site='Strict',path='/'):
 return f'{name}={value}; Path={path}; HttpOnly; SameSite={same_site}; Max-Age={max_age if value else 0}'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def translate_path(self,path):
  # Optional second root for game build outputs (startup.wasm, worker, staged files) kept outside this checkout.
  own=super().translate_path(path)
  if GAME_ROOT and not os.path.exists(own):
   alt=os.path.realpath(os.path.join(GAME_ROOT,os.path.relpath(own,str(ROOT))))
   if alt.startswith(GAME_ROOT+os.sep) and os.path.exists(alt):return alt
  return own
 def _token(self):
  c=SimpleCookie(self.headers.get('Cookie',''));return c[COOKIE].value if COOKIE in c else None
 def _json(self,status,body,cookie=None):
  data=json.dumps(body).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)))
  if cookie is not None:self.send_header('Set-Cookie',f'{COOKIE}={cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age={30*86400 if cookie else 0}')
  self.end_headers();self.wfile.write(data)
 def _cookie(self,name):
  c=SimpleCookie(self.headers.get('Cookie',''));return c[name].value if name in c else None
 def _send(self,status,body,ctype,cookies=(),headers=()):
  data=body.encode() if isinstance(body,str) else body;self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(data)))
  for c in cookies:self.send_header('Set-Cookie',c)
  for k,v in headers:self.send_header(k,v)
  self.end_headers();self.wfile.write(data)
 def _back_to_launcher(self,cookies=(),error=None):
  # A same-origin page that moves on to the launcher, so the Strict session cookie is sent on that navigation.
  url='/launcher.html'+('?oauth_error='+urllib.parse.quote(error) if error else '')
  self._send(200,f'<!doctype html><meta charset="utf-8"><title>America\'s Army Command</title><script>location.replace({json.dumps(url)})</script><a href="{html.escape(url)}">Continue</a>','text/html; charset=utf-8',cookies)
 def _oauth(self,path,query):
  parts=path.split('/');provider=parts[3] if len(parts)>4 else '';step=parts[4] if len(parts)>4 else ''
  host=self.headers.get('Host','127.0.0.1')
  if step=='start':
   try:url,state=OAUTH.start(provider,host)
   except OAuthError as e:return self._back_to_launcher(error=str(e))
   return self._send(302,'','text/plain',[cookie_header('aa_oauth',state,600,'Lax','/api/oauth')],[('Location',url)])
  if step=='callback':
   clear=cookie_header('aa_oauth','',0,'Lax','/api/oauth')
   try:subject,email,suggested=OAUTH.finish(provider,host,query,self._cookie('aa_oauth'))
   except OAuthError as e:return self._back_to_launcher([clear],str(e))
   kind,token=ACCOUNTS.oauth_login(provider,subject,email,suggested)
   if kind=='session':return self._back_to_launcher([clear,cookie_header(COOKIE,token,30*86400),cookie_header('aa_pending','',0,'Lax')])
   return self._back_to_launcher([clear,cookie_header('aa_pending',token,1800,'Lax')])
  self.send_error(404)
 def _body(self):
  length=int(self.headers.get('Content-Length','0'))
  if not 0<=length<=1048576:raise AccountError(413,'Za duże żądanie')
  return json.loads(self.rfile.read(length) or b'{}')
 # Super-admin console (admin.aao285.gg only): own cookie limited to /api/admin, custom header on every change (CSRF).
 def _admin(self,method,path):
  host=(self.headers.get('Host') or '').split(':')[0].lower()
  if not (host.startswith('admin.') or host in ('127.0.0.1','localhost')):return self._json(404,{'error':'not found'})
  if method=='POST' and self.headers.get('X-AAC-Admin')!='1':return self._json(403,{'error':'missing admin header'})
  c=SimpleCookie(self.headers.get('Cookie',''));tok=c['aa_admin'].value if 'aa_admin' in c else None
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));ip=self.headers.get('X-Real-IP') or self.client_address[0]
  try:
   status,body,new=ADMIN.handle(method,path,q,self._body() if method=='POST' else {},tok,ip)
  except (AdminError,AccountError,ReportError,ChatError) as e:return self._json(getattr(e,'status',400),{'error':str(e)})
  data=json.dumps(body,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)))
  if new is not None:self.send_header('Set-Cookie',f"aa_admin={new}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age={8*3600 if new else 0}")
  self.send_header('Cache-Control','no-store');self.end_headers_plain();self.wfile.write(data)
 def _api(self,method):
  path=self.path.split('?')[0];t=self._token()
  if path.startswith('/api/admin/'):return self._admin(method,path)
  if method=='GET' and path.startswith('/api/oauth/') and path.count('/')==4:
   return self._oauth(path,dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query)))
  try:
   if method=='GET' and path=='/api/chat':
    ACCOUNTS.user(t);q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));since=int(q.get('since','0') or 0)
    return self._json(200,{'messages':CHAT.since(since),'online':ACCOUNTS.online_players()})
   if method=='GET' and path=='/api/oauth/providers':return self._json(200,OAUTH.enabled())
   if method=='GET' and path=='/api/oauth/pending':return self._json(200,ACCOUNTS.pending(self._cookie('aa_pending')))
   if method=='GET' and path=='/api/me':u=ACCOUNTS.user(t);return self._json(200,{**ACCOUNTS.public(u),'email':u['email'],'hasPassword':bool(u.get('hash')),'linked':sorted(u.get('identities',{})),'settings':u['settings']})
   if method=='GET' and path=='/api/servers':
    # Static test entry plus every dedicated server currently published on the relay (browser and native players share them).
    live=[{'id':'srv:'+x['address'],'name':x['name'] or 'AAC Server','map':x['map'].replace('_',' '),'mapPackage':x['map'],'gameClass':x['game'],'address':x['address'],
           'listen':False,'mode':'Standard','country':'pl','official':True,'test':False,'password':x['password'],'players':x['players'],'maxPlayers':x['maxPlayers'],
           'status':'online','publicPorts':x['public']} for x in RELAY.server_list()]
    return self._json(200,{'servers':live+ACCOUNTS.servers(),'online':ACCOUNTS.online()})
   if method=='POST' and path=='/api/tracker':
    key=self.headers.get('X-Tracker-Key','')
    if not TRACKER_KEY or not hmac.compare_digest(key,TRACKER_KEY):return self._json(403,{'error':'forbidden'})
    try:return self._json(200,TRACKER.ingest(self._body()))
    except TrackerError as e:return self._json(e.status,{'error':str(e)})
   if method=='GET' and path.startswith('/api/stats/'):return self._json(*STATS.handle(path,urllib.parse.urlsplit(self.path).query,t))
   if method=='GET' and path.startswith('/api/profile/'):return self._json(200,ACCOUNTS.profile(path.rsplit('/',1)[1]))
   if method!='POST':raise AccountError(404,'Nieznany adres API')
   b=self._body()
   if path=='/api/register':return self._json(200,{'ok':True},cookie=ACCOUNTS.register(b.get('username'),b.get('password'),b.get('email',''),b.get('country') or None))
   if path=='/api/oauth/complete':
    token=ACCOUNTS.complete_oauth(self._cookie('aa_pending'),b.get('username'),b.get('country'))
    return self._send(200,json.dumps({'ok':True}),'application/json; charset=utf-8',[cookie_header(COOKIE,token,30*86400),cookie_header('aa_pending','',0,'Lax')])
   if path=='/api/login':return self._json(200,{'ok':True},cookie=ACCOUNTS.login(b.get('username'),b.get('password')))
   if path=='/api/game-ticket':return self._json(200,{'ticket':ACCOUNTS.game_ticket(t)})
   if path=='/api/logout':ACCOUNTS.logout(t);return self._json(200,{'ok':True},cookie='')
   if path=='/api/settings':return self._json(200,{'settings':ACCOUNTS.update_settings(t,b)})
   if path=='/api/rename':ACCOUNTS.rename(t,b.get('username'));return self._json(200,{'ok':True})
   if path=='/api/chat':
    try:u=ACCOUNTS.user(t);return self._json(200,CHAT.post({**u,'vip':ACCOUNTS.is_vip(u)},b.get('text')))
    except ChatError as e:return self._json(e.status,{'error':str(e)})
   if path=='/api/report':
    u=ACCOUNTS.user(t);target=ACCOUNTS.data['users'].get(ACCOUNTS._key(str(b.get('player',''))))
    try:return self._json(200,REPORTS.submit(u,target,b.get('category'),b.get('kind'),b.get('details','')))
    except ReportError as e:return self._json(e.status,{'error':str(e)})
   if path=='/api/country':return self._json(200,{'country':ACCOUNTS.set_country(t,b.get('country'))})
   if path=='/api/password':ACCOUNTS.change_password(t,b.get('current'),b.get('password'));return self._json(200,{'ok':True})
   if path=='/api/avatar':ACCOUNTS.set_avatar(t,b.get('avatar'));return self._json(200,{'ok':True})
   if path=='/api/friends/add':ACCOUNTS.add_friend(t,b.get('username'));return self._json(200,{'ok':True})
   if path=='/api/friends/remove':ACCOUNTS.remove_friend(t,b.get('username'));return self._json(200,{'ok':True})
   if path=='/api/presence':ACCOUNTS.heartbeat(t,b.get('where'));return self._json(200,{'online':ACCOUNTS.online()})
   raise AccountError(404,'Nieznany adres API')
  except AccountError as e:return self._json(e.status,{'error':str(e)})
  except (ValueError,TypeError) as e:return self._json(400,{'error':'Nieprawidłowe dane: '+str(e)})
 def end_headers_plain(self):super().end_headers()
 def send_head(self):
  # Byte ranges (206) for static files: browsers need them to seek in video and audio.
  rng=self.headers.get('Range','')
  m=re.fullmatch(r'bytes=(\d*)-(\d*)',rng.strip()) if rng else None
  path=self.translate_path(self.path)
  if not m or os.path.isdir(path) or not os.path.isfile(path):return super().send_head()
  size=os.path.getsize(path);a,b=m.group(1),m.group(2)
  start=int(a) if a else max(0,size-int(b or 0));end=int(b) if a and b else size-1;end=min(end,size-1)
  if start>end or start>=size:self.send_response(416);self.send_header('Content-Range',f'bytes */{size}');self.end_headers();return None
  f=open(path,'rb');f.seek(start);self.send_response(206);self.send_header('Content-Type',self.guess_type(path));self.send_header('Accept-Ranges','bytes')
  self.send_header('Content-Range',f'bytes {start}-{end}/{size}');self.send_header('Content-Length',str(end-start+1));self.end_headers()
  import io;data=f.read(end-start+1);f.close();return io.BytesIO(data)
 def do_GET(self):
  # Game traffic: the browser's UDP datagrams travel over this WebSocket (see udp_relay.py).
  if self.path.split('?')[0]=='/net':self.close_connection=True;return RELAY.serve(self)
  if self.path=='/api/net/status':return self._json(200,RELAY.status())
  if self.path.startswith('/api/'):return self._api('GET')
  # Account data never leaves through the static file handler.
  if 'aa-accounts' in self.path or 'oauth.json' in self.path:return self.send_error(404)
  super().do_GET()
 def do_POST(self):
  if self.path.startswith('/api/'):return self._api('POST')
  if self.path!='/__test-result':self.send_error(404);return
  try:
   length=int(self.headers.get('Content-Length','0'))
   if not 0<length<=1048576:raise ValueError('Invalid report size')
   result=json.loads(self.rfile.read(length))
   run_id=result.get('runId','')
   if not re.fullmatch(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}',run_id):raise ValueError('Invalid run ID')
   if result.get('status') not in ['RUNNING','PARTIAL','FAIL','PASS']:raise ValueError('Invalid status')
   destination=ROOT.parents[1]/'outputs'/('browser-init-'+run_id+'.json')
   destination.write_text(json.dumps(result,indent=2)+'\n')
  except (ValueError,TypeError,AttributeError) as error:self.send_error(400,str(error));return
  self.send_response(204);self.end_headers()
 def end_headers(self):
  self.send_header('Cross-Origin-Opener-Policy','same-origin')
  self.send_header('Cross-Origin-Embedder-Policy','require-corp')
  self.send_header('Cache-Control','no-store')
  super().end_headers()
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8766)
 # Cross-play: dedicated servers' ports open as real UDP sockets for the native PC client (host and port offset).
 parser.add_argument('--udp-host',default=os.environ.get('AAC_UDP_HOST','0.0.0.0'));parser.add_argument('--udp-offset',type=int,default=int(os.environ.get('AAC_UDP_OFFSET','0')))
 args=parser.parse_args();RELAY.public_host=args.udp_host;RELAY.port_offset=args.udp_offset
 print(f'http://127.0.0.1:{args.port}/launcher.html',flush=True)
 ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
