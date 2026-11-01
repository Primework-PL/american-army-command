"""Account service for the browser launcher: our replacement for americasarmy.com accounts.

Stores players in a JSON file next to the evidence outputs. Passwords use PBKDF2-HMAC-SHA256 (600k iterations) with a per-user salt;
sessions are random tokens in an HttpOnly cookie. Presence heartbeats give the real online count."""
import hashlib,hmac,json,os,re,secrets,threading,time
from pathlib import Path
USERNAME=re.compile(r'^[A-Za-z0-9_.\-]{3,20}$')
SESSION_DAYS=30
PRESENCE_SECONDS=60
MAX_INI=256*1024
MAX_AVATAR=200*1024
DEFAULT_SETTINGS={'language':'en','resolution':'1024x768','displayMode':'window','fpsLimit':'auto','textureQuality':'high','ini':{}}
class AccountError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status
class Accounts:
 def __init__(self,path):
  self.path=Path(path);self.lock=threading.Lock();self.presence={}
  self.data=json.loads(self.path.read_text()) if self.path.exists() else {'users':{},'sessions':{}}
 def _save(self):
  tmp=self.path.with_suffix('.tmp');tmp.write_text(json.dumps(self.data,indent=1));os.replace(tmp,self.path)
 @staticmethod
 def _hash(password,salt):return hashlib.pbkdf2_hmac("sha256",password.encode(),bytes.fromhex(salt),600000).hex()
 def _key(self,username):return username.lower()
 def register(self,username,password,email=''):
  if not isinstance(username,str) or not USERNAME.match(username):raise AccountError(400,'Nazwa gracza: 3-20 znaków, litery, cyfry, _ . -')
  if not isinstance(password,str) or len(password)<8:raise AccountError(400,'Hasło musi mieć co najmniej 8 znaków')
  if email and not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$',email):raise AccountError(400,'Nieprawidłowy adres e-mail')
  with self.lock:
   if self._key(username) in self.data['users']:raise AccountError(409,'Ta nazwa gracza jest już zajęta')
   salt=secrets.token_hex(16)
   self.data['users'][self._key(username)]={'username':username,'email':email,'salt':salt,'hash':self._hash(password,salt),'created':int(time.time()),
    'avatar':None,'friends':[],'settings':json.loads(json.dumps(DEFAULT_SETTINGS)),'stats':{'rounds':0,'kills':0,'deaths':0,'honor':0,'lastPlayed':None}}
   self._save()
  return self.login(username,password)
 def login(self,username,password):
  user=self.data['users'].get(self._key(str(username)))
  if not user or not hmac.compare_digest(user['hash'],self._hash(str(password),user['salt'])):raise AccountError(401,'Nieprawidłowa nazwa gracza lub hasło')
  token=secrets.token_urlsafe(32)
  with self.lock:
   now=int(time.time());self.data['sessions']={t:s for t,s in self.data['sessions'].items() if s['expires']>now}
   self.data['sessions'][token]={'user':self._key(username),'expires':now+SESSION_DAYS*86400};self._save()
  return token
 def game_ticket(self,token):
  """Short-lived one-use ticket the game carries in place of the password (sSavedUserPassword); the real password never enters the game files."""
  user=self.user(token);ticket=secrets.token_hex(16)
  with self.lock:
   now=int(time.time());self.data.setdefault('tickets',{});self.data['tickets']={t:x for t,x in self.data['tickets'].items() if x['expires']>now}
   self.data['tickets'][ticket]={'user':self._key(user['username']),'expires':now+600};self._save()
  return ticket
 def redeem_ticket(self,username,ticket):
  with self.lock:
   x=self.data.get('tickets',{}).pop(str(ticket),None)
   if x:self._save()
  if not x or x['expires']<time.time() or x['user']!=self._key(str(username)):raise AccountError(401,'Nieprawidłowy bilet gry')
  return self.data['users'][x['user']]
 def logout(self,token):
  with self.lock:
   if self.data['sessions'].pop(token,None):self._save()
 def user(self,token):
  s=self.data['sessions'].get(token or '')
  if not s or s['expires']<time.time():raise AccountError(401,'Nie zalogowano')
  return self.data['users'][s['user']]
 def public(self,user):
  return {'username':user['username'],'created':user['created'],'avatar':user['avatar'],'friends':user['friends'],'stats':user['stats'],'online':self.is_online(user['username']),'inGame':self.is_online(user['username'],'game')}
 def update_settings(self,token,settings):
  user=self.user(token)
  if not isinstance(settings,dict):raise AccountError(400,'Nieprawidłowe ustawienia')
  allowed={'language':{'pl','en'},'displayMode':{'window','fullscreen'},'fpsLimit':{'auto','30','60','120'},'textureQuality':{'high','medium','low'}}
  merged=dict(user['settings'])
  for k,v in settings.items():
   if k in allowed:
    if v not in allowed[k]:raise AccountError(400,'Nieprawidłowa wartość '+k)
    merged[k]=v
   elif k=='resolution':
    if not re.match(r'^\d{3,4}x\d{3,4}$',str(v)):raise AccountError(400,'Nieprawidłowa rozdzielczość')
    merged[k]=v
   elif k=='ini':
    if not isinstance(v,dict) or set(v)-{'ArmyOps.ini','User.ini'}:raise AccountError(400,'Dozwolone pliki: ArmyOps.ini, User.ini')
    for name,text in v.items():
     if not isinstance(text,str) or len(text.encode())>MAX_INI:raise AccountError(400,name+' jest za duży (maks. 256 KB)')
    merged['ini']={n:t for n,t in v.items() if t.strip()}
  with self.lock:user['settings']=merged;self._save()
  return merged
 def set_avatar(self,token,data_url):
  user=self.user(token)
  if data_url is not None and (not isinstance(data_url,str) or not re.match(r'^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$',data_url) or len(data_url)>MAX_AVATAR*4//3+64):raise AccountError(400,'Zdjęcie: PNG, JPEG lub WebP do 200 KB')
  with self.lock:user['avatar']=data_url;self._save()
 def add_friend(self,token,name):
  user=self.user(token);other=self.data['users'].get(self._key(str(name)))
  if not other:raise AccountError(404,'Nie ma gracza o tej nazwie')
  if other is user:raise AccountError(400,'Nie możesz dodać siebie')
  with self.lock:
   if other['username'] not in user['friends']:user['friends'].append(other['username']);self._save()
 def remove_friend(self,token,name):
  user=self.user(token)
  with self.lock:user['friends']=[f for f in user['friends'] if f.lower()!=str(name).lower()];self._save()
 def profile(self,name):
  user=self.data['users'].get(self._key(str(name)))
  if not user:raise AccountError(404,'Nie ma gracza o tej nazwie')
  return self.public(user)
 def heartbeat(self,token,where):
  user=self.user(token);self.presence[user['username']]={'at':time.time(),'where':where if where in ('launcher','game') else 'launcher'}
 def is_online(self,username,where=None):
  p=self.presence.get(username);return bool(p and time.time()-p['at']<PRESENCE_SECONDS and (where is None or p['where']==where))
 def online(self,where=None):
  now=time.time();return sum(1 for p in self.presence.values() if now-p['at']<PRESENCE_SECONDS and (where is None or p['where']==where))
 def servers(self):
  # The only server that exists today is the local test server; its player count is real presence, not a placeholder.
  return [{'id':'aa-test-1','name':'AAC Test #1','map':'Urban Assault','mode':'Standard','country':'pl','official':True,'test':True,'password':False,
   'players':self.online('game'),'maxPlayers':24,'status':'test'}]
