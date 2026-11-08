"""Launcher chat: one lobby channel for signed-in players. The sender is always the account's player name (the same
name the game uses), never a name sent by the client. Messages: 1-300 characters, control characters removed, at most
3 links; rate limit 1 per second and 5 per 10 seconds per player, the same text twice within 30 seconds is refused;
the last 200 messages persist in a JSON file.

A message may quote an earlier one (replyTo: id, name and the first 120 characters, so the quote survives when the
original scrolls out), carry one GIF from the picker (gif.py checks the URL), and collect reactions from a small fixed
emoji set (toggle, counts, who reacted). Staff can hide a message (soft: players see "hidden by a moderator", staff
still see it greyed and can unhide) or delete it (gone for everyone; the text stays in the audit log).

Clients poll (poll()): every change bumps a revision number, so a client that sends its last id and revision gets new
messages, changed messages (reactions, hide/unhide, quotes of removed messages) and the ids of deleted ones."""
import json,os,re,threading,time,unicodedata
from datastore import Store
MAX_LEN=1000;KEEP=200;QUOTE=120;MAX_LINKS=3;KEEP_GONE=500;MAX_LINES=20   # 1000 chars + line breaks (owner, 8 Nov 2026)
REACTIONS=('👍','❤️','😂','😮','😢','🔥','🎯','🫡')
URL=re.compile(r'https?://',re.I)
class ChatError(Exception):
 def __init__(self,status,message,extra=None):super().__init__(message);self.status=status;self.extra=extra or {}
def clean(text,keep='',limit=None):
 text=''.join(c for c in str(text or '') if unicodedata.category(c)[0]!='C' or c==' ' or c in keep or c=='‍' or c=='️').strip()
 return text[:limit] if limit else text
def clean_multiline(text):
 """Chat text with line breaks (owner, 8 Nov 2026): CRLF / CR -> LF, other control characters removed, trailing spaces per
 line cut, at most 2 empty lines in a row and MAX_LINES lines (the rest joined into the last line)."""
 text=str(text or '').replace('\r\n','\n').replace('\r','\n')
 lines=[clean(l).rstrip() if l.strip() else '' for l in text.split('\n')]
 out=[];blank=0
 for l in lines:
  blank=blank+1 if not l else 0
  if blank<=2:out.append(l)
 text='\n'.join(out).strip('\n').strip()
 parts=text.split('\n')
 if len(parts)>MAX_LINES:parts=parts[:MAX_LINES-1]+[' '.join(p for p in parts[MAX_LINES-1:] if p)]
 return '\n'.join(parts)
class Chat:
 def __init__(self,path):
  self.path=path;self.lock=threading.Lock();self.sent={};self.reacts={}
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(path,'chat',list_rows=('messages','gone')) if path else None
  data=(self.store.load() if self.store else None) or {'messages':[],'next':1}
  self.messages=data['messages'][-KEEP:];self.next=data.get('next',len(self.messages)+1)
  self.rev=data.get('rev',0);self.gone=data.get('gone',[])
  for m in self.messages:
   if 'rev' not in m:self.rev+=1;m['rev']=self.rev
 def _save(self):
  if not self.store:return
  self.store.save({'messages':self.messages[-KEEP:],'next':self.next,'rev':self.rev,'gone':self.gone[-KEEP_GONE:]})
 def _bump(self,m):self.rev+=1;m['rev']=self.rev
 def _add(self,m):
  m['id']=self.next;self.next+=1;self._bump(m);self.messages.append(m)
  for old in self.messages[:-KEEP]:self.gone.append([self.rev,old['id']])
  self.messages=self.messages[-KEEP:];self._save();return m
 def get(self,msg_id):
  try:msg_id=int(msg_id)
  except (TypeError,ValueError):return None
  return next((m for m in self.messages if m['id']==msg_id),None)
 def post(self,user,text,now=None,reply_to=None,gif=None):
  """user: account dict (username, id, country, vip). gif: already checked by Gifs.clean_gif (or None)."""
  now=now or time.time()
  if not isinstance(text,str) and not gif:raise ChatError(400,'Empty message')
  text=clean_multiline(text if isinstance(text,str) else '')
  if not text and not gif:raise ChatError(400,'Empty message')
  if len(text)>MAX_LEN:raise ChatError(400,f'Message longer than {MAX_LEN} characters')
  if len(URL.findall(text))>MAX_LINKS:raise ChatError(400,f'At most {MAX_LINKS} links per message')
  key=user['username'].lower()
  with self.lock:
   recent=[x for x in self.sent.get(key,[]) if now-x[0]<30]
   last10=[x for x in recent if now-x[0]<10]
   if last10 and now-last10[-1][0]<1 or len(last10)>=5:raise ChatError(429,'Too many messages, wait a moment')
   if text and any(x[1]==text.lower() for x in recent):raise ChatError(429,'You just sent this message')
   recent.append((now,text.lower()));self.sent[key]=recent
   m={'at':int(now),'name':user['username'],'uid':user.get('id'),'country':user.get('country'),'text':text}
   if user.get('vip'):m['vip']=True
   if gif:m['gif']=gif
   if reply_to not in (None,''):
    o=self.get(reply_to)
    if not o or o.get('kind') or o.get('hidden'):raise ChatError(404,'The message you reply to is gone')
    m['replyTo']={'id':o['id'],'name':o['name'],'text':o['text'][:QUOTE]+('…' if len(o['text'])>QUOTE else ''),'gif':bool(o.get('gif'))}
   return self._add(m)
 def react(self,user,msg_id,emoji,now=None):
  """Toggle the player's reaction; returns the message. 20 toggles per 10 s per player."""
  now=now or time.time()
  if emoji not in REACTIONS:raise ChatError(400,'Unknown reaction')
  key=user.get('id') or user['username'].lower()
  with self.lock:
   recent=[x for x in self.reacts.get(key,[]) if now-x<10]
   if len(recent)>=20:raise ChatError(429,'Too many reactions, wait a moment')
   recent.append(now);self.reacts[key]=recent
   m=self.get(msg_id)
   # PAC ban lines take reactions (owner: players react to them); other system lines do not
   if not m or (m.get('kind') and m.get('kind')!='pac') or m.get('hidden'):raise ChatError(404,'No such message')
   r=m.setdefault('reactions',{});who=r.setdefault(emoji,{})
   if key in who:who.pop(key)
   else:who[key]=user['username']
   if not who:r.pop(emoji)
   if not r:m.pop('reactions')
   self._bump(m);self._save()
  return m
 def hide(self,msg_id,by,hidden=True,now=None):
  with self.lock:
   m=self.get(msg_id)
   if not m:raise ChatError(404,'No such message')
   if hidden:m['hidden']={'by':str(by),'at':int(now or time.time())}
   else:m.pop('hidden',None)
   self._bump(m)
   for x in self.messages:
    if (x.get('replyTo') or {}).get('id')==m['id']:
     if hidden:x['replyTo']['hidden']=True
     else:x['replyTo'].pop('hidden',None)
     self._bump(x)
   self._save()
  return m
 def delete(self,msg_id):
  with self.lock:
   m=self.get(msg_id)
   if not m:return False
   self.messages=[x for x in self.messages if x is not m];self.rev+=1;self.gone.append([self.rev,m['id']])
   for x in self.messages:
    if (x.get('replyTo') or {}).get('id')==m['id']:x['replyTo']={'id':m['id'],'name':x['replyTo']['name'],'text':'','deleted':True};self._bump(x)
   self.gone=self.gone[-KEEP_GONE:];self._save()
  return True
 def announce(self,text,now=None):
  """Announcement line from the staff, shown highlighted in the lobby chat."""
  text=clean(text,limit=MAX_LEN)
  if not text:raise ChatError(400,'Empty announcement')
  with self.lock:return self._add({'at':int(now or time.time()),'kind':'announcement','name':None,'text':text})
 def pac_ban(self,player,cheat,now=None):
  """PAC Anticheat line in the lobby chat when a player is banned permanently for cheating: shown in red,
  players can react to it (owner, 4 Nov). player: the banned name; cheat: what PAC found (signature name)."""
  with self.lock:return self._add({'at':int(now or time.time()),'kind':'pac','name':None,'player':clean(player,limit=40),'text':clean(cheat,limit=80)})
 def donation(self,name,amount,message='',anonymous=False,country=None,now=None):
  """Thank-you line in the lobby chat for a donation: '<name> supported the project with $<amount>' plus the
  donor's optional short message. Posted by the payment handler (later Stripe) or by an admin (donation.py)."""
  now=now or time.time();amount=float(amount)
  if not 0<amount<=100000:raise ChatError(400,'Bad amount')
  message=clean(message,limit=120)
  with self.lock:
   return self._add({'at':int(now),'kind':'donation','name':None if anonymous else str(name)[:20],'country':None if anonymous else country,
      'amount':round(amount,2),'currency':'USD','text':message})
 def since(self,last_id,limit=100):
  return [m for m in self.messages if m['id']>last_id][-limit:]
 # What one viewer receives. Players never get the text of hidden messages; reactions become counts, names and
 # whether the viewer reacted. decorate(m) lets the server add live data (the author's role badge).
 def view(self,m,viewer_key=None,staff=False,decorate=None):
  out={k:v for k,v in m.items() if k not in ('reactions','hidden','uid')}
  if m.get('reactions'):out['reactions']=[{'e':e,'n':len(who),'names':list(who.values())[:25],'mine':viewer_key in who} for e,who in m['reactions'].items()]
  if m.get('hidden'):
   out['hidden']=True
   if staff:out['hiddenBy']=m['hidden']['by']
   else:out.update(text='',gif=None,reactions=[]);out.pop('replyTo',None)
  rt=out.get('replyTo')
  if rt and rt.get('hidden') and not staff:out['replyTo']={**rt,'text':'','gif':False}
  if decorate:decorate(out,m)
  return out
 def poll(self,last_id=0,rev=0,viewer_key=None,staff=False,decorate=None,limit=100):
  """New messages after last_id, messages changed after rev, deleted ids after rev, and the current revision.
  reset=True tells the client to drop what it has (the server's history is newer than its numbers allow)."""
  try:last_id,rev=int(last_id or 0),int(rev or 0)
  except (TypeError,ValueError):last_id=rev=0
  with self.lock:
   reset=last_id>=self.next or rev>self.rev or (rev and self.gone and rev<self.gone[0][0]-1 and len(self.gone)>=KEEP_GONE)
   if reset:last_id=rev=0
   v=lambda m:self.view(m,viewer_key,staff,decorate)
   new=[v(m) for m in self.messages if m['id']>last_id][-limit:]
   upd=[v(m) for m in self.messages if m['id']<=last_id and m['rev']>rev] if rev else []
   gone=[i for r,i in self.gone if r>rev] if rev else []
   return {'messages':new,'updates':upd,'deleted':gone,'rev':self.rev,'reset':bool(reset)}
