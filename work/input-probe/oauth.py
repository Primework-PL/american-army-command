"""Sign-in with Google and Discord for the launcher (OAuth 2.0 authorization code flow, standard library only).

Client IDs and secrets come from outputs/oauth.json (git-ignored) or environment variables:
  {"baseUrl": "http://127.0.0.1:8767",
   "google":  {"clientId": "...", "clientSecret": "..."},
   "discord": {"clientId": "...", "clientSecret": "..."}}
  AAC_BASE_URL, AAC_GOOGLE_CLIENT_ID, AAC_GOOGLE_CLIENT_SECRET, AAC_DISCORD_CLIENT_ID, AAC_DISCORD_CLIENT_SECRET
Redirect URI to register with each provider: <baseUrl>/api/oauth/<provider>/callback
The provider only proves who the person is (stable account id). We never receive or store their password."""
import base64,hashlib,json,os,secrets,threading,time,urllib.parse,urllib.request
PROVIDERS={
 'google':{'auth':'https://accounts.google.com/o/oauth2/v2/auth','token':'https://oauth2.googleapis.com/token',
  'user':'https://openidconnect.googleapis.com/v1/userinfo','scope':'openid email profile','extra':{'prompt':'select_account'},'pkce':True},
 'discord':{'auth':'https://discord.com/oauth2/authorize','token':'https://discord.com/api/oauth2/token',
  'user':'https://discord.com/api/users/@me','scope':'identify email','extra':{'prompt':'consent'},'pkce':False}}
STATE_SECONDS=600
class OAuthError(Exception):pass
class OAuth:
 def __init__(self,config_path):
  self.config_path=config_path;self.states={};self.lock=threading.Lock()
 def config(self):
  c={}
  if os.path.exists(self.config_path):
   with open(self.config_path) as f:c=json.load(f)
  for p in PROVIDERS:
   e=c.setdefault(p,{});e.setdefault('clientId',os.environ.get(f'AAC_{p.upper()}_CLIENT_ID',''));e.setdefault('clientSecret',os.environ.get(f'AAC_{p.upper()}_CLIENT_SECRET',''))
  c.setdefault('baseUrl',os.environ.get('AAC_BASE_URL',''));return c
 def enabled(self):
  c=self.config();return {p:bool(c[p]['clientId'] and c[p]['clientSecret']) for p in PROVIDERS}
 def redirect_uri(self,provider,host):
  base=self.config()['baseUrl'] or 'http://'+host;return base.rstrip('/')+f'/api/oauth/{provider}/callback'
 def start(self,provider,host):
  """Returns (url to send the browser to, state for the short-lived state cookie)."""
  if provider not in PROVIDERS or not self.enabled()[provider]:raise OAuthError('not_configured')
  P=PROVIDERS[provider];c=self.config()[provider];state=secrets.token_urlsafe(24);verifier=secrets.token_urlsafe(48)
  with self.lock:
   now=time.time();self.states={s:x for s,x in self.states.items() if x['expires']>now}
   self.states[state]={'provider':provider,'verifier':verifier,'expires':now+STATE_SECONDS}
  q={'client_id':c['clientId'],'redirect_uri':self.redirect_uri(provider,host),'response_type':'code','scope':P['scope'],'state':state,**P['extra']}
  if P['pkce']:q.update(code_challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode(),code_challenge_method='S256')
  return P['auth']+'?'+urllib.parse.urlencode(q),state
 def finish(self,provider,host,query,cookie_state):
  """Checks state (CSRF) and exchanges the code. Returns (subject, email, suggested name)."""
  if query.get('error'):raise OAuthError('cancelled')
  state=query.get('state','')
  with self.lock:x=self.states.pop(state,None)
  if not x or x['provider']!=provider or x['expires']<time.time() or not cookie_state or not secrets.compare_digest(state,cookie_state):raise OAuthError('state')
  P=PROVIDERS[provider];c=self.config()[provider]
  form={'client_id':c['clientId'],'client_secret':c['clientSecret'],'grant_type':'authorization_code','code':query.get('code',''),'redirect_uri':self.redirect_uri(provider,host)}
  if P['pkce']:form['code_verifier']=x['verifier']
  tok=self._json(urllib.request.Request(P['token'],data=urllib.parse.urlencode(form).encode(),headers={'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json','User-Agent':'AACLauncher/1.0'}))
  if not tok.get('access_token'):raise OAuthError('token')
  info=self._json(urllib.request.Request(P['user'],headers={'Authorization':'Bearer '+tok['access_token'],'User-Agent':'AACLauncher/1.0'}))
  if provider=='google':
   if not info.get('sub'):raise OAuthError('profile')
   return info['sub'],(info.get('email') if info.get('email_verified') else ''),info.get('given_name') or info.get('name') or ''
  if not info.get('id'):raise OAuthError('profile')
  return info['id'],(info.get('email') if info.get('verified') else ''),info.get('global_name') or info.get('username') or ''
 @staticmethod
 def _json(req):
  try:
   with urllib.request.urlopen(req,timeout=20) as r:return json.loads(r.read())
  except Exception as e:raise OAuthError('provider') from e
