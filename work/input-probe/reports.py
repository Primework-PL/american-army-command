"""Player reports from the Personnel Jacket: cheating (wallhack, aimbot, ghosting, speed hack, other), trolling, griefing,
offensive chat or name, other. The reporter is always the signed-in account. Limits: no self-reports, one open report per
reporter and player per 24 hours, at most 5 reports per reporter per hour. Reports persist in a JSON file for the admins."""
import json,os,threading,time,unicodedata
from datastore import Store
CATEGORIES={'cheating':{'wallhack','aimbot','ghosting','speedhack','other'},'trolling':set(),'griefing':set(),'abuse':set(),'other':set()}
MAX_DETAILS=500
class ReportError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status
class Reports:
 def __init__(self,path):
  self.path=path;self.lock=threading.Lock()
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(path,'reports',list_rows=('reports',)) if path else None
  self.items=((self.store.load() if self.store else None) or {}).get('reports',[])
 def _save(self):
  if not self.store:return
  self.store.save({'reports':self.items})
 def submit(self,reporter,target,category,kind=None,details='',now=None,evidence=None):
  """reporter: account dict; target: account dict of the reported player (None if no such player). evidence: copy of
  the reported chat or private message(s) ({'source':'lobby'|'dm','messages':[...]}), the only way staff see a DM."""
  now=now or time.time()
  if not target:raise ReportError(404,'No such player')
  if target['username'].lower()==reporter['username'].lower():raise ReportError(400,'You cannot report yourself')
  if category not in CATEGORIES:raise ReportError(400,'Choose a reason')
  kinds=CATEGORIES[category]
  if kinds and kind not in kinds:raise ReportError(400,'Choose the type of cheat')
  if not kinds:kind=None
  if not isinstance(details,str):details=''
  details=''.join(c for c in details if unicodedata.category(c)[0]!='C' or c in ' \n').strip()
  if len(details)>MAX_DETAILS:raise ReportError(400,f'Details longer than {MAX_DETAILS} characters')
  if category=='other' and not details:raise ReportError(400,'Describe what happened')
  rid=reporter.get('id') or reporter['username'].lower();tid=target.get('id') or target['username'].lower()
  with self.lock:
   mine=[r for r in self.items if r['reporterId']==rid]
   if any(r['targetId']==tid and now-r['at']<86400 for r in mine):raise ReportError(429,'You already reported this player today')
   if sum(1 for r in mine if now-r['at']<3600)>=5:raise ReportError(429,'Too many reports, try again later')
   r={'id':1+max([x['id'] for x in self.items] or [0]),'at':int(now),'reporter':reporter['username'],'reporterId':rid,
      'target':target['username'],'targetId':tid,'category':category,'kind':kind,'details':details,'status':'open'}
   if evidence:r['evidence']=evidence
   self.items.append(r);self._save()
  return {'id':r['id'],'status':'open'}

 def system_alert(self,target,details,evidence=None,now=None):
  """A report filed by the launcher itself (settings_policy.py: banned ini values), shown to staff like a player's
  report: reporter 'AAO285 Anticheat', category cheating/other. The same player with the same findings is reported
  once a day; returns the report id or None when it was a repeat."""
  now=now or time.time();tid=target.get('id') or target['username'].lower();details=str(details)[:MAX_DETAILS]
  with self.lock:
   if any(r.get('reporterId')=='system' and r['targetId']==tid and r['details']==details and now-r['at']<86400 for r in self.items):return None
   r={'id':1+max([x['id'] for x in self.items] or [0]),'at':int(now),'reporter':'AAO285 Anticheat','reporterId':'system',
      'target':target['username'],'targetId':tid,'category':'cheating','kind':'other','details':details,'status':'open'}
   if evidence:r['evidence']=evidence
   self.items.append(r);self._save()
  return r['id']
 def resolve(self,rid,status,note,by,now=None):
  """Admin console: close a report ('resolved' with an action or 'dismissed') with a note."""
  if status not in ('resolved','dismissed','open'):raise ReportError(400,'Bad status')
  with self.lock:
   r=next((x for x in self.items if x['id']==int(rid)),None)
   if not r:raise ReportError(404,'No such report')
   r.update({'status':status,'note':str(note or '')[:500],'handledBy':str(by),'handledAt':int(now or time.time())});self._save()
  return r
