"""Kills / deaths / score reach the Tracker on our servers (owner, 6 Nov 2026: "dane się nie trackują"): the engine's _cum
kills / deaths / total stay 0 without the Army stats servers, so kills and deaths come from the kill feed (cum kl / dt) and
score / objectives / leader / ROE from this round's Score_* counters (report 'round'), added round by round."""
import sys,os,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
from tracker import Tracker

d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'));st=Stats(os.path.join(d,'s.json'),a);tr=Tracker(st,min_players=2)
for n in ('Zibi','Milo'):a.register(n,'haslo1234',country='pl')
pid=lambda n:a.data['users'][n.lower()]['id']
def p(name,kl=0,dt=0,rounds=0,total=0,obj=0,lead=0,roe=0,hs=None):
    hs=hs if hs is not None else (1 if name=='Zibi' and kl>=2 else 0)   # Zibi's headshot stays counted after it happened
    return {'name':name,'spectator':False,'bot':False,
            'cum':{'total':0,'kills':0,'deaths':0,'objectives':0,'leadership':0,'wins':0,'roe':0,'rounds':rounds,'hs':hs,'kl':kl,'dt':dt},
            'round':{'total':total,'objectives':obj,'leadership':lead,'roe':roe}}
def r(t,*ps):return tr.ingest({'server':'AAO285.gg | Public | MapVote','map':'Urban Assault','players':list(ps)},t)
t=1_800_000_000
r(t,p('Zibi'),p('Milo'))                                                     # baseline
r(t+15,p('Zibi',kl=2,dt=1,total=20,hs=1),p('Milo',kl=1,dt=2,total=10))
r(t+30,p('Zibi',kl=3,dt=1,total=35,obj=10,lead=5),p('Milo',kl=1,dt=3,total=10,roe=-5))
r(t+45,p('Zibi',kl=3,dt=1,rounds=1,total=35,obj=10,lead=5),p('Milo',kl=1,dt=3,rounds=1,total=10,roe=-5))   # round ends, values not reset yet
r(t+60,p('Zibi',kl=3,dt=1,rounds=1),p('Milo',kl=1,dt=3,rounds=1))           # new round: Score_* back to 0
r(t+75,p('Zibi',kl=5,dt=2,rounds=1,total=12),p('Milo',kl=2,dt=5,rounds=1,total=8))
z=st.data['players'][pid('Zibi')]['totals'];m=st.data['players'][pid('Milo')]['totals']
assert z['kills']==5 and z['deaths']==2,z
assert z['score']==35+12 and z['objectives']==10 and z['leader']==5 and z['rounds']==1 and z['headshots']==1,z
assert m['kills']==2 and m['deaths']==5 and m['score']==18 and m['roe']==-5,m
assert 'feedKills' not in z and 'feedDeaths' not in z
mt=st.data['players'][pid('Zibi')]['matches'][0];assert mt['kills']==3 and mt['score']==35,mt   # the finished round in the history
v=st.player('Zibi',t+100);assert v['stats']['kills']==5 and v['stats']['score']==47,v['stats']
# a mid-round penalty (teamkill) takes score away instead of looking like a new round
r(t+90,p('Zibi',kl=5,dt=2,rounds=1,total=2),p('Milo',kl=2,dt=5,rounds=1,total=8))
assert st.data['players'][pid('Zibi')]['totals']['score']==37,st.data['players'][pid('Zibi')]['totals']
# one player alone: only time
r(t+105,p('Zibi',kl=9,dt=2,rounds=1,total=50))
assert st.data['players'][pid('Zibi')]['totals']['kills']==5
print('PASS tracker feed: kills / deaths from the kill feed, score / objectives / leader / ROE round by round, penalties, minimum players')
