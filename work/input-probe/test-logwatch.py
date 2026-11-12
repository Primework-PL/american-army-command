"""logwatch.py (Discord alerts from the logs, docs/LOGGING.md): what raises an alert, the limits, following files through
rotation, unit states."""
import json,os,sys,tempfile
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import logwatch
from logwatch import Watch,Tail
clock=[1000.0];sent=[];W=Watch(sent.append,now=lambda:clock[0],ping='ROLE1')
row=lambda level,event,service='backend',message='m',**extra:{'timestamp':'2026-11-12T12:00:00.000Z','level':level,'platform':'server','service':service,'event':event,'message':message,**extra}
# ordinary lines: nothing
for r in (row('INFO','http.request'),row('WARN','auth.login_failed'),row('ERROR','http.unhandled')):W.line(r)
assert sent==[]
# FATAL: at once, with the ping, session and request named; the same alert again within 10 minutes is held back
W.line(row('FATAL','server.crash','game-pl1','Server stopped: out of memory',session_id='sess-12345678',request_id='req-12345678'))
assert len(sent)==1 and sent[0]['ping']=='ROLE1' and 'FATAL on game-pl1' in sent[0]['title'] and 'out of memory' in sent[0]['text'] and 'sess-12345678' in sent[0]['text'] and 'req-12345678' in sent[0]['text']
W.line(row('FATAL','server.crash','game-pl1'));assert len(sent)==1
W.line(row('ERROR','server.exit','game-pl1','server ended with code 1'));assert len(sent)==1 and W.held==1  # the exit line of the same crash is not a second alert
W.line(row('FATAL','server.crash','game-pl2'));assert len(sent)==2 and '+1 more alert(s) held back' in sent[1]['text']  # another server is another alert; it says what was held back
clock[0]+=601;W.line(row('FATAL','server.crash','game-pl1'));assert len(sent)==3 and 'held back' not in sent[2]['text']
# a game server that ended with an error (ERROR level) is an alert too; a player's crash report without a ping
W.line(row('ERROR','server.exit','game-dm','server ended with code 1'));assert len(sent)==4 and sent[3]['ping']=='ROLE1' and 'game-dm: server.exit' in sent[3]['title']
W.line(row('INFO','client.crash_report','backend','ArmyOps.exe: General protection fault',platform='windows',client_version='0.4.0',account_id='42',data={'id':'r1'}))
assert len(sent)==5 and sent[4]['ping']=='' and 'windows' in sent[4]['text'] and '0.4.0' in sent[4]['text']
# error burst: more than 20 errors of one service inside a minute -> one alert; 20 spread over time -> none
clock[0]+=2000;sent.clear();W=Watch(sent.append,now=lambda:clock[0],ping='ROLE1')
for i in range(20):W.line(row('ERROR','http.unhandled'));clock[0]+=1
assert sent==[]
W.line(row('ERROR','http.unhandled',message='KeyError: x'));assert len(sent)==1 and 'Error burst on backend: 21 errors' in sent[0]['title'] and sent[0]['ping']=='' and 'KeyError' in sent[0]['text']
for i in range(30):W.line(row('ERROR','http.unhandled'))
assert len(sent)==1
clock[0]+=2000
for i in range(40):W.line(row('ERROR','http.unhandled'));clock[0]+=10
assert len(sent)==1
W.line(row('FATAL','x','logwatch'));assert len(sent)==1  # its own lines never loop back
# total limit: at most 6 messages in 10 minutes, the rest counted
clock[0]+=2000;sent.clear();W=Watch(sent.append,now=lambda:clock[0])
for i in range(10):W.line(row('FATAL','server.crash','game-%d'%i))
assert len(sent)==6 and W.held==4
clock[0]+=601;W.line(row('FATAL','server.crash','game-x'));assert len(sent)==7 and '+4 more' in sent[6]['text']
# units: down after two checks, back up, restarted by systemd; a short blip is not an alert
clock[0]+=2000;sent.clear();W=Watch(sent.append,now=lambda:clock[0],ping='R')
W.states({'aac-launcher':('active',0),'aac-game@pl1':('active',3)});assert sent==[]
W.states({'aac-launcher':('activating',0),'aac-game@pl1':('active',3)});assert sent==[]
W.states({'aac-launcher':('active',0),'aac-game@pl1':('active',3)});assert sent==[]  # a planned restart between two checks
W.states({'aac-launcher':('failed',0),'aac-game@pl1':('active',3)});W.states({'aac-launcher':('failed',0),'aac-game@pl1':('active',3)})
assert len(sent)==1 and 'aac-launcher is DOWN (failed)' in sent[0]['title'] and sent[0]['ping']=='R'
W.states({'aac-launcher':('failed',0),'aac-game@pl1':('active',3)});assert len(sent)==1
W.states({'aac-launcher':('active',1),'aac-game@pl1':('active',3)});assert len(sent)==2 and 'aac-launcher is running again' in sent[1]['title']
W.states({'aac-launcher':('active',1),'aac-game@pl1':('active',4)});assert len(sent)==3 and 'aac-game@pl1 was restarted by systemd' in sent[2]['title']
# a planned restart (aac-safe-restart touched the marker): no alert while it runs, none for the restart counter after
sent.clear();W=Watch(sent.append,now=lambda:clock[0],ping='R');W.states({'aac-game@pl2':('active',0)})
for st in ('inactive','inactive','inactive','activating'):W.states({'aac-game@pl2':(st,0)},planned=True)
W.states({'aac-game@pl2':('active',0)},planned=True);W.states({'aac-game@pl2':('active',0)});assert sent==[],sent
W.states({'aac-game@pl2':('failed',0)});W.states({'aac-game@pl2':('failed',0)});assert len(sent)==1  # a real stop afterwards still alerts
marker=os.path.join(tempfile.mkdtemp(),'aac-maintenance');assert logwatch.maintenance(marker) is False
open(marker,'w').close();assert logwatch.maintenance(marker) is True and logwatch.maintenance(marker,now=os.stat(marker).st_mtime+301) is False
# files: existing content is skipped at the start, new lines are read, half-written lines wait, rotation is followed
d=tempfile.mkdtemp();os.makedirs(os.path.join(d,'backend'));app=os.path.join(d,'backend','app.log')
put=lambda path,*rows,end='\n':open(path,'a',encoding='utf-8',newline='').write(''.join(json.dumps(r)+end for r in rows))
put(app,row('FATAL','old.one'));T=Tail(d);assert T.read()==[]
put(app,row('INFO','a'),row('ERROR','b'));assert [r['event'] for r in T.read()]==['a','b'] and T.read()==[]
open(app,'a',encoding='utf-8',newline='').write('{"event":"half"');assert T.read()==[]
open(app,'a',encoding='utf-8',newline='').write(',"level":"INFO"}\nnot json\n[1]\n');assert [r['event'] for r in T.read()]==['half']
os.makedirs(os.path.join(d,'game-pl1'));put(os.path.join(d,'game-pl1','security.log'),row('WARN','player.kick','game-pl1'))
assert [r['event'] for r in T.read()]==['player.kick']  # a file that appears later is read from its start
os.replace(app,app+'.1');put(app,row('INFO','after.rotate'));assert [r['event'] for r in T.read()]==['after.rotate']
# webhook from discord.json, role to ping by key
cfg=os.path.join(d,'discord.json');json.dump({'roles':{'dev':'111','command':'222'},'webhooks':{'staff':{'id':'9','token':'tok'}}},open(cfg,'w'))
os.environ.update(AAC_DISCORD_JSON=cfg);os.environ.pop('AAC_ALERTS_WEBHOOK',None);os.environ.pop('AAC_ALERTS_PING_ROLE',None)
assert logwatch.webhook_url()==('https://discord.com/api/webhooks/9/tok','111')
os.environ.update(AAC_ALERTS_WEBHOOK='https://discord.com/api/webhooks/1/x',AAC_ALERTS_PING_ROLE='command');assert logwatch.webhook_url()==('https://discord.com/api/webhooks/1/x','222')
assert logwatch.unit_states([])=={}
print('test-logwatch.py: PASS')
