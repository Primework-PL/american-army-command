"""Bug reports from the launcher (Help > Report a bug, the account menu, the game bar). docs/BUG-REPORTS.md has the API.

Built after how GitHub issue forms, Sentry user feedback and in-game reporters work: a category first, a short title, what
happened, optional steps to reproduce, an optional screenshot (the game's last frame or an uploaded picture) and
diagnostics the launcher collects (browser, OS, GPU and renderer, FPS, server and map, build, last log lines), which the
player sees before sending and can leave out.

- Signed-in players and guests can send; a guest may leave an e-mail (only the admin console shows it, never play).
- Limits: 60 s between two reports, 5 per hour and 15 per day per account; guests 2 per hour and 5 per day per address.
- Screenshot: PNG, JPEG or WebP only (checked by the file's first bytes), at most 700 KB, stored next to the JSON file in
  bug-shots/<id>.<ext>; only the reporter and staff can open it.
- Status: new, confirmed, in_progress, fixed, wont_fix, duplicate (of another report). Staff assign a report to a staff
  member, change the status and comment; a comment is internal (staff only) unless marked public. Every staff change
  and every public comment sets 'unseen' for the reporter, so the launcher shows a dot and "My reports" lists it.
- History keeps who changed what and when; the callers write the same change to the audit log."""
import base64,json,os,re,threading,time,unicodedata
from datastore import Store
CATEGORIES=('crash','graphics','sound','controls','network','website','account','other')
STATUSES=('new','confirmed','in_progress','fixed','wont_fix','duplicate')
OPEN=('new','confirmed','in_progress')
TITLE=(6,120);DESCRIPTION=(10,4000);STEPS=2000;COMMENT=2000;SHOT_MAX=700*1024
LIMITS={'user':{'gap':60,'hour':5,'day':15},'guest':{'gap':60,'hour':2,'day':5}}
EMAIL=re.compile(r'^[^@\s]{1,64}@[^@\s]{1,190}\.[A-Za-z]{2,24}$')
# Diagnostics the launcher may send; anything else is dropped. Text fields are cut to 200 characters, the log to 80 lines.
DIAG_KEYS=('launcher','game','browser','userAgent','os','platform','language','gpu','renderer','webgpu','fps','server','serverAddress','map',
 'inGame','display','viewport','memory','cores','crossOriginIsolated','storageUsed','storageQuota','audio','ping','online','url','time')
MAGIC=((b'\x89PNG\r\n\x1a\n','png'),(b'\xff\xd8\xff','jpg'),(b'RIFF','webp'))
class BugError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status
def clean(text,keep_lines=True):
 """Drop control characters (newlines and tabs stay when keep_lines), trim, collapse runs of blank lines."""
 if not isinstance(text,str):return ''
 out=''.join(c for c in text if unicodedata.category(c)[0]!='C' or (keep_lines and c in '\n\t'))
 out=re.sub(r'\n{3,}','\n\n',out.replace('\r','')).strip()
 return out if keep_lines else ' '.join(out.split())
def clean_diag(d):
 if not isinstance(d,dict):return None
 out={}
 for k in DIAG_KEYS:
  v=d.get(k)
  if isinstance(v,bool) or v is None:
   if v is not None:out[k]=v
  elif isinstance(v,(int,float)):out[k]=round(v,2) if isinstance(v,float) else v
  elif isinstance(v,str):out[k]=clean(v,False)[:200]
  elif isinstance(v,dict):out[k]={str(a)[:40]:(b if isinstance(b,(int,float,bool)) else clean(str(b),False)[:120]) for a,b in list(v.items())[:12]}
 log=d.get('log')
 if isinstance(log,list):out['log']=[clean(str(x),False)[:300] for x in log[-80:]]
 return out or None
def decode_shot(data_url):
 """data:image/...;base64,... -> (bytes, ext). Size and the real file type are checked."""
 if not isinstance(data_url,str) or not data_url.startswith('data:image/'):raise BugError(400,'Screenshot: images only (PNG, JPEG or WebP)')
 head,_,b64=data_url.partition(',')
 if ';base64' not in head:raise BugError(400,'Screenshot: images only (PNG, JPEG or WebP)')
 if len(b64)>SHOT_MAX*4//3+8:raise BugError(413,'Screenshot larger than 700 KB')
 try:raw=base64.b64decode(b64,validate=True)
 except Exception:raise BugError(400,'Screenshot: broken image data')
 if len(raw)>SHOT_MAX:raise BugError(413,'Screenshot larger than 700 KB')
 for magic,ext in MAGIC:
  if raw.startswith(magic) and (ext!='webp' or raw[8:12]==b'WEBP'):return raw,ext
 raise BugError(400,'Screenshot: images only (PNG, JPEG or WebP)')

class Bugs:
 def __init__(self,path):
  self.path=str(path) if path else None;self.lock=threading.Lock()
  self.shots=os.path.join(os.path.dirname(self.path),'bug-shots') if self.path else None
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(self.path,'bugs',list_rows=('bugs',)) if self.path else None
  data=(self.store.load() if self.store else None) or {}
  self.items=data.get('bugs',[]);self.guest_sent={}
 def _save(self):
  if not self.store:return
  self.store.save({'bugs':self.items})
 def get(self,bid):
  try:bid=int(bid)
  except (TypeError,ValueError):return None
  return next((b for b in self.items if b['id']==bid),None)
 def _need(self,bid):
  b=self.get(bid)
  if not b:raise BugError(404,'No such bug report')
  return b

 # Reporter side
 def _limit(self,times,kind,now):
  L=LIMITS[kind]
  if times and now-max(times)<L['gap']:raise BugError(429,'Wait a minute before sending another report')
  if sum(1 for x in times if now-x<3600)>=L['hour'] or sum(1 for x in times if now-x<86400)>=L['day']:raise BugError(429,'Too many reports, try again later')
 def submit(self,reporter,body,ip='',now=None):
  """reporter: account dict or None (guest). body: category, title, description, steps, diagnostics (or None when the
  player left them out), screenshot (data URL or None), email (guests). Returns {'id','status'}."""
  now=now or time.time();body=body if isinstance(body,dict) else {}
  cat=body.get('category')
  if cat not in CATEGORIES:raise BugError(400,'Choose a category')
  title=clean(body.get('title'),False);desc=clean(body.get('description'));steps=clean(body.get('steps'))
  if not TITLE[0]<=len(title)<=TITLE[1]:raise BugError(400,f'Title: {TITLE[0]} to {TITLE[1]} characters')
  if not DESCRIPTION[0]<=len(desc)<=DESCRIPTION[1]:raise BugError(400,f'Describe what happened ({DESCRIPTION[0]} to {DESCRIPTION[1]} characters)')
  if len(steps)>STEPS:raise BugError(400,f'Steps longer than {STEPS} characters')
  email=''
  if reporter is None:
   email=clean(body.get('email'),False)[:254]
   if email and not EMAIL.match(email):raise BugError(400,'This e-mail address does not look right')
  shot=decode_shot(body['screenshot']) if body.get('screenshot') else None
  diag=clean_diag(body.get('diagnostics'))
  with self.lock:
   if reporter is not None:
    rid=reporter.get('id') or reporter['username'].lower()
    self._limit([b['at'] for b in self.items if b.get('reporterId')==rid],'user',now)
   else:
    key=str(ip or '?');times=[x for x in self.guest_sent.get(key,[]) if now-x<86400]
    self._limit(times,'guest',now);times.append(now);self.guest_sent[key]=times;rid=None
   b={'id':1+max([x['id'] for x in self.items] or [0]),'at':int(now),'updated':int(now),'category':cat,'title':title,'description':desc,'steps':steps,
      'reporter':reporter['username'] if reporter else None,'reporterId':rid,'guest':reporter is None,'status':'new','assignee':None,'duplicateOf':None,
      'diagnostics':diag,'screenshot':None,'comments':[],'history':[],'unseen':False}
   if email:b['email']=email
   if shot:
    os.makedirs(self.shots,exist_ok=True,mode=0o700) if self.shots else None
    if self.shots:
     name=f"{b['id']}.{shot[1]}"
     with open(os.path.join(self.shots,name),'wb') as f:f.write(shot[0])
     b['screenshot']=name
   self.items.append(b);self._save()
  return {'id':b['id'],'status':'new'}
 def owns(self,user,b):return bool(user) and b.get('reporterId')==(user.get('id') or user['username'].lower())
 def mine(self,user):
  """The reporter's own reports, newest first, with status, public comments and history (no internal notes)."""
  return [self.view(b,staff=False) for b in sorted((b for b in self.items if self.owns(user,b)),key=lambda b:-b['at'])]
 def unseen(self,user):return sum(1 for b in self.items if self.owns(user,b) and b.get('unseen'))
 def mark_seen(self,user):
  with self.lock:
   ch=[b for b in self.items if self.owns(user,b) and b.get('unseen')]
   for b in ch:b['unseen']=False
   if ch:self._save()
  return {'ok':True}
 def screenshot(self,b):
  if not b.get('screenshot') or not self.shots:return None
  p=os.path.join(self.shots,os.path.basename(b['screenshot']))
  if not os.path.exists(p):return None
  ext=p.rsplit('.',1)[1];return open(p,'rb').read(),{'png':'image/png','jpg':'image/jpeg','webp':'image/webp'}[ext]

 # Views
 def view(self,b,staff=True,email=False):
  """staff: everything but the e-mail (email=True adds it, admin console only); reporter: no internal comments."""
  out={k:b.get(k) for k in ('id','at','updated','category','title','description','steps','reporter','guest','status','assignee','duplicateOf')}
  out['hasScreenshot']=bool(b.get('screenshot'));out['diagnostics']=b.get('diagnostics')
  out['comments']=[c for c in b.get('comments',[]) if staff or c.get('public')];out['history']=b.get('history',[])
  if staff:out['hasEmail']=bool(b.get('email'))
  else:out['unseen']=bool(b.get('unseen'))
  if email and b.get('email'):out['email']=b['email']
  return out
 def row(self,b):
  """Inbox row: no diagnostics, no texts beyond a short preview."""
  return {'id':b['id'],'at':b['at'],'updated':b.get('updated',b['at']),'category':b['category'],'title':b['title'],'reporter':b.get('reporter'),'guest':b.get('guest',False),
          'status':b['status'],'assignee':b.get('assignee'),'comments':len(b.get('comments',[])),'hasScreenshot':bool(b.get('screenshot')),
          'preview':b['description'][:140],'map':(b.get('diagnostics') or {}).get('map'),'browser':(b.get('diagnostics') or {}).get('browser')}
 def query(self,q=None):
  """Staff inbox: status ('open' = new/confirmed/in progress, 'all', or one status), category, assignee ('me' needs
  q['me']; 'none' = unassigned), reporter name, text in title/description; newest first, 50 a page."""
  q=q or {};st=q.get('status','open');rows=self.items
  if st=='open':rows=[b for b in rows if b['status'] in OPEN]
  elif st in STATUSES:rows=[b for b in rows if b['status']==st]
  if q.get('category') in CATEGORIES:rows=[b for b in rows if b['category']==q['category']]
  a=q.get('assignee')
  if a=='none':rows=[b for b in rows if not b.get('assignee')]
  elif a=='me' and q.get('me'):rows=[b for b in rows if (b.get('assignee') or '').lower()==q['me'].lower()]
  elif a and a not in ('me','all'):rows=[b for b in rows if (b.get('assignee') or '').lower()==a.lower()]
  if q.get('reporter'):rows=[b for b in rows if (b.get('reporter') or '').lower()==str(q['reporter']).lower()]
  text=str(q.get('q') or '').strip().lower()
  if text:rows=[b for b in rows if text in b['title'].lower() or text in b['description'].lower() or text==str(b['id']) or text=='#'+str(b['id'])]
  rows=sorted(rows,key=lambda b:-b['at']);page=max(0,int(q.get('page') or 0))
  counts={s:sum(1 for b in self.items if b['status']==s) for s in STATUSES};counts['open']=sum(counts[s] for s in OPEN);counts['all']=len(self.items)
  return {'rows':[self.row(b) for b in rows[page*50:page*50+50]],'total':len(rows),'page':page,'counts':counts}
 def by_reporter(self,names):
  """Staff user card: how many reports a player sent (names: the player's current and earlier names)."""
  names={n.lower() for n in names};rs=[b for b in self.items if (b.get('reporter') or '').lower() in names]
  return {'open':sum(1 for b in rs if b['status'] in OPEN),'total':len(rs)}

 # Staff side
 def update(self,bid,by,status=None,assignee=Ellipsis,duplicate_of=None,staff_names=None,now=None):
  """Change status / assignee. assignee: a staff member's name (staff_names: valid names, lower case) or None/'' to
  clear; Ellipsis = no change. duplicate needs duplicate_of (another existing report). Returns (report, changes)."""
  now=int(now or time.time())
  with self.lock:
   b=self._need(bid);ch={}
   if status is not None and status!=b['status']:
    if status not in STATUSES:raise BugError(400,'Unknown status')
    if status=='duplicate':
     o=self.get(duplicate_of)
     if not o or o['id']==b['id']:raise BugError(400,'Give the number of the original report')
     b['duplicateOf']=o['id'];ch['duplicateOf']=o['id']
    else:b['duplicateOf']=None
    ch['status']=[b['status'],status];b['status']=status
   if assignee is not Ellipsis:
    a=str(assignee or '').strip() or None
    if a and staff_names is not None and a.lower() not in staff_names:raise BugError(400,'Assign the report to a staff member')
    if (a or None)!=(b.get('assignee') or None):ch['assignee']=[b.get('assignee'),a];b['assignee']=a
   if not ch:return self.view(b),ch
   b['history'].append({'at':now,'by':str(by),**ch});b['updated']=now
   if 'status' in ch and not b.get('guest'):b['unseen']=True
   self._save()
  return self.view(b),ch
 def comment(self,bid,by,text,public=False,staff=True,now=None):
  """Staff comment (internal unless public) or the reporter's reply (always public)."""
  now=int(now or time.time());text=clean(text)
  if not text:raise BugError(400,'Write a comment')
  if len(text)>COMMENT:raise BugError(400,f'Comment longer than {COMMENT} characters')
  with self.lock:
   b=self._need(bid)
   if len(b['comments'])>=200:raise BugError(429,'This report has too many comments')
   c={'at':now,'by':str(by),'text':text,'staff':bool(staff),'public':bool(public) or not staff}
   b['comments'].append(c);b['updated']=now
   if staff and c['public'] and not b.get('guest'):b['unseen']=True
   self._save()
  return c
