"""Backend logs (docs/LOGGING.md): with AAC_LOG_DIR the backend writes backend/app.log, request.log and security.log in
the shared format (aaolog.py): one request line per API call with request id, session id (X-AAO-Session), account and
duration; sign-in results, limits and refusals in the security log; no password, session cookie or full e-mail address
in any file."""
import glob,json,os,socket,subprocess,sys,tempfile,time,urllib.request,urllib.error
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
def free():
 s=socket.socket();s.bind(('127.0.0.1',0));p=s.getsockname()[1];s.close();return p
data=tempfile.mkdtemp();logs=tempfile.mkdtemp();port=free()
srv=subprocess.Popen([sys.executable,os.path.join(HERE,'serve-isolated.py'),'--port',str(port)],cwd=HERE,env={**os.environ,'AAC_DATA_DIR':data,'AAC_LOG_DIR':logs,'AAC_LOG_LEVEL':'INFO','AAC_OWNER':'','AAC_GIF_KEY':''},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
for _ in range(100):
 try:socket.create_connection(('127.0.0.1',port),timeout=.2).close();break
 except OSError:time.sleep(.1)
def call(method,path,body=None,headers=None):
 h={'Content-Type':'application/json',**(headers or {})}
 req=urllib.request.Request(f'http://127.0.0.1:{port}{path}',data=json.dumps(body).encode() if body is not None else None,headers=h,method=method)
 try:r=urllib.request.urlopen(req);return r.status,r.headers,r.read()
 except urllib.error.HTTPError as e:return e.code,e.headers,e.read()
 except ConnectionResetError:return 403,None,b''  # Windows: a refusal sent before the body was read resets the socket; the log line is checked below
def rows(name):
 p=os.path.join(logs,'backend',name+'.log')
 return [json.loads(x) for x in open(p,encoding='utf-8')] if os.path.exists(p) else []
SESSION='sess-test_12345678';PASSWORD='haslo-Tajne-1234'
try:
 assert call('POST','/api/register',{'username':'LogOne','password':PASSWORD,'terms':'2026-11-07','country':'pl','email':'logone@example.com'})[0]==200
 assert call('POST','/api/login',{'username':'LogOne','password':'wrong-'+PASSWORD})[0]==401
 s,h,_=call('POST','/api/login',{'username':'LogOne','password':PASSWORD,'source':'desktop'},{'X-AAO-Session':SESSION});assert s==200
 cookie=h['Set-Cookie'].split(';')[0];token=cookie.split('=',1)[1]
 assert call('GET','/api/chat?since=0&token=abc',headers={'Cookie':cookie,'X-AAO-Session':SESSION})[0]==200
 assert call('GET','/api/net/status',headers={'X-AAO-Session':'bad id!'})[0]==200
 assert call('POST','/api/settings',{},{'Origin':'https://evil.example'})[0]==403
 assert call('GET','/launcher.html')[0]==200 and call('GET','/no-such-file.php')[0]==404
 nginx={'X-Real-IP':'198.51.100.7','Host':'play.aao285.gg','Origin':'https://play.aao285.gg'}
 for i in range(5):assert call('POST','/api/login',{'username':'LogOne','password':'nope'},nginx)[0]==401
 assert call('POST','/api/login',{'username':'LogOne','password':PASSWORD},nginx)[0]==429
 time.sleep(.3)
 app=rows('app');req=rows('request');sec=rows('security')
 # every line: the shared format
 for r in app+req+sec:
  assert r['service']=='backend' and r['platform'] in ('server','browser') and r['level'] in ('DEBUG','INFO','WARN','ERROR','FATAL') and r['timestamp'].endswith('Z') and r['event'],r
 assert app and app[0]['event']=='server.start' and app[0]['data']['port']==port,app[:1]
 # request log: API calls with id, duration, status; session and account when known; files only when they fail
 by=lambda route,status=None:[r for r in req if r['data']['route']==route and (status is None or r['data']['status']==status)]
 assert all(r['event']=='http.request' and len(r['request_id'])>=8 and r['data']['ms']>=0 and r['data']['ip'] for r in req)
 assert len({r['request_id'] for r in req})==len(req)
 chat=by('/api/chat')[0]
 assert chat['session_id']==SESSION and chat['account_id'] and chat['data']['user']=='LogOne' and chat['data']['query']=='since=0&token=***',chat
 assert 'session_id' not in by('/api/net/status')[0]  # an ID that is not an ID is dropped
 assert by('/no-such-file.php',404) and not by('/launcher.html') and by('/api/settings',403)
 assert by('/api/login',200)[0]['session_id']==SESSION
 # security log
 ev=lambda name:[r for r in sec if r['event']==name]
 assert ev('auth.register')[0]['data']['username']=='LogOne'
 ok=ev('auth.login')[0];assert ok['level']=='INFO' and ok['session_id']==SESSION and ok['account_id']==chat['account_id'] and ok['data']['source']=='desktop',ok
 bad=ev('auth.login_failed');assert len(bad)==6 and all(r['level']=='WARN' and r['data']['username']=='LogOne' for r in bad) and bad[-1]['data']['ip']=='198.51.100.7'
 lim=ev('auth.rate_limited');assert len(lim)==1 and lim[0]['data']['status']==429
 f=ev('http.forbidden');assert len(f)==1 and f[0]['data']['route']=='/api/settings'
 # privacy: nothing secret in any file
 text=''.join(open(p,encoding='utf-8').read() for p in glob.glob(os.path.join(logs,'**','*.log'),recursive=True))
 for secret in (PASSWORD,'nope"',token,'logone@example.com','token=abc'):assert secret not in text,secret
finally:srv.terminate();srv.wait()
print('test-logging-backend.py: PASS')
