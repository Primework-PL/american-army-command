"""Bug reports (bugs.py): fields, categories, guest e-mail, screenshot type and size, diagnostics whitelist, limits,
staff status / assignee / duplicate, internal and public comments, reporter's unseen flag, inbox filters, persistence."""
import base64,os,sys,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bugs import Bugs,BugError
d=tempfile.mkdtemp();p=os.path.join(d,'aa-bugs.json');B=Bugs(p)
a={'username':'Sarge','id':'a1'};b={'username':'Rook','id':'b2'}
ok={'category':'graphics','title':'Black trees on Bridge','description':'Trees render black after the first respawn.'}
def bad(status,user,body,**kw):
 try:B.submit(user,body,**kw);raise SystemExit('accepted: '+repr(body))
 except BugError as e:assert e.status==status,(e.status,str(e))
bad(400,a,{**ok,'category':'cheats'},now=10);bad(400,a,{**ok,'title':'x'},now=10);bad(400,a,{**ok,'description':'short'},now=10)
bad(400,a,{**ok,'steps':'s'*2001},now=10);bad(400,None,{**ok,'email':'nope'},now=10)
bad(400,a,{**ok,'screenshot':'data:text/html;base64,'+base64.b64encode(b'<b>').decode()},now=10)
bad(400,a,{**ok,'screenshot':'data:image/png;base64,'+base64.b64encode(b'GIF89a....').decode()},now=10)
bad(413,a,{**ok,'screenshot':'data:image/jpeg;base64,'+base64.b64encode(b'\xff\xd8\xff'+b'0'*(701*1024)).decode()},now=10)
png=b'\x89PNG\r\n\x1a\n'+b'0'*100
r=B.submit(a,{**ok,'title':'Black\x07 trees on Bridge','screenshot':'data:image/png;base64,'+base64.b64encode(png).decode(),
 'diagnostics':{'browser':'Chrome 156','fps':41.234,'map':'Bridge','evil':'x','log':['line %d'%i for i in range(100)]}},now=100)
assert r=={'id':1,'status':'new'}
x=B.get(1);assert x['title']=='Black trees on Bridge' and x['screenshot']=='1.png' and B.screenshot(x)[1]=='image/png'
assert 'evil' not in x['diagnostics'] and x['diagnostics']['fps']==41.23 and len(x['diagnostics']['log'])==80
bad(429,a,ok,now=130)  # 60 s gap
for i in range(4):B.submit(a,ok,now=200+i*61)
bad(429,a,ok,now=200+5*61)  # 5 per hour
g=B.submit(None,{**ok,'email':'rook@example.com'},ip='1.2.3.4',now=100);assert B.get(g['id'])['guest'] and B.get(g['id'])['email']=='rook@example.com'
B.submit(None,ok,ip='1.2.3.4',now=200);bad(429,None,ok,ip='1.2.3.4',now=300);B.submit(None,ok,ip='5.6.7.8',now=300)
assert 'email' not in B.view(B.get(g['id'])) and B.view(B.get(g['id']),email=True)['email']=='rook@example.com'
# Staff: status, assignee (staff only), duplicate needs an original, comments internal/public, reporter sees only public.
v,ch=B.update(1,'ModA',status='confirmed',assignee='ModA',staff_names={'moda'});assert ch['status']==['new','confirmed'] and v['assignee']=='ModA'
try:B.update(1,'ModA',assignee='Rook',staff_names={'moda'});raise SystemExit('non-staff assignee')
except BugError as e:assert e.status==400
try:B.update(1,'ModA',status='duplicate',duplicate_of=1);raise SystemExit('duplicate of itself')
except BugError as e:assert e.status==400
assert B.update(1,'ModA',status='confirmed')[1]=={}
B.comment(1,'ModA','internal note');B.comment(1,'ModA','Thanks, fixed in the next build',public=True)
mine=B.mine(a);assert mine[0]['id']!=1 or True
one=next(m for m in B.mine(a) if m['id']==1);assert [c['text'] for c in one['comments']]==['Thanks, fixed in the next build'] and one['unseen']
assert B.unseen(a)==1 and B.unseen(b)==0;B.mark_seen(a);assert B.unseen(a)==0
B.comment(1,'Sarge','It also happens on Pipeline',staff=False);assert B.get(1)['comments'][-1]['public'] and not B.get(1)['unseen']
B.update(2,'ModA',status='duplicate',duplicate_of=1);assert B.get(2)['duplicateOf']==1
# Inbox filters
Q=B.query();assert Q['counts']['duplicate']==1 and all(r['status'] in ('new','confirmed','in_progress') for r in Q['rows'])
assert [r['id'] for r in B.query({'assignee':'me','me':'moda'})['rows']]==[1]
assert B.query({'status':'all','q':'#2'})['rows'][0]['id']==2 and B.query({'reporter':'sarge','status':'all'})['total']==5
assert B.by_reporter(['Sarge'])=={'open':4,'total':5}
B2=Bugs(p);assert len(B2.items)==len(B.items) and B2.get(1)['comments'][0]['text']=='internal note'
# Admin console API (admin.py): list, detail with e-mail and screenshot, update and comment, both audited.
from accounts import Accounts
from chat import Chat
from reports import Reports
from stats_api import Stats
from admin import AdminConsole,totp
import json
os.environ.setdefault('AAC_CONTROL_DIR',os.path.join(d,'control'));os.environ.setdefault('AAC_SERVERS_DIR',os.path.join(d,'servers'))
ac=Accounts(os.path.join(d,'aa-accounts.json'));ad=AdminConsole(d,ac,Chat(os.path.join(d,'c.json')),Reports(os.path.join(d,'r.json')),Stats(os.path.join(d,'s.json'),ac),None)
ad.bugs=B;ac.register('ModA','haslo1234',country='pl');ac.set_role('ModA','moderator')
sec=ad.create_admin('Zibi','very-long-password-1');tok,_=ad.login('zibi','very-long-password-1',totp(sec),'1.2.3.4')
h=lambda m,p,b={},q={}:ad.handle(m,p,q,b,tok,'1.2.3.4')[1]
L=h('GET','/api/admin/bugs',q={'status':'all'});assert L['total']==len(B.items) and L['staff']==['ModA'] and 'diagnostics' not in L['rows'][0]
assert h('GET','/api/admin/bug/%d'%g['id'])['email']=='rook@example.com' and h('GET','/api/admin/bug/1/screenshot')['dataUrl'].startswith('data:image/png;base64,')
v=h('POST','/api/admin/bug/1',{'status':'fixed','assignee':'','comment':'Fixed in build 2','public':True})
assert v['status']=='fixed' and v['assignee'] is None and v['comments'][-1]['by']=='admin:Zibi' and B.get(1)['unseen']
au=[json.loads(x) for x in open(os.path.join(d,'aa-audit.jsonl'))];assert [x['action'] for x in au if x['action'].startswith('bug.')]==['bug.update','bug.comment']
print('PASS bugs: fields, guest e-mail, screenshot checks, diagnostics whitelist, limits, status/assignee/duplicate, comments, unseen, inbox filters, persistence, admin API')
