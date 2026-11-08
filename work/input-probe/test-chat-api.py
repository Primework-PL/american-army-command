"""HTTP end to end on a throwaway data dir: chat poll with revisions, replies, reactions, mute enforced (403 with end
time), staff endpoints checked server-side, DMs with block and unread, report with DM evidence, AAC_OWNER migration
(zibi -> Owner + ADMIN) applied at start and logged once, GIF API off without a key."""
import json,os,socket,subprocess,sys,tempfile,time,urllib.request,urllib.error
HERE=os.path.dirname(os.path.abspath(__file__))
def free():
 s=socket.socket();s.bind(('127.0.0.1',0));p=s.getsockname()[1];s.close();return p
data=tempfile.mkdtemp()
# account review is on by default (new accounts wait for staff); this test is about chat, so it starts with review off
open(os.path.join(data,'aa-mail.json'),'w').write(json.dumps({'review':False}))
def start(owner=''):
 port=free();env={**os.environ,'AAC_DATA_DIR':data,'AAC_OWNER':owner,'AAC_GIF_KEY':''}
 p=subprocess.Popen([sys.executable,os.path.join(HERE,'serve-isolated.py'),'--port',str(port)],cwd=HERE,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
 for _ in range(100):
  try:socket.create_connection(('127.0.0.1',port),timeout=.2).close();break
  except OSError:time.sleep(.1)
 return p,port
class Client:
 def __init__(s,port):s.port=port;s.cookie=''
 def __call__(s,path,body=None):
  req=urllib.request.Request(f'http://127.0.0.1:{s.port}/api/{path}',data=None if body is None else json.dumps(body).encode(),headers={'Content-Type':'application/json','Cookie':s.cookie})
  try:r=urllib.request.urlopen(req);status=r.status
  except urllib.error.HTTPError as e:r=e;status=e.code
  c=r.headers.get('Set-Cookie')
  if c and c.startswith('aa_session='):s.cookie=c.split(';')[0]
  return status,json.loads(r.read() or b'{}')
srv,port=start()
try:
 Z,P,Q=Client(port),Client(port),Client(port)
 for c,n in ((Z,'zibi'),(P,'Player1'),(Q,'Player2')):assert c('register',{'username':n,'password':'haslo1234','terms':'2026-11-07','country':'pl','email':n.lower()+'@example.com'})[0]==200
 assert Z('me')[1]['staff'] is None
finally:srv.terminate();srv.wait()
srv,port=start('zibi')
try:
 for c in (Z,P,Q):c.port=port
 me=Z('me')[1];assert me['badge']=={'role':'owner','tag':'ADMIN','dev':True} and me['staff']['role']=='owner' and me['gif']=={'enabled':False,'provider':None}
 st,m1=P('chat',{'text':'hello <b>all</b>'});assert st==200 and m1['text']=='hello <b>all</b>'
 st,m2=Q('chat',{'text':'hi','replyTo':m1['id']});assert m2['replyTo']['name']=='Player1'
 z=Z('chat',{'text':'dev here'})[1];assert z['badge']['tag']=='ADMIN'
 poll=P('chat?since=0&rev=0')[1];assert [x['text'] for x in poll['messages']]==['hello <b>all</b>','hi','dev here'] and poll['online']['total']==0 and poll['dm']['unread']==0
 rev,last=poll['rev'],poll['messages'][-1]['id']
 assert Q('chat/react',{'id':m1['id'],'emoji':'🔥'})[0]==200
 up=P(f'chat?since={last}&rev={rev}')[1];assert up['messages']==[] and up['updates'][0]['reactions'][0]=={'e':'🔥','n':1,'names':['Player2'],'mine':False}
 # staff endpoints are refused for players, allowed for the owner
 assert P('staff/hide',{'id':m2['id']})[0]==403 and P('staff/card/Player2')[0]==403 and P('staff/mute',{'player':'Player2','hours':1,'reason':'x spam'})[0]==403
 assert Z('staff/hide',{'id':m2['id']})[0]==200
 h=P(f'chat?since={last}&rev={rev}')[1]['updates'];hm=[x for x in h if x['id']==m2['id']][0];assert hm['hidden'] and hm['text']==''
 assert [x for x in Z(f'chat?since={last}&rev={rev}')[1]['updates'] if x['id']==m2['id']][0]['text']=='hi'
 assert Z('staff/mute',{'player':'Player2','hours':1,'reason':'spam in lobby'})[0]==200
 st,e=Q('chat',{'text':'can I talk'});assert st==403 and e['mute']['until']>time.time() and 'muted' in e['error']
 assert Q('chat/react',{'id':m1['id'],'emoji':'👍'})[0]==403 and Q('dm/send',{'to':'Player1','text':'psst'})[0]==403
 assert Q('chat?since=0')[1]['mute']['reason']=='spam in lobby' and Q('me')[1]['mute']
 card=Z('staff/card/Player2')[1];assert card['mute'] and card['sanctions'][0]['kind']=='mute' and 'email' not in json.dumps(card)
 time.sleep(1.1);assert Z('staff/unmute',{'player':'Player2'})[0]==200 and Q('chat',{'text':'thanks'})[0]==200
 assert Z('staff/role',{'player':'Player1','role':'chat_mod','password':'bad'})[0]==403
 assert Z('staff/role',{'player':'Player1','role':'chat_mod','password':'haslo1234'})[0]==200 and P('me')[1]['badge']['tag']=='MOD'
 assert P('staff/mute',{'player':'Player2','hours':48,'reason':'too long'})[0]==403 and P('staff/mute',{'player':'zibi','hours':1,'reason':'boss'})[0]==403
 assert Z('staff/delete',{'id':m1['id']})[0]==200 and m1['id'] in P(f'chat?since={last}&rev={rev}')[1]['deleted']
 # public avatar by name: default redirect without a picture, the real bytes with ETag once set (DM avatars, 8 Nov)
 import base64 as _b64
 class _NoRedir(urllib.request.HTTPRedirectHandler):
  def redirect_request(s,*a,**k):return None
 _op=urllib.request.build_opener(_NoRedir)
 def _av(n,etag=None):
  try:r=_op.open(urllib.request.Request(f'http://127.0.0.1:{port}/api/avatar/{n}',headers={'If-None-Match':etag} if etag else {}));return r.status,r.headers,r.read()
  except urllib.error.HTTPError as e:return e.code,e.headers,e.read()
 st,hd,_=_av('Player2');assert st==302 and hd['Location'].endswith('default-avatar.jpg')
 png=_b64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
 assert Q('avatar',{'avatar':'data:image/png;base64,'+_b64.b64encode(png).decode()})[0]==200
 st,hd,body=_av('player2');assert st==200 and hd['Content-Type']=='image/png' and body==png and 'max-age' in hd['Cache-Control']
 assert _av('Player2',hd['ETag'])[0]==304 and _av('nobody-here')[0]==302
 # friend invitations remembered (owner, 8 Nov): sent list for the inviter, Pending until cancelled or accepted
 assert P('friends/add',{'username':'Player2'})[1]['status']=='requested' and P('me')[1]['friendRequestsSent']==['Player2'] and Q('me')[1]['friendRequests']==['Player1']
 assert P('friends/add',{'username':'player2'})[1]['status']=='requested' and Q('me')[1]['friendRequests']==['Player1']   # twice = still one request
 assert P('friends/cancel',{'username':'Player2'})[0]==200 and P('me')[1]['friendRequestsSent']==[] and Q('me')[1]['friendRequests']==[]
 assert P('friends/cancel',{'username':'nobody-here'})[0]==404 and Q('friends/cancel',{'username':'Player1'})[0]==200
 # DMs
 st,d1=P('dm/send',{'to':'Player2','text':'hey there'});assert st==200 and d1['mine']
 s=Q('chat?since=0')[1]['dm'];assert s['unread']==1 and s['threads'][0]['name']=='Player1'
 t=Q('chat?since=0&dm=Player1')[1]['thread'];assert t['messages'][0]['text']=='hey there' and not t['messages'][0]['mine']
 assert Q('chat?since=0')[1]['dm']['unread']==0
 assert Q('dm/send',{'to':'Player1','text':'ok','replyTo':d1['id']})[1]['replyTo']['name']=='Player1'
 assert Q('report',{'player':'Player1','category':'abuse','dmId':d1['id']})[0]==200
 rep=json.load(open(os.path.join(data,'aa-reports.json')))['reports'][-1];assert rep['evidence']['source']=='dm' and rep['evidence']['messages'][-1]['text']=='hey there'
 assert Q('report',{'player':'zibi','category':'abuse','dmId':d1['id']})[0]==404
 assert Q('block',{'username':'Player1','block':True})[1]['blocked']==['Player1'] and P('dm/send',{'to':'Player2','text':'again'})[0]==403
 assert Q('block',{'username':'Player1','block':False})[1]['blocked']==[]
 assert Q('gif?q=cat')[0]==404
 # Suggest a change: a player posts, another votes, staff answer; account approvals only for admins
 st,i1=P('ideas',{'category':'launcher','title':'Ping column first','text':'Sort the server list by ping by default'});assert st==200 and i1['votes']==1
 assert Q(f"ideas/{i1['id']}/vote",{'on':True})[1]['votes']==2 and Q(f"ideas/{i1['id']}/update",{'status':'planned'})[0]==403
 assert Z(f"ideas/{i1['id']}/update",{'status':'planned','answer':'Yes'})[1]['status']=='planned' and P('me')[1]['ideas']['unseen']==1
 brd=Client(port)('ideas?sort=top')[1];assert brd['items'][0]['title']=='Ping column first' and not brd['signedIn'] and not brd['staff']
 assert Z('staff/review')[0]==200 and P('staff/review')[0]==403 and 'reviewWaiting' in Z('me')[1] and 'reviewWaiting' not in P('me')[1] and 'reviewWaiting' not in Q('me')[1]
 assert Z('staff/review',{'player':'Player1','status':'approved'})[0]==404  # not waiting
 # Dev "view as player": the owner sees another account's settings read only (audited); nobody else may
 st,va=Z('staff/view/Player2');assert st==200 and va['username']=='Player2' and 'settings' in va and 'hash' not in json.dumps(va) and 'email' not in va
 assert P('staff/view/Player2')[0]==403 and Q('staff/view/zibi')[0]==403 and Z('staff/view/Nobody99')[0]==404
 # nothing secret in responses
 for c in (Z,P,Q):assert 'hash' not in json.dumps(c('me')[1]) and 'salt' not in json.dumps(c('me')[1])
finally:srv.terminate();srv.wait()
srv,port=start('zibi');srv.terminate();srv.wait()
audit=[json.loads(l) for l in open(os.path.join(data,'aa-audit.jsonl'))]
assert sum(1 for x in audit if x['action']=='player.owner')==1 and any(x.get('via')=='play' and x['who']=='zibi' and x['action']=='player.mute' for x in audit)
print('PASS chat API: poll revisions, replies, reactions, hide for players vs staff, mute enforced, staff checks, roles with password, DMs, block, report evidence, owner migration once, GIFs off')
