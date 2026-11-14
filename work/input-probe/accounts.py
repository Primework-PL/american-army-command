"""Account service for the browser launcher: our replacement for americasarmy.com accounts.

Stores players in a JSON file next to the evidence outputs. Passwords use PBKDF2-HMAC-SHA256 (600k iterations) with a per-user salt;
sessions are random tokens in an HttpOnly cookie. Presence heartbeats give the real online count."""
import hashlib,hmac,json,os,re,secrets,threading,time
from pathlib import Path
from settings_policy import compat_files
from datastore import Store
# Player name rules. The original 2.8.5 login page asks for at least 4 characters (AGP_Interface.int InvalidWarning);
# the owner set the maximum to 19. Clan-tag characters (=PL=, [SF], {SF}, -=Viper=-, Sarge^) are allowed, spaces are not.
NAME_MIN,NAME_MAX=4,19
USERNAME=re.compile(r'^[A-Za-z0-9_.\-=\[\]{}()|^~!*+]{%d,%d}$'%(NAME_MIN,NAME_MAX))
NAME_RULE='Nazwa gracza: %d-%d znaków, litery, cyfry i znaki klanowe _ . - = [ ] { } ( ) | ^ ~ ! * +, bez spacji'%(NAME_MIN,NAME_MAX)
COUNTRY=re.compile(r'^[a-z]{2}$')
PENDING_SECONDS=1800
# A player may change his name once per 24 hours (owner's rule); the admin console renames without this limit.
RENAME_COOLDOWN=86400
SESSION_DAYS=30
PRESENCE_SECONDS=60
MAX_INI=256*1024
MAX_AVATAR=200*1024
MAX_BANNER=400*1024
MAX_GIF_FAVS=60   # chat GIF / sticker favourites per account (owner, 8 Nov 2026)   # profile banner, 1200 x 300 JPEG from the launcher (owner, 7 Nov 2026)
DEFAULT_SETTINGS={'language':'en','resolution':'auto','displayMode':'auto','fpsLimit':'auto','textureQuality':'high','ini':{}}
# Launcher settings (design settings tabs, README section 6): allowed values per key.
SETTING_CHOICES={'menuSkin':{'original','dark'},'language':{'en','en-GB','pl','de','nl','cs','hr','es','fr'},'displayMode':{'auto','window','fullscreen','borderless'},'refreshRate':{'auto','ini','orig','game','60','75','85','90','100','120','144','165','240','360'},'nativeFps':{'auto','ini','orig','game','60','75','90','100','120','144','165','200','240','250','280','300','360'},'fpsLimit':{'auto','30','60','90','120','144'},
 'textureQuality':{'high','medium','low','custom'},'speakerLayout':{'stereo','hrtf','quad','surround51'},'soundSystem':{'classic','new'},'soundOutput':{'headphones','speakers'},'sampleRate':{'auto','44100','48000'},
 'audioLatency':{'balanced','low'},'voiceMode':{'off','ptt','open'},'renderer':{'auto','webgpu','webgl'},'graphicsPreset':{'battery','balanced','quality'},'serverRefresh':{'1','2','5','manual'},'networkSpeed':{'standard','high'}}
SETTING_RANGES={'brightness':(0.5,1.5),'contrast':(0.5,1.5),'gamma':(0.5,2.5),'masterVolume':(0,2),'effectsVolume':(0,1),'musicVolume':(0,1),'mouseSensitivity':(0.5,10),'renderScale':(0.5,1)}
SETTING_FLAGS={'muteInBackground','invertMouse','rawMouse','lockKeys','fpsBar','fpsOverlay','mailSocial','mailProgress','mailNews','mobileSetup'}
# Email (mail.py, docs/MAIL.md): one-use links and codes. Tokens are stored as SHA-256 only.
EMAIL_RE=re.compile(r'^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$')
TOKEN_TTL={'verify':86400,'reset':3600,'lock':7*86400}
CODE_TTL=600;CODE_TRIES=5
# Terms of Service + Privacy Policy version every account must accept (the agreement screen in the launcher, docs/TERMS.md).
# Bump the date when the texts change in a way that needs a new acceptance: everyone sees the screen again at sign-in.
TERMS_VERSION='2026-11-07'
LOGIN_CODE_ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';LOGIN_CODE_LEN=8;LOGIN_CODE_TTL=600
LOGIN_CODE_BAD='Invalid or expired sign-in code'
# Touch HUD layout (launcher/touch-controls.mjs): presets, per-control x/y/size/opacity/shown, look/aim/gyro options.
TOUCH_PRESETS={'two','three','claw'};TOUCH_CONTROL_RE=re.compile(r'^[A-Za-z]{2,12}$')
TOUCH_RANGES={'x':(0,1),'y':(0,1),'s':(0.5,1.8),'o':(0.15,1)};TOUCH_OPTS={'look':(0.2,3),'aim':(0.1,3),'gyroSens':(0.2,3)}
def clean_touch_layout(v):
 bad=AccountError(400,'Nieprawidłowy układ sterowania dotykowego')
 if v is None:return None
 if not isinstance(v,dict) or len(json.dumps(v))>8192 or v.get('preset') not in TOUCH_PRESETS or not isinstance(v.get('c'),dict) or len(v['c'])>40:raise bad
 num=lambda x,lo,hi:not isinstance(x,bool) and isinstance(x,(int,float)) and lo<=x<=hi
 c={}
 for cid,e in v['c'].items():
  if not TOUCH_CONTROL_RE.match(cid) or not isinstance(e,dict):raise bad
  out={}
  for f,(lo,hi) in TOUCH_RANGES.items():
   if f in e:
    if not num(e[f],lo,hi):raise bad
    out[f]=e[f]
  if 'h' in e:
   if not isinstance(e['h'],bool):raise bad
   out['h']=e['h']
  c[cid]=out
 o=v.get('opts') or {}
 if not isinstance(o,dict):raise bad
 opts={}
 for f,(lo,hi) in TOUCH_OPTS.items():
  if f in o:
   if not num(o[f],lo,hi):raise bad
   opts[f]=o[f]
 if 'gyro' in o:
  if o['gyro'] not in ('off','aim','always'):raise bad
  opts['gyro']=o['gyro']
 if 'haptics' in o:
  if not isinstance(o['haptics'],bool):raise bad
  opts['haptics']=o['haptics']
 return {'v':1,'preset':v['preset'],'c':c,'opts':opts}
class AccountError(Exception):
 def __init__(self,status,message,extra=None):super().__init__(message);self.status=status;self.extra=extra or {}
class Accounts:
 def __init__(self,path):
  self.path=Path(path);self.lock=threading.Lock();self.presence={}
  # Account events for the mail automations (mail_flows.py): on(name, user, info). Never lets a failure through.
  self.on=None
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(self.path,'accounts')
  self.data=self.store.load() or {'users':{},'sessions':{}}
  self.data.setdefault('users',{});self.data.setdefault('sessions',{})
  # tokens saved in clear before 5 Nov 2026 become their SHA-256 (the players' cookies keep working)
  hashed=re.compile(r'^[0-9a-f]{64}$');migrated=False
  for k in ('sessions','tickets','pending'):
   d=self.data.get(k)
   if isinstance(d,dict) and any(not hashed.match(t) for t in d):self.data[k]={(t if hashed.match(t) else self._tk(t)):x for t,x in d.items()};migrated=True
  # Stable account id (stats key, survives name changes), service number for the personnel jacket, name history.
  changed=False
  for u in sorted(self.data['users'].values(),key=lambda u:(u.get('created',0),u['username'].lower())):
   if not u.get('id'):u['id']=secrets.token_hex(8);changed=True
   if not u.get('serviceNo'):u['serviceNo']=self._next_service_no();changed=True
   if 'nameHistory' not in u:u['nameHistory']=[];changed=True
   # Saved ini files from before 4 Nov 2026 may name a renderer the AAO285 builds do not have (settings_policy.compat_files).
   # 4 Nov: the old defaults (1024x768 in a window) become automatic: the screen up to Full HD, full screen in the app
   st=u.get('settings') or {}
   if not st.get('autoRes') and st.get('resolution') in (None,'1024x768') and st.get('displayMode') in (None,'window'):
    st.update(resolution='auto',displayMode='auto',autoRes=1);u['settings']=st;changed=True
   # 5 Nov: a phone preset saved its low / medium texture level to the account and the PC game used it; once back to high
   if st.get('textureQuality') in ('low','medium') and not st.get('texFix'):st.update(textureQuality='high',texFix=1);u['settings']=st;changed=True
   ini=(u.get('settings') or {}).get('ini')
   if isinstance(ini,dict) and ini:
    fixes,fixed=compat_files(ini)
    if fixes:u['settings']['ini']=fixed;changed=True
  if (changed or migrated) and self.path.parent.exists():self._save()
 def _next_service_no(self):return 1+max([u.get('serviceNo') or 0 for u in self.data['users'].values()] or [0])
 def account_id(self,user):return user['id']
 def service_number(self,user):return user['serviceNo']
 def name_history(self,user):
  """Current name first, then earlier names with the dates they were used (README section 7)."""
  cur={'name':user['username'],'from':user.get('nameSince') or user['created'],'to':None,'current':True}
  return [cur]+[{**h,'current':False} for h in reversed(user.get('nameHistory',[]))]
 def set_country(self,token,country):
  """Profile settings: the player's country (ISO code, shown as a flag)."""
  user=self.user(token)
  if not isinstance(country,str) or not COUNTRY.match(country):raise AccountError(400,'Nieprawidłowy kraj')
  with self.lock:user['country']=country;self._save()
  return country
 def change_password(self,token,current,new):
  """Profile settings: change the password. Accounts made with Google/Discord have none yet and may set one."""
  user=self.user(token)
  if not isinstance(new,str) or len(new)<8:raise AccountError(400,'Hasło musi mieć co najmniej 8 znaków')
  # 5 wrong current passwords in 15 minutes: wait (each try is a slow hash; audit 4 Nov)
  now=time.time();fails=[x for x in getattr(self,'_pw_fails',{}).get(user['username'],[]) if x>now-900]
  if len(fails)>=5:raise AccountError(429,'Too many wrong passwords, try again in 15 minutes')
  if user.get('hash') and not hmac.compare_digest(user['hash'],self._hash(str(current or ''),user['salt'])):
   if not hasattr(self,'_pw_fails'):self._pw_fails={}
   self._pw_fails[user['username']]=fails+[now];raise AccountError(401,'Obecne hasło jest nieprawidłowe')
  salt=secrets.token_hex(16)
  with self.lock:
   user['salt']=salt;user['hash']=self._hash(new,salt);keep=self._tk(token);key=self._key(user['username'])
   self.data['sessions']={t:s for t,s in self.data['sessions'].items() if s['user']!=key or t==keep}
   self.data['tickets']={t:x for t,x in self.data.get('tickets',{}).items() if x['user']!=key};self._save()
  self._emit('password.changed',user)
 def next_rename_at(self,user,now=None):
  """When the player may pick a new name again (unix time), or None when he may do it now."""
  last=user.get('renamedAt')
  if not last:return None
  at=int(last)+RENAME_COOLDOWN;return at if at>(now or time.time()) else None
 def rename(self,token,new_name):
  """Change the player name; the old one goes to nameHistory with its dates. Stats stay on the account id."""
  return self._rename(self.user(token),new_name,limit=True)
 def _rename(self,user,new_name,limit=False):
  old=user['username']
  if new_name==old:return user
  if not isinstance(new_name,str) or not USERNAME.match(new_name):raise AccountError(400,NAME_RULE)
  if self._key(new_name)!=self._key(old) and self._key(new_name) in self.data['users']:raise AccountError(409,'Ta nazwa gracza jest już zajęta')
  if limit and (at:=self.next_rename_at(user)):
   left=at-int(time.time());h,m=left//3600,(left%3600+59)//60
   if m==60:h,m=h+1,0
   raise AccountError(429,f'Nazwę gracza można zmienić raz na 24 godziny. Spróbuj ponownie za {h} h {m} min',{'code':'rename_cooldown','nextRenameAt':at,'retryAfter':left})
  now=int(time.time())
  with self.lock:
   if self._key(new_name)!=self._key(old) and self._key(new_name) in self.data['users']:raise AccountError(409,'Ta nazwa gracza jest już zajęta')
   user['nameHistory'].append({'name':old,'from':user.get('nameSince') or user['created'],'to':now})
   user['username']=new_name;user['nameSince']=now
   if limit:user['renamedAt']=now
   self.data['users'].pop(self._key(old));self.data['users'][self._key(new_name)]=user
   for s in self.data['sessions'].values():
    if s['user']==self._key(old):s['user']=self._key(new_name)
   for t in self.data.get('tickets',{}).values():
    if t['user']==self._key(old):t['user']=self._key(new_name)
   for u in self.data['users'].values():
    u['friends']=[new_name if f.lower()==old.lower() else f for f in u.get('friends',[])]
    for r in u.get('friendRequests',[]):
     if r['from'].lower()==old.lower():r['from']=new_name
   if old in self.presence:self.presence[new_name]=self.presence.pop(old)
   self._save()
  self._emit('name.changed',user,{'old':old,'new':new_name,'by':'player' if limit else 'admin'})
  return user
 def _emit(self,name,user,info=None):
  if self.on:
   try:self.on(name,user,info or {})
   except Exception as e:print('account event failed',name,repr(e),flush=True)
 def _save(self):self.store.save(self.data)
 # Session cookies, game tickets and OAuth sign-up tokens are kept only as SHA-256 (security audit 5 Nov 2026): a copy of
 # aa-accounts.json or a backup cannot be used to sign in. The cookie keeps the random token itself.
 @staticmethod
 def _tk(token):return hashlib.sha256(str(token or '').encode()).hexdigest()
 @staticmethod
 def _hash(password,salt):return hashlib.pbkdf2_hmac("sha256",password.encode(),bytes.fromhex(salt),600000).hex()
 def _key(self,username):return username.lower()
 def register(self,username,password,email='',country=None,terms=None):
  if not isinstance(password,str) or len(password)<8:raise AccountError(400,'Hasło musi mieć co najmniej 8 znaków')
  if email and not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$',email):raise AccountError(400,'Nieprawidłowy adres e-mail')
  salt=secrets.token_hex(16)
  user=self._create(username,country,email=email,salt=salt,hash=self._hash(password,salt),**self._terms_field(terms))
  token=self.login(username,password)
  self._emit('account.registered',user)
  return token
 def _check_name(self,username):
  if not isinstance(username,str) or not USERNAME.match(username):raise AccountError(400,NAME_RULE)
  if self._key(username) in self.data['users']:raise AccountError(409,'Ta nazwa gracza jest już zajęta')
 def _create(self,username,country,**fields):
  self._check_name(username)
  if country and not COUNTRY.match(str(country)):raise AccountError(400,'Nieprawidłowy kraj')
  with self.lock:
   if self._key(username) in self.data['users']:raise AccountError(409,'Ta nazwa gracza jest już zajęta')
   user={'username':username,'email':'','salt':None,'hash':None,'identities':{},'country':country or None,'created':int(time.time()),'avatar':None,'friends':[],
    'settings':json.loads(json.dumps(DEFAULT_SETTINGS)),'stats':{'rounds':0,'kills':0,'deaths':0,'honor':10,'lastPlayed':None},'nameHistory':[],
    'id':secrets.token_hex(8),'serviceNo':self._next_service_no()}
   user.update(fields);self.data['users'][self._key(username)]=user;self._ids=None;self._save()
  return user
 def _session(self,key):
  token=secrets.token_urlsafe(32)
  with self.lock:
   now=int(time.time());self.data['sessions']={t:s for t,s in self.data['sessions'].items() if s['expires']>now}
   self.data['sessions'][self._tk(token)]={'user':key,'expires':now+SESSION_DAYS*86400};self._save()
  return token
 # Sign-in with Google or Discord. The provider proves who the person is; the player name is always chosen here, so a
 # first sign-in leaves a pending sign-up (provider, subject) until the player picks a name and country.
 def oauth_login(self,provider,subject,email='',suggested=''):
  """Returns ('session', token) for a known identity, otherwise ('pending', token) for the profile setup step."""
  for key,u in self.data['users'].items():
   if u.get('identities',{}).get(provider)==str(subject):self._check_ban(u);return 'session',self._session(key)
  token=secrets.token_urlsafe(32);now=int(time.time())
  name=re.sub(r'[^A-Za-z0-9_.\-=\[\]{}()|^~!*+]','',str(suggested or ''))[:NAME_MAX]
  with self.lock:
   self.data.setdefault('pending',{});self.data['pending']={t:x for t,x in self.data['pending'].items() if x['expires']>now}
   self.data['pending'][self._tk(token)]={'provider':provider,'subject':str(subject),'email':email or '','suggested':name,'expires':now+PENDING_SECONDS};self._save()
  return 'pending',token
 def pending(self,token):
  x=self.data.get('pending',{}).get(self._tk(token))
  if not x or x['expires']<time.time():raise AccountError(401,'Logowanie wygasło, zaloguj się ponownie')
  return {'provider':x['provider'],'email':x['email'],'suggestedName':x['suggested'],'nameMin':NAME_MIN,'nameMax':NAME_MAX}
 def complete_oauth(self,token,username,country,terms=None):
  info=self.pending(token);x=self.data['pending'][self._tk(token)]
  if not country or not COUNTRY.match(str(country)):raise AccountError(400,'Wybierz kraj')
  # Google and Discord give only verified addresses (oauth.py), so the email counts as confirmed.
  user=self._create(username,country,email=x['email'],identities={x['provider']:x['subject']},**({'emailVerified':int(time.time())} if x['email'] else {}),**self._terms_field(terms))
  with self.lock:self.data['pending'].pop(self._tk(token),None);self._save()
  self._emit('account.created',user,{'provider':x['provider']})
  return self._session(self._key(username))
 def login(self,username,password):
  user=self.data['users'].get(self._key(str(username)))
  # Accounts made with Google or Discord have no password and can only sign in through that provider.
  if not user or not user.get('hash') or not hmac.compare_digest(user['hash'],self._hash(str(password),user['salt'])):raise AccountError(401,'Nieprawidłowa nazwa gracza lub hasło')
  self._check_ban(user)
  return self._session(self._key(username))
 def game_ticket(self,token):
  """Short-lived one-use ticket the game carries in place of the password (sSavedUserPassword); the real password never enters the game files."""
  user=self.user(token);self._check_ban(user);self._check_review(user);ticket=secrets.token_hex(16)
  with self.lock:
   now=int(time.time());self.data.setdefault('tickets',{});self.data['tickets']={t:x for t,x in self.data['tickets'].items() if x['expires']>now}
   self.data['tickets'][self._tk(ticket)]={'user':self._key(user['username']),'expires':now+600};self._save()
  return ticket
 def redeem_ticket(self,username,ticket):
  with self.lock:
   x=self.data.get('tickets',{}).pop(self._tk(ticket),None)
   if x:self._save()
  if not x or x['expires']<time.time() or x['user']!=self._key(str(username)):raise AccountError(401,'Nieprawidłowy bilet gry')
  return self.data['users'][x['user']]
 # Sign-in code for the AAO285 Classic launcher (Windows XP, desktop/xp): accounts made with Google/Discord have no
 # password, so a signed-in player asks play.aao285.gg for a code and types it there. 8 characters from an alphabet
 # without look-alikes (no 0/O, 1/I), one active code per account (a new one replaces it), one use, 10 minutes.
 # Only SHA-256 of the code is stored; brute force is held back by ratelimit.py in serve-isolated.py.
 def new_login_code(self,token,now=None):
  """Returns (code, expiresAt) for the signed-in account; any earlier code of that account stops working."""
  user=self.user(token);now=int(now or time.time())
  code=''.join(secrets.choice(LOGIN_CODE_ALPHABET) for _ in range(LOGIN_CODE_LEN))
  with self.lock:
   codes={k:x for k,x in self.data.get('loginCodes',{}).items() if x['expires']>now}
   codes[user['id']]={'hash':hashlib.sha256(code.encode()).hexdigest(),'expires':now+LOGIN_CODE_TTL}
   self.data['loginCodes']=codes;self._save()
  return code,now+LOGIN_CODE_TTL
 @staticmethod
 def normalize_login_code(code):return re.sub(r'[\s\-]','',str(code or '')).upper()[:32]
 def redeem_login_code(self,code,now=None):
  """One-use: a session token (same as login) for the code's account, or AccountError 401 / 403 (banned)."""
  now=now or time.time();h=hashlib.sha256(self.normalize_login_code(code).encode()).hexdigest();hit=None
  with self.lock:
   codes=self.data.get('loginCodes',{})
   for uid,x in list(codes.items()):  # every entry compared, constant time each: no early exit on a match
    if hmac.compare_digest(x['hash'],h) and hit is None:hit=uid
   x=codes.pop(hit,None) if hit else None
   if x:self._save()
  if not x or x['expires']<=now:raise AccountError(401,LOGIN_CODE_BAD)
  user=self.by_id(hit)
  if not user:raise AccountError(401,LOGIN_CODE_BAD)
  self._check_ban(user)
  return self._session(self._key(user['username']))
 def logout(self,token):
  with self.lock:
   if self.data['sessions'].pop(self._tk(token),None):self._save()
 def user(self,token):
  s=self.data['sessions'].get(self._tk(token))
  if not s or s['expires']<time.time():raise AccountError(401,'Nie zalogowano')
  u=self.data['users'][s['user']];self._check_ban(u);return u
 # Staff roles (docs/ADMIN-PLAN.md): player < chat_mod < moderator < game_admin < head_admin < owner. Bans block sign-in,
 # chat and game tickets until they expire (until=None: permanent). Both are set from the admin console.
 ROLES=('player','chat_mod','moderator','game_admin','head_admin','owner')
 def role(self,user):return user.get('role') if user.get('role') in self.ROLES else 'player'
 def set_role(self,name,role):
  if role not in self.ROLES:raise AccountError(400,'Unknown role')
  with self.lock:
   user=self.data['users'].get(self._key(str(name)))
   if not user:raise AccountError(404,'No such player')
   user['role']=role;self._save()
  return role
 def active_ban(self,user,now=None):
  b=user.get('ban')
  if not b:return None
  if b.get('until') and b['until']<=(now or time.time()):return None
  return b
 def ban(self,name,until,reason,by,kind='ban'):
  """kind: 'anticheat' (PAC Anticheat, cheating) or 'ban' (PAC Ban, anything else); kept in the ban history."""
  with self.lock:
   user=self.data['users'].get(self._key(str(name)))
   if not user:raise AccountError(404,'No such player')
   user['ban']={'until':int(until) if until else None,'reason':str(reason or '')[:300],'by':str(by),'at':int(time.time()),'type':'anticheat' if kind=='anticheat' else 'ban'}
   user.setdefault('banHistory',[]).insert(0,user['ban']);del user['banHistory'][20:]
   self.data['sessions']={t:x for t,x in self.data['sessions'].items() if x['user']!=self._key(user['username'])}
   self._save()
  self._emit('ban',user,user['ban'])
  return user['ban']
 def unban(self,name):
  with self.lock:
   user=self.data['users'].get(self._key(str(name)))
   if not user:raise AccountError(404,'No such player')
   prev=self.active_ban(user)
   if prev:prev['liftedAt']=int(time.time())  # the same dict sits in banHistory
   user['ban']=None;self._save()
  if prev:self._emit('unban',user,prev)
 # Chat mutes (staff tools on play and the admin console): a muted player can sign in and play but cannot post in the
 # lobby, react or send private messages until the mute ends (until=None: permanent). History keeps the last 20.
 def active_mute(self,user,now=None):
  m=user.get('mute')
  if not m:return None
  if m.get('until') and m['until']<=(now or time.time()):return None
  return m
 def mute(self,name,until,reason,by):
  with self.lock:
   user=self.data['users'].get(self._key(str(name)))
   if not user:raise AccountError(404,'No such player')
   user['mute']={'until':int(until) if until else None,'reason':str(reason or '')[:300],'by':str(by),'at':int(time.time())}
   user.setdefault('muteHistory',[]).insert(0,user['mute']);del user['muteHistory'][20:];self._save()
  return user['mute']
 def unmute(self,name):
  with self.lock:
   user=self.data['users'].get(self._key(str(name)))
   if not user:raise AccountError(404,'No such player')
   user['mute']=None;self._save()
 def by_id(self,uid):
  """Account by stable id (chat authors, private-message threads); index rebuilt when it is stale."""
  if not uid:return None
  idx=getattr(self,'_ids',None) or {};u=idx.get(uid)
  if u is None and idx and len(idx)==len(self.data['users']):return None
  if u is None or u.get('id')!=uid or self.data['users'].get(self._key(u['username'])) is not u:
   self._ids=idx={x.get('id'):x for x in self.data['users'].values()};u=idx.get(uid)
  return u
 def find(self,name):
  return self.data['users'].get(self._key(str(name or '')))
 # Developer mark: shown as a red "ADMIN" badge instead of the role tag. Set from the admin console or, on deploy,
 # automatically for the account named in AAC_OWNER (ensure_owner, called by serve-isolated.py at start).
 def set_dev(self,name,dev):
  user=self._admin_user(name)
  with self.lock:user['dev']=bool(dev);self._save()
  return user['dev']
 def ensure_owner(self,name):
  """Startup migration keyed on AAC_OWNER: that account gets the Owner role and the DEV mark. Returns the changes
  made (empty when nothing had to change or the account does not exist yet)."""
  user=self.find(name) if name else None
  if not user:return {}
  changes={}
  with self.lock:
   if self.role(user)!='owner':changes['role']={'from':self.role(user),'to':'owner'};user['role']='owner'
   if not user.get('dev'):changes['dev']=True;user['dev']=True
   if changes:self._save()
  return changes
 def badge(self,user):
  """What chat and profiles show next to a name: None for players, else {'role', 'tag', 'dev'}."""
  r=self.role(user);dev=bool(user.get('dev'))
  if r=='player' and not dev:return None
  tag='ADMIN' if dev else {'chat_mod':'MOD','moderator':'MOD','game_admin':'ADMIN','head_admin':'ADMIN','owner':'OWNER'}.get(r,'')
  return {'role':r,'tag':tag,'dev':dev}
 # Block list (private messages and lobby): ids of accounts whose messages this player does not want to see.
 def set_block(self,token,name,block):
  user=self.user(token);other=self.find(name)
  if not other:raise AccountError(404,'Nie ma gracza o tej nazwie')
  if other is user:raise AccountError(400,'You cannot block yourself')
  with self.lock:
   ids=[x for x in user.get('blocked',[]) if x!=other['id']]
   if block:ids.append(other['id'])
   user['blocked']=ids[-500:];self._save()
  return self.blocked_names(user)
 def blocked_names(self,user):
  return [u['username'] for u in (self.by_id(x) for x in user.get('blocked',[])) if u]
 def is_blocked(self,user,other):return other.get('id') in (user.get('blocked') or [])
 def _check_ban(self,user):
  b=self.active_ban(user)
  if b:
   until='permanently' if not b.get('until') else 'until '+time.strftime('%Y-%m-%d %H:%M UTC',time.gmtime(b['until']))
   raise AccountError(403,f"This account is banned {until}. Reason: {b.get('reason') or 'not given'}")
 def search(self,q='',page=1,per=50):
  """Admin console: accounts matching a name or e-mail fragment, newest first."""
  q=str(q or '').strip().lower();users=[u for u in self.data['users'].values() if not q or q in u['username'].lower() or q in (u.get('email') or '').lower()]
  users.sort(key=lambda u:-(u.get('created') or 0));page=max(1,int(page or 1))
  return {'total':len(users),'page':page,'pages':max(1,-(-len(users)//per)),'rows':[self.admin_row(u) for u in users[(page-1)*per:page*per]]}
 # Admin console helpers (admin.py): rename, sign-out everywhere, temporary password, notes, data export, deletion.
 def _admin_user(self,name):
  user=self.data['users'].get(self._key(str(name)))
  if not user:raise AccountError(404,'No such player')
  return user
 def admin_rename(self,name,new_name):return self._rename(self._admin_user(name),new_name)
 def session_count(self,user):
  now=time.time();return sum(1 for s in self.data['sessions'].values() if s['user']==self._key(user['username']) and s['expires']>now)
 def revoke_sessions(self,name):
  user=self._admin_user(name);key=self._key(user['username'])
  with self.lock:
   n=len(self.data['sessions']);self.data['sessions']={t:s for t,s in self.data['sessions'].items() if s['user']!=key}
   self.data['tickets']={t:x for t,x in self.data.get('tickets',{}).items() if x['user']!=key};self._save()
  return n-len(self.data['sessions'])
 def temporary_password(self,name):
  """A random password the admin hands to the player (lost password); every session of the account is signed out."""
  user=self._admin_user(name);pw='-'.join(secrets.token_hex(3) for _ in range(3));salt=secrets.token_hex(16)
  with self.lock:user['salt']=salt;user['hash']=self._hash(pw,salt);self._save()
  self.revoke_sessions(name);return pw
 def add_note(self,name,text,by):
  user=self._admin_user(name);text=' '.join(str(text or '').split())[:500]
  if not text:raise AccountError(400,'Empty note')
  with self.lock:user.setdefault('adminNotes',[]).insert(0,{'at':int(time.time()),'by':str(by),'text':text});del user['adminNotes'][100:];self._save()
  return user['adminNotes']
 def export_user(self,name):
  """Personal data of one account (GDPR access request): everything stored except password hash and salt."""
  user=self._admin_user(name)
  return {k:v for k,v in json.loads(json.dumps(user)).items() if k not in ('hash','salt','adminNotes')}|{'hasPassword':bool(user.get('hash'))}
 def delete_user(self,name):
  user=self._admin_user(name);key=self._key(user['username'])
  with self.lock:
   self.data['users'].pop(key,None);self._ids=None;self.data['sessions']={t:s for t,s in self.data['sessions'].items() if s['user']!=key}
   self.data['tickets']={t:x for t,x in self.data.get('tickets',{}).items() if x['user']!=key}
   for u in self.data['users'].values():
    u['friends']=[f for f in u.get('friends',[]) if f.lower()!=key];u['friendRequests']=[r for r in u.get('friendRequests',[]) if r['from'].lower()!=key]
   self.presence.pop(user['username'],None);self._save()
  return user['username']
 def admin_row(self,u):
  return {'username':u['username'],'country':u.get('country'),'created':u.get('created'),'role':self.role(u),'vip':self.is_vip(u),'vipUntil':u.get('vipUntil'),
   'ban':self.active_ban(u),'online':self.is_online(u['username']),'lastSeen':self.last_seen(u),'providers':sorted((u.get('identities') or {}).keys()),
   'email':u.get('email') or '','serviceNo':u.get('serviceNo'),'mute':self.active_mute(u),'dev':bool(u.get('dev'))}
 def is_vip(self,user):
  """VIP (donor) status: granted by an admin for a number of days after a donation; no gameplay advantage."""
  until=user.get('vipUntil');return bool(until and until>time.time())
 def set_vip(self,name,days):
  user=self.data['users'].get(self._key(str(name)))
  if not user:raise AccountError(404,'Nie ma gracza o tej nazwie')
  with self.lock:
   now=int(time.time());base=max(now,int(user.get('vipUntil') or 0))
   user['vipUntil']=base+int(days*86400) if days>0 else None;self._save()
  return user.get('vipUntil')
 def public(self,user):
  return {'vip':self.is_vip(user),'vipUntil':user.get('vipUntil') if self.is_vip(user) else None,'username':user['username'],'created':user['created'],'avatar':user['avatar'],'banner':user.get('banner'),'friends':user['friends'],'gifFavs':user.get('gifFavs') or [],'stats':user['stats'],'country':user.get('country'),'online':self.is_online(user['username']),'inGame':self.is_online(user['username'],'game'),'lastSeen':self.last_seen(user),'badge':self.badge(user)}
 def server_favorites(self,token,endpoint=None,enabled=None):
  user=self.user(token)
  if endpoint is not None:
   if not isinstance(endpoint,str) or len(endpoint)>260 or not re.fullmatch(r'[A-Za-z0-9.-]+:[0-9]{1,5}',endpoint):
    raise AccountError(400,'Invalid server address')
   host,port=endpoint.rsplit(':',1)
   if not 1<=int(port)<=65535 or not isinstance(enabled,bool):raise AccountError(400,'Invalid server favorite')
   endpoint=host.lower()+':'+str(int(port))
  with self.lock:
   favorites=list(user.get('serverFavorites',[]))
   if endpoint is not None:
    if enabled and endpoint not in favorites:
     if len(favorites)>=200:raise AccountError(400,'Too many favorite servers')
     favorites.append(endpoint)
    elif not enabled:favorites=[x for x in favorites if x!=endpoint]
    user['serverFavorites']=favorites;self._save()
   return list(favorites)

 def update_settings(self,token,settings):
  user=self.user(token)
  if not isinstance(settings,dict):raise AccountError(400,'Nieprawidłowe ustawienia')
  merged=dict(user['settings'])
  for k,v in settings.items():
   if k in SETTING_CHOICES:
    if v not in SETTING_CHOICES[k]:raise AccountError(400,'Nieprawidłowa wartość '+k)
    merged[k]=v
   elif k in SETTING_RANGES:
    lo,hi=SETTING_RANGES[k]
    if isinstance(v,bool) or not isinstance(v,(int,float)) or not lo<=v<=hi:raise AccountError(400,'Nieprawidłowa wartość '+k)
    merged[k]=v
   elif k in SETTING_FLAGS:
    if not isinstance(v,bool):raise AccountError(400,'Nieprawidłowa wartość '+k)
    merged[k]=v
   elif k=='voiceKey':
    # push-to-talk key: its User.ini [Engine.Input] name (launcher/pttkey.mjs), e.g. Ctrl, V, F5, MiddleMouse, Mouse4
    if not isinstance(v,str) or not re.match(r'^[A-Za-z0-9]{1,16}$',v):raise AccountError(400,'Nieprawidłowy klawisz')
    merged[k]=v
   elif k in ('audioDevice','voiceMic'):
    # Opaque per-site device id from the browser (AudioContext.setSinkId); empty means the system default.
    if not isinstance(v,str) or len(v)>256 or not re.match(r'^[A-Za-z0-9+/=_\-]*$',v):raise AccountError(400,'Nieprawidłowe urządzenie audio')
    merged[k]=v
   elif k=='keyBinds':
    # game key bindings changed in the launcher (launcher/keybinds.mjs): {User.ini [Engine.Input] key: command or ''}
    if not isinstance(v,dict) or len(v)>200 or any(not isinstance(kk,str) or not re.match(r'^\w{1,32}$',kk) or not isinstance(vv,str) or not re.match(r'^\w{0,40}$',vv) for kk,vv in v.items()):raise AccountError(400,'Nieprawidłowe klawisze')
    merged[k]=dict(v)
   elif k=='iniSeen':
    # which ini files the launcher's fields were last taken from (launcher.js iniHash): a short base-36 hash
    if not isinstance(v,str) or not re.match(r'^[a-z0-9]{1,16}$',v):raise AccountError(400,'Nieprawidłowa wartość '+k)
    merged[k]=v
   elif k=='resolution':
    if v not in ('ini','auto') and not re.match(r'^\d{3,4}x\d{3,4}$',str(v)):raise AccountError(400,'Nieprawidłowa rozdzielczość')
    merged[k]=v
   elif k=='touchLayout':
    merged[k]=clean_touch_layout(v)
   elif k=='ini':
    if not isinstance(v,dict) or set(v)-{'ArmyOps.ini','User.ini'}:raise AccountError(400,'Dozwolone pliki: ArmyOps.ini, User.ini')
    for name,text in v.items():
     if not isinstance(text,str) or len(text.encode())>MAX_INI:raise AccountError(400,name+' jest za duży (maks. 256 KB)')
    merged['ini']=compat_files({n:t for n,t in v.items() if t.strip()})[1]
  with self.lock:user['settings']=merged;self._save()
  return merged
 def set_avatar(self,token,data_url):
  user=self.user(token)
  if data_url is not None and (not isinstance(data_url,str) or not re.match(r'^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$',data_url) or len(data_url)>MAX_AVATAR*4//3+64):raise AccountError(400,'Zdjęcie: PNG, JPEG lub WebP do 200 KB')
  with self.lock:user['avatar']=data_url;self._save()
 def gif_favs(self,user):return list(user.get('gifFavs') or [])
 def toggle_gif_fav(self,token,item,on):
  """item: already checked by Gifs.clean_gif (+ preview); newest first, at most MAX_GIF_FAVS, keyed by url."""
  user=self.user(token)
  with self.lock:
   favs=[f for f in (user.get('gifFavs') or []) if f.get('url')!=item['url']]
   if on:favs=[item]+favs
   user['gifFavs']=favs[:MAX_GIF_FAVS];self._save()
  return user['gifFavs']
 def set_banner(self,token,data_url):
  user=self.user(token)
  if data_url is not None and (not isinstance(data_url,str) or not re.match(r'^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$',data_url) or len(data_url)>MAX_BANNER*4//3+64):raise AccountError(400,'Baner: PNG, JPEG lub WebP do 400 KB')
  with self.lock:user['banner']=data_url;self._save()
 # Friends (the 'friend-request' mail, owner 4 Nov): Add sends a request; the other player accepts (both are friends),
 # declines, or blocks the sender. Adding someone who already asked you accepts his request. 'friend.added' mails the
 # request once. Requests: user['friendRequests'] = [{'from': name, 'at': time}] (incoming).
 def add_friend(self,token,name):
  user=self.user(token);other=self.data['users'].get(self._key(str(name)))
  if not other:raise AccountError(404,'Nie ma gracza o tej nazwie')
  if other is user:raise AccountError(400,'Nie możesz dodać siebie')
  if self.is_blocked(other,user):raise AccountError(403,'This player does not take friend requests from you')
  if any(r['from'].lower()==other['username'].lower() for r in user.get('friendRequests',[])):return self.accept_friend(token,other['username'])
  with self.lock:
   if other['username'] in user['friends'] and user['username'] in other['friends']:return {'status':'friends'}
   reqs=other.setdefault('friendRequests',[])
   new=not any(r['from'].lower()==user['username'].lower() for r in reqs)
   if new:  # at most 20 new requests an hour per account: each one sends a mail (audit 4 Nov)
    if not hasattr(self,'_fr_sent'):self._fr_sent={}
    now=time.time();sent=[x for x in self._fr_sent.get(user['id'],[]) if x>now-3600]
    if len(sent)>=20:raise AccountError(429,'Too many friend requests, try again later')
    self._fr_sent[user['id']]=sent+[now]
   if new:reqs.append({'from':user['username'],'at':int(time.time())});del reqs[:-100];self._save()
  if new:self._emit('friend.added',other,{'actor':user})
  return {'status':'requested'}
 def accept_friend(self,token,name):
  user=self.user(token);other=self.find(name)
  with self.lock:
   reqs=user.get('friendRequests',[]);had=any(r['from'].lower()==str(name).lower() for r in reqs)
   user['friendRequests']=[r for r in reqs if r['from'].lower()!=str(name).lower()]
   if not had or not other:self._save();raise AccountError(404,'No such friend request')
   for a,b in ((user,other),(other,user)):
    if b['username'] not in a['friends']:a['friends'].append(b['username'])
   self._save()
  return {'status':'friends'}
 # Outgoing requests still waiting (owner, 8 Nov): the jacket shows "Pending" and the friends list "Sent", so a player
 # sees whom he already invited. Derived from the other players' incoming lists, so it can never drift.
 def sent_requests(self,user):
  me=user['username'].lower()
  return sorted((u['username'] for u in self.data['users'].values() if any(r['from'].lower()==me for r in u.get('friendRequests',[]))),key=str.lower)
 def cancel_friend(self,token,name):
  user=self.user(token);other=self.find(name)
  if not other:raise AccountError(404,'Nie ma gracza o tej nazwie')
  with self.lock:
   me=user['username'].lower();reqs=other.get('friendRequests',[])
   other['friendRequests']=[r for r in reqs if r['from'].lower()!=me];self._save()
  return {'status':'cancelled'}
 def decline_friend(self,token,name,block=False):
  user=self.user(token)
  with self.lock:user['friendRequests']=[r for r in user.get('friendRequests',[]) if r['from'].lower()!=str(name).lower()];self._save()
  if block:self.set_block(token,name,True)
  return {'status':'declined'}
 def remove_friend(self,token,name):
  user=self.user(token)
  with self.lock:user['friends']=[f for f in user['friends'] if f.lower()!=str(name).lower()];self._save()
 def profile(self,name):
  user=self.data['users'].get(self._key(str(name)))
  if not user:raise AccountError(404,'Nie ma gracza o tej nazwie')
  return self.public(user)
 def heartbeat(self,token,where):
  user=self.user(token);now=time.time();self.presence[user['username']]={'at':now,'where':where if where in ('launcher','game') else 'launcher'}
  # Last seen for the friends list survives a restart; written at most every 10 minutes per player.
  if now-(user.get('lastSeen') or 0)>600:
   with self.lock:user['lastSeen']=int(now);self._save()
 def last_seen(self,user):
  p=self.presence.get(user['username']);at=max(p['at'] if p else 0,user.get('lastSeen') or 0);return int(at) or None
 def is_online(self,username,where=None):
  p=self.presence.get(username);return bool(p and time.time()-p['at']<PRESENCE_SECONDS and (where is None or p['where']==where))
 def online_players(self):
  """Players seen in the last minute, with where they are (launcher or game) and their country, for the chat list."""
  now=time.time();out=[]
  for name,p in list(self.presence.items()):
   if now-p['at']<PRESENCE_SECONDS:u=self.data['users'].get(self._key(name),{});out.append({'name':u.get('username',name),'where':p['where'],'country':u.get('country'),'vip':self.is_vip(u),'badge':self.badge(u) if u else None})
  return sorted(out,key=lambda x:x['name'].lower())
 def online(self,where=None):
  now=time.time();return sum(1 for p in list(self.presence.values()) if now-p['at']<PRESENCE_SECONDS and (where is None or p['where']==where))
 # ---------- email: confirmation, codes, password reset, lock-down (mail_flows.py sends the mails) ----------
 def _token(self,kind,user,extra=None,ttl=None):
  raw=secrets.token_urlsafe(32);now=int(time.time())
  with self.lock:
   t=self.data.setdefault('mailTokens',{});self.data['mailTokens']={h:x for h,x in t.items() if x['expires']>now}
   self.data['mailTokens'][hashlib.sha256(raw.encode()).hexdigest()]={'kind':kind,'user':user['id'],'expires':now+(ttl or TOKEN_TTL[kind]),**(extra or {})};self._save()
  return raw
 def _use_token(self,kind,raw,consume=True):
  h=hashlib.sha256(str(raw or '').encode()).hexdigest();x=self.data.get('mailTokens',{}).get(h)
  if not x or x['kind']!=kind or x['expires']<time.time():raise AccountError(400,'This link is not valid any more. Ask for a new one.')
  u=self.by_id(x['user'])
  if not u:raise AccountError(404,'Account not found')
  if consume:
   with self.lock:self.data['mailTokens'].pop(h,None);self._save()
  return u,x
 def email_state(self,user):
  return {'email':user.get('email') or '','verified':bool(user.get('email') and user.get('emailVerified')),'pending':(user.get('emailCode') or {}).get('email')}
 def verify_link(self,user):
  """Link in the welcome mail: confirms the address the account had when the mail was sent."""
  return self._token('verify',user,{'email':(user.get('email') or '').lower()})
 def confirm_link(self,raw):
  u,x=self._use_token('verify',raw)
  if (u.get('email') or '').lower()!=x.get('email'):raise AccountError(400,'The address of this account changed since this link was sent')
  with self.lock:u['emailVerified']=int(time.time());self._save()
  self._emit('email.verified',u);return u
 def request_email_code(self,token,email):
  """Settings: add or change the email. A 6-digit code goes to the new address; the address changes once confirmed."""
  user=self.user(token);email=str(email or '').strip()
  if not EMAIL_RE.match(email) or len(email)>120:raise AccountError(400,'Nieprawidłowy adres e-mail')
  now=int(time.time());sent=[x for x in user.get('emailCodeSent',[]) if x>now-3600]
  if len(sent)>=5:raise AccountError(429,'Too many codes in an hour. Try again later.')
  code=f'{secrets.randbelow(10**6):06d}';salt=secrets.token_hex(8)
  with self.lock:user['emailCodeSent']=sent+[now];user['emailCode']={'email':email,'salt':salt,'hash':hashlib.sha256((salt+code).encode()).hexdigest(),'expires':int(time.time())+CODE_TTL,'tries':0};self._save()
  return user,code
 def confirm_email_code(self,token,code):
  user=self.user(token)
  with self.lock:
   c=user.get('emailCode')
   if not c or c['expires']<time.time() or c['tries']>=CODE_TRIES:raise AccountError(400,'The code expired. Ask for a new one.')
   c['tries']+=1
   ok=hmac.compare_digest(c['hash'],hashlib.sha256((c['salt']+re.sub(r'\D','',str(code or ''))).encode()).hexdigest())
   if not ok:
    if c['tries']>=CODE_TRIES:user.pop('emailCode',None)
    self._save();raise AccountError(400,'Wrong code' if c['tries']<CODE_TRIES else 'Too many wrong codes. Ask for a new one.')
   user['email']=c['email'];user['emailVerified']=int(time.time());user.pop('emailCode',None);self._save()
  self._emit('email.verified',user);return self.email_state(user)
 def remove_email(self,token):
  user=self.user(token)
  with self.lock:user['email']='';user.pop('emailVerified',None);user.pop('emailCode',None);self._save()
  return self.email_state(user)
 def reset_targets(self,who):
  """Forgot password: accounts for a player name or an email address (only accounts with an email get a mail)."""
  who=str(who or '').strip()
  if '@' in who:return [u for u in self.data['users'].values() if (u.get('email') or '').lower()==who.lower()]
  u=self.find(who);return [u] if u and u.get('email') else []
 def reset_link(self,user):return self._token('reset',user)
 def check_reset(self,raw):
  u,_=self._use_token('reset',raw,consume=False);return {'username':u['username']}
 def reset_password(self,raw,new):
  if not isinstance(new,str) or len(new)<8:raise AccountError(400,'Hasło musi mieć co najmniej 8 znaków')
  u,_=self._use_token('reset',raw);salt=secrets.token_hex(16)
  with self.lock:
   u['salt']=salt;u['hash']=self._hash(new,salt)
   # a reset through the mail also proves the address
   if u.get('email'):u['emailVerified']=u.get('emailVerified') or int(time.time())
   self._save()
  self.revoke_sessions(u['username']);self._emit('password.changed',u,{'reset':True});return u
 def lock_link(self,user):return self._token('lock',user)
 def lock_down(self,raw):
  """'Lock down my account' in the security mails: every session and game ticket is signed out."""
  u,_=self._use_token('lock',raw);self.revoke_sessions(u['username']);return u
 # ---------- account review (optional, Mail > Settings "Review new accounts") ----------
 def check_review(self,user):self._check_review(user)
 def _check_review(self,user):
  r=(user.get('review') or {}).get('status')
  if r=='pending':raise AccountError(403,'Your account is waiting for approval by the AAO285 staff. You will get an email when it is approved.')
  if r=='rejected':raise AccountError(403,'Your account was not approved. Reason: '+((user.get('review') or {}).get('reason') or 'not given'))
 def set_review(self,name,status,reason='',by='',quiet=False):
  user=self._admin_user(name)
  if status not in ('pending','approved','rejected'):raise AccountError(400,'Unknown review status')
  with self.lock:user['review']={'status':status,'reason':str(reason or '')[:300],'by':str(by),'at':int(time.time())};self._save()
  self._emit('review.'+status,user,{**user['review'],'quiet':quiet});return user['review']
 def review_queue(self):
  return [self.admin_row(u)|{'review':u.get('review')} for u in sorted(self.data['users'].values(),key=lambda u:-(u.get('created') or 0)) if (u.get('review') or {}).get('status')=='pending']
 # ---------- Terms of Service acceptance (TERMS_VERSION) ----------
 @staticmethod
 def _terms_field(terms):
  return {'terms':{'version':TERMS_VERSION,'at':int(time.time())}} if terms==TERMS_VERSION else {}
 @staticmethod
 def terms_required(user):
  """True when the account has not accepted the current Terms (older accounts, or the version changed)."""
  return (user.get('terms') or {}).get('version')!=TERMS_VERSION
 def accept_terms(self,token,version):
  user=self.user(token)
  if version!=TERMS_VERSION:raise AccountError(400,'The Terms shown are not the current ones. Reload and read them again.')
  with self.lock:user['terms']={'version':TERMS_VERSION,'at':int(time.time())};self._save()
  return user['terms']
 # ---------- Linking a Google / Discord login to the signed-in account (Edit profile > Link Discord) ----------
 def link_identity(self,token,provider,subject):
  user=self.user(token);subject=str(subject)
  for u in self.data['users'].values():
   if u is not user and (u.get('identities') or {}).get(provider)==subject:raise AccountError(409,f'This {provider.capitalize()} account is already linked to another player')
  with self.lock:user.setdefault('identities',{})[provider]=subject;self._save()
  self._emit('identity.linked',user,{'provider':provider});return sorted(user['identities'])
 def unlink_identity(self,token,provider):
  user=self.user(token);ids=user.get('identities') or {}
  if provider not in ids:raise AccountError(404,'Not linked')
  if not user.get('hash') and len(ids)<=1:raise AccountError(400,'Set a password first, or you could not sign in any more')
  with self.lock:ids.pop(provider,None);self._save()
  self._emit('identity.unlinked',user,{'provider':provider});return sorted(ids)
 # ---------- Google / Discord sign-in that matches an existing account by email ----------
 def link_candidate(self,email,provider):
  """The account whose confirmed address equals the provider's (verified) address and that has no such link yet."""
  if not email:return None
  for u in self.data['users'].values():
   if (u.get('email') or '').lower()==email.lower() and u.get('emailVerified') and provider not in (u.get('identities') or {}):return u
  return None
 def offer_link(self,pending_token,user):
  code=f'{secrets.randbelow(10**6):06d}';salt=secrets.token_hex(8)
  with self.lock:
   x=self.data['pending'][self._tk(pending_token)];x['link']={'user':user['id'],'salt':salt,'hash':hashlib.sha256((salt+code).encode()).hexdigest(),'tries':0,'expires':int(time.time())+CODE_TTL};self._save()
  return code
 def link_info(self,pending_token):
  x=self.data.get('pending',{}).get(self._tk(pending_token)) or {};l=x.get('link');u=self.by_id(l['user']) if l else None
  return {'username':u['username'],'expires':l['expires']} if u and l['expires']>time.time() else None
 def confirm_link_code(self,pending_token,code):
  x=self.data.get('pending',{}).get(self._tk(pending_token))
  if not x or x['expires']<time.time() or not x.get('link'):raise AccountError(401,'Logowanie wygasło, zaloguj się ponownie')
  l=x['link'];u=self.by_id(l['user'])
  if not u or l['expires']<time.time():raise AccountError(400,'The code expired. Sign in again.')
  with self.lock:
   if l['tries']>=CODE_TRIES:raise AccountError(400,'Too many wrong codes. Sign in again.')
   l['tries']+=1
   ok=hmac.compare_digest(l['hash'],hashlib.sha256((l['salt']+re.sub(r'\D','',str(code or ''))).encode()).hexdigest())
   if not ok:
    if l['tries']>=CODE_TRIES:x.pop('link',None)
    self._save();raise AccountError(400,'Wrong code' if l['tries']<CODE_TRIES else 'Too many wrong codes. Sign in again.')
   u.setdefault('identities',{})[x['provider']]=x['subject'];self.data['pending'].pop(self._tk(pending_token),None);self._save()
  self._check_ban(u);return self._session(self._key(u['username']))
 def servers(self):
  # Only real servers are listed (dedicated servers published on the relay, added in serve-isolated.py). Free roam
  # (walking a map alone, no server) lives in the Training tab since 2026-11-03 (owner's decision).
  return []
