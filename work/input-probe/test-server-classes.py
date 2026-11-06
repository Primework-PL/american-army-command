"""Server classes (server_classes.py), the relay hooks (udp_relay.py) and the admin console's server control
(admin.py -> aa-server.mjs control channel, faked here). Run: python3 test-server-classes.py"""
import sys,os,json,tempfile,threading,hmac,hashlib;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from http.server import HTTPServer,BaseHTTPRequestHandler
from server_classes import ServerClasses,config_problems
from udp_relay import Relay

d=tempfile.mkdtemp();reg=os.path.join(d,'authorized-servers.json')
c=ServerClasses('official-key',reg)
std={'game':'AGP_Gameplay.AGP_GameTeamObjective','config':{'cheats':False,'forceClass':False,'forceGameplay':'FORCE_None','packages':['Core','Engine','AGP','AGP_Gameplay']}}
assert c.classify(std,'official-key')=={'class':'official','label':'Official','tracked':True,'reasons':[]}
assert c.classify(std,None)['class']=='unauthorized' and not c.classify(std,None)['tracked']
assert c.classify(std,'wrong')['class']=='unauthorized'
c.add('third-party-key','Clan Server','=TAG=');assert c.classify(std,'third-party-key')['class']=='authorized' and c.classify(std,'third-party-key')['tracked']
assert 'third-party-key' not in open(reg).read()  # only the hash is stored
# Non-standard configuration: modded and never tracked, even with our own key.
for bad,why in ((dict(cheats=True),'cheats'),(dict(forceClass=True),'forced classes'),(dict(packages=['Core','MyMutator']),'MyMutator'),(dict(forceGameplay='FORCE_Weird'),'fire mode'),(dict(mutators=['X.Y']),'mutators')):
    info={**std,'config':{**std['config'],**bad}};r=c.classify(info,'official-key')
    assert r['class']=='modded' and not r['tracked'] and any(why in x for x in r['reasons']),(bad,r)
assert config_problems({**std,'game':'MyMod.Game'})==['game type MyMod.Game']
assert c.classify({**std,'config':{**std['config'],'forceGameplay':'FORCE_MILES'}},'official-key')['class']=='official'  # MILES is a standard option
# Revoked registry entries stop counting.
data=json.load(open(reg));[x.update(revoked=True) for x in data['servers'].values()];json.dump(data,open(reg,'w'))
assert c.classify(std,'third-party-key')['class']=='unauthorized'

# Relay: the class is computed at publish time, the key is not listed; socket owners map addresses to accounts.
r=Relay();r.classify=c.classify
r.publish((10,88,0,7),{'name':'S','map':'Urban_Assault','game':std['game'],'ports':[],'key':'official-key','config':std['config']})
e=r.server_list()[0];assert e['classInfo']['class']=='official' and 'key' not in e and 'official-key' not in json.dumps(e)
r.owners[(10,88,0,9)]='Zibi';assert r.owner_of('10.88.0.9')=='Zibi' and r.owner_of('10.88.0.10') is None and r.owner_of('x') is None

# Admin console -> control channel: key from the tracker key, commands audited, settings written when the server is down.
os.environ['AAC_TRACKER_KEY']='tk';ckey=hmac.new(b'tk',b'aac-control',hashlib.sha256).hexdigest();seen=[]
class H(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def _reply(self,code,body):b=json.dumps(body).encode();self.send_response(code);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def do_GET(self):
        if self.headers.get('X-Control-Key')!=ckey:return self._reply(403,{'error':'forbidden'})
        self._reply(200,{'name':'S','players':[{'name':'Kowal'}]})
    def do_POST(self):
        if self.headers.get('X-Control-Key')!=ckey:return self._reply(403,{'error':'forbidden'})
        body=json.loads(self.rfile.read(int(self.headers['Content-Length'])));seen.append(body)
        self._reply(400,{'error':'unknown map'}) if body.get('map')=='Nope' else self._reply(200,{'ok':True})
srv=HTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
servers=os.path.join(d,'servers');os.makedirs(servers);open(os.path.join(servers,'pl1.env'),'w').write(f'AAC_MAP=Urban_Assault\nAAC_NAME=S\nAAC_CONTROL_PORT={srv.server_port}\n')
open(os.path.join(servers,'pl2.env'),'w').write('AAC_MAP=Bridge\nAAC_NAME=T\nAAC_CONTROL_PORT=1\n')
os.environ['AAC_SERVERS_DIR']=servers
from admin import AdminConsole,AdminError
from accounts import Accounts
class Nop:
    items=[];messages=[]
a=AdminConsole(d,Accounts(os.path.join(d,'acc.json')),Nop(),Nop(),Nop(),None)
assert a.server_live('pl1')['players'][0]['name']=='Kowal'
a.server_command('pl1',{'action':'kick','name':'Kowal','reason':'AFK','evil':'x'},'owner','1.2.3.4')
assert seen[-1]=={'action':'kick','name':'Kowal','reason':'AFK','by':'owner'},seen[-1]
try:a.server_command('pl1',{'action':'exec','text':'quit'},'owner');raise SystemExit('unknown action accepted')
except AdminError as x:assert x.status==400
try:a.server_command('pl1',{'action':'map','map':'Nope'},'owner');raise SystemExit('error not passed on')
except AdminError as x:assert x.status==400 and 'unknown map' in str(x)
r=a.server_command('pl2',{'action':'settings','name':'New name','timeLimit':'5','mapRotation':['Bridge','../x']},'owner')  # pl2 does not answer
assert json.load(open(os.path.join(servers,'pl2.json')))=={'name':'New name','mapRotation':['Bridge'],'timeLimit':5},open(os.path.join(servers,'pl2.json')).read()
try:a.server_command('pl2',{'action':'say','text':'hi'},'owner');raise SystemExit('down server accepted a command')
except AdminError as x:assert x.status==503
log=[json.loads(l) for l in open(os.path.join(d,'aa-audit.jsonl'))];assert [x['action'] for x in log]==['server.kick','server.settings'] and log[0]['detail']=={'name':'Kowal','reason':'AFK'}
assert a.server_admin_password('pl1')==hmac.new(b'tk',b'aac-admin:pl1',hashlib.sha256).hexdigest()[:20]
print('server classes ok')
# AAO285's own Score table package keeps a server standard (owner, 6 Nov); any other extra package is still a mod
assert config_problems({'game':'AGP_Gameplay.AGP_GameTeamObjective','config':{'packages':['Engine','AAO285UI']}})==[]
assert config_problems({'game':'AGP_Gameplay.AGP_GameTeamObjective','config':{'packages':['Engine','AAO285UI','SomeMod']}})
