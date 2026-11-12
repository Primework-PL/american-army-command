"""Country must follow the authenticated connection, not a spoofable display name."""
import importlib.util,json,os,tempfile,threading,urllib.request,urllib.error
from pathlib import Path
HERE=Path(__file__).resolve().parent
os.environ.update(AAC_DATA_DIR=tempfile.mkdtemp(),AAC_OWNER='',AAC_GIF_KEY='',AAC_TRACKER_KEY='identity-test-key')
os.environ.setdefault('AAC_LOG_LEVEL','FATAL')  # the backend's request log lines (aaolog.py) would fill the test output
spec=importlib.util.spec_from_file_location('serve_isolated',HERE/'serve-isolated.py')
srv=importlib.util.module_from_spec(spec);spec.loader.exec_module(srv)
srv.Handler.log_message=lambda *a:None
srv.ACCOUNTS.register('SocketPlayer','haslo1234',country='pl')
srv.ACCOUNTS.register('DisplayPlayer','haslo1234',country='de')
srv.RELAY.owner_of=lambda addr:'SocketPlayer'
srv.RELAY.is_native=lambda addr:False
httpd=srv.ThreadingHTTPServer(('127.0.0.1',0),srv.Handler)
thread=threading.Thread(target=httpd.serve_forever,daemon=True);thread.start()
def get(key='identity-test-key'):
 req=urllib.request.Request(f'http://127.0.0.1:{httpd.server_port}/api/game/identity?address=10.88.0.1&name=DisplayPlayer',headers={'X-Tracker-Key':key})
 try:
  with urllib.request.urlopen(req) as r:return r.status,json.load(r)
 except urllib.error.HTTPError as e:return e.code,json.load(e)
try:
 assert get('wrong')[0]==403
 status,body=get();assert status==200 and body['account']=='SocketPlayer' and body['country']=='PL',body
 # log correlation (docs/LOGGING.md): the game server learns the account's newest launcher session (X-AAO-Session)
 assert body['session'] is None and body['accountId'],body
 token=srv.ACCOUNTS.login('SocketPlayer','haslo1234')
 def api(session):urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{httpd.server_port}/api/net/status',headers={'Cookie':'aa_session='+token,'X-AAO-Session':session})).read()
 api('sess-first_12345678');api('not an id');assert get()[1]['session']=='sess-first_12345678'
 api('sess-second_1234567');assert get()[1]['session']=='sess-second_1234567'
 srv.LAST_SESSION['SocketPlayer']=('sess-second_1234567',0);assert get()[1]['session'] is None  # a stale session is not handed out
 for invalid in (None,'',123,'pl\n','pol','🇵🇱'):
  srv.ACCOUNTS.find('SocketPlayer')['country']=invalid
  assert get()[1]['country'] is None,invalid
 srv.RELAY.owner_of=lambda addr:None
 assert get()[1]['country'] is None  # Never fall back to DisplayPlayer's DE.
 srv.RELAY.is_native=lambda addr:True
 srv.RELAY.native_peer_ip=lambda addr:'198.51.100.2'
 srv.PAC.recent_account=lambda peer,name:srv.ACCOUNTS.find('DisplayPlayer')
 srv.PAC.gate=lambda peer:None
 srv.PAC.last_beat=lambda u,peer:0
 srv.PAC.hb_capable=lambda u:True
 body=get()[1];assert body['country']=='DE' and body['viaApp'],body
 srv.PAC.recent_account=lambda peer,name:None
 assert get()[1]['country'] is None
 print('PASS game identity: authenticated browser/native country, missing/invalid country hidden, key required, no nickname fallback')
finally:
 httpd.shutdown();httpd.server_close();thread.join()
