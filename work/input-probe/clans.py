"""Clans for the launcher (owner's request 2026-11-03): create, invite, join, request to join, roles, leave, kick,
transfer, disband; staff can rename or disband a clan.

Rules:
- A player is in at most one clan. The creator is its leader. Roles: leader (one), officer, member.
- Tag: 2-6 characters (letters, digits, = - _ . ! ^ ~ *), unique without regard to case; the store key is the tag in upper case,
  the tag is shown as typed. Name: 3-32 characters (letters, digits, spaces and - _ . ' & ! ^ : ( ) [ ]), unique without
  regard to case. Staff-like tags and names (ADMIN, AAO285, STAFF...) are reserved. Description up to 500 characters.
- Leader and officers invite players and answer join requests; officers may remove members, the leader anyone. Only the
  leader promotes/demotes, transfers leadership, changes settings (description, open joining, Discord link) and disbands.
- The leader may change the clan tag (same rules, still unique) once per 24 hours, like a player's name.
- The leader may give the clan its own avatar (logo, square) and banner (4:1): PNG / JPEG / WebP data URLs, up to
  200 KB and 400 KB, the same rules as a player's avatar and banner (accounts.py). Staff can remove both.
  A leader who leaves must transfer first, unless alone (the clan is then disbanded).
- Open clans let a player join at once; closed ones take a request that the leader or an officer approves. An invited
  player who requests (or a requesting player who is invited) joins at once. Invites expire after 14 days.
- Limits per player: 2 new clans per hour, 30 invites per hour, 10 join requests per hour, 60 clan actions per 10 minutes;
  a clan keeps at most 64 members and 30 pending invites. A player who blocked the inviter cannot be invited by them.
- Stats are not stored here: stats_api.py sums the members' tracked stats (clan tracker, clan profile) from stats_view().

Store (aa-clans.json, keyed by account ids so name changes never matter):
 clans:   {KEY: {tag,name,description,country,created,leader:id,open,discord,logo,banner,members:{id:{role,joined}},
                 requests:{id:ts},events:[{at,kind,who,target}]}}
 invites: {id: {clan:KEY,to:id,by:id,at}}
Earlier stats data kept clans in aa-stats.json as {TAG:{tag,name,country,created,leader,members:{id:joinedTs}}}; they
are taken over on the first start (migrate())."""
import json,os,re,secrets,threading,time,unicodedata
from datastore import Store
TAG=re.compile(r'^[A-Za-z0-9_.!^=~*\-]{2,6}$')
NAME=re.compile(r"^[\w\-.'&!^:()\[\] ]{3,32}$",re.UNICODE)
RESERVED={'ADMIN','ADMINS','AAO','AAO285','AAC','STAFF','MOD','MODS','DEV','OWNER','GM','SYSTEM','SERVER','OFFICIAL','ARMY','USARMY'}
ROLES=('leader','officer','member')
RANK={'member':0,'officer':1,'leader':2}
MAX_MEMBERS=64;MAX_INVITES=30;INVITE_DAYS=14;KEEP_EVENTS=40;DESC_MAX=500;TAG_WAIT=86400
LIMITS={'create':(2,3600),'invite':(30,3600),'request':(10,3600),'any':(60,600)}
DISCORD=re.compile(r'^https://(discord\.gg|discord\.com/invite)/[A-Za-z0-9\-]{2,32}$')
# Clan avatar (logo) and banner (owner, 12 Nov 2026): data URLs like a player's (accounts.py MAX_AVATAR / MAX_BANNER)
IMAGE=re.compile(r'^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
IMAGES={'logo':(200*1024,'Clan avatar: PNG, JPEG or WebP up to 200 KB'),'banner':(400*1024,'Clan banner: PNG, JPEG or WebP up to 400 KB')}
class ClanError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status

def _norm_name(name):
 name=' '.join(''.join(c for c in str(name or '') if unicodedata.category(c)[0]!='C').split())
 return name
def _norm_desc(text):
 text=''.join(c for c in str(text or '') if unicodedata.category(c)[0]!='C' or c=='\n').replace('\r','')
 text=re.sub(r'\n{3,}','\n\n',text).strip()
 return text

class Clans:
 def __init__(self,path,accounts):
  self.path=str(path) if path else None;self.accounts=accounts;self.lock=threading.RLock();self.hits={}
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(self.path,'clans') if self.path else None
  data=(self.store.load() if self.store else None) or {}
  self.clans=data.get('clans',{});self.invites=data.get('invites',{});self._index=None
 def _save(self):
  self._index=None
  if not self.store:return
  self.store.save({'clans':self.clans,'invites':self.invites})
 def migrate(self,old):
  """Takes over clans written by the earlier stats store ({TAG:{...,members:{id:joinedTs}}}) once, when empty."""
  if self.clans or not old:return 0
  with self.lock:
   for key,c in old.items():
    mem={pid:{'role':'leader' if pid==c.get('leader') else 'member','joined':int(j or 0)} for pid,j in (c.get('members') or {}).items()}
    self.clans[str(c.get('tag') or key).upper()]={'tag':c.get('tag') or key,'name':c.get('name') or key,'description':c.get('description',''),'country':c.get('country'),
     'created':int(c.get('created') or time.time()),'leader':c.get('leader'),'open':False,'discord':c.get('discord'),'members':mem,'requests':{},'events':[]}
   self._save()
  return len(old)

 # Lookups
 def _uid(self,u):return u['id']
 def _user(self,uid):return self.accounts.by_id(uid)
 def index(self):
  """account id -> clan key (rebuilt after every change)."""
  if self._index is None:self._index={pid:k for k,c in self.clans.items() for pid in c['members']}
  return self._index
 def key_of(self,uid):return self.index().get(uid)
 def get(self,tag):return self.clans.get(str(tag or '').upper())
 def _clan(self,tag):
  c=self.get(tag)
  if not c:raise ClanError(404,'No clan with this tag')
  self._heal(c);return c
 def _heal(self,c):
  """Deleted accounts leave their clan; a clan without its leader gets the longest-serving officer (or member)."""
  gone=[pid for pid in c['members'] if not self._user(pid)]
  for pid in gone:c['members'].pop(pid,None)
  c['requests']={pid:ts for pid,ts in c.get('requests',{}).items() if self._user(pid)}
  if c['members'] and c.get('leader') not in c['members']:
   nxt=sorted(c['members'].items(),key=lambda x:(-RANK.get(x[1]['role'],0),x[1].get('joined',0)))[0][0]
   c['leader']=nxt;c['members'][nxt]['role']='leader';gone=gone or [None]
  if gone:
   if not c['members']:self._drop(c)
   self._save()
 def _drop(self,c):
  k=c['tag'].upper();self.clans.pop(k,None);self.invites={i:x for i,x in self.invites.items() if x['clan']!=k}
 def role_of(self,u):
  k=self.key_of(self._uid(u));return self.clans[k]['members'][self._uid(u)]['role'] if k else None
 def _event(self,c,kind,who=None,target=None,now=None):
  c.setdefault('events',[]).append({'at':int(now or time.time()),'kind':kind,'who':who,'target':target});del c['events'][:-KEEP_EVENTS]
 def _limit(self,u,kind,now):
  kinds=dict.fromkeys((kind,'any'))
  for k in kinds:
   n,win=LIMITS[k];key=(self._uid(u),k);hits=[x for x in self.hits.get(key,[]) if now-x<win]
   if len(hits)>=n:raise ClanError(429,'Too many clan actions, try again later')
   self.hits[key]=hits
  for k in kinds:self.hits[(self._uid(u),k)].append(now)
 def _expire(self,now):
  old=[i for i,x in self.invites.items() if now-x['at']>INVITE_DAYS*86400 or x['clan'] not in self.clans]
  for i in old:self.invites.pop(i,None)
  return bool(old)
 def _mine(self,u,need=None):
  """The actor's clan (and role); need = minimal role."""
  k=self.key_of(self._uid(u))
  if not k:raise ClanError(400,'You are not in a clan')
  c=self.clans[k];self._heal(c)
  if k not in self.clans:raise ClanError(400,'You are not in a clan')
  role=c['members'][self._uid(u)]['role']
  if need and RANK[role]<RANK[need]:raise ClanError(403,'Your clan role does not allow this')
  return c,role
 def _target(self,name):
  t=self.accounts.find(name)
  if not t:raise ClanError(404,'No such player')
  return t
 def _join(self,c,uid,now,via):
  if len(c['members'])>=MAX_MEMBERS:raise ClanError(409,f'The clan is full ({MAX_MEMBERS} members)')
  c['members'][uid]={'role':'member','joined':int(now)}
  for k,o in self.clans.items():o.get('requests',{}).pop(uid,None)
  self.invites={i:x for i,x in self.invites.items() if x['to']!=uid}
  self._event(c,'join',uid,via,now)

 # Validation
 def check_tag(self,tag,ignore=None):
  tag=str(tag or '').strip()
  if not TAG.match(tag) or not re.search(r'[A-Za-z0-9]',tag):raise ClanError(400,'Clan tag: 2-6 characters, letters, digits and = - _ . ! ^ ~ *')
  if tag.upper() in RESERVED:raise ClanError(400,'This tag is reserved')
  if tag.upper() in self.clans and tag.upper()!=ignore:raise ClanError(409,'This clan tag is taken')
  return tag
 def check_name(self,name,ignore=None):
  name=_norm_name(name)
  if not NAME.match(name) or not re.search(r'\w',name):raise ClanError(400,"Clan name: 3-32 characters, letters, digits, spaces and - _ . ' & ! ^ : ( ) [ ]")
  if name.replace(' ','').upper() in RESERVED:raise ClanError(400,'This name is reserved')
  if any(c['name'].lower()==name.lower() and k!=ignore for k,c in self.clans.items()):raise ClanError(409,'This clan name is taken')
  return name
 def _desc(self,text):
  text=_norm_desc(text)
  if len(text)>DESC_MAX:raise ClanError(400,f'Description: at most {DESC_MAX} characters')
  return text
 def _discord(self,url):
  url=str(url or '').strip()
  if url and not DISCORD.match(url):raise ClanError(400,'Discord link: https://discord.gg/<code>')
  return url or None

 # Actions (u = account dict of the signed-in player)
 def create(self,u,tag,name,description='',open_join=False,country=None,now=None):
  now=now or time.time()
  with self.lock:
   if self.key_of(self._uid(u)):raise ClanError(409,'You are already in a clan')
   tag=self.check_tag(tag);name=self.check_name(name);desc=self._desc(description)
   if country is not None and country!='' and not re.fullmatch(r'[a-z]{2}',str(country)):raise ClanError(400,'Unknown country')
   self._limit(u,'create',now)
   c={'tag':tag,'name':name,'description':desc,'country':country or u.get('country'),'created':int(now),'leader':self._uid(u),'open':bool(open_join),'discord':None,
      'members':{self._uid(u):{'role':'leader','joined':int(now)}},'requests':{},'events':[]}
   for o in self.clans.values():o.get('requests',{}).pop(self._uid(u),None)
   self.invites={i:x for i,x in self.invites.items() if x['to']!=self._uid(u)}
   self._event(c,'create',self._uid(u),None,now);self.clans[tag.upper()]=c;self._save()
  return self.brief(self._uid(u))
 def invite(self,u,name,now=None):
  now=now or time.time()
  with self.lock:
   c,_=self._mine(u,'officer');t=self._target(name);k=c['tag'].upper()
   if t is u:raise ClanError(400,'You cannot invite yourself')
   if self.key_of(t['id'])==k:raise ClanError(409,'This player is already in your clan')
   if self.key_of(t['id']):raise ClanError(409,'This player is already in a clan')
   if self.accounts.is_blocked(t,u):raise ClanError(403,'You cannot invite this player')
   self._expire(now)
   if any(x['clan']==k and x['to']==t['id'] for x in self.invites.values()):raise ClanError(409,'This player is already invited')
   self._limit(u,'invite',now)
   if t['id'] in c.get('requests',{}):self._join(c,t['id'],now,'request');self._save();return {'joined':True}
   if sum(1 for x in self.invites.values() if x['clan']==k)>=MAX_INVITES:raise ClanError(409,f'At most {MAX_INVITES} pending invites')
   i=secrets.token_hex(6);self.invites[i]={'clan':k,'to':t['id'],'by':self._uid(u),'at':int(now)};self._event(c,'invite',self._uid(u),t['id'],now);self._save()
  return {'invited':True,'id':i}
 def revoke(self,u,name):
  with self.lock:
   c,_=self._mine(u,'officer');t=self._target(name);k=c['tag'].upper();n=len(self.invites)
   self.invites={i:x for i,x in self.invites.items() if not (x['clan']==k and x['to']==t['id'])}
   if n==len(self.invites):raise ClanError(404,'No such invite')
   self._save()
  return {'ok':True}
 def accept(self,u,tag,now=None):
  now=now or time.time()
  with self.lock:
   self._expire(now);c=self._clan(tag);k=c['tag'].upper()
   if self.key_of(self._uid(u)):raise ClanError(409,'Leave your clan first')
   if not any(x['clan']==k and x['to']==self._uid(u) for x in self.invites.values()):raise ClanError(404,'No invite from this clan')
   self._join(c,self._uid(u),now,'invite');self._save()
  return self.brief(self._uid(u))
 def decline(self,u,tag):
  with self.lock:
   k=str(tag or '').upper();n=len(self.invites)
   self.invites={i:x for i,x in self.invites.items() if not (x['clan']==k and x['to']==self._uid(u))}
   if n==len(self.invites):raise ClanError(404,'No invite from this clan')
   self._save()
  return {'ok':True}
 def request(self,u,tag,now=None):
  """Join an open clan at once, or ask a closed one (joins at once when already invited)."""
  now=now or time.time()
  with self.lock:
   self._expire(now);c=self._clan(tag);k=c['tag'].upper();uid=self._uid(u)
   if self.key_of(uid)==k:raise ClanError(409,'You are already in this clan')
   if self.key_of(uid):raise ClanError(409,'Leave your clan first')
   if c['open'] or any(x['clan']==k and x['to']==uid for x in self.invites.values()):
    self._limit(u,'any',now);self._join(c,uid,now,'open' if c['open'] else 'invite');self._save();return {'joined':True,'clan':self.brief(uid)}
   if uid in c.get('requests',{}):raise ClanError(409,'You already asked to join this clan')
   self._limit(u,'request',now)
   if len(c.setdefault('requests',{}))>=100:raise ClanError(409,'This clan has too many open requests')
   c['requests'][uid]=int(now);self._save()
  return {'requested':True}
 def cancel_request(self,u,tag):
  with self.lock:
   c=self._clan(tag)
   if c.get('requests',{}).pop(self._uid(u),None) is None:raise ClanError(404,'No request to this clan')
   self._save()
  return {'ok':True}
 def answer(self,u,name,approve,now=None):
  now=now or time.time()
  with self.lock:
   c,_=self._mine(u,'officer');t=self._target(name)
   if t['id'] not in c.get('requests',{}):raise ClanError(404,'No request from this player')
   if approve:
    if self.key_of(t['id']):c['requests'].pop(t['id'],None);self._save();raise ClanError(409,'This player is already in a clan')
    self._join(c,t['id'],now,'request')
   else:c['requests'].pop(t['id'],None)
   self._save()
  return {'ok':True}
 def leave(self,u,now=None):
  now=now or time.time()
  with self.lock:
   c,role=self._mine(u)
   if role=='leader' and len(c['members'])>1:raise ClanError(409,'Transfer the leadership before you leave')
   c['members'].pop(self._uid(u),None)
   if not c['members']:self._drop(c)
   else:self._event(c,'leave',self._uid(u),None,now)
   self._save()
  return {'ok':True}
 def kick(self,u,name,now=None):
  now=now or time.time()
  with self.lock:
   c,role=self._mine(u,'officer');t=self._target(name)
   if t is u:raise ClanError(400,'Use Leave clan')
   m=c['members'].get(t['id'])
   if not m:raise ClanError(404,'This player is not in your clan')
   if RANK[m['role']]>=RANK[role]:raise ClanError(403,'You can remove only members with a lower clan role')
   c['members'].pop(t['id']);self._event(c,'kick',self._uid(u),t['id'],now);self._save()
  return {'ok':True}
 def set_role(self,u,name,role,now=None):
  now=now or time.time()
  if role not in ('officer','member'):raise ClanError(400,'Role: officer or member')
  with self.lock:
   c,_=self._mine(u,'leader');t=self._target(name);m=c['members'].get(t['id'])
   if not m:raise ClanError(404,'This player is not in your clan')
   if t is u:raise ClanError(400,'Use Transfer leadership')
   if m['role']!=role:m['role']=role;self._event(c,'promote' if role=='officer' else 'demote',self._uid(u),t['id'],now);self._save()
  return {'role':role}
 def transfer(self,u,name,now=None):
  now=now or time.time()
  with self.lock:
   c,_=self._mine(u,'leader');t=self._target(name);m=c['members'].get(t['id'])
   if not m:raise ClanError(404,'This player is not in your clan')
   if t is u:raise ClanError(400,'You are the leader already')
   m['role']='leader';c['members'][self._uid(u)]['role']='officer';c['leader']=t['id'];self._event(c,'transfer',self._uid(u),t['id'],now);self._save()
  return {'ok':True}
 def disband(self,u,confirm):
  with self.lock:
   c,_=self._mine(u,'leader')
   if str(confirm or '').upper()!=c['tag'].upper():raise ClanError(400,'Type the clan tag to confirm')
   self._drop(c);self._save()
  return {'ok':True}
 def settings(self,u,body):
  with self.lock:
   c,_=self._mine(u,'leader')
   desc=self._desc(body['description']) if 'description' in body else c.get('description','')
   disc=self._discord(body['discord']) if 'discord' in body else c.get('discord')
   country=body.get('country',c.get('country'))
   if country not in (None,'') and not re.fullmatch(r'[a-z]{2}',str(country)):raise ClanError(400,'Unknown country')
   c['description']=desc;c['discord']=disc;c['country']=country or None
   if 'open' in body:c['open']=bool(body['open'])
   self._save()
  return {'ok':True}
 def set_tag(self,u,new_tag,now=None):
  """The leader changes the clan tag (owner, 12 Nov 2026): the same rules as at creation, once per TAG_WAIT."""
  now=now or time.time()
  with self.lock:
   c,_=self._mine(u,'leader');k=c['tag'].upper();nt=self.check_tag(new_tag,ignore=k)
   if nt==c['tag']:return self.brief(self._uid(u))
   if c.get('tagChanged') and now-c['tagChanged']<TAG_WAIT:raise ClanError(429,'The clan tag can be changed once per 24 hours')
   nk=nt.upper();c['tag']=nt;c['tagChanged']=int(now)
   if nk!=k:
    self.clans.pop(k);self.clans[nk]=c
    for x in self.invites.values():
     if x['clan']==k:x['clan']=nk
   self._event(c,'tag',self._uid(u),nt,now);self._save()
  return self.brief(self._uid(u))
 def set_image(self,u,kind,data_url):
  """The leader sets (or with None removes) the clan's 'logo' or 'banner'."""
  if kind not in IMAGES:raise ClanError(400,'Unknown picture')
  limit,msg=IMAGES[kind]
  if data_url is not None and (not isinstance(data_url,str) or not IMAGE.match(data_url) or len(data_url)>limit*4//3+64):raise ClanError(400,msg)
  with self.lock:
   c,_=self._mine(u,'leader')
   if data_url is None:c.pop(kind,None)
   else:c[kind]=data_url
   self._save()
  return {'ok':True}

 # Staff (game admins and up, checked by the caller with staff.py's clan.manage power)
 def staff_rename(self,tag,name=None,new_tag=None):
  with self.lock:
   c=self._clan(tag);k=c['tag'].upper();before={'tag':c['tag'],'name':c['name']}
   if name is not None and name!='':c['name']=self.check_name(name,ignore=k)
   if new_tag and new_tag!=c['tag']:
    nt=self.check_tag(new_tag,ignore=k);nk=nt.upper()
    c['tag']=nt;self.clans.pop(k);self.clans[nk]=c
    for x in self.invites.values():
     if x['clan']==k:x['clan']=nk
   self._event(c,'rename',None,None);self._save()
  return {'before':before,'tag':c['tag'],'name':c['name']}
 def staff_disband(self,tag):
  with self.lock:
   c=self._clan(tag);self._drop(c);self._save()
  return {'tag':c['tag'],'name':c['name']}
 def staff_clear_images(self,tag):
  with self.lock:
   c=self._clan(tag);had=[k for k in IMAGES if c.pop(k,None)];self._save()
  return {'tag':c['tag'],'name':c['name'],'removed':had}

 # Views
 def brief(self,uid):
  k=self.key_of(uid)
  if not k:return None
  c=self.clans[k];return {'tag':c['tag'],'name':c['name'],'role':c['members'][uid]['role']}
 def _name(self,uid):
  x=self._user(uid);return x['username'] if x else None
 def mine(self,u,now=None):
  """What the launcher shows the signed-in player: own clan, invites received, requests sent and, for officers and
  the leader, the requests and invites waiting in their clan."""
  now=now or time.time()
  with self.lock:
   if self._expire(now):self._save()
   uid=self._uid(u);k=self.key_of(uid);out={'clan':None,'invites':[],'requests':[],'pending':None}
   if k:self._heal(self.clans[k]);k=self.key_of(uid)
   for i,x in sorted(self.invites.items(),key=lambda x:-x[1]['at']):
    c=self.clans.get(x['clan'])
    if x['to']==uid and c:out['invites'].append({'id':i,'tag':c['tag'],'name':c['name'],'by':self._name(x['by']),'at':x['at'],'members':len(c['members'])})
   for c in self.clans.values():
    if uid in c.get('requests',{}):out['requests'].append({'tag':c['tag'],'name':c['name'],'at':c['requests'][uid]})
   if k:
    c=self.clans[k];out['clan']=self.brief(uid)
    if RANK[out['clan']['role']]>=RANK['officer']:
     users=lambda ids:[x for x in ids if x[0]]
     out['pending']={'requests':users([(self._name(pid),ts) for pid,ts in sorted(c.get('requests',{}).items(),key=lambda x:x[1])]),
                     'invites':users([(self._name(x['to']),x['at']) for x in self.invites.values() if x['clan']==k])}
     out['pending']={kk:[{'name':n,'at':ts} for n,ts in v] for kk,v in out['pending'].items()}
  return out
 def viewer(self,u,tag):
  """The signed-in player's relation to one clan (which buttons the profile shows)."""
  c=self.get(tag)
  if not u or not c:return None
  uid=self._uid(u);k=c['tag'].upper();mine=self.key_of(uid)
  return {'role':c['members'][uid]['role'] if mine==k else None,'inClan':bool(mine),'invited':any(x['clan']==k and x['to']==uid for x in self.invites.values()),
          'requested':uid in c.get('requests',{})}
 def stats_view(self):
  """For stats_api.py: {KEY:{tag,name,country,created,leader,members:{id:joined},roles:{id:role},description,open,discord,logo,banner,events}}."""
  out={}
  for k,c in list(self.clans.items()):
   self._heal(c)
   if k not in self.clans:continue
   out[k]={'tag':c['tag'],'name':c['name'],'country':c.get('country'),'created':c.get('created'),'leader':c.get('leader'),'description':c.get('description',''),
           'open':bool(c.get('open')),'discord':c.get('discord'),'logo':c.get('logo'),'banner':c.get('banner'),'members':{pid:m.get('joined',0) for pid,m in c['members'].items()},
           'roles':{pid:m['role'] for pid,m in c['members'].items()},'events':c.get('events',[]),'requests':len(c.get('requests',{}))}
  return out
