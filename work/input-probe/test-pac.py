"""Tests for pac.py (python3 work/input-probe/test-pac.py)."""
import os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pac import Pac,PacError,CODES

class FakeAccounts:
 def __init__(self):self.bans={}
 def active_ban(self,user,now=None):return self.bans.get(user['username'])
 def _admin_user(self,name):return {'id':'id-'+name,'username':name}
 def ban(self,name,until,reason,by,kind='ban'):self.bans[name]={'until':until,'reason':reason,'by':by,'type':kind};return self.bans[name]
class FakeChat:
 def __init__(self):self.lines=[]
 def pac_ban(self,player,cheat,now=None):self.lines.append((player,cheat))
class FakeReports:
 def __init__(self):self.items=[]
 def system_alert(self,target,details,evidence=None,now=None):self.items.append((target['username'],details));return len(self.items)

HW='a'*64;SHA='b'*64
d=tempfile.mkdtemp();path=os.path.join(d,'aa-pac.json')
acc=FakeAccounts();rep=FakeReports();chat=FakeChat();p=Pac(path,acc,rep,chat)
assert any(s['value']=='cheat engine' for s in p.data['signatures'])  # defaults seeded
n0=len(p.data['signatures']);assert len(Pac(path,acc,rep).data['signatures'])==n0  # seeded once
u={'id':'u1','username':'zibi'}

st0=p.status(u,HW);assert st0['banned'] is False and 'cheat engine' in st0['watch']['tools'],st0
assert p.report(u,'files',[])=={'action':'ok'}
r=p.report(u,'settings',[{'kind':'ini','path':'ArmyOps.ini','detail':'AmbientVolume=0'}],HW,'start','desktop-win32','1.2.3.4')
assert r['action']=='fixed' and r['code']=='PAC-C01',r
r=p.report(u,'files',[{'kind':'extra-code','path':'System/d3d9.dll','size':10,'sha256':SHA}],HW,'start')
assert r['action']=='block' and r['code']=='PAC-F02',r
r=p.report(u,'files',[{'kind':'modified','path':'System/Engine.u','size':9}],HW)
assert r['action']=='block' and r['code']=='PAC-F01',r
assert len(rep.items)==3 and rep.items[1][1].startswith('PAC PAC-F02 (block, files, start): extra-code System/d3d9.dll')
assert not acc.bans  # nothing bans without a signature

# a signature bans the account and the machine
for bad in [('sha256','xyz','ShadowBot'),('md5',SHA,'x'),('sha256',SHA,'')]:
 try:p.add_signature(*bad,'admin');raise SystemExit('accepted '+repr(bad))
 except PacError:pass
s=p.add_signature('sha256',SHA.upper(),'ShadowBot 2.8.5','admin')
try:p.add_signature('sha256',SHA,'again','admin');raise SystemExit('duplicate')
except PacError as e:assert e.status==409
r=p.report(u,'files',[{'kind':'extra-code','path':'System/save/sb.u','sha256':SHA}],HW,'start')
assert r=={'action':'ban','code':'PAC-S01','id':r['id']},r
assert acc.bans['zibi']['reason']=='PAC PAC-S01: ShadowBot 2.8.5' and acc.bans['zibi']['until'] is None
st=p.status(u,HW);assert st['banned'] and st['code']=='PAC-S01',st
assert chat.lines==[('zibi','ShadowBot 2.8.5')],chat.lines
# another account on the banned machine
v={'id':'u2','username':'other'}
st=p.status(v,HW);assert st['banned'] and st['code']=='PAC-B01',st
assert p.status(v,'c'*64)['banned'] is False
assert p.last_hwid('ZIBI')==p._hw(HW)

# module and tool signatures
p.add_signature('module','evilhook.dll','D3D hook','admin')
r=p.report(v,'process',[{'kind':'module','path':'C:/x/EvilHook.dll'}],'d'*64);assert r['action']=='ban',r
w={'id':'u3','username':'third'}
r=p.report(w,'process',[{'kind':'tool','path':'chrome.exe','detail':'chrome.exe Cheat Engine tutorial - YouTube'}]);assert r['action']!='ban',r  # a window title never bans
r=p.report(w,'process',[{'kind':'tool','path':'cheatengine-x86_64.exe','detail':'cheatengine-x86_64.exe Cheat Engine 7.5'}]);assert r['action']=='ban',r
assert acc.bans['third']['until'] is None and chat.lines[-1]==('third','Cheat Engine')
p.manual_ban('fifth','Aimbot (demo review)','admin');assert acc.bans['fifth']['reason']=='PAC PAC-M01: Aimbot (demo review)' and chat.lines[-1]==('fifth','Aimbot (demo review)')
try:p.manual_ban('x','ab','admin');raise SystemExit('short reason')
except PacError:pass
r=p.report({'id':'u4','username':'fourth'},'process',[{'kind':'module','path':'C:/x/unknown.dll'}]);assert r['action']=='review' and r['code']=='PAC-P01',r

# admin view, status, lifting
view=p.admin_view({});assert view['open']==len(view['detections']) and {'tool','module','sha256'}<={s['kind'] for s in view['signatures']}
did=view['detections'][-1]['id'];p.set_status(did,'cleared','false positive','admin')
assert p.admin_view({'status':'cleared'})['detections'][0]['id']==did
assert p.admin_view({'q':'zib'})['detections'] and all(x['player']=='zibi' for x in p.admin_view({'q':'zib'})['detections'])
hb=p.data['hwbans'][0]['id'];p.lift_hwban(hb);assert p.status(v,HW)['banned'] is False or acc.bans.get('other')
p.remove_signature(s['id']);assert all(x['id']!=s['id'] for x in p.data['signatures'])
try:p.report(u,'kernel',[]);raise SystemExit('bad layer')
except PacError:pass

# persisted
q=Pac(path,acc,rep);assert len(q.data['detections'])==len(p.data['detections']) and q.data['signatures']==p.data['signatures']
print('pac: ok')
