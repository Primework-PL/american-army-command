"""datastore.py: SQLite storage for accounts, PAC and stats (5 Nov 2026), JSON mode unchanged.
python3 work/input-probe/test-datastore.py"""
import json,os,sqlite3,sys,tempfile,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import datastore
from datastore import Store
from accounts import Accounts,AccountError
from pac import Pac
from stats_api import Stats

# JSON mode: a folder without aac.db keeps the JSON file
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'aa-accounts.json'));a.register('Jsonny','password123')
assert a.store.kind=='json' and os.path.exists(os.path.join(d,'aa-accounts.json')) and not os.path.exists(os.path.join(d,'aac.db'))

# SQLite mode with migration: old JSON files are imported on the first start and kept as .json.migrated
d=tempfile.mkdtemp();A=os.path.join(d,'aa-accounts.json');P=os.path.join(d,'aa-pac.json');S=os.path.join(d,'aa-stats.json')
a=Accounts(A);tok=a.register('Sarge','password123');a.register('Medic','password123');a.set_country(tok,'pl') if hasattr(a,'set_country') else None
uid=a.data['users']['sarge']['id']
json.dump({'players':{uid:{'totals':{'kills':5,'rounds':2}}},'clans':{}},open(S,'w'))
p=Pac(P,a);p.record(a.data['users']['sarge'],'10.0.0.1','web',macs=['AA:BB:CC:DD:EE:01'])
before_users=json.loads(json.dumps(a.data['users']))
open(os.path.join(d,'aac.db.migrate'),'w').close()
a2=Accounts(A);p2=Pac(P,a2);s2=Stats(S,a2)
assert a2.store.kind=='sqlite' and p2.store.kind=='sqlite' and s2.store.kind=='sqlite'
for f in (A,P,S):assert not os.path.exists(f) and os.path.exists(f+'.migrated'),f
assert a2.data['users']==before_users and a2.user(tok)['username']=='Sarge'
assert len(p2.data['logins'])==1 and s2.data['players'][uid]['totals']['kills']==5
db=os.path.join(d,'aac.db');assert os.name=='nt' or oct(os.stat(db).st_mode&0o777)=='0o600'
c=sqlite3.connect(db)
assert c.execute("SELECT count(*) FROM docs WHERE store='accounts' AND coll='users'").fetchone()[0]==2
assert c.execute("SELECT json_extract(v,'$.username') FROM docs WHERE store='accounts' AND coll='users' AND k='sarge'").fetchone()[0]=='Sarge'
assert {r[0] for r in c.execute('SELECT store FROM migrations')}>={'accounts','pac','stats'}
assert c.execute('PRAGMA journal_mode').fetchone()[0]=='wal'

# changes are saved as row updates; a fresh process sees them; empty dicts survive
a2.login('Medic','password123');a2.data['tickets']={};a2._save()
t_rows=lambda:dict(c.execute("SELECT k,v FROM docs WHERE store='accounts' AND coll='users'").fetchall())
r1=t_rows();a2.data['users']['medic']['country']='de';a2._save();r2=t_rows()
assert r1['sarge']==r2['sarge'] and r1['medic']!=r2['medic']
a3=Accounts(A);assert a3.data['users']['medic']['country']=='de' and a3.data['tickets']=={} and len(a3.data['sessions'])==len(a2.data['sessions'])
# a deleted account row is deleted
del a2.data['users']['medic'];a2._save();assert 'medic' not in t_rows()
# a failing save (value that is not JSON) changes nothing
a2.data['users']['sarge']['bad']=object()
try:a2._save();raise SystemExit('expected a TypeError')
except TypeError:pass
del a2.data['users']['sarge']['bad']
assert 'bad' not in Accounts(A).data['users']['sarge']
# second start: nothing imported again (the .migrated copies stay as they are)
open(A,'w').write('{"users":{},"sessions":{}}')
assert 'sarge' in Accounts(A).data['users']
# consistent snapshot for the file backup
assert os.path.exists(os.path.join(d,'aac-snapshot.db'))
assert sqlite3.connect(os.path.join(d,'aac-snapshot.db')).execute("SELECT count(*) FROM docs WHERE store='accounts'").fetchone()[0]>0
print('PASS datastore: JSON mode unchanged, SQLite import + .migrated copies, row updates/deletes, empty dicts, failed save leaves the database as it was, WAL, 600, snapshot')

# Phase 2 (5 Nov 2026): chat, DMs, clans, matchmaking, bugs, reports, comments, suggestions in the same database;
# chat messages / bugs / reports / suggestions are one row per item.
from chat import Chat
from dm import DirectMessages
from clans import Clans
from matchmaking import Matchmaking
from bugs import Bugs
from reports import Reports
from comments import Comments
from suggestions import Suggestions
d=tempfile.mkdtemp();A=os.path.join(d,'aa-accounts.json');acc=Accounts(A);acc.register('Poster','password123');acc.register('Reader','password123')
U=lambda n:acc.data['users'][n.lower()]
ch=Chat(os.path.join(d,'aa-chat.json'));ch.post(U('Poster'),'hello one')
json.dump({'threads':{},'next':1},open(os.path.join(d,'aa-dm.json'),'w'))
json.dump({'clans':{},'invites':{}},open(os.path.join(d,'aa-clans.json'),'w'))
json.dump({'reports':[{'id':1,'text':'x'}]},open(os.path.join(d,'aa-reports.json'),'w'))
json.dump({'bugs':[{'id':1,'title':'b'}]},open(os.path.join(d,'aa-bugs.json'),'w'))
json.dump({'items':[{'id':1,'title':'s'}]},open(os.path.join(d,'aa-suggestions.json'),'w'))
json.dump({'profiles':{'x':[]}},open(os.path.join(d,'aa-comments.json'),'w'))
open(os.path.join(d,'aac.db.migrate'),'w').close()
acc2=Accounts(A);ch2=Chat(os.path.join(d,'aa-chat.json'));dm2=DirectMessages(os.path.join(d,'aa-dm.json'))
cl2=Clans(os.path.join(d,'aa-clans.json'),acc2);mm2=Matchmaking(os.path.join(d,'aa-matchmaking.json'),acc2)
bg2=Bugs(os.path.join(d,'aa-bugs.json'));rp2=Reports(os.path.join(d,'aa-reports.json'));cm2=Comments(os.path.join(d,'aa-comments.json'),acc2);sg2=Suggestions(os.path.join(d,'aa-suggestions.json'))
for x in (ch2,dm2,cl2,mm2,bg2,rp2,cm2,sg2):assert x.store.kind=='sqlite',x
assert [m['text'] for m in ch2.messages]==['hello one'] and rp2.items[0]['id']==1 and bg2.items[0]['title']=='b' and sg2.items[0]['title']=='s' and 'x' in cm2.data['profiles']
c=sqlite3.connect(os.path.join(d,'aac.db'))
rows=lambda s,cl:c.execute('SELECT count(*) FROM docs WHERE store=? AND coll=?',(s,cl)).fetchone()[0]
assert rows('chat','messages')==1 and rows('reports','reports')==1
ch2.post(U('Reader'),'hello two');assert rows('chat','messages')==2
ch3=Chat(os.path.join(d,'aa-chat.json'));assert [m['text'] for m in ch3.messages]==['hello one','hello two']
mm2._save();mm3=Matchmaking(os.path.join(d,'aa-matchmaking.json'),acc2);assert mm3.data['season']==mm2.data['season']
for n in ('chat','dm','clans','reports','bugs','suggestions','comments'):assert os.path.exists(os.path.join(d,f'aa-{n}.json.migrated')),n
print('PASS datastore phase 2: chat, DMs, clans, matchmaking, bugs, reports, comments, suggestions in SQLite (list items one row each)')
