"""Regional nodes (docs/REGIONS.md): reports merge into /api/servers with country, native host and relay URL; net
tickets name the account on the node; the node answers identity for its own sockets; stale reports drop out."""
import importlib.util,json,os,tempfile,threading,time,urllib.request,urllib.error
from pathlib import Path
HERE=Path(__file__).resolve().parent
os.environ.update(AAC_DATA_DIR=tempfile.mkdtemp(),AAC_OWNER='',AAC_GIF_KEY='',AAC_TRACKER_KEY='region-test-key')
from regions import Regions,REPORT_TTL
import regions as regions_mod
# --- the store alone -----------------------------------------------------------------------------------------------
R=Regions()
good={'region':'us','country':'us','host':'game-us.aao285.gg','relay':'wss://us.play.aao285.gg/net','servers':[{'address':'10.89.0.3','name':'AAO285.gg | US Public','map':'Urban_Assault','maxPlayers':24,'public':{'1716':1716},'players':2,'names':['a','b'],'kills':[{'n':1,'killer':'a','victim':'b'}]}]}
assert R.report(good)=='us' and R.servers()[0]['country']=='us' and R.servers()[0]['relay']=='wss://us.play.aao285.gg/net'
for bad in ({**good,'region':'U S'},{**good,'country':'usa'},{**good,'relay':'http://x/net'},{**good,'relay':'wss://x/other'},{**good,'servers':'x'},'nope'):
 try:R.report(bad);raise AssertionError(bad)
 except ValueError:pass
assert R.kill_events('10.89.0.3',0)==[{'n':1,'killer':'a','victim':'b'}] and R.kill_events('10.89.0.3',1)==[] and R.kill_events('10.88.0.1')==[]
t=R.mint('Zibi');assert R.verify(t)=='Zibi' and R.verify(t) is None and R.verify('junk') is None
R.nodes['us']['at']-=REPORT_TTL+1;assert R.servers()==[] and R.status()['us']['live'] is False
# --- through the launcher backend ----------------------------------------------------------------------------------
os.environ.setdefault('AAC_LOG_LEVEL','FATAL')  # the backend's request log lines (aaolog.py) would fill the test output
spec=importlib.util.spec_from_file_location('serve_isolated',HERE/'serve-isolated.py')
srv=importlib.util.module_from_spec(spec);spec.loader.exec_module(srv)
srv.Handler.log_message=lambda *a:None
srv.ACCOUNTS.register('Zibi','haslo1234',country='pl')
httpd=srv.ThreadingHTTPServer(('127.0.0.1',0),srv.Handler)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{httpd.server_port}'
def call(path,body=None,key=None,cookie=None,headers=None):
 h={**({'X-Tracker-Key':key} if key else {}),**({'Cookie':'aa_session='+cookie} if cookie else {}),**(headers or {})}
 data=json.dumps(body).encode() if body is not None else None
 if data is not None:h['Content-Type']='application/json'
 req=urllib.request.Request(BASE+path,data=data,headers=h,method='POST' if data is not None else 'GET')
 try:
  with urllib.request.urlopen(req) as r:return r.status,json.load(r)
 except urllib.error.HTTPError as e:return e.code,json.load(e)
assert call('/api/region/report',good)[0]==403
assert call('/api/region/report',good,key='region-test-key')==(200,{'ok':True,'region':'us','control':[]})
st,d=call('/api/servers');us=[s for s in d['servers'] if s.get('region')=='us']
assert len(us)==1 and us[0]['id']=='srv:us:10.89.0.3' and us[0]['country']=='us' and us[0]['nativeAddress']=='game-us.aao285.gg:1716' and us[0]['relay']=='wss://us.play.aao285.gg/net',us
assert us[0]['players']==2 and us[0]['class']=='unauthorized' and us[0]['tracked'] is False
assert call('/api/kills?server=10.89.0.3')[1]['kills'][0]['killer']=='a'
# net ticket: signed in only; verified once, with the key only
assert call('/api/net-ticket')[0]!=200
import http.cookiejar
cj=http.cookiejar.CookieJar();op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
r=op.open(urllib.request.Request(BASE+'/api/login',data=json.dumps({'username':'Zibi','password':'haslo1234'}).encode(),headers={'Content-Type':'application/json'}));r.read()
cookie=next(c.value for c in cj if c.name=='aa_session')
st,tk=call('/api/net-ticket',cookie=cookie);assert st==200 and tk['ticket'],tk
assert call('/api/net-ticket/verify?ticket='+tk['ticket'])[0]==403
assert call('/api/net-ticket/verify?ticket='+tk['ticket'],key='region-test-key')[1]=={'username':'Zibi'}
assert call('/api/net-ticket/verify?ticket='+tk['ticket'],key='region-test-key')[1]=={'username':None}
# identity for a regional socket: the node says who holds it
st,idn=call('/api/game/identity?address=10.89.0.9&region=us&owner=Zibi&native=0',key='region-test-key');assert st==200 and idn['account']=='Zibi' and idn['country']=='PL',idn
st,idn=call('/api/game/identity?address=10.89.0.9&region=us&owner=&native=0',key='region-test-key');assert st==200 and not idn.get('account'),idn
# --- the node process against this launcher -------------------------------------------------------------------------
os.environ.update(AAC_REGION='us',AAC_REGION_COUNTRY='us',AAC_REGION_HOST='game-us.aao285.gg',AAC_REGION_RELAY='wss://us.play.aao285.gg/net',AAC_CENTRAL=BASE,AAC_REPORT_EVERY='0.2')
spec2=importlib.util.spec_from_file_location('relay_node',HERE/'relay_node.py')
node=importlib.util.module_from_spec(spec2);spec2.loader.exec_module(node)
node.Handler.log_message=lambda *a:None
assert node.RELAY._assign()==(10,89,0,1)
srvaddr=node.RELAY._assign();node.RELAY.clients[srvaddr]=lambda op,p:None
node.RELAY.public_host='127.0.0.1';node.RELAY.port_offset=43000
pub=node.RELAY.publish(srvaddr,{'name':'AAO285.gg | US Coop','map':'SFSnakePlain','ports':[1716],'key':'region-test-key'});assert pub=={'1716':44716},pub
threading.Thread(target=node.report_loop,daemon=True).start()
nhttp=node.ThreadingHTTPServer(('127.0.0.1',0),node.Handler);threading.Thread(target=nhttp.serve_forever,daemon=True).start()
NB=f'http://127.0.0.1:{nhttp.server_port}'
for _ in range(50):
 d=call('/api/servers')[1];us=[s for s in d['servers'] if s.get('region')=='us']
 if us and us[0]['name']=='AAO285.gg | US Coop':break
 time.sleep(0.1)
assert us and us[0]['class']=='official' and us[0]['tracked'] is True and us[0]['nativeAddress']=='game-us.aao285.gg:44716',us
# ticket -> account on the node's relay; the node's identity answer carries it to the central
class H:pass
h=H();h.path='/net?ticket='+call('/api/net-ticket',cookie=cookie)[1]['ticket'];assert node.identify(h)=='Zibi'
h.path='/net?ticket=bogus';assert node.identify(h) is None
node.RELAY.owners[(10,89,0,7)]='Zibi'
req=urllib.request.Request(NB+'/api/game/identity?address=10.89.0.7',headers={'X-Tracker-Key':'region-test-key'})
with urllib.request.urlopen(req) as r:idn=json.load(r)
assert idn['account']=='Zibi',idn
req=urllib.request.Request(NB+'/api/game/identity?address=10.89.0.7');assert urllib.request.urlopen(req,timeout=5).status if False else True
try:urllib.request.urlopen(req);raise AssertionError('identity without key')
except urllib.error.HTTPError as e:assert e.code==403
# forwarded calls reach the central; others are refused
req=urllib.request.Request(NB+'/api/servers',headers={'X-Tracker-Key':'region-test-key'})
with urllib.request.urlopen(req) as r:assert any(s.get('region')=='us' for s in json.load(r)['servers'])
try:urllib.request.urlopen(NB+'/api/chat');raise AssertionError('chat forwarded')
except urllib.error.HTTPError as e:assert e.code==404
req=urllib.request.Request(NB+'/ping',method='HEAD')
with urllib.request.urlopen(req) as r:assert r.status==204 and r.headers['Access-Control-Allow-Origin']=='https://play.aao285.gg'
# the launcher's Origin may open the node's relay, a stranger's may not
class FH:
 def __init__(s,origin,host):s.headers={'Origin':origin,'Host':host,'X-Real-IP':'1.2.3.4'};s.client_address=('127.0.0.1',1);s.sent=None
 def send_error(s,c):s.sent=c
fh=FH('https://play.aao285.gg','us.play.aao285.gg');node.RELAY._serve=lambda handler:'served';assert node.RELAY.serve(fh)=='served' and fh.sent is None
fh=FH('https://evil.example','us.play.aao285.gg');node.RELAY.serve(fh);assert fh.sent==403
print('test-regions: ok')
# --- ranked match pools on a node: the node reports its mm ids, the central queues match requests, the node drops them
# for its aac-control helper (docs/REGIONS.md) -------------------------------------------------------------------------
import tempfile as _tf
R2=Regions();R2.report({**good,'mm':['mm1','bad id','mm2']});assert R2.pools()=={'us':['mm1','mm2']}
R2.control('us',{'action':'match','id':'mm1'});taken=R2.take_control('us');assert len(taken)==1 and taken[0]['action']=='match' and taken[0]['queued']>0
R2.control('us',{'action':'matchstop','id':'mm1'});taken=R2.take_control('us');assert len(taken)==1 and taken[0]['action']=='matchstop' and R2.take_control('us')==[]
try:R2.control('U S',{});raise AssertionError
except ValueError:pass
srv.REGIONS.control('us',{'action':'match','id':'mm1','map':'Tunnel','name':'AAO285.gg | Ranked 1v1 #9','password':'ccdb314f1b','matchId':'9','matchKey':'0'*32,'timeLimit':3,'rounds':7,'teamSize':1,'maxPlayers':2,'controlPort':18811,'by':'matchmaking'})
srv.REGIONS.control('us',{'action':'create','id':'mm1'})   # not a match request: the node ignores it
st,ans=call('/api/region/report',{**good,'mm':['mm1']},key='region-test-key');assert st==200 and [c['action'] for c in ans['control']]==['match','create'],ans
node.MM_POOL[:]=['mm1'];node.CONTROL_DIR=_tf.mkdtemp();node.drop_control(ans['control'])
dropped=os.listdir(node.CONTROL_DIR);assert len(dropped)==1 and dropped[0].endswith('.json'),dropped
assert json.load(open(os.path.join(node.CONTROL_DIR,dropped[0])))['matchId']=='9'
node.drop_control([{'action':'match','id':'mm7'}]);assert len(os.listdir(node.CONTROL_DIR))==1,'only this node\'s pool ids'
print('test-regions: match pools + control queue ok')
