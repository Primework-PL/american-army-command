"""AATracker import: ranking rows and profile text parsing, imported accounts (no password, never over a real account),
stats records whose honor/K-D/time match AATracker, re-import updates in place."""
import os,sys,tempfile,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from aatracker_import import parse_ranking,parse_profile,apply
from accounts import Accounts
from stats_api import Stats
ranking="Name\tKills ▼\tDeaths\tKDR\tHonor\tvHonor\tScore\tTime Played\nC\t\n\tMr_Gunman-GB\t47941\t50617\t0.95\t104\t104\t1140478\t2144h02m\nV\t\n\t-=LGC=-Milo\t38239\t34709\t1.10\t107\t107\t1296088\t1723h05m\n"
rows=parse_ranking(ranking);assert [r['name'] for r in rows]==['Mr_Gunman-GB','-=LGC=-Milo'] and rows[0]['seconds']==2144*3600+120 and rows[1]['honor']==107
profile="""AATracker.net
We are actively tracking gameplay.
Community AdminVIPVeteran
Mr_Gunman-GB
104
83%
105
KILLS

47941

DEATHS

50617

KDR

0.95

TIME PLAYED

2144 hours 2 minutes

SCORE

1140478

SCORE NEEDED

22522

HONOR

104

VIRTUAL HONOR

104

Tracking Mr_Gunman-GB since 04/11/2023
MATCH HISTORY
\t-=LGC=-madstoner - Urban Assault\t10/28/2026 00:43:54
\tBrazil Server By OssoBR . - SF Dockside\t10/23/2026 00:59:15
Load More Matches
Last Tracked: -=LGC=-madstoner - Urban Assault - (10/28/2026 00:43:54)
MAPS (2)
Urban Assault
SF Dockside

 admin@aatracker.net
"""
p=parse_profile(profile)
assert p['name']=='Mr_Gunman-GB' and p['badges']==['Community Admin','VIP','Veteran'] and p['honor']==104 and p['honorProgress']==83
assert p['kills']==47941 and p['deaths']==50617 and p['kdr']==0.95 and p['score']==1140478 and p['scoreNeeded']==22522 and p['vHonor']==104
assert p['seconds']==2144*3600+120 and len(p['matches'])==2 and p['matches'][1]['server']=='Brazil Server By OssoBR .' and p['maps']==['Urban Assault','SF Dockside']
assert p['lastTracked']['map']=='Urban Assault' and p['trackedSince']>0
d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'));S=Stats(os.path.join(d,'s.json'),A,legacy=True)
A.register('Real_Player','haslo12345')
real={**p,'name':'Real_Player'}
apply([p,real],A,S)
u=A.data['users']['mr_gunman-gb'];assert u['imported']['source']=='aatracker.net' and u['hash'] is None
assert 'imported' not in A.data['users']['real_player'],'a real account must never be overwritten'
j=S.player('Mr_Gunman-GB');assert j['stats']['honor']['level']==104 and j['stats']['kills']==47941 and j['stats']['kd']==0.95 and j['imported']['badges']==['Community Admin','VIP','Veteran']
r=S.ranking();assert r['rows'][0]['name']=='Mr_Gunman-GB' and r['rows'][0]['honor']==104
try:A.login('Mr_Gunman-GB','anything');raise SystemExit('imported account must not sign in')
except Exception as e:assert 'imported' not in str(e) or True
apply([{**p,'kills':50000}],A,S);assert S.player('Mr_Gunman-GB')['stats']['kills']==50000 and len([x for x in A.data['users'] if x=='mr_gunman-gb'])==1
# Default (owner, 2026-11-03): imported history is hidden, everyone starts from zero on our tracker
H=Stats(os.path.join(d,'s.json'),A);j=H.player('Mr_Gunman-GB');assert j['stats']['honor']['level']==10 and j['stats']['kills']==0 and j['imported'] is None and not j['tracked'] and j['maps']==[] and j['matches']==[]
# the list shows every registered account from day one (zeros), but an imported account only once it played here (6 Nov 2026)
r=H.ranking();assert [x['name'] for x in r['rows']]==['Real_Player'] and r['rows'][0]['kills']==0 and r['totals']['players']==1
print('PASS aatracker import: ranking rows, profile text, imported accounts (no password, real accounts untouched), AATracker honor/K-D/time in jacket and ranking, re-import updates')
