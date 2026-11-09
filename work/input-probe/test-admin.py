import sys,os,json,tempfile,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError
from chat import Chat
from reports import Reports
from stats_api import Stats
from admin import AdminConsole,AdminError,totp,totp_ok
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'aa-accounts.json'));c=Chat(os.path.join(d,'c.json'));r=Reports(os.path.join(d,'r.json'));st=Stats(os.path.join(d,'s.json'),a)
os.environ['AAC_CONTROL_DIR']=os.path.join(d,'control');os.environ['AAC_SERVERS_DIR']=os.path.join(d,'servers')
ad=AdminConsole(d,a,c,r,st,None)
sec=ad.create_admin('Zibi','very-long-password-1')
assert totp_ok(sec,totp(sec)) and not totp_ok(sec,'000000') or totp(sec)=='000000'
try:ad.login('zibi','very-long-password-1','123456' if totp(sec)!='123456' else '654321');raise SystemExit('expected 401')
except AdminError as e:assert e.status==401
tok,name=ad.login('zibi','very-long-password-1',totp(sec),'1.2.3.4');assert name=='Zibi'
h=lambda m,p,b={},q={}:ad.handle(m,p,q,b,tok,'1.2.3.4')
tk=a.register('Gracz1','haslo1234',country='pl');a.register('Gracz2','haslo1234',country='pl')
assert h('GET','/api/admin/dashboard')[1]['accounts']==2
assert h('GET','/api/admin/players',q={'q':'gracz1'})[1]['total']==1
try:h('POST','/api/admin/player/Gracz1/role',{'role':'moderator'});raise SystemExit('role change needs a 2FA code')
except AdminError as e:assert e.status==403
h('POST','/api/admin/player/Gracz1/role',{'role':'moderator','code':totp(sec)});assert a.role(a.data['users']['gracz1'])=='moderator'
h('POST','/api/admin/player/Gracz1/vip',{'days':30});assert a.is_vip(a.data['users']['gracz1'])
# honor set by staff (9 Nov 2026): live, audited, rank follows, empty = earned honor again, bad values refused
assert h('POST','/api/admin/player/Gracz1/honor',{'honor':'62'})[1]=={'honor':62,'manual':True}
assert st.player('Gracz1')['stats']['honor']['level']==62 and st.player('Gracz1')['stats']['rank']['abbr']=='SSG' and st.player('Gracz1')['stats']['imported']['source']=='admin'
assert any(x.get('action')=='player.honor' and x.get('target')=='Gracz1' and x['detail']['honor']==62 for x in ad._audit_rows())
for bad in ('0','201','abc'):
    try:h('POST','/api/admin/player/Gracz1/honor',{'honor':bad});raise SystemExit('honor '+bad+' accepted')
    except AdminError as e:assert e.status==400
assert h('POST','/api/admin/player/Gracz1/honor',{'honor':''})[1]['manual'] is False and st.player('Gracz1')['stats']['honor']['level']!=62
try:h('POST','/api/admin/player/Nobody/honor',{'honor':'5'});raise SystemExit('unknown player accepted')
except AdminError as e:assert e.status==404
h('POST','/api/admin/player/Gracz2/ban',{'hours':24,'reason':'aimbot'})
try:a.login('Gracz2','haslo1234');raise SystemExit('banned login must fail')
except AccountError as e:assert e.status==403 and 'aimbot' in str(e)
h('POST','/api/admin/player/Gracz2/unban');a.login('Gracz2','haslo1234')
m=c.post(a.user(tk),'hej');h('POST','/api/admin/chat/delete',{'id':m['id']});assert not c.since(0)
h('POST','/api/admin/chat/announce',{'text':'Restart o 22:00'});assert c.since(0)[-1]['kind']=='announcement'
h('POST','/api/admin/donation',{'name':'Gracz1','amount':25,'message':'GG'});assert c.since(0)[-1]['kind']=='donation'
q=h('POST','/api/admin/server/pl3/restart')[1];assert q['queued']=='restart' and len(os.listdir(os.environ['AAC_CONTROL_DIR']))==1
try:h('POST','/api/admin/server/../restart');raise SystemExit('expected 404')
except AdminError as e:assert e.status==404
try:h('POST','/api/admin/servers',{'id':'pl3','map':'Urban_Assault','name':'x"; rm -rf'});raise SystemExit('expected 400')
except AdminError as e:assert e.status==400
assert len(h('GET','/api/admin/audit')[1]['rows'])>=8
for i in range(6):
    try:ad.login('zibi','wrong','000000','9.9.9.9')
    except AdminError as e:last=e.status
assert last==429
# New console endpoints (ADMIN-PLAN section 4): staff, sanctions, notes, rename, sign-out, temporary password, export, delete,
# audit filters, security sessions, passive refresh, step-up for dangerous actions, IP allowlist.
st_=h('GET','/api/admin/staff')[1];assert [r['username'] for r in st_['rows']]==['Gracz1'] and st_['roles'][0]['id']=='player'
for bad in ({'hours':24,'reason':''},{'hours':-5,'reason':'aimbot'},{'hours':'abc','reason':'aimbot'}):
    try:h('POST','/api/admin/player/Gracz2/ban',bad);raise SystemExit('expected 400 for '+repr(bad))
    except AdminError as e:assert e.status==400,bad
try:h('POST','/api/admin/player/Gracz2/ban',{'reason':'wallhack'});raise SystemExit('permanent ban needs a 2FA code')
except AdminError as e:assert e.status==403
h('POST','/api/admin/player/Gracz2/ban',{'reason':'wallhack','code':totp(sec)});assert a.active_ban(a.data['users']['gracz2'])['until'] is None
sa=h('GET','/api/admin/sanctions')[1]['rows'];assert len(sa)==1 and sa[0]['active'] and sa[0]['reason']=='wallhack'
assert len(h('GET','/api/admin/sanctions',q={'status':'all'})[1]['rows'])==2
h('POST','/api/admin/player/Gracz2/unban',{'reason':'appeal accepted'});a.login('Gracz2','haslo1234');assert not h('GET','/api/admin/sanctions')[1]['rows']
r.submit(a.data['users']['gracz1'],a.data['users']['gracz2'],'cheating','aimbot','obvious')
rep=h('GET','/api/admin/reports')[1];assert rep['counts']['open']==1 and rep['openPerTarget']=={'gracz2':1}
h('POST','/api/admin/player/Gracz2/note',{'text':'  watch   this one '});pd=h('GET','/api/admin/player/Gracz2')[1]
assert pd['notes'][0]['text']=='watch this one' and pd['reportsAgainst'][0]['kind']=='aimbot' and any(x['action']=='player.ban' for x in pd['history'])
assert 'hash' not in pd and 'salt' not in pd and pd['sessions']>=1
h('POST','/api/admin/player/Gracz2/rename',{'name':'[PL]Gracz2'});assert '[pl]gracz2' in a.data['users']
assert h('GET','/api/admin/player/%5BPL%5DGracz2')[1]['nameHistory'][1]['name']=='Gracz2'
assert h('GET','/api/admin/player/[PL]Gracz2')[1]['reportsAgainst'], 'reports follow the old name'
assert h('POST','/api/admin/player/[PL]Gracz2/signout')[1]['sessions']>=1 and a.session_count(a.data['users']['[pl]gracz2'])==0
try:h('POST','/api/admin/player/[PL]Gracz2/password');raise SystemExit('temporary password needs a 2FA code')
except AdminError as e:assert e.status==403
pw=h('POST','/api/admin/player/[PL]Gracz2/password',{'code':totp(sec)})[1]['password'];a.login('[PL]Gracz2',pw)
ex=h('GET','/api/admin/player/[PL]Gracz2/export')[1];assert ex['username']=='[PL]Gracz2' and 'hash' not in ex and 'salt' not in ex and ex['hasPassword']
try:h('POST','/api/admin/player/[PL]Gracz2/delete',{'code':totp(sec),'confirm':'gracz2'});raise SystemExit('delete needs the exact name')
except AdminError as e:assert e.status==400
h('POST','/api/admin/player/[PL]Gracz2/delete',{'code':totp(sec),'confirm':'[PL]Gracz2'});assert '[pl]gracz2' not in a.data['users']
assert h('GET','/api/admin/players',q={'filter':'staff'})[1]['total']==1 and h('GET','/api/admin/players',q={'filter':'vip'})[1]['total']==1
au=h('GET','/api/admin/audit',q={'action':'player.'})[1];assert au['total']>=8 and all(x['action'].startswith('player.') for x in au['rows']) and 'Zibi' in au['admins']
assert h('GET','/api/admin/audit',q={'q':'wallhack'})[1]['total']>=1 and h('GET','/api/admin/audit',q={'who':'nobody'})[1]['total']==0
assert 'password' not in json.dumps(au) or 'player.password' in json.dumps(au)
assert pw not in ad.audit_path.read_text(), 'temporary password never written to the audit log'
d2=h('GET','/api/admin/dashboard')[1];assert 'alerts' in d2 and d2['sanctionsToday']==0 and d2['reportsOpen']==1
try:h('GET','/api/admin/logs/aac-game@pl3',q={'lines':'x'});raise SystemExit('expected 400')
except AdminError as e:assert e.status==400
try:h('GET','/api/admin/logs/sshd');raise SystemExit('expected 400')
except AdminError as e:assert e.status==400
# Passive refreshes do not keep an idle session alive.
ad.sessions[ad._k(tok)]['last']-=1000;before=ad.sessions[ad._k(tok)]['last'];h('GET','/api/admin/dashboard',q={'passive':'1'});assert ad.sessions[ad._k(tok)]['last']==before
me=h('GET','/api/admin/me')[1];assert me['name']=='Zibi' and me['idleLeft']>3500
tok2,_=ad.login('zibi','very-long-password-1',totp(sec),'5.6.7.8');sec_=h('GET','/api/admin/security')[1]
assert len(sec_['sessions'])==2 and sum(s['current'] for s in sec_['sessions'])==1 and 'totp' not in json.dumps(sec_) and 'hash' not in json.dumps(sec_)
assert h('POST','/api/admin/security/revoke',{'id':'others'})[1]['revoked']==1
try:ad.handle('GET','/api/admin/me',{},{},tok2,'5.6.7.8');raise SystemExit('revoked session must fail')
except AdminError as e:assert e.status==401
# Remember me: 30-day session, 7-day idle limit, cookie age to match; sessions survive a restart (aa-admin-sessions.json, 0600)
_,_,tr=ad.handle('POST','/api/admin/login',{},{'name':'zibi','password':'very-long-password-1','code':totp(sec),'remember':True},None,'1.2.3.4')
assert ad.max_age(tr)==30*86400 and ad.max_age(tok)==8*3600
ad.sessions[ad._k(tr)]['last']-=2*3600;assert ad.handle('GET','/api/admin/me',{},{},tr,'1.2.3.4')[1]['remember']  # 2 h idle is fine when remembered
ad.sessions[ad._k(tok)]['last']-=2*3600
try:ad.handle('GET','/api/admin/me',{},{},tok,'1.2.3.4');raise SystemExit('an 8-hour session must end after 60 min idle')
except AdminError as e:assert e.status==401
ad3=AdminConsole(d,a,c,r,st,None);assert ad3.handle('GET','/api/admin/me',{},{},tr,'1.2.3.4')[1]['name']=='Zibi' and tok2 not in ad3.sessions
if os.name=='posix':assert os.stat(os.path.join(d,'aa-admin-sessions.json')).st_mode&0o077==0
ad3.sessions[ad3._k(tr)]['start']-=31*86400
try:ad3.handle('GET','/api/admin/me',{},{},tr,'1.2.3.4');raise SystemExit('a remembered session must end after 30 days')
except AdminError as e:assert e.status==401
tok,_=ad.login('zibi','very-long-password-1',totp(sec),'1.2.3.4')
os.environ['AAC_ADMIN_ALLOW']='10.0.0.0/8';ad2=AdminConsole(d,a,c,r,st,None)
try:ad2.login('zibi','very-long-password-1',totp(sec),'1.2.3.4');ad2.handle('GET','/api/admin/me',{},{},tok,'1.2.3.4');raise SystemExit('allowlist must block')
except AdminError as e:assert e.status in (403,401)
try:ad2.handle('POST','/api/admin/login',{},{'name':'zibi','password':'very-long-password-1','code':totp(sec)},None,'1.2.3.4');raise SystemExit('allowlist must block login')
except AdminError as e:assert e.status==403
assert ad2.handle('POST','/api/admin/login',{},{'name':'zibi','password':'very-long-password-1','code':totp(sec)},None,'10.1.2.3')[0]==200
del os.environ['AAC_ADMIN_ALLOW']
# Admin restyle (2026-11-03): dashboard extras, player card clan and bug reports, clans list/detail/rename/disband.
from bugs import Bugs
from clans import Clans
ad.bugs=Bugs(os.path.join(d,'aa-bugs.json'));ad.clans=Clans(os.path.join(d,'aa-clans.json'),a)
g1=a.data['users']['gracz1'];ad.bugs.submit(g1,{'category':'crash','title':'Game freezes on Pipeline','description':'Freezes after a grenade'})
ad.clans.create(g1,'PLW','Polish Wolves')
db=h('GET','/api/admin/dashboard')[1];assert db['bugs']=={'new':1,'open':1,'today':1} and db['recentAccounts'][0]['username'] and any(r['action']=='login' for r in db['recentLogins'])
pc=h('GET','/api/admin/player/Gracz1')[1];assert pc['clan']['tag']=='PLW' and pc['bugs'][0]['title']=='Game freezes on Pipeline'
assert [r for r in h('GET','/api/admin/players',q={'q':'gracz1'})[1]['rows']][0]['clan']=='PLW'
cl=h('GET','/api/admin/clans')[1]['rows'];assert cl[0]['tag']=='PLW' and cl[0]['members']==1 and cl[0]['leader']=='Gracz1'
assert h('GET','/api/admin/clan/plw')[1]['members'][0]=={'name':'Gracz1','role':'leader','joined':cl[0]['created']} or h('GET','/api/admin/clan/plw')[1]['members'][0]['name']=='Gracz1'
assert h('POST','/api/admin/clan/PLW/rename',{'name':'Polskie Wilki','tag':'PLW2'})[1]['tag']=='PLW2'
try:h('POST','/api/admin/clan/PLW2/rename',{'tag':'!'});raise SystemExit('bad clan tag must be a 400')
except AdminError as e:assert e.status==400
try:h('POST','/api/admin/clan/PLW2/disband',{'confirm':'PLW2'});raise SystemExit('disband needs step-up')
except AdminError as e:assert e.status==403
try:h('POST','/api/admin/clan/PLW2/disband',{'confirm':'PLW','code':totp(sec)});raise SystemExit('disband needs the exact tag')
except AdminError as e:assert e.status==400
h('POST','/api/admin/clan/PLW2/disband',{'confirm':'plw2','code':totp(sec)});assert not h('GET','/api/admin/clans')[1]['rows']
assert any(r['action']=='clan.disband' for r in h('GET','/api/admin/audit',q={'action':'clan.'})[1]['rows'])
try:h('GET','/api/admin/clan/NOPE');raise SystemExit('expected 404')
except AdminError as e:assert e.status==404
ad.logout(tok)
try:h('GET','/api/admin/me');raise SystemExit('expected 401')
except AdminError as e:assert e.status==401
print('admin ok')
# Security audit 5 Nov 2026: admin and player sessions are stored only as SHA-256 of the cookie token
assert all(len(k)==64 for k in ad.sessions) and tok not in open(ad.sessions_path).read()
print('PASS admin sessions stored hashed')
