"""Staff tools on play (staff.py): powers per role, caps, lower-role rule, password for role changes and permanent
bans, mutes enforced, shared audit log with via=play, sanctions visible in the admin console, owner migration."""
import os,sys,json,tempfile,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from chat import Chat
from reports import Reports
from stats_api import Stats
from admin import AdminConsole,totp
from staff import Staff,StaffError
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'aa-accounts.json'));c=Chat(os.path.join(d,'c.json'));r=Reports(os.path.join(d,'r.json'));st=Stats(os.path.join(d,'s.json'),a)
os.environ['AAC_CONTROL_DIR']=os.path.join(d,'control');os.environ['AAC_SERVERS_DIR']=os.path.join(d,'servers')
ad=AdminConsole(d,a,c,r,st,None);S=Staff(a,c,r,ad.audit,st)
for n in ('zibi','HeadA','GameA','ModA','ChatM','Player1','Player2'):a.register(n,'haslo1234',country='pl')
U=lambda n:a.find(n)
for n,role in (('HeadA','head_admin'),('GameA','game_admin'),('ModA','moderator'),('ChatM','chat_mod')):a.set_role(n,role)
def err(f,status):
 try:f();raise SystemExit('expected %d'%status)
 except StaffError as e:assert e.status==status,(e.status,str(e))
# owner migration (AAC_OWNER): role owner + dev mark, idempotent
assert a.ensure_owner('zibi')=={'role':{'from':'player','to':'owner'},'dev':True} and a.ensure_owner('zibi')=={} and a.ensure_owner('nobody')=={}
assert a.badge(U('zibi'))=={'role':'owner','tag':'AAO285 DEV','dev':True} and a.badge(U('ChatM'))['tag']=='MOD' and a.badge(U('GameA'))['tag']=='ADMIN' and a.badge(U('Player1')) is None
assert S.info(U('Player1')) is None and S.info(U('ChatM'))['muteMax']==24 and 'role.assign' in S.info(U('HeadA'))['perms']
# players have no powers
m=c.post(U('Player2'),'spam spam',now=100);mm=c.post(U('ModA'),'mod line',now=101)
err(lambda:S.hide(U('Player1'),m['id']),403);err(lambda:S.mute(U('Player1'),'Player2',1,'spam'),403);err(lambda:S.card(U('Player1'),'Player2'),403)
# chat mod: hide/unhide/delete, mute capped at 24 h, no bans, cannot touch equal or higher roles
S.hide(U('ChatM'),m['id']);assert c.get(m['id'])['hidden']['by']=='ChatM';S.hide(U('ChatM'),m['id'],False);assert 'hidden' not in c.get(m['id'])
err(lambda:S.hide(U('ChatM'),mm['id']),403);err(lambda:S.delete(U('ChatM'),mm['id']),403)
err(lambda:S.mute(U('ChatM'),'Player2',25,'spam'),403);err(lambda:S.mute(U('ChatM'),'Player2',None,'spam'),403);err(lambda:S.mute(U('ChatM'),'Player2',1,''),400)
err(lambda:S.mute(U('ChatM'),'ModA',1,'spam'),403);err(lambda:S.mute(U('ChatM'),'ChatM',1,'spam'),400);err(lambda:S.ban(U('ChatM'),'Player2',1,'spam'),403)
S.mute(U('ChatM'),'Player2',0.5,'spam in lobby');mu=a.active_mute(U('Player2'));assert mu['by']=='ChatM' and 1700<mu['until']-time.time()<=1800
S.delete(U('ChatM'),m['id']);assert c.get(m['id']) is None
card=S.card(U('ChatM'),'Player2');assert card['mute'] and card['sanctions'][0]['kind']=='mute' and 'email' not in card and 'reports' not in card and card['canAct']
assert not S.card(U('ChatM'),'zibi')['canAct'] and 'reports' in S.card(U('ModA'),'Player2')
# moderator: temp bans up to 7 days; game admin 30 days; permanent only head admin with password
err(lambda:S.ban(U('ModA'),'Player1',169,'cheat'),403);S.ban(U('ModA'),'Player1',2,'cheat');assert a.active_ban(U('Player1'))
S.unban(U('ModA'),'Player1');assert not a.active_ban(U('Player1'))
err(lambda:S.ban(U('GameA'),'Player1',None,'cheat'),403)
err(lambda:S.ban(U('HeadA'),'Player1',None,'cheat','wrong'),403);S.ban(U('HeadA'),'Player1',None,'aimbot','haslo1234');assert a.active_ban(U('Player1'))['until'] is None
err(lambda:S.unban(U('ModA'),'Player1'),403);S.unban(U('HeadA'),'Player1')
# roles: head admin assigns up to game admin, owner also head admin; password needed; nobody assigns owner from play
err(lambda:S.set_role(U('ModA'),'Player1','chat_mod','haslo1234'),403)
err(lambda:S.set_role(U('HeadA'),'Player1','head_admin','haslo1234'),403);err(lambda:S.set_role(U('HeadA'),'Player1','chat_mod','nope'),403)
S.set_role(U('HeadA'),'Player1','chat_mod','haslo1234');assert a.role(U('Player1'))=='chat_mod'
err(lambda:S.set_role(U('HeadA'),'zibi','player','haslo1234'),403);err(lambda:S.set_role(U('zibi'),'Player1','owner','haslo1234'),403)
S.set_role(U('zibi'),'HeadA','game_admin','haslo1234');assert a.role(U('HeadA'))=='game_admin';S.set_role(U('zibi'),'Player1','player','haslo1234')
# announcements: game admin and up
err(lambda:S.announce(U('ModA'),'hi'),403);S.announce(U('GameA'),'Restart at 22:00');assert c.since(0)[-1]['kind']=='announcement'
# the shared audit log: play actions with via=play and the player name, visible to the admin console
rows=[json.loads(l) for l in open(os.path.join(d,'aa-audit.jsonl'))]
acts={(x['who'],x['action']) for x in rows if x.get('via')=='play'}
for need in [('ChatM','chat.hide'),('ChatM','chat.unhide'),('ChatM','chat.delete'),('ChatM','player.mute'),('ModA','player.ban'),('ModA','player.unban'),('HeadA','player.role'),('zibi','player.role'),('GameA','chat.announce')]:assert need in acts,need
assert ad.audit_query({'q':'player.mute'})['total']>=1
# admin console sees the mute and can lift it; admin mute shows up for play staff
sec=ad.create_admin('Root','very-long-password-1');tok,_=ad.login('root','very-long-password-1',totp(sec),'1.1.1.1')
h=lambda m,p,b={},q={}:ad.handle(m,p,q,b,tok,'1.1.1.1')
assert any(x['kind']=='mute' and x['player']=='Player2' for x in h('GET','/api/admin/sanctions')[1]['rows'])
h('POST','/api/admin/player/Player2/unmute');assert not a.active_mute(U('Player2'))
h('POST','/api/admin/player/Player2/mute',{'hours':1,'reason':'console mute'});assert S.card(U('ModA'),'Player2')['mute']['by']=='Root'
assert h('GET','/api/admin/player/Player2')[1]['muteHistory'][0]['reason']=='console mute'
m2=c.post(U('GameA'),'admin line',now=300);h('POST','/api/admin/chat/hide',{'id':m2['id']});assert [x for x in h('GET','/api/admin/chat')[1]['messages'] if x['id']==m2['id']][0]['hidden']
try:h('POST','/api/admin/player/Player2/dev',{'dev':True});raise SystemExit('dev mark needs 2FA')
except Exception as e:assert getattr(e,'status',0)==403
h('POST','/api/admin/player/Player2/dev',{'dev':True,'code':totp(sec)});assert a.badge(U('Player2'))['tag']=='AAO285 DEV'
print('PASS staff: role powers and caps, lower-role rule, password for roles and permanent bans, mutes, shared audit (via=play), admin console sync, owner/DEV migration')
