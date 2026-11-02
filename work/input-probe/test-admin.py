import sys,os,tempfile,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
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
h('POST','/api/admin/player/Gracz1/role',{'role':'moderator'});assert a.role(a.data['users']['gracz1'])=='moderator'
h('POST','/api/admin/player/Gracz1/vip',{'days':30});assert a.is_vip(a.data['users']['gracz1'])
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
ad.logout(tok)
try:h('GET','/api/admin/me');raise SystemExit('expected 401')
except AdminError as e:assert e.status==401
print('admin ok')
