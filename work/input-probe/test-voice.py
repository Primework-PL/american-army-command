"""Tests for voice.py (python3 work/input-probe/test-voice.py): team voice tokens from the server roster."""
import base64,hashlib,hmac,json,os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from voice import Voice,VoiceError,room_name

def dec(p):return json.loads(base64.urlsafe_b64decode(p+'='*(-len(p)%4)))
def err(code,f,*a,**k):
    try:f(*a,**k);raise SystemExit('accepted')
    except VoiceError as e:assert e.status==code,(e.status,str(e))
V=Voice('APIkey1','s3cret-value','wss://example/voice',clock=lambda:1_800_000_000)
u={'id':'abc123','username':'Zibi','country':'pl'}
roster=[{'name':'zibi','team':1},{'name':'Spec','team':None},{'name':'Other','team':0}]
t=V.token(u,'10.88.0.7',roster)
h,b,s=t['token'].split('.')
assert hmac.compare_digest(s,base64.urlsafe_b64encode(hmac.new(b's3cret-value',f'{h}.{b}'.encode(),hashlib.sha256).digest()).rstrip(b'=').decode())
c=dec(b);assert dec(h)=={'alg':'HS256','typ':'JWT'} and c['iss']=='APIkey1' and c['sub']=='abc123' and c['exp']-c['nbf']==605
assert c['video']['room']=='srv:10.88.0.7:t1'==t['room']==room_name('10.88.0.7',1) and c['video']['canPublish'] and c['video']['canPublishSources']==['microphone'] and not c['video']['canPublishData']
assert json.loads(c['metadata'])=={'name':'Zibi','cc':'pl','team':1,'server':'10.88.0.7'} and t['url']=='wss://example/voice'
r=V.token(u,'10.88.0.7',roster,rank={'name':'Sergeant','abbr':'SGT','icon':'sgt','from':50})
assert json.loads(dec(r['token'].split('.')[1])['metadata'])['rank']=={'name':'Sergeant','abbr':'SGT','icon':'sgt'}  # rank for the radio card
assert dec(V.token(u,'10.88.0.7',roster,muted=True)['token'].split('.')[1])['video']['canPublish'] is False  # muted: listen only
err(403,V.token,{'id':'x','username':'Spec'},'10.88.0.7',roster)   # spectator
err(403,V.token,{'id':'y','username':'Ghost'},'10.88.0.7',roster)  # not on the server
err(503,Voice('','',None).token,u,'10.88.0.7',roster)               # not set up
from voice import Talking
clock=[100.0];T=Talking(clock=lambda:clock[0])
T.report({'username':'Zibi'},'10.88.0.7',roster,True);assert T.names('10.88.0.7')==['Zibi'] and T.names('10.88.0.8')==[]
err(403,T.report,{'username':'Spec'},'10.88.0.7',roster,True)                 # spectators cannot light the radio
clock[0]+=7;assert T.names('10.88.0.7')==[]                                    # expires without a repeat
T.report({'username':'Zibi'},'10.88.0.7',roster,True);T.report({'username':'Zibi'},'10.88.0.7',roster,False);assert T.names('10.88.0.7')==[]
# deathmatch / co-op (shared=True): one room for the whole server, any roster row (team 0, 1 or none yet)
a=V.token(u,'10.88.0.5',roster,shared=True);assert a['room']=='srv:10.88.0.5:all'==room_name('10.88.0.5','all') and a['team']=='all'
assert dec(V.token({'id':'x','username':'Spec'},'10.88.0.5',roster,shared=True)['token'].split('.')[1])['video']['room']=='srv:10.88.0.5:all'
err(403,V.token,{'id':'y','username':'Ghost'},'10.88.0.5',roster,shared=True)  # still only players on that server
T.report({'username':'Spec'},'10.88.0.5',roster,True,shared=True);assert T.names('10.88.0.5')==['Spec']
print('PASS voice: signed HS256 token for the own team room, metadata (+ rank), muted = listen only, spectators / absent players refused, off without keys; talking reports (own team only, expire after 6 s); deathmatch / co-op: one room for everyone on the server')
