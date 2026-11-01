"""OAuth module: no network. Disabled without keys, Google URL with PKCE and the exact redirect URI, state is single-use and must match the cookie."""
import json,os,sys,tempfile,urllib.parse;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from oauth import OAuth,OAuthError
for k in list(os.environ):
 if k.startswith('AAC_'):del os.environ[k]
d=tempfile.mkdtemp();cfg=os.path.join(d,'o.json');o=OAuth(cfg);assert o.enabled()=={'google':False,'discord':False}
try:o.start('google','x');raise SystemExit('unconfigured start')
except OAuthError as e:assert str(e)=='not_configured'
json.dump({'google':{'clientId':'cid','clientSecret':'sec'},'discord':{'clientId':'did','clientSecret':'dsec'}},open(cfg,'w'))
url,state=o.start('google','127.0.0.1:8767');q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(url).query))
assert url.startswith('https://accounts.google.com/') and q['redirect_uri']=='http://127.0.0.1:8767/api/oauth/google/callback' and q['state']==state and q['code_challenge_method']=='S256'
url,ds=o.start('discord','127.0.0.1:8767');assert url.startswith('https://discord.com/oauth2/authorize') and 'identify+email' in url
try:o.finish('google','127.0.0.1:8767',{'state':state,'code':'c'},'other');raise SystemExit('state mismatch accepted')
except OAuthError as e:assert str(e)=='state'
try:o.finish('google','127.0.0.1:8767',{'state':state,'code':'c'},state);raise SystemExit('state reused')
except OAuthError as e:assert str(e)=='state'
try:o.finish('google','127.0.0.1:8767',{'state':ds,'code':'c'},ds);raise SystemExit('discord state used for google')
except OAuthError as e:assert str(e)=='state'
try:o.finish('discord','h',{'error':'access_denied'},None);raise SystemExit('cancel not reported')
except OAuthError as e:assert str(e)=='cancelled'
print('PASS oauth: disabled without keys, Google (PKCE) and Discord URLs with exact redirect URI, state single-use, bound to provider and cookie')
