"""Launcher chat: one lobby channel for signed-in players. The sender is always the account's player name (the same
name the game uses), never a name sent by the client. Messages: 1-300 characters, control characters removed;
rate limit 1 per second and 5 per 10 seconds per player; the last 200 messages persist in a JSON file."""
import json,os,threading,time,unicodedata
MAX_LEN=300;KEEP=200
class ChatError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status
class Chat:
 def __init__(self,path):
  self.path=path;self.lock=threading.Lock();self.sent={}
  data=json.load(open(path)) if path and os.path.exists(path) else {'messages':[],'next':1}
  self.messages=data['messages'][-KEEP:];self.next=data.get('next',len(self.messages)+1)
 def _save(self):
  if not self.path:return
  tmp=self.path+'.tmp'
  with open(tmp,'w') as f:json.dump({'messages':self.messages[-KEEP:],'next':self.next},f)
  os.replace(tmp,self.path)
 def post(self,user,text,now=None):
  now=now or time.time()
  if not isinstance(text,str):raise ChatError(400,'Empty message')
  text=''.join(c for c in text if unicodedata.category(c)[0]!='C' or c==' ').strip()
  if not text:raise ChatError(400,'Empty message')
  if len(text)>MAX_LEN:raise ChatError(400,f'Message longer than {MAX_LEN} characters')
  key=user['username'].lower()
  with self.lock:
   recent=[t for t in self.sent.get(key,[]) if now-t<10]
   if recent and now-recent[-1]<1 or len(recent)>=5:raise ChatError(429,'Too many messages, wait a moment')
   recent.append(now);self.sent[key]=recent
   m={'id':self.next,'at':int(now),'name':user['username'],'country':user.get('country'),'text':text}
   if user.get('vip'):m['vip']=True
   self.next+=1
   self.messages.append(m);self.messages=self.messages[-KEEP:];self._save()
  return m
 def delete(self,msg_id):
  with self.lock:
   n=len(self.messages);self.messages=[m for m in self.messages if m['id']!=int(msg_id)]
   if len(self.messages)!=n:self._save();return True
  return False
 def announce(self,text,now=None):
  """Announcement line from the staff, shown highlighted in the lobby chat."""
  text=''.join(c for c in str(text or '') if unicodedata.category(c)[0]!='C' or c==' ').strip()[:MAX_LEN]
  if not text:raise ChatError(400,'Empty announcement')
  with self.lock:
   m={'id':self.next,'at':int(now or time.time()),'kind':'announcement','name':None,'text':text}
   self.next+=1;self.messages.append(m);self.messages=self.messages[-KEEP:];self._save()
  return m
 def donation(self,name,amount,message='',anonymous=False,country=None,now=None):
  """Thank-you line in the lobby chat for a donation: '<name> supported the project with $<amount>' plus the
  donor's optional short message. Posted by the payment handler (later Stripe) or by an admin (donation.py)."""
  now=now or time.time();amount=float(amount)
  if not 0<amount<=100000:raise ChatError(400,'Bad amount')
  message=''.join(c for c in str(message or '') if unicodedata.category(c)[0]!='C' or c==' ').strip()[:120]
  with self.lock:
   m={'id':self.next,'at':int(now),'kind':'donation','name':None if anonymous else str(name)[:20],'country':None if anonymous else country,
      'amount':round(amount,2),'currency':'USD','text':message}
   self.next+=1;self.messages.append(m);self.messages=self.messages[-KEEP:];self._save()
  return m
 def since(self,last_id,limit=100):
  return [m for m in self.messages if m['id']>last_id][-limit:]
