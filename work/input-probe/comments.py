"""Comments on the personnel jacket (tracker profile): players leave short messages on each other's profile; the
profile's owner gets the 'profile-comment' mail (social mails, opt-in, mail_flows 'profile.comment').

Rules: signed in, an approved account (account review), not muted; 1-300 characters, one line; 5 comments per 10
minutes per author; a profile's owner who blocked the author does not get his comments; the author, the profile's
owner and staff can delete one. 100 comments kept per profile. Data: aa-comments.json {profiles: {user id: [...]}}.
"""
import json,os,re,secrets,threading,time
from datastore import Store

MAX_LEN=300;KEEP=100;RATE=(5,600)


class CommentError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status


def clean(text):
    t=re.sub(r'\s+',' ',''.join(c for c in str(text or '') if c.isprintable() or c in '\n\t')).strip()
    return t[:MAX_LEN]


class Comments:
    def __init__(self,path,accounts,clock=time.time):
        self.path=path;self.accounts=accounts;self.clock=clock;self.lock=threading.Lock();self.recent={}
        self.data={'profiles':{}}
        # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
        self.store=Store(path,'comments') if path else None
        loaded=self.store.load() if self.store else None
        if loaded:self.data.update(loaded)

    def _save(self):
        if not self.store:return
        self.store.save(self.data)

    def _view(self,c,owner,viewer,staff):
        a=self.accounts.by_id(c['a'])
        mine=bool(viewer) and (viewer.get('id')==c['a'] or viewer.get('id')==owner.get('id') or staff)
        return {'id':c['id'],'author':a['username'] if a else '(deleted)','country':a.get('country') if a else None,'text':c['text'],'at':c['at'],'canDelete':mine}

    def list(self,name,viewer=None,staff=False):
        owner=self.accounts.find(name)
        if not owner:raise CommentError(404,'No such player')
        rows=[c for c in reversed(self.data['profiles'].get(owner['id'],[]))]
        return {'profile':owner['username'],'comments':[self._view(c,owner,viewer,staff) for c in rows],'canComment':bool(viewer) and viewer.get('id')!=owner.get('id')}

    def add(self,author,name,text):
        owner=self.accounts.find(name)
        if not owner:raise CommentError(404,'No such player')
        if owner.get('id')==author.get('id'):raise CommentError(400,'You cannot comment on your own profile')
        if self.accounts.active_mute(author):raise CommentError(403,'You are muted and cannot comment right now')
        self.accounts.check_review(author)
        if self.accounts.is_blocked(owner,author):raise CommentError(403,'This player does not take comments from you')
        t=clean(text)
        if not t:raise CommentError(400,'Write a comment first')
        now=self.clock();r=[x for x in self.recent.get(author['id'],[]) if x>now-RATE[1]]
        if len(r)>=RATE[0]:raise CommentError(429,'Too many comments: wait a few minutes')
        c={'id':secrets.token_hex(5),'a':author['id'],'text':t,'at':int(now)}
        with self.lock:
            lst=self.data['profiles'].setdefault(owner['id'],[]);lst.append(c);del lst[:-KEEP]
            self.recent[author['id']]=r+[now];self._save()
        return owner,c

    def delete(self,user,name,cid,staff=False):
        owner=self.accounts.find(name)
        if not owner:raise CommentError(404,'No such player')
        with self.lock:
            lst=self.data['profiles'].get(owner['id'],[]);c=next((x for x in lst if x['id']==cid),None)
            if not c:raise CommentError(404,'No such comment')
            if not (staff or user.get('id') in (c['a'],owner.get('id'))):raise CommentError(403,'Only the author, the profile owner or staff can delete it')
            lst.remove(c);self._save()
        return {'ok':True}
