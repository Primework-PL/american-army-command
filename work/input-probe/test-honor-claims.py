"""honor_claims.py: players without an AATracker sync claim it with a screenshot; staff link (live) or reject."""
import base64,json,os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
from honor_claims import HonorClaims,ClaimError

PNG='data:image/png;base64,'+base64.b64encode(b'\x89PNG\r\n\x1a\n'+b'0'*100).decode()
API={'-=LGC=-Newbie':{'name':'-=LGC=-Newbie','kills':500,'deaths':250,'score':9000,'minutesPlayed':600,'honor':40,'remainder':10,'mapStats':[]}}
d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'));S=Stats(os.path.join(d,'s.json'),A)
t=[1_800_000_000]
C=HonorClaims(os.path.join(d,'c.json'),A,S,fetch=lambda n:API.get(n),names_file=os.path.join(d,'names.json'),now=lambda:t[0])
A.register('Newbie','haslo12345');A.register('Linked','haslo12345')
nb=A.data['users']['newbie'];lk=A.data['users']['linked']
S.data['players'][A.account_id(lk)]={'aatSync':{'name':'Linked','totals':{'kills':1}}}
def err(f,code):
    try:f()
    except ClaimError as e:assert e.status==code,(e.status,str(e));return str(e)
    raise AssertionError('no error')
# linked accounts get no form
assert C.mine(lk)['eligible'] is False and C.mine(lk)['reason']=='linked'
err(lambda:C.submit(lk,{'aatName':'x','screenshot':PNG}),409)
# a free account: nick + picture needed; the aatracker.net link is accepted as the nick
m=C.mine(nb);assert m['eligible'] and m['claims']==[]
err(lambda:C.submit(nb,{'aatName':'','screenshot':PNG}),400)
err(lambda:C.submit(nb,{'aatName':'Newbie'}),400)
err(lambda:C.submit(nb,{'aatName':'Newbie','screenshot':'data:image/png;base64,AAAA'}),400)
c=C.submit(nb,{'aatName':'https://aatracker.net/player/-%3DLGC%3D-Newbie','screenshot':PNG,'note':'my old nick'})
assert c['aatName']=='-=LGC=-Newbie' and c['status']=='pending' and os.path.exists(os.path.join(d,'honor-shots','1.png'))
assert C.mine(nb)['reason']=='pending';err(lambda:C.submit(nb,{'aatName':'X1','screenshot':PNG}),409)
assert C.query()['counts']['pending']==1 and C.pending()==1 and C.screenshot(C.get(1))[1]=='image/png'
assert C.lookup('-=LGC=-Newbie')['kills']==500 and C.lookup('nobody') is None
# reject: note for the player, a new claim only a day later
v=C.decide(1,'zibi','reject',note='Screenshot does not show the nick')
assert v['status']=='rejected' and C.mine(nb)['claims'][0]['note']=='Screenshot does not show the nick' and C.mine(nb)['reason']=='wait'
err(lambda:C.decide(1,'zibi','link'),409)
t[0]+=86401
c2=C.submit(nb,{'aatName':'Newbie','screenshot':PNG})
# staff correct the nick and link: stats summed at once, the link list keeps it for the regular sync
err(lambda:C.decide(c2['id'],'zibi','link','nobody'),404)
v=C.decide(c2['id'],'zibi','link','-=LGC=-Newbie',note='Welcome back')
assert v['status']=='linked' and v['result']['kills']==500 and v['linkedNow']=='-=LGC=-Newbie'
st=S.player('Newbie');assert st['stats']['kills']==500 and st['stats']['honor']['level']==40 and st['sources']['aatracker']['name']=='-=LGC=-Newbie'
assert json.load(open(os.path.join(d,'names.json')))=={'Newbie':'-=LGC=-Newbie'}
assert C.mine(nb)['eligible'] is False and C.mine(nb)['linked']=='-=LGC=-Newbie'
# survives a reload; the claimant's view has no staff fields
C2=HonorClaims(os.path.join(d,'c.json'),A,S,fetch=lambda n:API.get(n),names_file=os.path.join(d,'names.json'),now=lambda:t[0])
assert len(C2.items)==2 and 'decidedBy' not in C2.mine(nb)['claims'][0] and 'uid' not in C2.query()['claims'][0]
err(lambda:C.submit(None,{}),401)
print('PASS honor claims: only unsynced accounts, nick + screenshot, one open claim, reject with note + 24 h wait, staff link syncs live and keeps the link')

# Discord: a claim opens a post in #honor-claims (tag New claim, screenshot attached), the decision answers there
from discord_notify import Discord
cfg=os.path.join(d,'discord.json');json.dump({'channels':{'honor_claims':'HC','tickets':'TK'},'bot':{'token':'x'},'webhooks':{},
    'forumTags':{'HC':{'New claim':'t1','Verified':'t2','Rejected':'t3'}}},open(cfg,'w'))
D=Discord(cfg,log=lambda *a,**k:None,worker=False);calls=[]
D.auth_transport=lambda m,u,b,h:(calls.append((m,u,b)) or (200,{'id':'x'}))
D.multipart_transport=lambda m,u,p,f,h:(calls.append((m,u,p,f)) or (201,{'id':'TH1'}))
c3=C.submit(A.data['users'].get('tester3') or (A.register('Tester3','haslo12345') and A.data['users']['tester3']),{'aatName':'OldOne','screenshot':PNG,'note':'pls'})
D.honor_claim(c3,C.screenshot(c3),then=lambda tid:C.set_thread(c3['id'],tid))
m,u,p,f=calls[-1];assert m=='POST' and u.endswith('/channels/HC/threads') and p['applied_tags']==['t1'] and f[0][0]=='claim.png' and p['message']['embeds'][0]['image']['url']=='attachment://claim.png'
assert C.get(c3['id'])['discordThread']=='TH1'
v=C.decide(c3['id'],'zibi','reject',note='Not you');D.honor_claim_decided(v)
assert calls[-2][0]=='POST' and calls[-2][1].endswith('/channels/TH1/messages') and 'Not you' in calls[-2][2]['embeds'][0]['description']
assert calls[-1][0]=='PATCH' and calls[-1][2]=={'applied_tags':['t3'],'archived':True,'locked':True}
print('PASS honor claims on Discord: post in #honor-claims with the screenshot, answer + tag + close on the decision')

# Discord form (bot -> /api/discord/honor-claim): names the play account; foreign Discord links refused
A.register('DcOne','haslo12345');A.register('DcTwo','haslo12345')
A.data['users']['dctwo']['identities']={'discord':'222222'}
err(lambda:C.submit_discord('111111','x','Nobody9','Nick'),404)
err(lambda:C.submit_discord('111111','x','DcTwo','Nick'),403)          # Dc2 belongs to another Discord user
err(lambda:C.submit_discord('222222','x','DcOne','Nick'),403)          # this Discord is linked to Dc2
err(lambda:C.submit_discord('abc','x','DcOne','Nick'),400)
cd=C.submit_discord('111111','someone','DcOne','[X]DcOne',note='old')
assert cd['source']=='discord' and cd['discordVerified'] is False and cd['screenshot'] is None and cd['discordUser']=={'id':'111111','name':'someone'}
cv=C.submit_discord('222222','dc2user','','Dc2old');assert cv['username']=='DcTwo' and cv['discordVerified'] is True   # linked: the name may stay empty
err(lambda:C.submit_discord('111111','x','DcOne','Again'),409)         # one open claim, as in the launcher
D.honor_claim(cd,None,then=lambda tid:C.set_thread(cd['id'],tid))
m,u,b=calls[-1];assert m=='POST' and u.endswith('/channels/HC/threads') and '<@111111>' in b['message']['content'] and b['message']['allowed_mentions']=={'users':['111111']}
C.guild=lambda:'G1';assert C.view(C.get(cd['id']))['discordUrl']=='https://discord.com/channels/G1/x'
print('PASS honor claims from Discord: account by name or linked Discord, foreign links refused, thread asks for the screenshot')
# like the ban appeal desk: the Discord player gets the answer by DM
calls.clear();v=C.decide(cd['id'],'zibi','reject',note='No screenshot');D.honor_claim_decided(v)
assert any(c_[1].endswith('/users/@me/channels') and c_[2]=={'recipient_id':'111111'} for c_ in calls)
assert any(c_[1].endswith('/channels/x/messages') and 'No screenshot' in (c_[2].get('content') or '') for c_ in calls)
print('PASS honor claim answer by DM to the Discord player')
