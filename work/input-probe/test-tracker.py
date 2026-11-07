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
# Maps with bots (owner 4 Nov): a co-op map (AAC_BOT_MAPS) or any read with a bot counts only for the map and 'bots'.
before={k:st.data['players'][pid]['totals'].get(k,0) for k in ('kills','score','seconds','rounds')};mbefore=len(st.data['players'][pid].get('matches',[]))
tr.ingest({'server':'S2','map':'SFSnakePlain','players':[p('Zibi'),p('Kowal'),p('Sierra')]},t+4000)
tr.ingest({'server':'S2','map':'SFSnakePlain','players':[p('Zibi',kills=9,total=50,rounds=1),p('Kowal'),p('Sierra')]},t+4015)
rec=st.data['players'][pid]
assert {k:rec['totals'].get(k,0) for k in before}==before,rec['totals']
assert rec['maps']['SFSnakePlain']['kills']==9 and rec['maps']['SFSnakePlain']['bots'] is True and rec['bots']['kills']==9
assert len(rec.get('matches',[]))==mbefore  # no match history entry for a bot round
tr.ingest({'server':'S3','map':'Bridge','players':[p('Zibi'),p('Kowal'),p('Sierra'),p('AI',bot=True)]},t+4100)
tr.ingest({'server':'S3','map':'Bridge','players':[p('Zibi',kills=4,total=8),p('Kowal'),p('Sierra'),p('AI',bot=True)]},t+4115)
assert rec['totals'].get('kills',0)==before['kills'] and rec['maps']['Bridge']['kills']==4 and rec['bots']['kills']==13
assert st.player('Zibi',t+4115)['stats']['kills']==before['kills']  # the jacket's headline numbers leave bots out
try:tr.ingest({'players':'x'});raise SystemExit('expected error')
except TrackerError as e:assert e.status==400
print('tracker ok')
# Medal counters from the kill events (aa-server round-stats.mjs): headshots / grenades / rounds with 3+ kills are added
# like the others; the most kills in one round is kept as a maximum (player and map), only while counting.
d2=tempfile.mkdtemp();a2=Accounts(os.path.join(d2,'a.json'));st2=Stats(os.path.join(d2,'s.json'),a2);tr2=Tracker(st2,min_players=3)
for n in ('Anna','Boris','Cyrus'):a2.register(n,'haslo1234',country='pl')
aid=a2.data['users']['anna']['id']
def q(name,hs=0,gren=0,k3=0,best=0):
    return {'name':name,'spectator':False,'bot':False,'best':best,'cum':{'total':0,'kills':0,'deaths':0,'objectives':0,'leadership':0,'wins':0,'roe':0,'rounds':0,'hs':hs,'gren':gren,'k3':k3,'k5':0,'k10':0}}
tr2.ingest({'server':'S','map':'Pipeline','players':[q('Anna'),q('Boris'),q('Cyrus')]},t)
tr2.ingest({'server':'S','map':'Pipeline','players':[q('Anna',hs=2,gren=1,k3=1,best=4),q('Boris'),q('Cyrus')]},t+15)
tr2.ingest({'server':'S','map':'Pipeline','players':[q('Anna',hs=3,gren=1,k3=1,best=2),q('Boris'),q('Cyrus')]},t+30)
rec=st2.data['players'][aid];tt=rec['totals'];mp=rec['maps']['Pipeline']
assert tt['headshots']==3 and tt['grenadeKills']==1 and tt['multi3']==1 and tt['bestRound']==4,tt
assert mp['headshots']==3 and mp['bestRound']==4,mp
# below the minimum players nothing (also no best round)
tr2.ingest({'server':'S','map':'Pipeline','players':[q('Anna',hs=3,gren=1,k3=1,best=9),q('Boris')]},t+45)
assert st2.data['players'][aid]['totals']['bestRound']==4
print('PASS tracker medal counters: headshots, grenades, rounds with 3+ kills, best round (max) per player and map')
# Match log (owner, 7 Nov 2026): a finished round is kept once with everyone on the server; the history entry points at it.
tr.ingest({'server':'S9','map':'Pipeline','players':[p('Zibi'),p('Kowal'),p('Sierra'),p('Guest')]},t+9000)
tr.ingest({'server':'S9','map':'Pipeline','players':[dict(p('Zibi',kills=4,deaths=1,total=30,rounds=1),team=0),dict(p('Kowal',kills=1,rounds=1),team=1),p('Sierra'),dict(p('Guest',kills=7),team=1)]},t+9015)
m=st.data['players'][pid]['matches'][0];assert m.get('mid'),m
log=st.data['matches'][m['mid']];assert log['mode']=='pub' and log['n']==4 and log['map']=='Pipeline',log
rows={r['name']:r for r in log['players']}
assert rows['Zibi']['kills']==4 and rows['Zibi']['team']==0 and rows['Zibi']['country']=='pl' and rows['Zibi']['account']
assert rows['Kowal']['team']==1 and rows['Kowal']['kills']==1 and 'kills' not in rows['Sierra'] and rows['Guest']['account'] is False and 'kills' not in rows['Guest']
api=st.match(m['mid']);assert api['players'][0]['name']=='Zibi' and api['players'][0]['kd']==4 and api['players'][0].get('rank'),api['players'][0]
assert st.handle('/api/stats/match/'+m['mid'])[0]==200 and st.handle('/api/stats/match/nope')[0]==404
print('test-tracker ok (match log)')
