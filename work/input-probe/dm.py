"""Private messages between two players (launcher chat, "Direct messages").

Rules (chosen after how Discord, Steam and Xbox handle it):
- One thread per pair of accounts, keyed by the stable account ids (names can change). Same cleaning, length and link
  limits as the lobby; 1 message per second, 8 per 10 seconds, and at most 10 new conversations per hour per player.
- A player who blocked the other cannot receive from them (the sender gets a neutral "cannot message this player").
- Muted or banned players cannot send (checked by the server before send()).
- Staff have no way to read threads: neither the play API nor the admin console exposes them. A player who reports a
  message attaches a copy of that message and up to 4 earlier messages of the same thread to the report (evidence()),
  and only that copy is visible to staff, in the report.
- The last 500 messages per thread are kept in aa-dm.json; read markers give the unread badges."""
import json,os,threading,time
from datastore import Store
from chat import clean,clean_multiline,ChatError,URL,MAX_LEN,MAX_LINKS,QUOTE
KEEP=500;NEW_THREADS_PER_HOUR=10
class DirectMessages:
 def __init__(self,path):
  self.path=path;self.lock=threading.Lock();self.sent={};self.opened={}
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(path,'dm') if path else None
  data=(self.store.load() if self.store else None) or {}
  self.threads=data.get('threads',{});self.next=data.get('next',1)
 def _save(self):
  if not self.store:return
  self.store.save({'threads':self.threads,'next':self.next})
 @staticmethod
 def key(a,b):return '|'.join(sorted((a,b)))
 def send(self,sender,to,text,now=None,reply_to=None,gif=None,blocked=False):
  """sender/to: account dicts. blocked: the recipient blocked the sender (or the other way round)."""
  now=now or time.time()
  if to is None:raise ChatError(404,'No such player')
  if to['id']==sender['id']:raise ChatError(400,'You cannot message yourself')
  if blocked:raise ChatError(403,'You cannot message this player')
  text=clean_multiline(text if isinstance(text,str) else '')
  if not text and not gif:raise ChatError(400,'Empty message')
  if len(text)>MAX_LEN:raise ChatError(400,f'Message longer than {MAX_LEN} characters')
  if len(URL.findall(text))>MAX_LINKS:raise ChatError(400,f'At most {MAX_LINKS} links per message')
  k=self.key(sender['id'],to['id'])
  with self.lock:
   recent=[x for x in self.sent.get(sender['id'],[]) if now-x<10]
   if recent and now-recent[-1]<1 or len(recent)>=8:raise ChatError(429,'Too many messages, wait a moment')
   t=self.threads.get(k)
   if not t:
    opened=[x for x in self.opened.get(sender['id'],[]) if now-x<3600]
    if len(opened)>=NEW_THREADS_PER_HOUR:raise ChatError(429,'Too many new conversations, try again later')
    opened.append(now);self.opened[sender['id']]=opened
    t=self.threads[k]={'users':sorted((sender['id'],to['id'])),'messages':[],'read':{}}
   recent.append(now);self.sent[sender['id']]=recent
   m={'id':self.next,'at':int(now),'from':sender['id'],'text':text}
   if gif:m['gif']=gif
   if reply_to not in (None,''):
    o=next((x for x in t['messages'] if str(x['id'])==str(reply_to)),None)
    if not o:raise ChatError(404,'The message you reply to is gone')
    m['replyTo']={'id':o['id'],'from':o['from'],'text':o['text'][:QUOTE]+('…' if len(o['text'])>QUOTE else ''),'gif':bool(o.get('gif'))}
   self.next+=1;t['messages'].append(m);t['messages']=t['messages'][-KEEP:];t['read'][sender['id']]=m['id'];self._save()
  return m
 def _thread(self,a,b):return self.threads.get(self.key(a,b))
 def messages(self,me_id,other_id,since=0,mark_read=True):
  t=self._thread(me_id,other_id)
  if not t:return []
  out=[m for m in t['messages'] if m['id']>int(since or 0)]
  if mark_read and t['messages'] and t['read'].get(me_id,0)<t['messages'][-1]['id']:
   with self.lock:t['read'][me_id]=t['messages'][-1]['id'];self._save()
  return out
 def mark_read(self,me_id,other_id):self.messages(me_id,other_id,since=10**12)
 def summary(self,me_id):
  """Conversations of one player, newest first: other id, last message, unread count."""
  out=[]
  for t in list(self.threads.values()):
   if me_id not in t['users'] or not t['messages']:continue
   other=t['users'][0] if t['users'][1]==me_id else t['users'][1]
   seen=t['read'].get(me_id,0);last=t['messages'][-1]
   out.append({'with':other,'last':{'at':last['at'],'mine':last['from']==me_id,'text':last['text'][:80],'gif':bool(last.get('gif'))},
               'unread':sum(1 for m in t['messages'] if m['id']>seen and m['from']!=me_id)})
  return sorted(out,key=lambda x:-x['last']['at'])
 def evidence(self,me_id,other_id,msg_id):
  """For a report: the reported message (sent by the other player) and up to 4 earlier messages of the thread."""
  t=self._thread(me_id,other_id)
  if not t:raise ChatError(404,'No such message')
  idx=next((i for i,m in enumerate(t['messages']) if str(m['id'])==str(msg_id)),None)
  if idx is None or t['messages'][idx]['from']!=other_id:raise ChatError(404,'No such message')
  return [{'id':m['id'],'at':m['at'],'from':m['from'],'text':m['text'],'gif':(m.get('gif') or {}).get('url')} for m in t['messages'][max(0,idx-4):idx+1]]
 def forget_user(self,uid):
  """Account deletion: drop that player's threads."""
  with self.lock:
   self.threads={k:t for k,t in self.threads.items() if uid not in t['users']};self._save()
