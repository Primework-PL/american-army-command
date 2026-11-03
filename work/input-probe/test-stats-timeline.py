"""Stats over time (stats_timeline.py, GET /api/stats/player/<name>/timeline): ranges, custom dates, buckets, map
filter, honor progression, gaps, empty players and bad input. Ingest goes through the real tracker (tracker.py)."""
import sys,os,tempfile,datetime;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
from tracker import Tracker
import stats_timeline,aac_stats

d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'));st=Stats(os.path.join(d,'s.json'),a);tr=Tracker(st,min_players=3)
for n in ('Zibi','Kowal','Sierra','Empty'):a.register(n,'haslo1234',country='pl')
T=lambda name,q,now:stats_timeline.timeline(st,name,q,now)
day0=datetime.datetime(2026,10,1,12,tzinfo=datetime.timezone.utc).timestamp();DAY=86400

# Empty player: real, empty answer (30 day rows, nothing played, no K/D, honor 10).
e=T('empty',{},day0);assert e['bucket']=='day' and len(e['rows'])==30 and not e['tracked'] and e['first'] is None and e['best'] is None
assert not any(r['played'] for r in e['rows']) and all(r['kd'] is None and r['score']==0 for r in e['rows'])
assert e['totals']['kd'] is None and e['honor']['start']['level']==10 and e['rows'][-1]['end']=='2026-10-01'
assert T('empty',{'range':'all'},day0)['rows'][0]['start']=='2026-10-01'   # all time without data: today only

# Zibi plays rounds on 2026-10-01 (Urban Assault) and 2026-10-03 (Bridge); 2026-10-02 is a gap.
cum={'Zibi':{},'Kowal':{},'Sierra':{}}
def read(at,map_name,gains):
    players=[]
    for n in cum:
        c=cum[n]
        for k,v in (gains.get(n) or {}).items():c[k]=c.get(k,0)+v
        players.append({'name':n,'cum':{k:c.get(k,0) for k in ('total','kills','deaths','objectives','leadership','wins','roe','rounds')}})
    return tr.ingest({'server':'S1','map':map_name,'players':players},at)
def session(at,map_name,reads):
    for n in cum:cum[n]={}   # new connection: counters restart, first read is the baseline
    read(at,map_name,{})
    for i,g in enumerate(reads):read(at+15*(i+1),map_name,g)
session(day0,'Urban Assault',[{'Zibi':{'total':100,'kills':4,'deaths':2,'leadership':10}},{'Zibi':{'total':50,'kills':2,'deaths':1,'rounds':1}}])
session(day0+2*DAY,'Bridge',[{'Zibi':{'total':300,'kills':9,'deaths':3,'rounds':1}}])
now=day0+3*DAY
z=T('zibi',{'range':'7d'},now);rows={r['start']:r for r in z['rows']}
assert len(z['rows'])==7 and z['from']=='2026-09-28' and z['to']=='2026-10-04' and z['tracked'] and z['first']=='2026-10-01'
assert rows['2026-10-01']['played'] and rows['2026-10-01']['score']==150 and rows['2026-10-01']['kills']==6 and rows['2026-10-01']['kd']==2.0 and rows['2026-10-01']['rounds']==1
assert not rows['2026-10-02']['played'] and rows['2026-10-02']['kd'] is None and rows['2026-10-02']['score']==0
assert rows['2026-10-03']['score']==300 and rows['2026-10-03']['kd']==3.0 and rows['2026-10-03']['seconds']==15
assert z['totals']['score']==450 and z['totals']['kills']==15 and z['totals']['deaths']==6 and z['totals']['kd']==2.5 and z['totals']['days']==2 and z['totals']['rounds']==2
assert z['best']=={'start':'2026-10-03','end':'2026-10-03','score':300} and set(z['maps'])=={'Urban Assault','Bridge'}
# Honor: overall points (score - leader - ROE) at the end of each day, carried over the gap; matches the profile.
assert rows['2026-09-30']['honor']['points']==0 and rows['2026-10-01']['honor']['points']==140 and rows['2026-10-02']['honor']['points']==140 and rows['2026-10-04']['honor']['points']==440
assert z['honor']['end']['level']==st.player('zibi',now)['stats']['honor']['level']
# Map filter: only that map's numbers; honor stays overall.
b=T('zibi',{'range':'7d','map':'Bridge'},now);assert b['map']=='Bridge' and b['totals']['score']==300 and b['totals']['days']==1 and b['rows'][-1]['honor']['points']==440
assert T('zibi',{'range':'7d','map':'Nowhere'},now)['totals']['days']==0
# Older map days (before mapDays was recorded) still show the playtime.
rec=st.data['players'][a.data['users']['zibi']['id']];saved=rec.pop('mapDays')
o=T('zibi',{'range':'7d','map':'Bridge'},now);r3={r['start']:r for r in o['rows']}['2026-10-03'];assert r3['played'] and r3['seconds']==15 and r3['score']==0 and r3['kd'] is None
rec['mapDays']=saved
# Custom range and buckets: weeks start on Monday and are clipped to the range; months; automatic bucket for long ranges.
c=T('zibi',{'from':'2026-09-30','to':'2026-10-03'},now);assert [r['start'] for r in c['rows']]==['2026-09-30','2026-10-01','2026-10-02','2026-10-03']
w=T('zibi',{'from':'2026-09-24','to':'2026-10-04','bucket':'week'},now);assert [(r['start'],r['end']) for r in w['rows']]==[('2026-09-24','2026-09-27'),('2026-09-28','2026-10-04')] and w['rows'][1]['score']==450
m=T('zibi',{'from':'2026-08-15','to':'2026-10-04','bucket':'month'},now);assert [r['start'] for r in m['rows']]==['2026-08-15','2026-09-01','2026-10-01'] and m['rows'][2]['kills']==15
assert T('zibi',{'from':'2025-01-01','to':'2026-10-04'},now)['bucket']=='week' and T('zibi',{'from':'2015-01-01','to':'2026-10-04'},now)['bucket']=='month'
assert T('zibi',{'from':'2015-01-01','to':'2026-10-04','bucket':'day'},now)['bucket']=='week'   # never more than ~2 years of day rows
assert T('zibi',{'range':'all'},now)['from']=='2026-10-01' and T('zibi',{'range':'90d'},now)['bucket']=='day'
# Through the API router: 200, 400 for bad input, 404 for unknown players.
s,body=st.handle('/api/stats/player/Zibi/timeline','range=all');assert s==200 and body['name']=='Zibi' and body['totals']['score']==450
for q in ('range=1y','from=2026-13-01','from=2026-10-05&to=2026-10-01','bucket=year','from=yesterday'):assert st.handle('/api/stats/player/Zibi/timeline',q)[0]==400,q
assert st.handle('/api/stats/player/nobody/timeline','')[0]==404 and st.handle('/api/stats/player/Zibi')[0]==200
print('PASS stats over time: ranges, custom dates, day/week/month buckets, map filter (with older playtime-only days), honor progression, gaps, empty players, bad input')
