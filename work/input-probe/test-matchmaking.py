"""Ranked matchmaking (matchmaking.py): queue, parties, ready check and penalties, team balance, captains, map veto with
auto-ban, server allocation interface, result from the game server, Elo, leavers, no-shows, void, seasons, leaderboard,
persistence."""
import json,os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import matchmaking as mmod
from matchmaking import Matchmaking,MatchmakingError,StubAllocator,PoolAllocator,elo_deltas,level_of,best_split,expected

class FakeAccounts:
 def __init__(self,names):self.users={n.lower():{'id':'id'+n.lower(),'username':n,'country':'pl'} for n in names}
 def find(self,n):return self.users.get(str(n).lower())
 def by_id(self,i):return next((u for u in self.users.values() if u['id']==i),None)
 def is_blocked(self,a,b):return False
 def active_ban(self,u):return u.get('banned')
class Clock:
 def __init__(self):self.t=1_800_000_000.0
 def __call__(self):return self.t
def raises(status,fn,*a,**k):
 try:fn(*a,**k)
 except MatchmakingError as e:assert e.status==status,(e.status,str(e));return e
 raise AssertionError('expected MatchmakingError %d'%status)

tmp=tempfile.mkdtemp();path=os.path.join(tmp,'aa-matchmaking.json')
names=['Alpha','Bravo','Charlie','Delta','Echo','Fox','Golf','Hotel','India','Juliet','Kilo','Lima']
A=FakeAccounts(names);U={n:A.find(n) for n in names};clock=Clock();found={}
mm=Matchmaking(path,A,allocator=StubAllocator(),find_server=lambda mid:found.get(mid),clock=clock,testing_maps=True)

# --- Elo math ---
assert abs(expected(1000,1000)-0.5)<1e-9 and expected(1200,1000)>0.75
d=elo_deltas([['a'],['b']],{'a':{'r':1000,'n':0},'b':{'r':1000,'n':40}},[4,2])
assert d=={'a':25,'b':-16},d                      # placement K=50 vs settled K=32
d=elo_deltas([['a'],['b']],{'a':{'r':1400,'n':40},'b':{'r':1000,'n':40}},[4,0])
assert d['a']>=1 and d['b']<=-1                    # a heavy favourite still moves at least 1
assert [level_of(x) for x in (100,500,501,1000,1051,2000,2001,3000)]==[1,1,2,4,5,9,10,10]
sp=best_split([{'uids':['a','b'],'mmr':1500},{'uids':['c'],'mmr':1000},{'uids':['d'],'mmr':1600},{'uids':['e'],'mmr':1400},{'uids':['f'],'mmr':900}],3)
assert sp and all(sum(len(e['uids']) for e in t)==3 for t in sp)
assert any(len(e['uids'])==2 for e in sp[0]+sp[1])  # the party stays together

# cross-play: one queue for every platform; the platform is kept on the entry, unused by matching
mm.join_queue(U['Kilo'],'1v1',platform='native');assert mm.queues['1v1'][0]['platform']=='native';mm.join_queue(U['Lima'],'1v1',platform='browser')
assert mm.state(U['Kilo'])['status']=='ready';mm.accept(U['Kilo'],mm.state(U['Kilo'])['ready']['id'],ok=False);mm.data['penalties'].clear();mm.queues['1v1'].clear()
# --- 1v1: queue -> ready check -> decline penalty -> requeue at the front ---
s=mm.join_queue(U['Alpha'],'1v1');assert s['status']=='queued' and s['queue']['mode']=='1v1'
raises(409,mm.join_queue,U['Alpha'],'1v1')
raises(400,mm.join_queue,U['Bravo'],'2v2')
clock.t+=5;s=mm.join_queue(U['Bravo'],'1v1');assert s['status']=='ready',s['status']
rid=s['ready']['id'];assert s['ready']['total']==2 and s['ready']['seconds']==30
s=mm.accept(U['Alpha'],rid);assert s['ready']['accepted']==1 and s['ready']['me']
s=mm.accept(U['Bravo'],rid,ok=False)                       # Bravo declines
assert mm.state(U['Bravo'])['status']=='idle' and mm.state(U['Bravo'])['penalty']['reason']=='decline'
a=mm.state(U['Alpha']);assert a['status']=='queued' and a['queue']['front']   # Alpha back in the queue, at the front
e=raises(429,mm.join_queue,U['Bravo'],'1v1');assert e.extra['penalty']['until']-clock.t==60
# a second decline within 24 h: longer cooldown
clock.t+=61;mm.join_queue(U['Bravo'],'1v1');rid=mm.state(U['Bravo'])['ready']['id'];mm.accept(U['Bravo'],rid,ok=False)
assert mm.state(U['Bravo'])['penalty']['until']-clock.t==300
# ready check timeout: the one who did not accept is penalised, the one who did is requeued
mm.join_queue(U['Charlie'],'1v1');rid=mm.state(U['Charlie'])['ready']['id'];mm.accept(U['Charlie'],rid)
clock.t+=31;mm.tick()
assert mm.state(U['Alpha'])['penalty'] and mm.state(U['Charlie'])['status']=='queued'
# --- full 1v1: accept, veto with auto-ban, allocation, result, Elo ---
mm.join_queue(U['Delta'],'1v1');rid=mm.state(U['Delta'])['ready']['id']
mm.accept(U['Charlie'],rid);s=mm.accept(U['Delta'],rid)
assert s['status']=='match' and s['match']['status']=='veto',s
m=s['match'];mid=m['id'];pool=[p['map'] for p in m['pool']];assert pool==mmod.POOLS['1v1'] and len(pool)==8
assert m['teams'][0]['captain'] in ('Charlie','Delta') and all(len(t['players'])==1 for t in m['teams'])
turn=m['turn'];cap=m['teams'][turn]['captain'];other=[n for n in ('Charlie','Delta') if n!=cap][0]
raises(403,mm.ban,U[other],mid,pool[0])                    # not his turn
mm.ban(U[cap],mid,pool[0]);raises(400,mm.ban,U[other],mid,pool[0])   # already banned
s=mm.ban(U[other],mid,pool[1]);assert s['match']['turn']==turn
clock.t+=16;mm.tick()                                       # captain too slow: auto-ban
m=mm.state(U['Charlie'])['match'];assert sum(1 for p in m['pool'] if p['banned'])==3 and any(p['banned'] and p['banned']['auto'] for p in m['pool'])
for _ in range(10):
 m=mm.state(U['Charlie'])['match']
 if m['status']!='veto':break
 cap=m['teams'][m['turn']]['captain'];left=[p['map'] for p in m['pool'] if not p['banned']];mm.ban(U[cap],mid,left[0])
m=mm.state(U['Charlie'])['match'];assert m['status']=='live' and m['map'] and sum(1 for p in m['pool'] if p['picked'])==1
assert m['server']['password'] and mm.allocator.started==[mid]
# the password only reaches the match's players
assert 'password' not in mm.match_view(mm.data['matches'][mid],U['Echo']['id']).get('server',{})
key=mm.data['matches'][mid]['serverKey']
raises(403,mm.server_info,mid,'wrong');info=mm.server_info(mid,key)
assert sorted(p['name'] for p in info['players'])==['Charlie','Delta'] and info['teamSize']==1
raises(403,mm.server_event,mid,'nope',{'event':'result','score':[4,1]})
raises(400,mm.server_event,mid,key,{'event':'result','score':[4]})
team_of={p['name']:p['team'] for p in info['players']};win='Charlie';lose='Delta'
sc=[0,0];sc[team_of[win]]=4;sc[team_of[lose]]=2
r=mm.server_event(mid,key,{'event':'result','score':sc,'players':[{'name':'Charlie','kills':20,'deaths':9,'score':300,'present':True},{'name':'Delta','kills':9,'deaths':20,'score':120,'present':True}],
 'rounds':[{'w':team_of[win],'alive':[1,0],'t':95},{'w':team_of[lose],'alive':[0,1],'t':201},{'w':None,'alive':[0,0],'t':330},{'w':7,'alive':'x','t':-5},'junk']+[{'w':team_of[win],'alive':[1,0],'t':400+i} for i in range(60)]})
assert r['status']=='finished'
# the match page (public): teams with Elo before / change and the numbers, veto in order, rounds, no address / password / chat
pm=mm.public_match(mid);raises(404,mm.public_match,'999999')
assert pm['status']=='finished' and pm['map']==mm.data['matches'][mid]['map'] and pm['firstTo']==4 and pm['result']['score']==sc and pm['result']['winner']==team_of[win]
pw={p['name']:p for t in pm['teams'] for p in t['players']}
assert pw['Charlie']['delta']==25 and pw['Delta']['delta']==-25 and pw['Charlie']['mmr']==1000 and pw['Charlie']['stats']=={'kills':20,'deaths':9,'score':300,'present':True}
assert pm['mvp']=='Charlie' and pm['seasonName'] and [t['name'] for t in pm['teams']]==['Team A','Team B']
assert len(pm['bans'])==len(mm.data['matches'][mid]['bans']) and all(set(b)=={'map','team','auto'} for b in pm['bans'])
rl=pm['result']['rounds'];assert len(rl)==39 and rl[0]=={'w':team_of[win],'alive':[1,0],'t':95} and rl[2]=={'w':None,'alive':[0,0],'t':330} and rl[3]=={'w':None,'alive':[0,0],'t':None}
assert pm['server'] is None or set(pm['server'])=={'name','region'}
import json as _json;blob=_json.dumps(pm)
for secret in (mm.data['matches'][mid].get('password') or 'no-password-here',mm.data['matches'][mid]['serverKey'],'"chat"','"address"'):assert secret not in blob,secret
assert mm.rating(U['Charlie']['id'],'1v1')['r']==1025 and mm.rating(U['Delta']['id'],'1v1')['r']==975
assert mm.server_event(mid,key,{'event':'result','score':[9,0]})['ok'] is False   # no second result
h=mm.history('Charlie');assert h['matches'][0]['outcome']=='win' and h['matches'][0]['delta']==25 and h['matches'][0]['score']==[4,2] and h['matches'][0]['kills']==20
assert mm.state(U['Delta'])['last']['myDelta']==-25 and mm.state(U['Delta'])['status']=='idle'
assert h['ratings']['1v1']['placementLeft']==9 and h['ratings']['1v1']['level'] is None
# server released after the grace time
clock.t+=mmod.RELEASE_AFTER+1;mm.tick();assert mm.allocator.stopped==[mid]
# void undoes the Elo change
mm.admin_void(mid,'admin','test');assert mm.rating(U['Charlie']['id'],'1v1')['r']==1000 and mm.rating(U['Charlie']['id'],'1v1')['n']==0
raises(409,mm.admin_void,mid,'admin','again')

# --- 5v5 with a party of 3, balance, captains, leaver, no-show ---
clock.t+=10000
p=mm.party_invite(U['Echo'],'Fox');mm.party_answer(U['Fox'],'Echo',True);mm.party_invite(U['Echo'],'Golf');mm.party_answer(U['Golf'],'Echo',True)
assert [x['name'] for x in mm.party_view(U['Fox']['id'])['party']['members']]==['Echo','Fox','Golf']
raises(403,mm.join_queue,U['Fox'],'5v5')                   # only the leader queues
raises(409,mm.join_queue,U['Echo'],'1v1')                  # party of 3 does not fit 1v1
mm.join_queue(U['Echo'],'5v5');assert mm.state(U['Golf'])['status']=='queued'
for n in ['Alpha','Bravo','Charlie','Delta','Hotel','India']:mm.data['penalties'].pop(U[n]['id'],None)
ratings={'Alpha':1400,'Bravo':1300,'Charlie':900,'Delta':1100,'Hotel':1000,'India':1200,'Echo':1000,'Fox':1000,'Golf':1000,'Juliet':1500}
for n,r in ratings.items():mm._set_rating(U[n]['id'],'5v5',{'r':r,'n':40,'w':0,'l':0,'d':0,'peak':r,'last':None})
mm.queues['5v5'][0]['mmr']=1000
for n in ['Alpha','Bravo','Charlie','Delta','Hotel','India','Juliet']:clock.t+=1;mm.join_queue(U[n],'5v5')
s=mm.state(U['Echo']);assert s['status']=='queued'          # Elo spread too wide for a fresh queue
clock.t+=60;mm.tick()                                        # the search window widens with the wait
s=mm.state(U['Echo']);assert s['status']=='ready' and s['ready']['total']==10
for n in ratings:mm.accept(U[n],s['ready']['id'])
m=mm.state(U['Echo'])['match'];mid=m['id']
assert m['status']=='veto' and sorted(len(t['players']) for t in m['teams'])==[5,5]
party_team=[i for i,t in enumerate(m['teams']) if 'Echo' in [p['name'] for p in t['players']]][0]
assert {'Fox','Golf'}<={p['name'] for p in m['teams'][party_team]['players']}     # party together
assert abs(m['teams'][0]['avg']-m['teams'][1]['avg'])<=60,m['teams']             # balanced
for t in m['teams']:assert t['captain']==max(t['players'],key=lambda p:ratings[p['name']])['name']   # captain = highest Elo
assert m['turn']==(0 if m['teams'][0]['avg']<=m['teams'][1]['avg'] else 1)        # lower average bans first
while mm.data['matches'][mid]['status']=='veto':clock.t+=16;mm.tick()                   # all auto-bans
mt=mm.data['matches'][mid];assert mt['status']=='live' and len(mt['bans'])==len(mt['pool'])-1
key=mt['serverKey'];roster=mm.server_info(mid,key)['players']
leaver=m['teams'][1]['players'][1]['name'];rows=[{'name':p['name'],'present':p['name']!=leaver,'kills':1} for p in roster]
before={n:mm.rating(U[n]['id'],'5v5')['r'] for n in ratings}
mm.server_event(mid,key,{'event':'result','score':[5,3],'players':rows})
after={n:mm.rating(U[n]['id'],'5v5')['r'] for n in ratings}
team0={p['name'] for p in m['teams'][0]['players']}
assert all(after[n]>before[n] for n in team0) and all(after[n]<before[n] for n in ratings if n not in team0)
mates=[p['name'] for p in m['teams'][1]['players'] if p['name']!=leaver]
assert before[leaver]-after[leaver]>=2*(before[mates[0]]-after[mates[0]])-2         # leaver: twice the loss
assert mm.state(U[leaver])['penalty']['reason']=='leave'
# no-show: the match is cancelled, no Elo, the missing player gets a cooldown
clock.t+=4000;mm.data['penalties'].clear()
mm.join_queue(U['Kilo'],'1v1');mm.join_queue(U['Lima'],'1v1');rid=mm.state(U['Kilo'])['ready']['id'];mm.accept(U['Kilo'],rid);mm.accept(U['Lima'],rid)
mid=mm.state(U['Kilo'])['match']['id']
while mm.data['matches'][mid]['status']=='veto':clock.t+=16;mm.tick()
key=mm.data['matches'][mid]['serverKey'];mm.server_event(mid,key,{'event':'noshow','present':['Kilo']})
assert mm.data['matches'][mid]['status']=='cancelled' and mm.state(U['Lima'])['penalty']['reason']=='noshow' and not mm.state(U['Kilo'])['penalty']
assert mm.rating(U['Kilo']['id'],'1v1')['n']==0
# everybody left (crash): cancelled without penalties
mm.data['penalties'].clear();mm.join_queue(U['Kilo'],'1v1');mm.join_queue(U['Lima'],'1v1');rid=mm.state(U['Kilo'])['ready']['id'];mm.accept(U['Kilo'],rid);mm.accept(U['Lima'],rid)
mid=mm.state(U['Kilo'])['match']['id']
while mm.data['matches'][mid]['status']=='veto':clock.t+=16;mm.tick()
mm.server_event(mid,mm.data['matches'][mid]['serverKey'],{'event':'abandoned'});assert mm.data['matches'][mid]['status']=='cancelled' and not mm.state(U['Kilo'])['penalty'] and not mm.state(U['Lima'])['penalty']
# staff cancel of a live match
mm.data['penalties'].clear();mm.join_queue(U['Kilo'],'1v1');mm.join_queue(U['Lima'],'1v1');rid=mm.state(U['Kilo'])['ready']['id'];mm.accept(U['Kilo'],rid);mm.accept(U['Lima'],rid)
mid=mm.state(U['Kilo'])['match']['id'];v=mm.admin_cancel(mid,'admin','test');assert v['status']=='cancelled' and mm.state(U['Kilo'])['status']=='idle'
assert mm.admin_matches('cancelled')['matches'][0]['id']==mid

# --- leaderboard (placed players only), seasons, persistence ---
for n,r in (('Alpha',1600),('Bravo',1200)):mm._set_rating(U[n]['id'],'1v1',{'r':r,'n':12,'w':8,'l':4,'d':0,'peak':r,'last':None})
lb=mm.leaderboard('1v1',me='Bravo');assert [r['name'] for r in lb['rows']]==['Alpha','Bravo'] and lb['rows'][0]['level']==8 and lb['me']['position']==2
raises(400,mm.leaderboard,'3v3')
mm._save();mm2=Matchmaking(path,A,clock=clock)
assert mm2.rating(U['Alpha']['id'],'1v1')['r']==1600 and mm2.data['next']==mm.data['next']
assert os.name=='nt' or oct(os.stat(path).st_mode&0o777)=='0o600'
sv=mm2.new_season('Season 2');assert sv['current']['name']=='Season 2' and mm2.data['season']==2
x=mm2.rating(U['Alpha']['id'],'1v1');assert x['r']==1300 and x['n']==0     # soft reset halfway to 1000, placement again
assert mm2.leaderboard('1v1')['rows']==[] and [r['name'] for r in mm2.leaderboard('1v1',season=1)['rows']]==['Alpha','Bravo']

# --- confirmed-only pool by default; pool allocator writes control requests ---
mm3=Matchmaking(None,A,clock=clock,testing_maps=False);assert mm3.pool('1v1')==[m for m in mmod.POOLS['1v1'] if mmod.MAPS[m]=='confirmed'] and len(mm3.pool('1v1'))==8
cdir=os.path.join(tmp,'control');pa=PoolAllocator(lambda:mm3,ids='mm1,mm2,bad id',control_dir=cdir);mm3.allocator=pa
mm3.join_queue(U['Alpha'],'1v1');mm3.join_queue(U['Bravo'],'1v1');rid=mm3.state(U['Alpha'])['ready']['id'];mm3.accept(U['Alpha'],rid);mm3.accept(U['Bravo'],rid)
mid=mm3.state(U['Alpha'])['match']['id'];m=mm3.data['matches'][mid]
for _ in range(len(m['pool'])-1):
 if m['status']=='starting':break
 mm3.ban(U[mm3._name(m['captains'][m['turn']])],mid,mm3._left(m)[0])
assert m['status']=='starting' and m['map']==mmod.POOLS['1v1'][-1] and m['server']['id']=='mm1'
req=[json.load(open(os.path.join(cdir,f))) for f in os.listdir(cdir)];assert len(req)==1 and req[0]['action']=='match' and req[0]['id']=='mm1'
assert req[0]['password']==m['password'] and req[0]['matchKey']==m['serverKey'] and req[0]['maxPlayers']==2 and req[0]['controlPort']==18811
assert mm3.state(U['Alpha'])['match']['server']['ready'] is False
found[mid]={'address':'10.88.0.9','native':'play.example:1720'};mm3.find_server=lambda i:found.get(i);mm3.tick();assert m['server']['address']=='10.88.0.9'
assert mm3.state(U['Alpha'])['match']['server']['native']=='play.example:1720'   # cross-play: native PC players get the public game port
mm3.server_event(mid,m['serverKey'],{'event':'live'});assert m['status']=='live'
# no server answer: the match is cancelled after the wait
mm3.join_queue(U['Charlie'],'1v1');mm3.join_queue(U['Delta'],'1v1');rid=mm3.state(U['Charlie'])['ready']['id'];mm3.accept(U['Charlie'],rid);mm3.accept(U['Delta'],rid)
mid2=mm3.state(U['Charlie'])['match']['id'];m2=mm3.data['matches'][mid2];
while m2['status']=='veto':mm3.ban(U[mm3._name(m2['captains'][m2['turn']])],mid2,mm3._left(m2)[0])
assert m2['server']['id']=='mm2'
clock.t+=mmod.SERVER_WAIT+1;mm3.tick();assert m2['status']=='cancelled'
assert any(json.load(open(os.path.join(cdir,f)))['action']=='matchstop' for f in os.listdir(cdir))
# banned players cannot queue
U['India']['banned']=True;raises(403,mm.join_queue,U['India'],'1v1')
print('PASS matchmaking: queue, parties, ready check + penalties, balance, captains, veto + auto-ban, allocation, result, Elo, leaver, no-show, void, seasons, leaderboard')

# Card ring uses authoritative per-mode levels; read-only for unranked accounts.
cardmm=Matchmaking(None,A,allocator=StubAllocator(),clock=clock,testing_maps=True)
before=json.dumps(cardmm.data,sort_keys=True)
assert cardmm.card_rating('missing')=={'mode':'5v5','level':None,'progress':0.0}
assert json.dumps(cardmm.data,sort_keys=True)==before
for idx,lo in enumerate(mmod.LEVELS):
 cardmm._set_rating('idalpha','5v5',{'r':lo,'n':mmod.PLACEMENT})
 c=cardmm.card_rating('idalpha')
 assert c['level']==idx+1 and c['progress']==(1.0 if idx==9 else 0.0)
cardmm._set_rating('idalpha','5v5',{'r':1000,'n':mmod.PLACEMENT})
c=cardmm.card_rating('idalpha');assert c['level']==level_of(1000) and 0<c['progress']<1
assert cardmm.card_rating('idalpha','1v1')['level'] is None
cardmm._set_rating('idalpha','5v5',{'r':2200,'n':mmod.PLACEMENT-1})
assert cardmm.card_rating('idalpha')['level'] is None
raises(400,cardmm.card_rating,'idalpha','invalid')
print('PASS native card ranked: placement privacy, authoritative thresholds, progress and mode isolation')

# --- regions (docs/REGIONS.md, owner 7 Nov): the match server region follows the players, the lobby names it ---------
from matchmaking import pick_region,region_of_country,REGION_INFO
assert region_of_country('us')=='us' and region_of_country('br')=='br' and region_of_country('pl')=='pl' and region_of_country(None)=='pl'
assert pick_region(['us','us'],('pl','us'))==('us','us') and pick_region(['us','pl'],('pl','us'))==('pl','pl'),'tie goes central'
assert pick_region(['us','ca'],('pl',))==('us','pl'),'no US pool: central'
assert pick_region(['br','ar'],('pl','us'))==('br','us'),'Brazil without a pool takes the US'
assert pick_region([],('pl',))==('pl','pl')
class Regs:
 def __init__(self):self.p={'us':['mm1','mm2']};self.q=[]
 def pools(self):return self.p
 def control(self,region,body):self.q.append((region,body))
regs=Regs();ctl=tempfile.mkdtemp()
A2=FakeAccounts(['Ulysses','Uma','Piotr','Pawel']);A2.users['ulysses']['country']='us';A2.users['uma']['country']='us'
mm2=Matchmaking(os.path.join(tmp,'mm2.json'),A2,allocator=None,find_server=lambda mid:None,clock=clock,testing_maps=True)
mm2.allocator=PoolAllocator(lambda:mm2,ids='mm1',control_dir=ctl,regions=regs)
def make_match(mm,a,b):
 mm.join_queue(a,'1v1');mm.join_queue(b,'1v1');clock.t+=1;mm.tick();rc=next(iter(mm.ready.values()));mm.accept(a,rc['id']);mm.accept(b,rc['id'])
 return max(mm.data['matches'].values(),key=lambda m:int(m['id']))
m=make_match(mm2,A2.find('Ulysses'),A2.find('Uma'))
assert m['region']=='us' and m['regionWanted']=='us',m
v=mm2.match_view(m,A2.find('Ulysses')['id']);assert v['region']=={'id':'us','country':'us','city':'Ashburn','wanted':'us','fallback':False},v['region']
for mp in list(m['pool'])[:-1]:mm2.ban(A2.by_id(m['captains'][m['turn']]),m['id'],mp)
assert m['status']=='starting' and m['server']=={'id':'mm1','name':'AAO285.gg | Ranked 1v1 #'+m['id'],'region':'us'} and regs.q[0][0]=='us' and regs.q[0][1]['action']=='match' and regs.q[0][1]['id']=='mm1',(m['server'],regs.q)
assert not os.listdir(ctl),'nothing for the central helper'
# the regional pool full: the next American match falls back to the central pool and the lobby says so
regs.p={'us':['mm1']}
A2.users['piotr']['country']='us';A2.users['pawel']['country']='us'
mB=make_match(mm2,A2.find('Piotr'),A2.find('Pawel'))
for mp in list(mB['pool'])[:-1]:mm2.ban(A2.by_id(mB['captains'][mB['turn']]),mB['id'],mp)
assert mB['server']['region']=='pl' and mB['server']['id']=='mm1' and os.listdir(ctl),mB['server']
v=mm2.match_view(mB,A2.find('Piotr')['id']);assert v['region']['id']=='pl' and v['region']['fallback'] is True and v['region']['wanted']=='us',v['region']
# release goes to the right helper
mm2._release(m);assert regs.q[-1][1]['action']=='matchstop' and regs.q[-1][0]=='us'
# a regional match server found by the central carries its relay for the browser
found2={m['id']:{'address':'10.89.0.5','native':'game-us.aao285.gg:1720','relay':'wss://us.play.aao285.gg/net','region':'us'}}
mm2.find_server=lambda mid:found2.get(mid);m['status']='starting';m['released']=None;mm2.tick()
assert m['server']['relay']=='wss://us.play.aao285.gg/net' and mm2.match_view(m,A2.find('Uma')['id'])['server']['relay']=='wss://us.play.aao285.gg/net'

# --- match chat (owner, 7 Nov) --------------------------------------------------------------------------------------
u1,u2,u3=A2.find('Piotr'),A2.find('Pawel'),A2.find('Ulysses')
raises(403,mm2.chat,u3,mB['id'],'hi')          # not in this match
raises(400,mm2.chat,u1,mB['id'],'   ')
st1=mm2.chat(u1,mB['id'],'  gl  hf ');assert st1['match']['chat'][-1]['text']=='gl hf' and st1['match']['chat'][-1]['team']==0 and st1['match']['chat'][-1]['name']=='Piotr' and 'uid' not in st1['match']['chat'][-1]
mm2.chat(u2,mB['id'],'x'*400);assert len(mm2.data['matches'][mB['id']]['chat'][-1]['text'])==300
raises(429,lambda:[mm2.chat(u1,mB['id'],'spam') for _ in range(4)])
clock.t+=5
for i in range(90):clock.t+=2;mm2.chat(u2,mB['id'],'m%d'%i)
assert len(mm2.data['matches'][mB['id']]['chat'])==80 and mm2.data['matches'][mB['id']]['chat'][-1]['n']>80
assert 'chat' not in mm2.match_view(mB,A2.find('Ulysses')['id']) and len(mm2.match_view(mB,u1['id'])['chat'])==80
mm2._cancel(mB,'test');raises(409,mm2.chat,u1,mB['id'],'late')
print('PASS regions: match region from the players, regional pool + fallback, relay for the browser; match chat: players only, limits, kept 80, closed with the match')
