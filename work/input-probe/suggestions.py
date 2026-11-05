"""Suggestions from players ("Suggest a change", the tab on the right edge of the launcher; owner, 4 Nov 2026).

Players propose improvements to the launcher, the game, maps, matchmaking, the website or the community, and vote for
each other's ideas (one vote per account, can be taken back), as on public feedback boards (Canny, GitHub Discussions,
Steam suggestions): the board is sorted by votes (Top) or by date (New).

- Signed in and an approved account (account review) only; 60 s between two ideas, 3 per hour and 10 per day.
- Title 6-100 characters, description 10-2000.
- Status: new, under_review, planned, in_progress, done, declined. Staff (play staff tools and admin.aao285.gg) set the
  status, write a public answer and can hide an idea (spam, duplicate). Hidden ideas are shown to staff and to their
  author only. A staff change sets 'unseen' for the author, so the launcher shows a dot.
- Data: aa-suggestions.json {'items': [...]}, history of every staff change (who, what, when)."""
import json,os,re,threading,time,unicodedata
from datastore import Store

CATEGORIES=('launcher','game','maps','matchmaking','website','community','other')
STATUSES=('new','under_review','planned','in_progress','done','declined')
TITLE=(6,100);TEXT=(10,2000);ANSWER=1000;LIMITS={'gap':60,'hour':3,'day':10}


class SuggestionError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status


def clean(text,keep_lines=True):
    t=''.join(c for c in str(text or '') if (c in '\n' and keep_lines) or unicodedata.category(c)[0]!='C')
    t=re.sub(r'[ \t]+',' ',t) if keep_lines else re.sub(r'\s+',' ',t)
    return re.sub(r'\n{3,}','\n\n',t).strip()


class Suggestions:
    def __init__(self,path,clock=time.time):
        self.path=str(path) if path else None;self.clock=clock;self.lock=threading.Lock()
        # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
        self.store=Store(self.path,'suggestions',list_rows=('items',)) if self.path else None
        data=(self.store.load() if self.store else None) or {}
        self.items=data.get('items',[])

    def _save(self):
        if not self.store:return
        self.store.save({'items':self.items})

    @staticmethod
    def _uid(user):return user.get('id') or user['username'].lower()

    def get(self,sid):
        try:sid=int(sid)
        except (TypeError,ValueError):return None
        return next((s for s in self.items if s['id']==sid),None)

    def _need(self,sid):
        s=self.get(sid)
        if not s:raise SuggestionError(404,'No such suggestion')
        return s

    def view(self,s,viewer=None,staff=False):
        uid=self._uid(viewer) if viewer else None
        v={'id':s['id'],'at':s['at'],'updated':s['updated'],'category':s['category'],'title':s['title'],'text':s['text'],'author':s['author'],
           'status':s['status'],'votes':len(s['voters']),'voted':uid in s['voters'],'mine':uid==s['authorId'],'answer':s.get('answer'),
           'answerBy':s.get('answerBy'),'answerAt':s.get('answerAt'),'hidden':bool(s.get('hidden'))}
        if staff:v['history']=s.get('history',[])
        return v

    def submit(self,user,body):
        now=self.clock();body=body if isinstance(body,dict) else {}
        cat=body.get('category')
        if cat not in CATEGORIES:raise SuggestionError(400,'Choose what your idea is about')
        title=clean(body.get('title'),False);text=clean(body.get('text'))
        if not TITLE[0]<=len(title)<=TITLE[1]:raise SuggestionError(400,f'Title: {TITLE[0]} to {TITLE[1]} characters')
        if not TEXT[0]<=len(text)<=TEXT[1]:raise SuggestionError(400,f'Describe your idea ({TEXT[0]} to {TEXT[1]} characters)')
        uid=self._uid(user)
        with self.lock:
            times=[s['at'] for s in self.items if s['authorId']==uid]
            if times and now-max(times)<LIMITS['gap']:raise SuggestionError(429,'Wait a minute before sending another idea')
            if sum(1 for x in times if now-x<3600)>=LIMITS['hour'] or sum(1 for x in times if now-x<86400)>=LIMITS['day']:raise SuggestionError(429,'Too many ideas for today, try again later')
            s={'id':1+max([x['id'] for x in self.items] or [0]),'at':int(now),'updated':int(now),'category':cat,'title':title,'text':text,
               'author':user['username'],'authorId':uid,'status':'new','voters':[uid],'answer':None,'answerBy':None,'answerAt':None,
               'hidden':False,'unseen':False,'history':[]}
            self.items.append(s);self._save()
        return self.view(s,user)

    def vote(self,user,sid,on=True):
        with self.lock:
            s=self._need(sid);uid=self._uid(user)
            if s.get('hidden'):raise SuggestionError(404,'No such suggestion')
            if s['status'] in ('done','declined'):raise SuggestionError(400,'Voting is closed for this idea')
            if on and uid not in s['voters']:s['voters'].append(uid)
            elif not on and uid in s['voters']:s['voters'].remove(uid)
            self._save()
        return self.view(s,user)

    def board(self,viewer=None,sort='top',status='',category='',mine=False,staff=False,q=''):
        rows=[s for s in self.items if staff or not s.get('hidden') or (viewer and s['authorId']==self._uid(viewer))]
        if mine and viewer:rows=[s for s in rows if s['authorId']==self._uid(viewer)]
        if status=='open':rows=[s for s in rows if s['status'] not in ('done','declined')]
        elif status in STATUSES:rows=[s for s in rows if s['status']==status]
        if category in CATEGORIES:rows=[s for s in rows if s['category']==category]
        if q:
            ql=str(q).lower()[:60];rows=[s for s in rows if ql in s['title'].lower() or ql in s['text'].lower() or ql in s['author'].lower()]
        rows.sort(key=(lambda s:-s['at']) if sort=='new' else (lambda s:(-len(s['voters']),-s['at'])))
        counts={st:sum(1 for s in self.items if s['status']==st and (staff or not s.get('hidden'))) for st in STATUSES}
        counts['all']=sum(counts.values())
        return {'items':[self.view(s,viewer,staff) for s in rows[:300]],'counts':counts,'categories':list(CATEGORIES),'statuses':list(STATUSES)}

    def unseen(self,user):
        uid=self._uid(user);return sum(1 for s in self.items if s['authorId']==uid and s.get('unseen'))

    def mark_seen(self,user):
        uid=self._uid(user)
        with self.lock:
            for s in self.items:
                if s['authorId']==uid:s['unseen']=False
            self._save()
        return {'ok':True}

    def update(self,sid,by,status=None,answer=None,hidden=None):
        """Staff: status, public answer (None = unchanged, '' = removed), hide / show. Returns (view, changes)."""
        now=self.clock()
        with self.lock:
            s=self._need(sid);ch={}
            if status is not None and status!=s['status']:
                if status not in STATUSES:raise SuggestionError(400,'Unknown status')
                ch['status']=[s['status'],status];s['status']=status
            if answer is not None:
                a=clean(answer)[:ANSWER] or None
                if a!=s.get('answer'):ch['answer']=True;s['answer']=a;s['answerBy']=by if a else None;s['answerAt']=int(now) if a else None
            if hidden is not None and bool(hidden)!=bool(s.get('hidden')):ch['hidden']=bool(hidden);s['hidden']=bool(hidden)
            if ch:
                s['updated']=int(now);s['unseen']=True;s.setdefault('history',[]).append({'at':int(now),'by':by,**ch})
                self._save()
        return self.view(s,None,True),ch

    def delete(self,sid):
        with self.lock:
            s=self._need(sid);self.items.remove(s);self._save()
        return {'ok':True}
