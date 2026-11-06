"""Deathmatch stats (owner, 6 Nov 2026): a free-for-all server reports mode 'ffa'; tracker.py keeps its kills, deaths,
matches, wins and maps in the player's own 'ffa' record and never touches the main totals, days, maps, match history,
ranking or honor. Kills / deaths come from the kill feed (cum fk / fd), not the engine's _cumKills."""
import sys,os,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
from tracker import Tracker

d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'));st=Stats(os.path.join(d,'s.json'),a);tr=Tracker(st,min_players=2)
for n in ('Zibi','Kowal','Sierra'):a.register(n,'haslo1234',country='pl')
pid=lambda n:a.data['users'][n.lower()]['id']
def p(name,fk=0,fd=0,kills=0,total=0,rounds=0,hs=0,best=0):
    return {'name':name,'spectator':False,'bot':False,'best':best,
            'cum':{'total':total,'kills':kills,'deaths':0,'objectives':0,'leadership':0,'wins':0,'roe':0,'rounds':rounds,'hs':hs,'fk':fk,'fd':fd}}
def dm(t,*players):return tr.ingest({'server':'AAO285.gg | Deathmatch','map':'Urban Assault','mode':'ffa','players':list(players)},t)
t=1_800_000_000
# a team round first: main totals, no ffa record
tr.ingest({'server':'S1','map':'Bridge','players':[p('Zibi'),p('Kowal')]},t)
tr.ingest({'server':'S1','map':'Bridge','players':[p('Zibi',kills=4,total=40,rounds=1),p('Kowal')]},t+15)
z=st.data['players'][pid('Zibi')];main={k:z['totals'].get(k,0) for k in ('kills','deaths','score','rounds','seconds','headshots')}
assert main['kills']==4 and 'ffa' not in z and 'ffaKills' not in z['totals'],z['totals']
days=dict(z['days']);maps=set(z['maps']);matches=len(z['matches'])
# a deathmatch: baseline, two reads, the match ends (rounds +1) with Zibi 7 kills, Kowal 3, Sierra 7 (more deaths)
dm(t+100,p('Zibi'),p('Kowal'),p('Sierra'))
dm(t+115,p('Zibi',fk=4,fd=1,kills=0,total=12,hs=2,best=4),p('Kowal',fk=2,fd=3),p('Sierra',fk=3,fd=2))
dm(t+130,p('Zibi',fk=7,fd=2,total=20,rounds=1,hs=3,best=7),p('Kowal',fk=3,fd=5,rounds=1),p('Sierra',fk=7,fd=4,rounds=1))
z=st.data['players'][pid('Zibi')]
# main stats untouched
assert {k:z['totals'].get(k,0) for k in main}==main,z['totals']
assert z['days']==days and set(z['maps'])==maps and len(z['matches'])==matches
# ffa record
f=z['ffa']['totals'];assert f['kills']==7 and f['deaths']==2 and f['rounds']==1 and f['headshots']==3 and f['bestRound']==7 and f['wins']==1,f
assert f['seconds']==30 and 'ffaKills' not in f
assert z['ffa']['maps']['Urban Assault']['kills']==7
m=z['ffa']['matches'][0];assert m['place']==1 and m['win'] is True and m['players']==3 and m['kills']==7 and m['deaths']==2,m
s=st.data['players'][pid('Sierra')]['ffa'];assert s['matches'][0]['place']==2 and s['totals'].get('wins',0)==0   # tie on kills: fewer deaths first
k=st.data['players'][pid('Kowal')]['ffa'];assert k['matches'][0]['place']==3 and k['matches'][0]['win'] is False
# the profile endpoint: 'ffa' block, main stats unchanged
v=st.player('Zibi',t+200)
assert v['ffa']['kills']==7 and v['ffa']['kd']==3.5 and v['ffa']['matches']==1 and v['ffa']['wins']==1 and v['ffa']['podiums']==1,v['ffa']
assert v['ffa']['maps'][0]['map']=='Urban Assault' and v['ffa']['recent'][0]['place']==1
assert v['stats']['kills']==4
assert st.player('Kowal',t+200)['ffa']['kd']==0.6
# nobody who never played a deathmatch gets an ffa block
a.register('Nowy','haslo1234',country='pl');assert st.player('Nowy',t+200)['ffa'] is None
# below the player minimum only time counts (one player)
dm(t+300,p('Zibi',fk=7,fd=2,rounds=1));dm(t+315,p('Zibi',fk=9,fd=2,rounds=1))
assert st.data['players'][pid('Zibi')]['ffa']['totals']['kills']==7
print('PASS tracker ffa: deathmatch kept apart (own totals, maps, matches, places, wins), main stats untouched, kill-feed kills')
