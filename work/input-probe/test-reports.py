"""Player reports: reasons and cheat types, self-report, missing player, details, daily and hourly limits, persistence."""
import os,sys,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from reports import Reports,ReportError
d=tempfile.mkdtemp();p=os.path.join(d,'r.json');R=Reports(p)
a={'username':'Sarge','id':'a1'};b={'username':'Rook','id':'b2'}
def bad(status,*args,**kw):
 try:R.submit(*args,**kw);raise SystemExit('accepted: '+repr(args))
 except ReportError as e:assert e.status==status,(e.status,str(e))
bad(400,a,a,'cheating','aimbot',now=10);bad(404,a,None,'trolling',now=10)
bad(400,a,b,'spam',now=10);bad(400,a,b,'cheating',None,now=10);bad(400,a,b,'cheating','godmode',now=10)
bad(400,a,b,'other','',now=10);bad(400,a,b,'trolling',None,'x'*501,now=10)
r=R.submit(a,b,'cheating','wallhack','sees through walls\x07 on Bridge',now=100);assert r['id']==1
bad(429,a,b,'griefing',now=200)
x=R.items[0];assert x['kind']=='wallhack' and x['details']=='sees through walls on Bridge' and x['target']=='Rook'
assert R.submit(a,b,'griefing',now=100+86401)['id']==2
for i in range(5):R.submit(a,{'username':'P%d'%i,'id':'p%d'%i},'trolling','ignored',now=200000+i)
bad(429,a,{'username':'Q','id':'q'},'trolling',now=200010)
assert R.items[-1]['kind'] is None
R2=Reports(p);assert len(R2.items)==7 and R2.items[0]['category']=='cheating'
print('PASS reports: reasons and cheat types, self/missing player, details, daily and hourly limits, persistence')
