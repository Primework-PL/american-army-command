"""honorOverride (aatracker_honor.py): honor level + rank from AATracker, every other number ours."""
import os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
from aatracker_honor import apply
d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'));S=Stats(os.path.join(d,'s.json'),A)
A.register('zibi','haslo12345');A.register('Other','haslo12345')
done=apply({'zibi':{'name':'[AAO285.gg]zibi','honor':84,'progress':91,'scoreNeeded':3688,'vHonor':84,'since':'08/06/2023'},'nobody':{'honor':50}},A,S)
assert done==['zibi']
j=S.player('zibi');st=j['stats']
assert st['honor']['level']==84 and st['honor']['percent']==91 and st['rank']['abbr']=='MSG' and st['kills']==0 and st['deaths']==0 and st['score']==0,st
assert j['imported']['source']=='aatracker.net'
o=S.player('Other')['stats'];assert o['honor']['level']==10 and o['rank']['abbr']=='RCT'
r=S.ranking();row=next(x for x in r['rows'] if x['name']=='zibi');assert row['honor']==84 and row['rank']['abbr']=='MSG' and row['kills']==0
# the record survives a reload and can be removed again
S2=Stats(os.path.join(d,'s.json'),A);assert S2.player('zibi')['stats']['honor']['level']==84
apply({'zibi':{}},A,S2,remove=True);assert S2.player('zibi')['stats']['honor']['level']==10
# an imported (hidden) AATracker record still shows the override honor while everything else stays zero
S3=Stats(os.path.join(d,'s.json'),A);pid=A.account_id(A.data['users']['zibi']);S3.data['players'][pid]={'legacy':{'honor':99},'totals':{'kills':5},'honorOverride':{'honor':84}};S3._save()
S4=Stats(os.path.join(d,'s.json'),A);st=S4.player('zibi')['stats'];assert st['honor']['level']==84 and st['kills']==0,st
print('honor override OK')
