"""Local-only development server with isolation required by worker waits, plus the launcher account API."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from http.cookies import SimpleCookie
from pathlib import Path
import argparse,json,re
from accounts import Accounts,AccountError
ROOT=Path(__file__).resolve().parent
ACCOUNTS=Accounts(ROOT.parents[1]/'outputs'/'aa-accounts.json')
COOKIE='aa_session'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def _token(self):
  c=SimpleCookie(self.headers.get('Cookie',''));return c[COOKIE].value if COOKIE in c else None
 def _json(self,status,body,cookie=None):
  data=json.dumps(body).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)))
  if cookie is not None:self.send_header('Set-Cookie',f'{COOKIE}={cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age={30*86400 if cookie else 0}')
  self.end_headers();self.wfile.write(data)
 def _body(self):
  length=int(self.headers.get('Content-Length','0'))
  if not 0<=length<=1048576:raise AccountError(413,'Za duże żądanie')
  return json.loads(self.rfile.read(length) or b'{}')
 def _api(self,method):
  path=self.path.split('?')[0];t=self._token()
  try:
   if method=='GET' and path=='/api/me':u=ACCOUNTS.user(t);return self._json(200,{**ACCOUNTS.public(u),'email':u['email'],'settings':u['settings']})
   if method=='GET' and path=='/api/servers':return self._json(200,{'servers':ACCOUNTS.servers(),'online':ACCOUNTS.online()})
   if method=='GET' and path.startswith('/api/profile/'):return self._json(200,ACCOUNTS.profile(path.rsplit('/',1)[1]))
   if method!='POST':raise AccountError(404,'Nieznany adres API')
   b=self._body()
   if path=='/api/register':return self._json(200,{'ok':True},cookie=ACCOUNTS.register(b.get('username'),b.get('password'),b.get('email','')))
   if path=='/api/login':return self._json(200,{'ok':True},cookie=ACCOUNTS.login(b.get('username'),b.get('password')))
   if path=='/api/game-ticket':return self._json(200,{'ticket':ACCOUNTS.game_ticket(t)})
   if path=='/api/logout':ACCOUNTS.logout(t);return self._json(200,{'ok':True},cookie='')
   if path=='/api/settings':return self._json(200,{'settings':ACCOUNTS.update_settings(t,b)})
   if path=='/api/avatar':ACCOUNTS.set_avatar(t,b.get('avatar'));return self._json(200,{'ok':True})
   if path=='/api/friends/add':ACCOUNTS.add_friend(t,b.get('username'));return self._json(200,{'ok':True})
   if path=='/api/friends/remove':ACCOUNTS.remove_friend(t,b.get('username'));return self._json(200,{'ok':True})
   if path=='/api/presence':ACCOUNTS.heartbeat(t,b.get('where'));return self._json(200,{'online':ACCOUNTS.online()})
   raise AccountError(404,'Nieznany adres API')
  except AccountError as e:return self._json(e.status,{'error':str(e)})
  except (ValueError,TypeError) as e:return self._json(400,{'error':'Nieprawidłowe dane: '+str(e)})
 def do_GET(self):
  if self.path.startswith('/api/'):return self._api('GET')
  # Account data never leaves through the static file handler.
  if 'aa-accounts' in self.path:return self.send_error(404)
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
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8766);args=parser.parse_args()
 print(f'http://127.0.0.1:{args.port}/launcher.html',flush=True)
 ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
