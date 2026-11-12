"""Sign-in code for the AAO285 Classic launcher (accounts.py new_login_code / redeem_login_code, serve-isolated.py
/api/login-code/new and /redeem): issue, redeem once, second redeem fails, expiry, wrong-code backoff per address,
banned account and banned network refused, a new code replaces the old one, the native client's request shape (no
Origin, JSON) passes the cross-site check while a foreign Origin does not, PAC record "<source>-code"."""
import importlib.util,json,os,socket,sys,tempfile,threading,time,urllib.request,urllib.error
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from accounts import Accounts,AccountError,LOGIN_CODE_ALPHABET,LOGIN_CODE_TTL
# --- accounts level
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'))
tok=a.register('Code_Test','haslo1234');t0=1_900_000_000
code,exp=a.new_login_code(tok,now=t0)
assert len(code)==8 and set(code)<=set(LOGIN_CODE_ALPHABET) and not set(code)&set('0O1I') and exp==t0+LOGIN_CODE_TTL,code
assert 'Code_Test'==a.user(a.redeem_login_code(code.lower()[:4]+'-'+code[4:],now=t0+5))['username']  # case and dash ignored
try:a.redeem_login_code(code,now=t0+6);raise SystemExit('code used twice')
except AccountError as e:assert e.status==401
code,_=a.new_login_code(tok,now=t0)
try:a.redeem_login_code(code,now=t0+LOGIN_CODE_TTL);raise SystemExit('expired code accepted')
except AccountError as e:assert e.status==401
old,_=a.new_login_code(tok,now=t0);new,_=a.new_login_code(tok,now=t0+1)
try:a.redeem_login_code(old,now=t0+2);raise SystemExit('regenerating must invalidate the old code')
except AccountError as e:assert e.status==401
assert a.user(a.redeem_login_code(new,now=t0+2))['username']=='Code_Test'
code,_=a.new_login_code(tok);a.ban('Code_Test',None,'test','staff')
try:a.redeem_login_code(code);raise SystemExit('banned account signed in with a code')
except AccountError as e:assert e.status==403,e.status
assert 'loginCodes' in json.load(open(os.path.join(d,'a.json'))) and code not in open(os.path.join(d,'a.json')).read()  # hash only
# --- HTTP, the real handler in this process (AAC_DATA_DIR throwaway)
os.environ.update(AAC_DATA_DIR=tempfile.mkdtemp(),AAC_OWNER='',AAC_GIF_KEY='')
os.environ.setdefault('AAC_LOG_LEVEL','FATAL')  # the backend's request log lines (aaolog.py) would fill the test output
spec=importlib.util.spec_from_file_location('serve_isolated',os.path.join(HERE,'serve-isolated.py'));srv=importlib.util.module_from_spec(spec);spec.loader.exec_module(srv)
srv.Handler.log_message=lambda *a:None
httpd=srv.ThreadingHTTPServer(('127.0.0.1',0),srv.Handler);port=httpd.server_address[1];threading.Thread(target=httpd.serve_forever,daemon=True).start()
def post(path,body,headers=None,cookie=None):
 h={'Content-Type':'application/json',**(headers or {})}
 if cookie:h['Cookie']=cookie
 req=urllib.request.Request(f'http://127.0.0.1:{port}/api/{path}',data=json.dumps(body).encode(),headers=h)
 try:r=urllib.request.urlopen(req);return r.status,r.headers,json.loads(r.read() or b'{}')
 except urllib.error.HTTPError as e:return e.code,e.headers,json.loads(e.read() or b'{}')
def get(path,cookie):
 req=urllib.request.Request(f'http://127.0.0.1:{port}/api/{path}',headers={'Cookie':cookie})
 try:r=urllib.request.urlopen(req);return r.status,json.loads(r.read())
 except urllib.error.HTTPError as e:return e.code,json.loads(e.read() or b'{}')
cookie=lambda h:h['Set-Cookie'].split(';')[0]
try:
 web={'Host':'play.aao285.gg','Origin':'https://play.aao285.gg','X-Forwarded-Proto':'https'}
 xp={'Host':'play.aao285.gg','X-Real-IP':'198.51.100.20','X-Forwarded-Proto':'https','User-Agent':'AAO285-XP/0.1.0'}  # native: no Origin
 s,h,_=post('register',{'username':'Gmail_Guy','password':'haslo1234','terms':'2026-11-07','country':'pl','email':'gmail.guy@example.com'},web);assert s==200;me=cookie(h)
 assert post('login-code/new',{})[0]==401  # signed in only
 assert post('login-code/new',{},{**web,'Origin':'https://evil.example'},me)[0]==403  # the cross-site check stays
 s,_,b=post('login-code/new',{},web,me);assert s==200 and len(b['code'])==8 and 590<=b['ttl']<=600,b
 assert post('login-code/redeem',{'code':b['code']},{**xp,'Origin':'https://evil.example'})[0]==403
 hw='ab'*32;s,h,r=post('login-code/redeem',{'code':b['code'],'source':'xp','hwid':hw,'macs':['00:11:22:33:44:55']},xp);assert s==200 and r=={'ok':True},(s,r)
 sess=cookie(h);assert sess.startswith('aa_session=') and 'Max-Age=%d'%(30*86400) in h['Set-Cookie'] and '; Secure' in h['Set-Cookie'] and 'HttpOnly' in h['Set-Cookie']
 assert get('me',sess)==(200,get('me',me)[1]) and get('me',sess)[1]['username']=='Gmail_Guy'
 rec=[x for x in srv.PAC.data['logins'] if x['src']=='xp-code'][-1];assert rec['src']=='xp-code' and rec['ip']=='198.51.100.20' and rec['hw']==srv.PAC._hw(hw) and rec['mac']==[srv.PAC._mh('00:11:22:33:44:55')],rec
 assert srv.PAC.recent_account('198.51.100.20')['username']=='Gmail_Guy'  # a code sign-in still counts as the XP app
 assert post('login-code/redeem',{'code':b['code'],'source':'xp'},xp)[0]==401  # one use
 # regenerate: the first code stops working
 c1=post('login-code/new',{},web,me)[2]['code'];c2=post('login-code/new',{},web,me)[2]['code']
 assert post('login-code/redeem',{'code':c1},{**xp,'X-Real-IP':'198.51.100.21'})[0]==401
 assert post('login-code/redeem',{'code':c2},{**xp,'X-Real-IP':'198.51.100.21'})[0]==200
 # wrong codes from one address: 5 free (401 incl. the one above), then backoff with Retry-After; other addresses unaffected
 bad={**xp,'X-Real-IP':'203.0.113.5'};c3=post('login-code/new',{},web,me)[2]['code']
 for i in range(5):assert post('login-code/redeem',{'code':'AAAAAAAA'},bad)[0]==401
 s,h,r=post('login-code/redeem',{'code':c3},bad);assert s==429 and int(h['Retry-After'])>=1 and r['retryAfter']>=1,(s,r)
 assert post('login-code/redeem',{'code':c3},{**xp,'X-Real-IP':'203.0.113.6'})[0]==200
 # expiry over HTTP: the stored code is past its time
 c4=post('login-code/new',{},web,me)[2]['code'];uid=srv.ACCOUNTS.find('Gmail_Guy')['id'];srv.ACCOUNTS.data['loginCodes'][uid]['expires']=int(time.time())-1
 assert post('login-code/redeem',{'code':c4},{**xp,'X-Real-IP':'198.51.100.22'})[0]==401
 # PAC net ban on the address: refused before the code is looked at (the code stays usable from elsewhere)
 c5=post('login-code/new',{},web,me)[2]['code']
 srv.PAC.data['netbans'].append({'id':'t1','kind':'ip','value':'192.0.2.66','player':'x','type':'ban','reason':'test','by':'t','at':int(time.time()),'until':None})
 s,_,r=post('login-code/redeem',{'code':c5},{**xp,'X-Real-IP':'192.0.2.66'});assert s==403 and 'PAC' in r['error'],(s,r)
 s,_,r=post('login-code/redeem',{'code':c5,'hwid':'cd'*32},{**xp,'X-Real-IP':'192.0.2.67'});assert s==200,(s,r)
 # banned account: the code is refused with the ban reason
 c6=post('login-code/new',{},web,me)[2]['code'];srv.ACCOUNTS.ban('Gmail_Guy',None,'test ban','staff')
 s,_,r=post('login-code/redeem',{'code':c6},{**xp,'X-Real-IP':'198.51.100.23'});assert s==403 and 'banned' in r['error'],(s,r)
finally:httpd.shutdown()
print('PASS login code: issue, one use, expiry, regenerate, backoff per address, banned account / network refused, native request shape, PAC "xp-code"')
