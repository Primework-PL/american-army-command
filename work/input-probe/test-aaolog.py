"""aaolog.py: the shared log format (docs/LOGGING-PLAN.md): masking cases shared with aaolog.mjs, line format, level
filter, per-thread context, files under AAC_LOG_DIR that survive rotation, and that logging never raises."""
import io,json,os,re,sys,tempfile,threading
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import aaolog
from aaolog import Logger,mask,scrub,record,encode,valid_id
V=json.load(open(os.path.join(HERE,'aaolog-vectors.json'),encoding='utf-8'))
for case in V['mask']:assert mask(case['in'])==case['out'],(case['in'],mask(case['in']))
# --- bounds: long strings, many items, bytes, odd values
s=mask('x'*5000);assert len(s)<2100 and s.endswith('...(+3000)'),s[-20:]
m=mask(list(range(250)));assert len(m)==101 and m[-1]=='...+150'
m=mask({str(i):i for i in range(150)});assert len(m)==101 and m['...']=='+50'
assert mask(b'\x00\x01\x02')=='<3 bytes>' and mask(float('nan'))=='nan' and mask(1.5)==1.5 and mask((1,2))==[1,2]
class Odd:
 def __str__(self):return 'odd token=abc'
assert mask(Odd())=='odd token=***'
assert scrub('reset link https://play.aao285.gg/reset?token=abc123&x=1')=='reset link https://play.aao285.gg/reset?token=***&x=1'
# --- IDs from outside
assert valid_id('k3J9-abc_DEF12') and not valid_id('short') and not valid_id('bad id with spaces') and not valid_id('x'*65) and not valid_id(None) and not valid_id('a\nb12345678')
# --- line format
r=record('WARN','auth.login_failed','Wrong password for zibi@aao285.gg',{'password':'x','ip':'203.0.113.7'},service='backend',session_id='sess-12345678',request_id='req-12345678',account_id='zibi',now=1794484800.1234)
assert list(r)==['timestamp','level','platform','service','session_id','request_id','account_id','event','message','data'],list(r)
assert r['timestamp']=='2026-11-12T12:00:00.123Z' and r['level']=='WARN' and r['platform']=='server',r
assert r['message']=='Wrong password for z***@aao285.gg' and r['data']=={'password':'***','ip':'203.0.113.7'}
line=encode(r);assert line.endswith('\n') and '\n' not in line[:-1] and json.loads(line)==r
r=record('INFO','server.start','up',service='backend');assert 'data' not in r and 'session_id' not in r and 'client_version' not in r
assert record('LOUD','x',service='s')['level']=='INFO'
big=encode(record('INFO','x','m',{'rows':['y'*1900 for _ in range(60)]},service='s'));assert len(big)<aaolog.MAX_LINE and json.loads(big)['data']['truncated'] is True
# --- logger: level filter, context of the thread, child stream
out=io.StringIO();L=Logger('backend',out=out,level='INFO')
assert L.debug('quiet','not written') is None and out.getvalue()==''
aaolog.bind(session_id='sess-12345678',account_id='zibi');L.info('a.b','one');aaolog.bind(account_id=None);L.info('a.c','two',account_id='other')
other=[]
t=threading.Thread(target=lambda:other.append(aaolog.bound()));t.start();t.join();assert other==[{}]  # context does not leak between request threads
aaolog.unbind();L.error('a.d','three',{'n':1})
lines=[json.loads(x) for x in out.getvalue().splitlines()]
assert [x['event'] for x in lines]==['a.b','a.c','a.d'] and lines[0]['session_id']=='sess-12345678' and lines[0]['account_id']=='zibi'
assert lines[1]['account_id']=='other' and lines[1]['session_id']=='sess-12345678' and 'session_id' not in lines[2] and lines[2]['data']=={'n':1}
out=io.StringIO();L=Logger('backend',out=out)
try:raise ValueError('bad mail a@b.io')
except ValueError:L.exception('http.error','Request failed')
e=json.loads(out.getvalue());assert e['level']=='ERROR' and e['data']['error']['type']=='ValueError' and e['data']['error']['message']=='bad mail a***@b.io'
assert 'Traceback' in e['data']['error']['stack'] and 'a@b.io' not in out.getvalue()
# --- never raises
class Broken:
 def write(self,_):raise OSError('disk full')
err=io.StringIO();old=sys.stderr;sys.stderr=err
try:assert Logger('backend',out=Broken()).info('x','y') is None
finally:sys.stderr=old
assert 'aaolog: INFO x' in err.getvalue()
# --- files: <dir>/<service>/<stream>.log, reopened after logrotate moved the file away
d=tempfile.mkdtemp();L=Logger('game pl1/../x',directory=d);assert os.path.dirname(L.path())==os.path.join(d,'game_pl1_.._x')  # no path tricks through the name
L=Logger('backend',directory=d);S=L.stream('security');err=io.StringIO();old=sys.stderr;sys.stderr=err
try:
 L.info('server.start','up');S.warn('auth.login_failed','x');L.error('http.error','boom')
 app=os.path.join(d,'backend','app.log');sec=os.path.join(d,'backend','security.log')
 assert [json.loads(x)['event'] for x in open(app,encoding='utf-8')]==['server.start','http.error'] and json.loads(open(sec,encoding='utf-8').read())['event']=='auth.login_failed'
 assert [json.loads(x)['event'] for x in err.getvalue().splitlines()]==['http.error']  # errors stay visible in the journal
 for f in aaolog._FILES.values():f.checked=0.0
 try:os.replace(app,app+'.1');rotated=True
 except OSError:rotated=False  # Windows will not move a file that is open; the VDS (Linux) does
 if rotated:
  L.info('after.rotate','new file')
  assert [json.loads(x)['event'] for x in open(app,encoding='utf-8')]==['after.rotate'] and len(open(app+'.1',encoding='utf-8').readlines())==2
finally:
 sys.stderr=old
 for f in aaolog._FILES.values():
  if f.f:f.f.close()
print('test-aaolog.py: PASS')
