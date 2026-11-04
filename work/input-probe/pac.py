"""PAC: Predator AntiCheat, server side (docs/PAC-PLAN.md).

The desktop app (and later the browser launcher) reports what its checks found; PAC decides and keeps the record:
  layer 'settings'  banned ini values (settings_policy.py), already set back by the app      -> 'fixed'  PAC-C01
  layer 'files'     game files that differ from pac-manifest.json or extra code files     -> 'block'  PAC-F01/F02
  layer 'process'   modules loaded into the game, known cheat tools                         -> 'review' PAC-P01
  any finding that matches a signature (exact SHA-256 of a cheat file, module or tool name)  -> 'ban'    PAC-S01
A ban is an account ban (accounts.ban, the same one admins give, reason "PAC ...") plus a hardware ban on the
machine id the app sends (a salted hash, never the raw id). Only signatures ban by themselves; everything else is a
record for staff (and a report in the reports inbox, reporter "PAC (Predator AntiCheat)").
Data: aa-pac.json {'detections': [...], 'hwbans': [...], 'signatures': [...]}.
"""
import json,os,re,threading,time,secrets

CODES={'settings':'PAC-C01','modified':'PAC-F01','extra':'PAC-F02','process':'PAC-P01','signature':'PAC-S01','hwban':'PAC-B01','manual':'PAC-M01'}
# Owner (4 Nov): Cheat Engine and the like have no business running next to a match: permanent ban. Tool signatures
# match running programs (process name or window title, lower case, substring); added at the first start, editable
# in the admin console.
DEFAULT_SIGNATURES=[('tool','cheat engine','Cheat Engine'),('tool','cheatengine','Cheat Engine'),('tool','artmoney','ArtMoney'),
 ('tool','speedhack','Speed hack'),('tool','speed gear','SpeedGear'),('tool','speederxp','SpeederXP'),('tool','game guardian','GameGuardian'),
 ('tool','extreme injector','Extreme Injector'),('tool','xenos injector','Xenos injector'),('tool','winject','Winject'),
 ('tool','shadowbot','ShadowBot'),('tool','shadow bot','ShadowBot'),('tool','x64dbg','x64dbg debugger'),('tool','ollydbg','OllyDbg debugger')]
SIG_KINDS=('sha256','module','tool')
MAX_FINDINGS=60;KEEP=5000
HEX64=re.compile(r'^[0-9a-f]{64}$')

class PacError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status

def _clean(s,n):return ''.join(c for c in str(s or '') if c.isprintable())[:n]

class Pac:
 def __init__(self,path,accounts,reports=None,chat=None):
  self.path=path;self.accounts=accounts;self.reports=reports;self.chat=chat;self.lock=threading.Lock()
  self.data={'detections':[],'hwbans':[],'signatures':[],'seeded':False}
  if path and os.path.exists(path):
   with open(path) as f:self.data.update(json.load(f))
  if not self.data.get('seeded'):
   for kind,value,name in DEFAULT_SIGNATURES:
    if not any(s['kind']==kind and s['value']==value for s in self.data['signatures']):
     self.data['signatures'].append({'id':secrets.token_hex(4),'kind':kind,'value':value,'name':name,'by':'PAC defaults','at':int(time.time())})
   self.data['seeded']=True;self._save()
 def _announce(self,player,what):
  """Red PAC line in the lobby chat for a permanent ban (players can react)."""
  if self.chat:
   try:self.chat.pac_ban(player,what)
   except Exception:pass
 def manual_ban(self,name,cheat,by,now=None):
  """Admin console: permanent ban for cheating, with the machine (last machine id PAC saw) and the chat line."""
  cheat=_clean(cheat,80).strip()
  if len(cheat)<3:raise PacError(400,'Name the cheat (shown in the ban reason and in the chat)')
  user=self.accounts._admin_user(name);reason=f"PAC {CODES['manual']}: {cheat}"
  b=self.accounts.ban(user['username'],None,reason,by);hw=self.last_hwid(user['username'])
  if hw and not self._hwban(hw,now):self.hwban(hw,user['username'],reason,by,now=now)
  self._announce(user['username'],cheat);return b
 def _save(self):
  if not self.path:return
  tmp=self.path+'.tmp'
  with open(tmp,'w') as f:json.dump(self.data,f,indent=1)
  os.replace(tmp,self.path)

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
  if not HEX64.match(str(hwid or '')):raise PacError(400,'No machine id for this player')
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
  h=self._hwban(hwid if HEX64.match(str(hwid or '')) else None,now)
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
  hw=hwid if HEX64.match(str(hwid or '')) else None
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
   self.accounts.ban(user['username'],None,reason,'PAC')
   if hw and not self._hwban(hw,now):self.hwban(hw,user['username'],reason,'PAC',now=now)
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
  return d
