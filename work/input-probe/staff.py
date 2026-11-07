"""Staff tools on play.aao285.gg (docs/ADMIN-PLAN.md sections 2 and 3), on the same data as admin.aao285.gg.

Powers per role are permission strings with caps; every check happens here, on the server. Staff act only on players
with a lower role and assign only roles below their own. Every action is written to the same audit log as the admin
console (aa-audit.jsonl) with the staff member's player name and via='play', so it shows in both places.

Caps (proposal in ADMIN-PLAN section 2, adjustable in CAPS):
  chat_mod    hide/delete messages, mute up to 24 h, user card, Bug reports inbox (every staff role)
  moderator   + mute up to 7 days, temporary bans up to 7 days, reports against a player
  game_admin  + mute and ban up to 30 days, announcements, rename or disband a clan (clan.manage)
  head_admin  + permanent mutes and bans, assign Chat Moderator / Moderator / Game Admin (or back to Player)
  owner       + assign Head Admin
Role changes and permanent bans from play ask for the staff member's account password again (ADMIN-PLAN section 5)."""
import hmac,time
from accounts import AccountError
RANK={'player':0,'chat_mod':1,'moderator':2,'game_admin':3,'head_admin':4,'owner':5}
# bug.view / bug.manage: the Bug reports inbox (bugs.py): every staff role reads, triages, assigns and comments.
# idea.manage: Suggestions (suggestions.py): every staff role answers, sets the status, hides. account.review: approve
# or reject new accounts (Game Admin and up, as Players > Approvals in the console).
BASE={'chat.hide','chat.delete','chat.mute','user.card','bug.view','bug.manage','idea.manage'}
PERMS={'player':set(),'chat_mod':BASE,'moderator':BASE|{'player.ban.temp','report.view'},
 'game_admin':BASE|{'player.ban.temp','report.view','chat.announce','clan.manage','account.review'},
 'head_admin':BASE|{'player.ban.temp','report.view','chat.announce','player.ban.perm','chat.mute.perm','role.assign','clan.manage','account.review'},
 'owner':BASE|{'player.ban.temp','report.view','chat.announce','player.ban.perm','chat.mute.perm','role.assign','clan.manage','account.review'}}
# Longest mute / ban in hours (None = no limit, permanent allowed when the role has the .perm power).
CAPS={'chat_mod':{'mute':24,'ban':0},'moderator':{'mute':168,'ban':168},'game_admin':{'mute':720,'ban':720},
 'head_admin':{'mute':None,'ban':None},'owner':{'mute':None,'ban':None}}
ASSIGN={'head_admin':['player','chat_mod','moderator','game_admin'],'owner':['player','chat_mod','moderator','game_admin','head_admin']}
class StaffError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status

class Staff:
 def __init__(self,accounts,chat,reports,audit,stats=None):
  """audit(who, action, target, detail, ip, via) appends to the shared audit log (AdminConsole.audit)."""
  self.accounts=accounts;self.chat=chat;self.reports=reports;self._audit=audit;self.stats=stats
 def _honor(self,u):
  try:return self.stats.player(u['username'])['stats']['honor']['level']
  except Exception:return (u.get('stats') or {}).get('honor')
 def role(self,user):return self.accounts.role(user) if user else 'player'
 def can(self,user,perm):return perm in PERMS.get(self.role(user),set())
 def is_staff(self,user):return self.role(user)!='player'
 def info(self,user):
  """What the launcher needs to show staff tools (only the UI; every action is checked again)."""
  r=self.role(user)
  if r=='player':return None
  c=CAPS[r]
  return {'role':r,'perms':sorted(PERMS[r]),'muteMax':c['mute'],'banMax':c['ban'],'assign':ASSIGN.get(r,[])}
 def audit(self,actor,action,target='',detail=None,ip=''):self._audit(actor['username'],action,target,detail,ip,'play')
 def _need(self,actor,perm):
  if not self.can(actor,perm):raise StaffError(403,'Your role does not allow this')
 def _target(self,actor,name):
  t=self.accounts.find(name)
  if not t:raise StaffError(404,'No such player')
  if t is actor:raise StaffError(400,'You cannot do this to yourself')
  if RANK[self.role(t)]>=RANK[self.role(actor)]:raise StaffError(403,'You can act only on players with a lower role')
  return t
 def _password(self,actor,password):
  if not actor.get('hash'):raise StaffError(403,'Set a password in Profile settings first; this action asks for it')
  if not hmac.compare_digest(actor['hash'],self.accounts._hash(str(password or ''),actor['salt'])):raise StaffError(403,'Wrong password')
 @staticmethod
 def _reason(reason):
  reason=' '.join(str(reason or '').split())[:300]
  if len(reason)<3:raise StaffError(400,'Give a reason')
  return reason
 def _hours(self,actor,kind,hours):
  """kind: 'mute' or 'ban'. None/'' = permanent. Returns hours (float) or None after checking the role's cap."""
  cap=CAPS[self.role(actor)][kind]
  if hours in (None,'',0,'0'):
   if not self.can(actor,'chat.mute.perm' if kind=='mute' else 'player.ban.perm'):raise StaffError(403,'Your role cannot give permanent sanctions')
   return None
  hours=float(hours)
  if not 0<hours<=87600:raise StaffError(400,'Length: 1 minute to 10 years')
  if cap is not None and hours>cap+1e-9:raise StaffError(403,f'Your role allows at most {cap:g} hours')
  return hours

 # Chat messages
 def hide(self,actor,msg_id,hidden=True,ip=''):
  self._need(actor,'chat.hide');m=self.chat.get(msg_id)
  if not m or m.get('kind'):raise StaffError(404,'No such message')
  author=self.accounts.find(m['name'])
  if author is not None and author is not actor and RANK[self.role(author)]>=RANK[self.role(actor)]:raise StaffError(403,'You can act only on players with a lower role')
  self.chat.hide(m['id'],actor['username'],hidden)
  self.audit(actor,'chat.hide' if hidden else 'chat.unhide',str(m['id']),{'name':m['name'],'text':m['text']},ip);return {'ok':True}
 def delete(self,actor,msg_id,ip=''):
  self._need(actor,'chat.delete');m=self.chat.get(msg_id)
  if not m:raise StaffError(404,'No such message')
  if m.get('kind') and not self.can(actor,'chat.announce'):raise StaffError(403,'Your role does not allow this')
  author=self.accounts.find(m['name']) if not m.get('kind') else None
  if author is not None and author is not actor and RANK[self.role(author)]>=RANK[self.role(actor)]:raise StaffError(403,'You can act only on players with a lower role')
  self.chat.delete(m['id']);self.audit(actor,'chat.delete',str(m['id']),{'name':m.get('name'),'text':m.get('text')},ip);return {'ok':True}
 def announce(self,actor,text,ip=''):
  self._need(actor,'chat.announce');m=self.chat.announce(text);self.audit(actor,'chat.announce','',{'text':m['text']},ip);return m

 # Players
 def mute(self,actor,name,hours,reason,ip=''):
  self._need(actor,'chat.mute');t=self._target(actor,name);hours=self._hours(actor,'mute',hours);reason=self._reason(reason)
  m=self.accounts.mute(t['username'],time.time()+hours*3600 if hours else None,reason,actor['username'])
  self.audit(actor,'player.mute',t['username'],{'hours':hours,'reason':reason},ip);return {'mute':m}
 def unmute(self,actor,name,reason='',ip=''):
  self._need(actor,'chat.mute');t=self._target(actor,name)
  cur=self.accounts.active_mute(t)
  if cur and not cur.get('until') and not self.can(actor,'chat.mute.perm'):raise StaffError(403,'Only a Head Admin can lift a permanent mute')
  self.accounts.unmute(t['username']);self.audit(actor,'player.unmute',t['username'],{'reason':str(reason or '')[:300]} if reason else None,ip);return {'ok':True}
 def ban(self,actor,name,hours,reason,password=None,ip=''):
  self._need(actor,'player.ban.temp');t=self._target(actor,name);hours=self._hours(actor,'ban',hours);reason=self._reason(reason)
  if hours is None:self._password(actor,password)
  b=self.accounts.ban(t['username'],time.time()+hours*3600 if hours else None,reason,actor['username'])
  self.audit(actor,'player.ban',t['username'],{'hours':hours,'reason':reason},ip)
  d=getattr(self,'discord',None)
  if d:
   try:d.ban_notice(t['username'],hours,reason,by=actor['username'])
   except Exception:pass
  return {'ban':b}
 def unban(self,actor,name,reason='',ip=''):
  self._need(actor,'player.ban.temp');t=self._target(actor,name);cur=self.accounts.active_ban(t)
  if cur and not cur.get('until') and not self.can(actor,'player.ban.perm'):raise StaffError(403,'Only a Head Admin can lift a permanent ban')
  self.accounts.unban(t['username']);self.audit(actor,'player.unban',t['username'],{'reason':str(reason or '')[:300]} if reason else None,ip);return {'ok':True}
 def set_role(self,actor,name,role,password,ip=''):
  self._need(actor,'role.assign');t=self._target(actor,name)
  if role not in ASSIGN.get(self.role(actor),[]):raise StaffError(403,'You cannot assign this role')
  self._password(actor,password);before=self.role(t)
  self.accounts.set_role(t['username'],role);self.audit(actor,'player.role',t['username'],{'from':before,'role':role},ip);return {'role':role}
 def card(self,actor,name):
  """Staff view of a player: never e-mail, IP or password data."""
  self._need(actor,'user.card');u=self.accounts.find(name)
  if not u:raise StaffError(404,'No such player')
  a=self.accounts;rank=RANK[self.role(u)];mine=RANK[self.role(actor)]
  hist=[{'kind':'ban',**b} for b in u.get('banHistory',[])]+[{'kind':'mute',**m} for m in u.get('muteHistory',[])]
  hist.sort(key=lambda x:-(x.get('at') or 0))
  out={'username':u['username'],'country':u.get('country'),'created':u.get('created'),'role':a.role(u),'badge':a.badge(u),'vip':a.is_vip(u),
       'honor':self._honor(u),'online':a.is_online(u['username']),'inGame':a.is_online(u['username'],'game'),'lastSeen':a.last_seen(u),
       'mute':a.active_mute(u),'ban':a.active_ban(u),'sanctions':hist[:10],'serviceNo':u.get('serviceNo'),
       'canAct':u is not actor and rank<mine}
  if self.can(actor,'report.view'):
   names={h['name'].lower() for h in a.name_history(u)}
   rs=[r for r in self.reports.items if r.get('target','').lower() in names]
   out['reports']={'open':sum(1 for r in rs if r.get('status','open')=='open'),'total':len(rs)}
  return out
