"""PAC Anticheat 1.0, server side (docs/PAC-PLAN.md, docs/PAC-1.0.md).

The desktop app (and later the browser launcher) reports what its checks found; PAC decides and keeps the record:
  layer 'settings'  banned ini values (settings_policy.py), already set back by the app      -> 'fixed'  PAC-C01
  layer 'files'     game files that differ from pac-manifest.json or extra code files     -> 'block'  PAC-F01/F02
  layer 'process'   modules loaded into the game, known cheat tools                         -> 'review' PAC-P01
  any finding that matches a signature (exact SHA-256 of a cheat file, module or tool name)  -> 'ban'    PAC-S01
A ban is an account ban (accounts.ban, the same one admins give, reason "PAC ...") plus a hardware ban on the
machine id the app sends (a salted hash, never the raw id). Only signatures ban by themselves; everything else is a
record for staff (and a report in the reports inbox, reporter "PAC Anticheat").
PAC 1.0 (owner, 4 Nov; modelled on AntiCheat Inc's AA2 history): every sign-in, page visit and game start leaves an
identity record (IP, MAC addresses and machine id from the apps); every account has a PAC GUID (32 hex) and its 8-digit
short GUID; staff look players up by name, GUID, 8-digit GUID, IP or MAC and see linked accounts; a ban is a
PAC Anticheat ban (cheating) or a PAC Ban (anything else) and covers the account plus its IPs and MACs (net bans).
Public status on every tracker profile: clean (blue), cheater (red: a PAC Anticheat ban, ever), linked (orange:
shares an IP or MAC with a cheater), with the ban history.
Data: aa-pac.json {'detections','hwbans','signatures','logins','netbans','guidKey'}.
"""
import json,os,re,threading,time,secrets,hmac,hashlib
from datastore import Store

CODES={'settings':'PAC-C01','modified':'PAC-F01','extra':'PAC-F02','process':'PAC-P01','signature':'PAC-S01','hwban':'PAC-B01','manual':'PAC-M01'}
# Owner (4 Nov): Cheat Engine and the like have no business running next to a match: permanent ban. Tool signatures
# match running programs (process name or window title, lower case, substring); added at the first start, editable
# in the admin console.
DEFAULT_SIGNATURES=[('tool','cheat engine','Cheat Engine'),('tool','cheatengine','Cheat Engine'),('tool','artmoney','ArtMoney'),
 ('tool','speedhack','Speed hack'),('tool','speed gear','SpeedGear'),('tool','speederxp','SpeederXP'),('tool','game guardian','GameGuardian'),
 ('tool','extreme injector','Extreme Injector'),('tool','xenos injector','Xenos injector'),('tool','winject','Winject'),
 ('tool','shadowbot','ShadowBot'),('tool','shadow bot','ShadowBot'),('tool','x64dbg','x64dbg debugger'),('tool','ollydbg','OllyDbg debugger')]
SIG_KINDS=('sha256','module','tool')
MAX_FINDINGS=60;KEEP=5000;KEEP_LOGINS=50000;SAME_VISIT=600
# sign-in / visit / game-start records (they hold the IP address) are dropped after this many days (audit 5 Nov 2026)
KEEP_LOGIN_DAYS=int(os.environ.get('AAC_PAC_KEEP_DAYS','180'))
MAC=re.compile(r'^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$',re.I)
IPV=re.compile(r'^[0-9a-fA-F:.]{3,45}$')
BAN_KINDS=('anticheat','ban')
HEX64=re.compile(r'^[0-9a-f]{64}$')

class PacError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status

def _clean(s,n):return ''.join(c for c in str(s or '') if c.isprintable())[:n]

class Pac:
 def __init__(self,path,accounts,reports=None,chat=None):
  self.path=path;self.accounts=accounts;self.reports=reports;self.chat=chat;self.lock=threading.Lock()
  self.data={'detections':[],'hwbans':[],'signatures':[],'seeded':False,'logins':[],'netbans':[]}
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(path,'pac') if path else None
  loaded=self.store.load() if self.store else None
  if loaded:self.data.update(loaded)
  if not self.data.get('seeded'):
   for kind,value,name in DEFAULT_SIGNATURES:
    if not any(s['kind']==kind and s['value']==value for s in self.data['signatures']):
     self.data['signatures'].append({'id':secrets.token_hex(4),'kind':kind,'value':value,'name':name,'by':'PAC defaults','at':int(time.time())})
   self.data['seeded']=True;self._save()
  self._index=None
  if not self.data.get('guidKey'):self.data['guidKey']=secrets.token_hex(32);self._save()
  self.data.setdefault('logins',[]);self.data.setdefault('netbans',[])
  # MAC addresses are kept only as keyed hashes (security audit 5 Nov 2026): records from before become hashes too.
  moved=False
  for x in self.data['logins']:
   ms=x.get('mac') or []
   if any(MAC.match(str(m)) for m in ms):x['mac']=[self._mh(m) if MAC.match(str(m)) else m for m in ms];moved=True
  for b in self.data['netbans']:
   if b.get('kind')=='mac' and MAC.match(str(b.get('value',''))):b['value']=self._mh(b['value']);moved=True
   if b.get('kind')=='hw' and HEX64.match(str(b.get('value',''))):b['value']=self._hw(b['value']);moved=True
  for x in self.data['logins']:
   if HEX64.match(str(x.get('hw') or '')):x['hw']=self._hw(x['hw']);moved=True
  for x in self.data['detections']:
   if HEX64.match(str(x.get('hwid') or '')):x['hwid']=self._hw(x['hwid']);moved=True
  for x in self.data['hwbans']:
   if HEX64.match(str(x.get('hwid') or '')):x['hwid']=self._hw(x['hwid']);moved=True
  if moved:self._save()
 def _announce(self,player,what):
  """Red PAC line in the lobby chat for a permanent ban (players can react)."""
  if self.chat:
   try:self.chat.pac_ban(player,what)
   except Exception:pass
  if getattr(self,'discord',None):
   try:self.discord.pac_ban(player,what)
   except Exception:pass
 def manual_ban(self,name,cheat,by,now=None):
  """Admin console: permanent ban for cheating, with the machine (last machine id PAC saw) and the chat line."""
  cheat=_clean(cheat,80).strip()
  if len(cheat)<3:raise PacError(400,'Name the cheat (shown in the ban reason and in the chat)')
  user=self.accounts._admin_user(name);reason=f"PAC {CODES['manual']}: {cheat}"
  b=self._ban_account(user['username'],None,reason,by,'anticheat');hw=self.last_hwid(user['username'])
  if hw and not self._hwban(hw,now):self.hwban(hw,user['username'],reason,by,now=now)
  self.net_ban_for(user,reason,by,None,'anticheat',now)
  self._announce(user['username'],cheat);return b
 def _save(self):
  if self.store:self.store.save(self.data)

 # ---------- signatures ----------
 def _match(self,finding):
  sha=(finding.get('sha256') or '').lower();base=os.path.basename(finding.get('path') or '').lower();tool=(finding.get('detail') or '').lower()
  for s in self.data['signatures']:
   v=s['value']
   if s['kind']=='sha256' and sha and sha==v:return s
   if s['kind']=='module' and base and base==v:return s
   # tool: only the image name of the process counts (letters and digits compared, so 'Cheat Engine' matches
   # cheatengine-x86_64.exe). Window titles never ban: a browser tab about a cheat is not a cheat (audit 4 Nov).
   if s['kind']=='tool' and finding.get('kind')=='tool':
    img=re.sub(r'[^a-z0-9]','',os.path.basename(finding.get('path') or '').lower().removesuffix('.exe'));sig=re.sub(r'[^a-z0-9]','',v)
    if img and sig and sig in img:return s
  return None
 def add_signature(self,kind,value,name,by,now=None):
  kind=str(kind);value=str(value or '').strip().lower();name=_clean(name,80).strip()
  if kind not in SIG_KINDS:raise PacError(400,'Signature kind: sha256, module or tool')
  if kind=='sha256' and not HEX64.match(value):raise PacError(400,'SHA-256: 64 hex characters')
  if kind!='sha256' and not 2<=len(value)<=80:raise PacError(400,'Name: 2 to 80 characters')
  if len(name)<2:raise PacError(400,'Name the cheat (shown in the ban reason)')
  with self.lock:
   if any(s['kind']==kind and s['value']==value for s in self.data['signatures']):raise PacError(409,'Signature exists')
   s={'id':secrets.token_hex(4),'kind':kind,'value':value,'name':name,'by':str(by),'at':int(now or time.time())}
   self.data['signatures'].append(s);self._save()
  return s
 def remove_signature(self,sid):
  with self.lock:
   n=len(self.data['signatures']);self.data['signatures']=[s for s in self.data['signatures'] if s['id']!=sid]
   if len(self.data['signatures'])==n:raise PacError(404,'No such signature')
   self._save()

 # ---------- hardware bans ----------
 def _hwban(self,hwid,now):
  now=now or time.time()
  return next((b for b in self.data['hwbans'] if hwid and b['hwid']==hwid and (b.get('until') is None or b['until']>now)),None)
 def hwban(self,hwid,player,reason,by,until=None,now=None):
  hwid=self._hw(hwid)
  if not hwid:raise PacError(400,'No machine id for this player')
  with self.lock:
   b={'id':secrets.token_hex(4),'hwid':hwid,'player':player,'reason':_clean(reason,200),'by':str(by),'at':int(now or time.time()),'until':until}
   self.data['hwbans'].append(b);self._save()
  return b
 def lift_hwban(self,bid):
  with self.lock:
   n=len(self.data['hwbans']);self.data['hwbans']=[b for b in self.data['hwbans'] if b['id']!=bid]
   if len(self.data['hwbans'])==n:raise PacError(404,'No such hardware ban')
   self._save()
 def last_hwid(self,username):
  for d in reversed(self.data['detections']):
   if d['player'].lower()==username.lower() and d.get('hwid'):return d['hwid']
  return None

 # ---------- reports from the app ----------
 def status(self,user,hwid=None,now=None):
  """{'banned', 'code', 'reason', 'until'} for the launcher before Play (and at sign-in)."""
  b=self.accounts.active_ban(user,now) if user else None
  if b:return {'banned':True,'code':CODES['signature'] if str(b.get('reason','')).startswith('PAC') else 'BAN','reason':b.get('reason'),'until':b.get('until')}
  h=self._hwban(self._hw(hwid),now)
  if h:return {'banned':True,'code':CODES['hwban'],'reason':h['reason'],'until':h.get('until')}
  # What the PAC client watches for while the game runs (matched on the player's machine; only matches are sent).
  return {'banned':False,'watch':{'tools':sorted({s['value'] for s in self.data['signatures'] if s['kind']=='tool'}),
   'modules':sorted({s['value'] for s in self.data['signatures'] if s['kind']=='module'})}}
 def report(self,user,layer,findings,hwid=None,stage='',source='',ip='',now=None):
  now=now or time.time()
  if layer not in ('settings','files','process'):raise PacError(400,'Unknown PAC layer')
  if not isinstance(findings,list):raise PacError(400,'Findings must be a list')
  rows=[]
  for f in findings[:MAX_FINDINGS]:
   if not isinstance(f,dict):continue
   rows.append({'kind':_clean(f.get('kind'),20),'path':_clean(f.get('path'),200),'size':f.get('size') if isinstance(f.get('size'),int) else None,
    'sha256':(_clean(f.get('sha256'),64).lower() if HEX64.match(str(f.get('sha256') or '').lower()) else None),'detail':_clean(f.get('detail'),200)})
  hw=self._hw(hwid)
  sig=next((s for s in map(self._match,rows) if s),None)
  if sig:action,code='ban',CODES['signature']
  elif layer=='settings':action,code='fixed',CODES['settings']
  elif layer=='files':
   kinds={r['kind'] for r in rows}
   action,code=('block',CODES['modified']) if 'modified' in kinds else ('block',CODES['extra']) if 'extra-code' in kinds else ('ok',None)
  else:action,code=('review',CODES['process']) if rows else ('ok',None)
  if action=='ok':return {'action':'ok'}
  d={'id':secrets.token_hex(5),'at':int(now),'player':user['username'],'playerId':user.get('id'),'layer':layer,'stage':_clean(stage,20),
     'source':_clean(source,30),'action':action,'code':code,'findings':rows,'hwid':hw,'ip':_clean(ip,45),'status':'open'}
  if sig:d['signature']={'id':sig['id'],'name':sig['name']}
  with self.lock:
   self.data['detections'].append(d);self.data['detections']=self.data['detections'][-KEEP:];self._save()
  if sig:
   reason=f"PAC {code}: {sig['name']}"
   self._ban_account(user['username'],None,reason,'PAC','anticheat')
   if hw and not self._hwban(hw,now):self.hwban(hw,user['username'],reason,'PAC',now=now)
   self.record(user,ip,'pac',hw,None,now);self.net_ban_for(user,reason,'PAC',None,'anticheat',now)
   self._announce(user['username'],sig['name'])
  if self.reports:
   what='; '.join((r['kind']+' '+r['path']+(' '+r['detail'] if r['detail'] else '')).strip() for r in rows[:6])
   self.reports.system_alert(user,f"PAC {code} ({action}, {layer}, {d['stage'] or 'n/a'}): {what}"[:500])
  return {'action':action,'code':code,'id':d['id']}

 # ---------- admin console ----------
 def admin_view(self,query=None):
  q=(query or {}).get('q','').strip().lower();st=(query or {}).get('status','')
  rows=[d for d in reversed(self.data['detections']) if (not q or q in d['player'].lower()) and (not st or d.get('status')==st)][:300]
  return {'detections':rows,'hwbans':list(reversed(self.data['hwbans'])),'signatures':list(reversed(self.data['signatures'])),'codes':CODES,
          'open':sum(1 for d in self.data['detections'] if d.get('status')=='open')}
 def set_status(self,did,status,note,by,now=None):
  if status not in ('open','cleared','confirmed'):raise PacError(400,'Status: open, cleared or confirmed')
  with self.lock:
   d=next((x for x in self.data['detections'] if x['id']==did),None)
   if not d:raise PacError(404,'No such detection')
   d.update({'status':status,'note':_clean(note,300),'handledBy':str(by),'handledAt':int(now or time.time())});self._save()
  # False alarm on a signature ban: the automatic ban goes (account, net bans, machine); a staff ban stays (audit 4 Nov).
  if status=='cleared' and d.get('action')=='ban':
   u=self.accounts.find(d['player']) if hasattr(self.accounts,'find') else None;b=self.accounts.active_ban(u) if u else None
   if b and str(b.get('reason','')).startswith('PAC '+CODES['signature']):
    self.pac_unban(u['username'],by);d['lifted']=True
  return d

 # ---------- PAC 1.0: identity records, GUIDs, statuses, net bans, lookup ----------
 def guid(self,user):
  """PAC GUID: 32 hex characters, stable for the account (keyed hash of its id, so it reveals nothing)."""
  return hmac.new(bytes.fromhex(self.data['guidKey']),str(user.get('id') or user['username']).encode(),hashlib.sha256).hexdigest()[:32].upper()
 def guid8(self,user):return self.guid(user)[-8:]
 def _mh(self,mac):
  """Keyed hash of one MAC address (HMAC-SHA256 with this server's secret key): bans and staff matches still work, the
  address itself is not stored."""
  m=str(mac or '').strip().upper().replace('-',':')
  return 'mac:'+hmac.new(bytes.fromhex(self.data['guidKey']),('mac:'+m).encode(),hashlib.sha256).hexdigest()[:24]
 def _hw(self,hwid):
  """Machine id as stored: hw:+HMAC-SHA256(this server's key, the app's SHA-256 of the machine id). The app's value uses a
  public prefix, so the server keys it again (security audit 5 Nov 2026, #25). Already keyed values pass through."""
  v=str(hwid or '').strip().lower()
  if v.startswith('hw:') and re.fullmatch(r'hw:[0-9a-f]{40}',v):return v
  if not HEX64.match(v):return None
  return 'hw:'+hmac.new(bytes.fromhex(self.data['guidKey']),('hw:'+v).encode(),hashlib.sha256).hexdigest()[:40]
 def _macs(self,macs):
  out=[]
  for m in macs if isinstance(macs,list) else []:
   m=str(m or '').strip().upper().replace('-',':')
   if MAC.match(m) and m not in ('00:00:00:00:00:00','FF:FF:FF:FF:FF:FF') and m not in out:out.append(m)
  return [self._mh(m) for m in out[:8]]
 def record(self,user,ip,source,hwid=None,macs=None,now=None):
  """One identity record (sign-in, visit, game start, PAC check). Repeats within 10 minutes only refresh the time."""
  if not user:return
  now=int(now or time.time());ip=str(ip or '')[:45] if IPV.match(str(ip or '')) else '';hw=self._hw(hwid);mc=self._macs(macs)
  src=_clean(source,20) or 'web'
  with self.lock:
   L=self.data['logins']
   for x in reversed(L[-200:]):
    if x['u']==user.get('id'):
     if x['ip']==ip and x.get('src')==src and (x.get('hw')==hw or not hw) and (not mc or set(mc)<=set(x.get('mac') or [])) and now-x['last']<SAME_VISIT:
      x['last']=now;x['n']=x.get('n',1)+1;return
     break
   L.append({'u':user.get('id'),'name':user['username'],'at':now,'last':now,'ip':ip,'mac':mc,'hw':hw,'src':src,'n':1})
   if L and L[0].get('last',now)<now-KEEP_LOGIN_DAYS*86400:L[:]=[x for x in L if x.get('last',now)>=now-KEEP_LOGIN_DAYS*86400]
   del L[:-KEEP_LOGINS];self._index=None;self._save()
 def _idx(self):
  """value -> account ids, per kind (ip, mac, hw); rebuilt after new records."""
  if self._index is None:
   ix={'ip':{},'mac':{},'hw':{}}
   for x in self.data['logins']:
    if x['ip']:ix['ip'].setdefault(x['ip'],set()).add(x['u'])
    for m in x.get('mac') or []:ix['mac'].setdefault(m,set()).add(x['u'])
    if x.get('hw'):ix['hw'].setdefault(x['hw'],set()).add(x['u'])
   self._index=ix
  return self._index
 def identity(self,user):
  """IPs, MACs and machine ids an account was seen with: {kind: {value: {first,last,count}}}."""
  out={'ip':{},'mac':{},'hw':{}};uid=user.get('id')
  for x in self.data['logins']:
   if x['u']!=uid:continue
   for kind,vals in (('ip',[x['ip']] if x['ip'] else []),('mac',x.get('mac') or []),('hw',[x['hw']] if x.get('hw') else [])):
    for v in vals:
     e=out[kind].setdefault(v,{'first':x['at'],'last':x['last'],'count':0});e['last']=max(e['last'],x['last']);e['count']+=x.get('n',1)
  return out
 def linked(self,user):
  """Other accounts sharing an IP, a MAC or a machine id: [{account, via: [kind:value]}]."""
  ix=self._idx();me=user.get('id');idt=self.identity(user);links={}
  for kind in ('ip','mac','hw'):
   for v in idt[kind]:
    for uid in ix[kind].get(v,()):
     if uid!=me:links.setdefault(uid,[]).append(kind+':'+v)
  out=[]
  for uid,via in links.items():
   u=self.accounts.by_id(uid)
   if u:out.append({'user':u,'via':via})
  return out
 @staticmethod
 def _history(user):
  return [b for b in (user.get('banHistory') or []) if isinstance(b,dict)]
 def _is_cheater(self,user):
  return any(b.get('type')=='anticheat' or str(b.get('reason','')).startswith('PAC PAC-') for b in self._history(user))
 def player_status(self,user,now=None):
  """clean (blue) / cheater (red) / linked (orange: shares an IP or MAC with a cheater). Machine ids count too."""
  if self._is_cheater(user):return 'cheater'
  for l in self.linked(user):
   if self._is_cheater(l['user']):return 'linked'
  return 'clean'
 def ban_history(self,user,public=False):
  now=time.time();out=[]
  for b in self._history(user):
   kind=b.get('type') or ('anticheat' if str(b.get('reason','')).startswith('PAC PAC-') else 'ban')
   active=user.get('ban') is b or (user.get('ban') and user['ban'].get('at')==b.get('at') and user['ban'].get('reason')==b.get('reason'))
   if active and b.get('until') and b['until']<=now:active=False
   row={'type':kind,'reason':b.get('reason') or '','at':b.get('at'),'until':b.get('until'),'active':bool(active),'lifted':b.get('liftedAt')}
   row['by']='PAC' if b.get('by')=='PAC' else 'Staff' if public else b.get('by')
   out.append(row)
  return out
 def public_profile(self,name):
  u=self.accounts.find(name)
  if not u:raise PacError(404,'No such player')
  return {'name':u['username'],'guid':self.guid(u),'guid8':self.guid8(u),'status':self.player_status(u),'bans':self.ban_history(u,True),
          'names':[h['name'] for h in self.accounts.name_history(u)][:10]}
 def public_search(self,q,limit=50):
  """Players by name (current or earlier), PAC GUID or 8-digit GUID. IPs and MACs are for staff only."""
  q=str(q or '').strip()
  if len(q)<2:return []
  ql=q.lower();qh=re.sub(r'[^0-9A-Fa-f]','',q).upper();out=[]
  for u in self.accounts.data['users'].values():
   g=self.guid(u)
   if (len(qh)==32 and g==qh) or (len(qh)==8 and g.endswith(qh)) or ql in u['username'].lower() or any(ql in str(h.get('name','')).lower() for h in u.get('nameHistory',[])):
    b=self.accounts.active_ban(u)
    out.append({'name':u['username'],'guid8':g[-8:],'status':self.player_status(u),'banned':bool(b),'banType':(b or {}).get('type')})
    if len(out)>=limit:break
  return out

 # ---------- bans: account + its IPs and MACs ----------
 def _ban_account(self,name,until,reason,by,kind):
  try:return self.accounts.ban(name,until,reason,by,kind=kind)
  except TypeError:return self.accounts.ban(name,until,reason,by)
 def net_ban_for(self,user,reason,by,until,kind,now=None):
  """Net bans for every IP, MAC and machine id the account was seen with."""
  now=int(now or time.time());idt=self.identity(user);n=0
  with self.lock:
   for k in ('ip','mac','hw'):
    for v in idt[k]:
     if any(b['kind']==k and b['value']==v and b['player']==user['username'] and (b.get('until') is None or b['until']>now) for b in self.data['netbans']):continue
     self.data['netbans'].append({'id':secrets.token_hex(4),'kind':k,'value':v,'player':user['username'],'type':kind,'reason':_clean(reason,200),'by':str(by),'at':now,'until':until});n+=1
   if n:self._save()
  return n
 def pac_ban(self,name,kind,reason,days,by,net=True,now=None):
  """Admin console: PAC Anticheat ban (cheating, permanent unless days) or PAC Ban (any other reason)."""
  if kind not in BAN_KINDS:raise PacError(400,'Ban type: anticheat or ban')
  reason=_clean(reason,200).strip()
  if len(reason)<3:raise PacError(400,'Give the reason (shown on the player\'s PAC profile)')
  user=self.accounts._admin_user(name);now=int(now or time.time())
  until=now+int(float(days)*86400) if days not in (None,'',0,'0') else None
  full=('PAC Anticheat: ' if kind=='anticheat' else 'PAC Ban: ')+reason
  b=self._ban_account(user['username'],until,full,by,kind)
  nb=self.net_ban_for(user,full,by,until,kind,now) if net else 0
  if kind=='anticheat' and until is None:self._announce(user['username'],reason)
  return {'ban':b,'netBans':nb}
 def pac_unban(self,name,by):
  user=self.accounts._admin_user(name)
  self.accounts.unban(user['username'])
  with self.lock:
   n=len(self.data['netbans']);self.data['netbans']=[b for b in self.data['netbans'] if b['player'].lower()!=user['username'].lower()]
   self.data['hwbans']=[b for b in self.data['hwbans'] if b['player'].lower()!=user['username'].lower()]
   self._save()
  return {'liftedNetBans':n-len(self.data['netbans'])}
 def lift_netban(self,bid):
  with self.lock:
   n=len(self.data['netbans']);self.data['netbans']=[b for b in self.data['netbans'] if b['id']!=bid]
   if len(self.data['netbans'])==n:raise PacError(404,'No such net ban')
   self._save()
 def gate(self,ip=None,hwid=None,macs=None,now=None):
  """None, or the net ban that stops this connection (sign-in, sign-up, game start, PAC check)."""
  now=now or time.time();vals={('ip',str(ip or '')),('hw',self._hw(hwid) or '')}|{('mac',m) for m in self._macs(macs)}
  for b in self.data['netbans']:
   if (b['kind'],b['value']) in vals and (b.get('until') is None or b['until']>now):return b
  h=self._hwban(self._hw(hwid),now)
  if h:return {'kind':'hw','value':self._hw(hwid),'player':h['player'],'type':'anticheat','reason':h['reason'],'until':h.get('until')}
  return None
 def gate_check(self,ip=None,hwid=None,macs=None):
  b=self.gate(ip,hwid,macs)
  if b:
   until='permanently' if not b.get('until') else 'until '+time.strftime('%Y-%m-%d %H:%M UTC',time.gmtime(b['until']))
   what={'ip':'This network (IP address)','mac':'This computer (MAC address)','hw':'This computer'}[b['kind']]
   raise PacError(403,f"{what} is banned {until} by PAC Anticheat. Reason: {b.get('reason') or 'not given'}")

 # ---------- staff lookup ----------
 LOOKUP_TYPES=('auto','name','prevname','guid','guid8','ip','mac')
 def lookup(self,q,kind='auto',limit=200):
  q=str(q or '').strip();kind=kind if kind in self.LOOKUP_TYPES else 'auto'
  if not q:return {'type':kind,'results':[]}
  qh=re.sub(r'[^0-9A-Fa-f]','',q).upper()
  if kind=='auto':
   kind='mac' if MAC.match(q) else 'ip' if re.match(r'^\d{1,3}(\.\d{1,3}){1,3}\.?$',q) or (':' in q and IPV.match(q)) else 'guid' if len(q)==32 and len(qh)==32 else 'guid8' if len(q)==8 and len(qh)==8 and not q.isalpha() else 'name'
  users=list(self.accounts.data['users'].values());hits={}
  if kind in ('name','prevname'):
   ql=q.lower()
   for u in users:
    if (kind=='name' and ql in u['username'].lower()) or any(ql in str(h.get('name','')).lower() for h in u.get('nameHistory',[])):hits[u['id']]='name'
  elif kind in ('guid','guid8'):
   for u in users:
    g=self.guid(u)
    if (kind=='guid' and g==qh) or (kind=='guid8' and g.endswith(qh)):hits[u['id']]=kind
  else:
   v=self._mh(q) if kind=='mac' else q
   for x in self.data['logins']:
    if (kind=='ip' and x['ip'].startswith(v)) or (kind=='mac' and v in (x.get('mac') or [])):hits[x['u']]=kind+':'+(x['ip'] if kind=='ip' else v)
  out=[]
  for uid,why in list(hits.items())[:limit]:
   u=self.accounts.by_id(uid)
   if not u:continue
   last=next((x for x in reversed(self.data['logins']) if x['u']==uid),None)
   out.append({'name':u['username'],'guid':self.guid(u),'guid8':self.guid8(u),'status':self.player_status(u),'banned':bool(self.accounts.active_ban(u)),
               'lastSeen':last['last'] if last else None,'lastIp':last['ip'] if last else None,'match':why})
  out.sort(key=lambda r:-(r['lastSeen'] or 0))
  return {'type':kind,'results':out}
 def profile(self,name):
  """Staff view of one player: identity, linked accounts, logins, bans, detections."""
  u=self.accounts._admin_user(name);idt=self.identity(u);uid=u.get('id')
  def rows(k):return sorted(({'value':v,**e} for v,e in idt[k].items()),key=lambda r:-r['last'])
  links=[{'name':l['user']['username'],'status':self.player_status(l['user']),'banned':bool(self.accounts.active_ban(l['user'])),'via':l['via'][:6]} for l in self.linked(u)]
  links.sort(key=lambda r:(r['status']!='cheater',r['name'].lower()))
  logins=[{k:x.get(k) for k in ('at','last','ip','mac','src','n')} for x in reversed(self.data['logins']) if x['u']==uid][:200]
  nb=[b for b in self.data['netbans'] if b['player'].lower()==u['username'].lower()]
  return {'name':u['username'],'guid':self.guid(u),'guid8':self.guid8(u),'status':self.player_status(u),'created':u.get('created'),'email':u.get('email') or '',
   'names':self.accounts.name_history(u),'ips':rows('ip'),'macs':rows('mac'),'machines':rows('hw'),'linked':links,'logins':logins,
   'bans':self.ban_history(u),'activeBan':self.accounts.active_ban(u),'netBans':nb,
   'detections':[d for d in reversed(self.data['detections']) if d.get('playerId')==uid or d['player'].lower()==u['username'].lower()][:100]}
 APP_SOURCES=('desktop','xp','game','pac')
 @staticmethod
 def same_net(a,b):
  """Same provider network: IPv4 /16, IPv6 /48. Carrier NAT hands one home several public addresses (4 Nov: the app
  checked in from 176.124.190.10, the game came from .7), so the game's IP is not always the app's."""
  a,b=str(a or ''),str(b or '')
  if not a or not b:return False
  if ':' in a or ':' in b:return a.split(':')[:3]==b.split(':')[:3]
  return a.split('.')[:2]==b.split('.')[:2]
 def recent_account(self,ip,name=None,within=6*3600,now=None):
  """Account whose desktop app / XP launcher checked in from this IP lately: who a native PC client is (the original
  ArmyOps.exe has no session of its own). Several players behind one router: the one whose name is the in-game name.
  None when no app came from there."""
  now=now or time.time();first=None;near=None;n=str(name or '').lower()
  for x in reversed(self.data['logins']):
   if now-x['last']>within:break
   if not str(x.get('src','')).startswith(self.APP_SOURCES):continue
   if x['ip']==ip:
    if not n or str(x.get('name','')).lower()==n:return self.accounts.by_id(x['u'])
    first=first or x
   # the in-game name's own app, from the same network, in the last 15 minutes (carrier NAT)
   elif n and near is None and str(x.get('name','')).lower()==n and now-x['last']<900 and self.same_net(x['ip'],ip):near=x
  x=near or first
  return self.accounts.by_id(x['u']) if x else None
 # ---------- heartbeat while the game runs ----------
 def heartbeat(self,user,ip,hwid=None,macs=None,source='desktop',now=None):
  """The app says every 60 s that this computer still runs the game through the launcher. Marks the account as using a
  heartbeat-capable app (from then on our servers require the beats). -> {'banned', 'code', 'reason'}."""
  now=int(now or time.time());src=_clean(source,20) or 'desktop'
  if not str(src).startswith(self.APP_SOURCES):src='desktop'
  self.record(user,ip,src,hwid,macs,now)
  with self.lock:
   hb=self.data.setdefault('hbUsers',{});first=user.get('id') not in hb;hb[user.get('id')]=now
   if first:self._save()
  g=self.gate(ip,hwid,macs,now)
  if g:return {'banned':True,'code':CODES['hwban'],'reason':g.get('reason')}
  return {'banned':False,'every':60}
 def hb_capable(self,user):return bool(user and user.get('id') in self.data.get('hbUsers',{}))
 def last_beat(self,user,ip):
  """Seconds since this account's app last checked in from this IP (None: never)."""
  uid=user.get('id') if user else None
  for x in reversed(self.data['logins']):
   if x['u']==uid and self.same_net(x['ip'],ip) and str(x.get('src','')).startswith(self.APP_SOURCES):return max(0,int(time.time()-x['last']))
  return None
 def netbans_view(self):
  now=time.time();return [b for b in reversed(self.data['netbans']) if b.get('until') is None or b['until']>now][:500]
