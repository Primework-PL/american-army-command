"""Tests for maintenance.py (python3 work/input-probe/test-maintenance.py): countdown messages, launcher state, no new
matches, restart at the end (not the server of a running ranked match until it is over), cancel, persistence."""
import os,sys,tempfile
from pathlib import Path
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from maintenance import Maintenance,MaintenanceError,fmt_left

class Clock:
    def __init__(self):self.t=1_800_000_000.0
    def __call__(self):return self.t
class Admin:
    def __init__(self,d):
        self.servers_dir=Path(d);self.said=[];self.restarted=[]
        for sid in ('pl1','pl2','mm1'):(self.servers_dir/f'{sid}.env').write_text('X=1\n')
    def _channel(self,sid,cmd):self.said.append((sid,cmd['text']));return {'ok':True}
    def _control(self,action,sid,who,**kw):assert action=='restart';self.restarted.append(sid);return {'queued':action}
class Chat:
    def __init__(self):self.lines=[]
    def announce(self,text,now=None):self.lines.append(text)
class MM:
    def __init__(self):self.data={'matches':{'7':{'status':'live','server':{'id':'mm1'}}}}

d=tempfile.mkdtemp();clock=Clock();admin=Admin(d);chat=Chat();mm=MM()
m=Maintenance(os.path.join(d,'m.json'),admin,chat,mm,log=lambda *a:None,clock=clock)
assert m.public() is None and not m.active();m.check_queue()
for bad in (0,31,'x'):
    try:m.start(bad,'',True,'owner');raise SystemExit('accepted '+str(bad))
    except MaintenanceError as e:assert e.status==400
p=m.start(5,'New maps and fixes',True,'owner')
assert p['secondsLeft']==300 and p['restart'] and p['note']=='New maps and fixes'
assert len(admin.said)==3 and all('restarts in 5 min' in t and 'New maps and fixes' in t for _,t in admin.said),admin.said
assert chat.lines and 'Update in 5 min' in chat.lines[0]
try:m.check_queue();raise SystemExit('queue open during an announced update')
except MaintenanceError as e:assert e.status==503 and 'new matches start after it' in str(e)
# the 5 min mark is the start itself; the 3 min, 1 min, 30 s and 10 s marks go out once each
admin.said.clear()
for left in (250,180,170,60,59,30,10,9):clock.t=p['at']-left;m.tick()
texts=[t for _,t in admin.said];assert sum('3 min' in t for t in texts)==3 and sum('1 min' in t for t in texts)==3 and sum('30 s' in t for t in texts)==3 and sum('10 s' in t for t in texts)==3,texts
# the end: public servers restart, the ranked match's server waits for its match
clock.t=p['at']+1;m.tick();assert sorted(admin.restarted)==['pl1','pl2'] and m.state['waiting']==['mm1'] and not m.active()
m.check_queue()  # matches can start again
mm.data['matches']['7']['status']='finished';m.tick();assert sorted(admin.restarted)==['mm1','pl1','pl2']
# launchers still see 'done' for a while, then nothing
assert m.public()['done'];clock.t+=200;assert m.public() is None
# persistence and cancel
m2=Maintenance(os.path.join(d,'m.json'),admin,chat,mm,log=lambda *a:None,clock=clock);assert m2.state['done']
m2.start(2,'',False,'owner');admin.said.clear();m2.cancel('owner');assert m2.public() is None and any('cancelled' in t for _,t in admin.said)
assert Maintenance(os.path.join(d,'m.json'),admin,chat,mm,clock=clock).state is None
# no restart when restart=False
admin.restarted.clear();m2.start(1,'',False,'owner');clock.t+=61;m2.tick();assert admin.restarted==[]
assert fmt_left(299)=='5 min' and fmt_left(45)=='45 s'
print('PASS maintenance: countdown in game, launcher state, no new matches, restart at the end (ranked match finishes first), cancel, persistence')
