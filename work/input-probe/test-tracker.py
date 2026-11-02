import sys,os,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
from tracker import Tracker,TrackerError

d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'));st=Stats(os.path.join(d,'s.json'),a);tr=Tracker(st,min_players=3)
for n in ('Zibi','Kowal','Sierra'):a.register(n,'haslo1234',country='pl')
pid=a.data['users']['zibi']['id']
def p(name,kills=0,deaths=0,total=0,rounds=0,spec=False,bot=False):
    return {'name':name,'spectator':spec,'bot':bot,'cum':{'total':total,'kills':kills,'deaths':deaths,'objectives':0,'leadership':0,'wins':0,'roe':0,'rounds':rounds}}
t=1_800_000_000
# Two players: only playtime counts.
tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi'),p('Kowal')]},t)
r=tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi',kills=2,total=20),p('Kowal')]},t+15)
assert r['counting'] is False and st.data['players'][pid]['totals'].get('kills',0)==0 and st.data['players'][pid]['totals']['seconds']==15
# A spectator and a bot do not make three players.
r=tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi',kills=3,total=30),p('Kowal'),p('Sierra',spec=True),p('Bot1',bot=True)]},t+30)
assert r['counting'] is False and st.data['players'][pid]['totals'].get('kills',0)==0
# Three playing: deltas count (kills 3 -> 5 = +2, score +20).
tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi',kills=3,total=30),p('Kowal'),p('Sierra')]},t+45)
r=tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi',kills=5,deaths=1,total=40,rounds=1),p('Kowal'),p('Sierra')]},t+60)
tot=st.data['players'][pid]['totals'];assert r['counting'] and tot['kills']==2 and tot['deaths']==1 and tot['score']==10 and tot['rounds']==1,tot
assert st.data['players'][pid]['maps']['Urban Assault']['kills']==2 and st.data['players'][pid]['matches'][0]['kills']==2
# Reconnect (counters reset): baseline, nothing subtracted.
tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi'),p('Kowal'),p('Sierra')]},t+75)
assert st.data['players'][pid]['totals']['kills']==2
# Stalled server: at most 60 s per read; unknown names ignored.
tr.ingest({'server':'S1','map':'Urban Assault','players':[p('Zibi',kills=1),p('Kowal'),p('Sierra'),p('Ghost')]},t+3675)
assert st.data['players'][pid]['totals']['seconds']<=15+15+15+15+60+60
# The profile endpoint sees the tracked data.
assert st.player('Zibi',t+3675)['stats']['kills']==3
try:tr.ingest({'players':'x'});raise SystemExit('expected error')
except TrackerError as e:assert e.status==400
print('tracker ok')
