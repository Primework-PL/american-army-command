import sys,tempfile,os,time,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError
from stats_api import Stats,_day
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'));st=Stats(os.path.join(d,'s.json'),a)
tk=a.register('Konrad','haslo1234',country='pl');a.register('Sierra_7','haslo1234',country='gb');a.register('Kowal','haslo1234',country='pl')

# Empty store: real, empty answers (the launcher shows empty states, never invented numbers)
p=st.player('konrad');assert p['name']=='Konrad' and not p['tracked'] and p['positions'] is None and p['maps']==[] and p['matches']==[]
assert p['stats']['kills']==0 and p['stats']['rank']['abbr']=='RCT' and p['stats']['honor']['level']==10 and len(p['daily'])==30 and not any(x['score'] for x in p['daily'])
assert p['serviceNo']=='AAC-000001' and p['nameHistory'][0]['current'] and p['coop'] is None and p['clan'] is None
# every account is listed from registration on, with zeros (owner, 6 Nov 2026); a period or map filter lists only tracked ones
r=st.ranking();assert [x['name'] for x in r['rows']]==['Konrad','Kowal','Sierra_7'] and all(x['kills']==0 and x['seconds']==0 for x in r['rows']) and r['totals']=={'players':3,'kills':0} and r['pages']==1 and r['me'] is None
assert st.ranking(period='7d')['rows']==[] and st.ranking(map_name='Bridge')['rows']==[]
# Game menu Tracker tab (13 Nov 2026): its own page size and the asking player's row by name (no session)
_s,_b=st.handle('/api/stats/tracker','per=5&me=Konrad');assert _s==200 and _b['perPage']==5 and _b['me'] and _b['me']['name']=='Konrad' and _b['me']['position']>=1
_s,_b=st.handle('/api/stats/tracker','me=NoSuchSoldier');assert _s==200 and _b['me'] is None and _b['perPage']==25
_s,_b=st.handle('/api/stats/tracker','per=9999');assert _b['perPage']==50
rk=st.ranking('ranks');assert len(rk['rows'])==13 and sum(x['players'] for x in rk['rows'])==3
assert st.ranking('clans')['rows']==[]
assert st.handle('/api/stats/clan/AAC')[0]==404 and st.handle('/api/stats/player/nobody')[0]==404 and st.handle('/api/stats/ranking','period=1y')[0]==400
status,body=st.handle('/api/stats/ranking','tab=players&page=3',tk);assert status==200 and body['page']==1

# Recorded data (what the tracker will write) is aggregated with the stats model from aac_stats.py
now=time.time();today=_day(now);old=_day(now-40*86400)
ids={n:a.data['users'][n.lower()]['id'] for n in ('Konrad','Sierra_7','Kowal')}
st.data['players'][ids['Konrad']]={'totals':{'score':58420,'kills':3412,'deaths':2180,'leader':0,'roe':0,'seconds':97*3600,'rounds':100},
 'days':{today:{'score':1240,'kills':22,'deaths':9,'seconds':5700,'rounds':1},old:{'score':57180,'kills':3390,'deaths':2171,'seconds':97*3600-5700,'rounds':99}},
 'maps':{'Urban Assault':{'score':18240,'kills':1102,'deaths':640,'seconds':31*3600,'rounds':40,'days':{today:5700}},'Pipeline':{'score':12880,'kills':790,'deaths':513,'seconds':22*3600,'rounds':20}}}
st.data['players'][ids['Sierra_7']]={'totals':{'score':74880,'kills':3120,'deaths':1840,'leader':500,'roe':100,'seconds':366*3600,'rounds':300},'days':{old:{'score':74880,'kills':3120,'deaths':1840,'seconds':366*3600,'rounds':300}}}
st.data['clans']['AAC']={'tag':'AAC','name':'Army Command','country':'pl','created':int(now),'leader':ids['Sierra_7'],'members':{ids['Sierra_7']:int(now),ids['Konrad']:int(now)}}
p=st.player('Konrad',now);assert p['tracked'] and p['stats']['kd']==1.57 and p['stats']['killsPerHour']==35 and p['stats']['rank']['abbr']==__import__('aac_stats').rank(p['stats']['honor']['level'])['abbr']
assert p['positions']=={'global':2,'country':1} and {k:v for k,v in p['clan'].items() if k!='country'}=={'tag':'AAC','name':'Army Command'} and p['maps'][0]['map']=='Urban Assault' and p['maps'][0]['indicators']['popularity']==100.0
assert p['daily'][-1]['score']==1240
r=st.ranking(now=now,me=a.user(tk));assert [x['name'] for x in r['rows']]==['Konrad','Sierra_7','Kowal'] and r['totals']=={'players':3,'kills':6532} and r['me']['position']==1
assert [x['name'] for x in st.ranking(period='30d',now=now)['rows']]==['Konrad'] and st.ranking(country='gb',now=now)['rows'][0]['position']==2
assert [x['name'] for x in st.ranking(map_name='Pipeline',now=now)['rows']]==['Konrad']
rk=st.ranking('ranks',now=now)['rows'];assert sum(x['players'] for x in rk)==3
c=st.clan('aac',now);assert c['members'][0]['name']=='Sierra_7' and c['members'][0]['leader'] and c['totals']['kills']==6532 and c['position']==1 and c['maps'][0]['map']=='Urban Assault'
cl=st.ranking('clans',now=now)['rows'];assert cl[0]['tag']=='AAC' and cl[0]['members']==2

# Name change: logged with dates, stats stay on the account, friends lists follow
a.add_friend(a.login('Kowal','haslo1234'),'Konrad');a.accept_friend(tk,'Kowal')  # friend requests: accepted
a.rename(tk,'[AAC]Konrad');h=st.player('[aac]konrad',now)['nameHistory'];assert [x['name'] for x in h]==['[AAC]Konrad','Konrad'] and h[1]['to'] and h[0]['current']
assert st.player('[AAC]Konrad',now)['stats']['kills']==3412 and a.data['users']['kowal']['friends']==['[AAC]Konrad'] and a.user(tk)['username']=='[AAC]Konrad'
try:a.rename(tk,'Sierra_7');raise SystemExit('taken name accepted')
except AccountError as e:assert e.status==409
try:st.player('Konrad');raise SystemExit('old name still resolves')
except Exception as e:assert getattr(e,'status',0)==404
b=Accounts(os.path.join(d,'a.json'));assert b.user(tk)['nameHistory'][0]['name']=='Konrad' and b.user(tk)['id']==ids['Konrad']
print('PASS stats API: empty store gives empty answers; player jacket, ranking players/ranks/clans with periods, country and map filters, clan profile, name history across renames')

# Native cards share all-time totals and never substitute score points or stale names.
a.register('CardEmpty','haslo1234')
assert st.card_totals('CardEmpty') is None
card=st.card_totals('[AAC]Konrad')
assert card=={k:st.player('[AAC]Konrad')['stats'][k] for k in ('kills','deaths','kd')}
assert card['kills']==3412 and card['deaths']==2180
try:st.card_totals('Konrad');raise AssertionError('old display name resolved')
except Exception as e:assert getattr(e,'status',0)==404
print('PASS native card totals: account identity, missing history, tracker parity')
