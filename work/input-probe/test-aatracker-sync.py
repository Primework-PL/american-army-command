"""aatracker_sync.py + stats_api: AATracker.net numbers summed with ours (owner, 14 Nov 2026). No network: a fake API."""
import os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
import aatracker_sync as aat

ZIBI={'name':'[AAO285.gg]zibi','optedOut':False,'trackedSince':'08/06/2023','kills':11585,'deaths':3861,'score':263876,'remainder':2876,
      'scoreNeeded':43000,'minutesPlayed':14652,'honor':85,'virtualHonor':85,
      'mapStats':[{'map':'Urban Assault','kills':4934,'deaths':1462,'score':120334,'minutesPlayed':5512,'lastSeen':'11/09/2026 01:32:04','lastSeenServer':'[Lil]'},
                  {'map':'SF Hospital','kills':1020,'deaths':414,'score':31056,'minutesPlayed':1392,'lastSeen':'03/13/2026 21:14:50','lastSeenServer':'Radny'}]}
API={'[AAO285.gg]zibi':ZIBI,'hill':{'name':'hill','kills':100,'deaths':50,'score':2000,'minutesPlayed':60,'honor':91,'remainder':0,'mapStats':[]},
     'Gone':{'name':'Gone','optedOut':True,'kills':5,'honor':20},'-=LGC=-Milo':{'name':'-=LGC=-Milo','kills':7,'deaths':1,'score':70,'honor':107,'mapStats':[]}}
asked=[]
def get(name):
    asked.append(name)
    if name=='boom':raise OSError('timeout')
    return API.get(name)

d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'));S=Stats(os.path.join(d,'s.json'),A)
for n in ('zibi','hill','Gone','-=Milo=-','Nobody','boom'):A.register(n,'haslo12345')
# our own round for zibi on Urban Assault
pid=A.account_id(A.data['users']['zibi'])
S.data['players'][pid]={'totals':{'kills':15,'deaths':5,'score':500,'seconds':1200,'rounds':2,'leader':0,'roe':0},
                        'maps':{'Urban Assault':{'kills':15,'deaths':5,'score':500,'seconds':1200,'rounds':2,'lastAt':1}}}
r=aat.sync(A,S,get=get,sleep=lambda s:None,now=1000,log=lambda m:None,lookup=lambda q:[])
assert r=={'zibi':'[AAO285.gg]zibi','hill':'hill','Gone':None,'-=Milo=-':'-=LGC=-Milo','Nobody':None},r
assert asked[:1]==['[AAO285.gg]zibi'],asked   # the tagged nick is tried first and wins
j=S.player('zibi');st=j['stats']
assert st['kills']==11600 and st['deaths']==3866 and st['score']==264376,st
assert st['honor']['level']==85 and st['honor']['into']==2876+500,st['honor']   # AATracker honor + our points on top
assert j['sources']['aatracker']['kills']==11585 and j['sources']['aao285']['kills']==15 and j['sources']['aatracker']['name']=='[AAO285.gg]zibi'
assert j['imported']['source']=='aatracker.net'
ua=next(m for m in j['maps'] if m['map']=='Urban Assault');assert ua['kills']==4949 and ua['seconds']==5512*60+1200,ua
assert any(m['map']=='SF Hospital' for m in j['maps'])
row=next(x for x in S.ranking()['rows'] if x['name']=='zibi');assert row['kills']==11600 and row['honor']==85,row
# periods stay ours only
assert S.ranking(period='7d')['count']==0 or all(x['kills']<11000 for x in S.ranking(period='7d')['rows'])
# staff honor still wins
S.set_honor('zibi',50);assert S.player('zibi')['stats']['honor']['level']==50;S.set_honor('zibi',None)
# opted out / not found: nothing; a network error keeps the old data
assert S.player('Gone')['sources'] is None and S.player('Nobody')['stats']['kills']==0
S.data['players'][pid]['aatSync']['name']='kept'
API.pop('[AAO285.gg]zibi')
def broken(name):raise OSError('down')
aat.sync(A,S,names=['zibi'],get=broken,sleep=lambda s:None,log=lambda m:None,lookup=lambda q:[])
assert S.player('zibi')['sources']['aatracker']['name']=='kept'
# owner's later links (aatracker-names.json format: plain nick strings)
aat.NAMES=__import__('pathlib').Path(d)/'names.json';aat.NAMES.write_text('{"Nobody": "[Lil].Nobody2"}')
API['[Lil].Nobody2']={'name':'[Lil].Nobody2','kills':42,'honor':30,'mapStats':[]}
assert aat.sync(A,S,names=['Nobody'],get=get,sleep=lambda s:None,log=lambda m:None,lookup=lambda q:[])=={'Nobody':'[Lil].Nobody2'}
assert S.player('Nobody')['stats']['kills']==42 and S.player('Nobody')['sources']['aatracker']['name']=='[Lil].Nobody2'
assert aat.load_mapping()['Nobody']=={'name':'[Lil].Nobody2'} and aat.load_mapping()['zibi']['name']=='[AAO285.gg]zibi'
# name search: clan tag in front / old nick = link, several or a different nick = none
assert aat.core('-=LGC=-Mirkob')=='mirkob' and aat.core('[Lil].Nagakiba')=='nagakiba' and aat.core('-=Milo=-')=='milo' and aat.core('[FURIOZA]Krisu!')=='krisu'
assert aat.by_search('Mirkob',[{'name':'-=LGC=-Mirkob','nameHistory':['Mirkob']}])=='-=LGC=-Mirkob'
assert aat.by_search('Mirkob',[{'name':'Mirkobb'}]) is None
assert aat.by_search('Mirkob',[{'name':'-=LGC=-Mirkob'},{'name':'[X]Mirkob'}]) is None
assert aat.by_search('Old',[{'name':'NewNick','nameHistory':['old']}])=='NewNick'
A.register('Mirkob','haslo12345');API['-=LGC=-Mirkob']={'name':'-=LGC=-Mirkob','kills':9,'honor':40,'mapStats':[]}
assert aat.sync(A,S,names=['Mirkob'],get=get,sleep=lambda s:None,log=lambda m:None,lookup=lambda q:[{'name':'-=LGC=-Mirkob','nameHistory':['Mirkob']}])=={'Mirkob':'-=LGC=-Mirkob'}
assert S.player('Mirkob')['stats']['kills']==9
# from December: new links only with the tag; links made before stay
import time as _t
assert aat.open_matching(_t.mktime((2026,11,30,12,0,0,0,0,0))) and not aat.open_matching(_t.mktime((2026,12,2,0,0,0,0,0,0)))
dec=_t.mktime((2026,12,5,0,0,0,0,0,0))
A.register('LateNick','haslo12345');API['LateNick']={'name':'LateNick','kills':3,'honor':20,'mapStats':[]}
assert aat.sync(A,S,names=['LateNick'],get=get,sleep=lambda s:None,now=dec,log=lambda m:None,lookup=lambda q:[{'name':'LateNick'}])=={'LateNick':None}
API['[AAO285.gg]LateNick']={'name':'[AAO285.gg]LateNick','kills':4,'honor':20,'mapStats':[]}
assert aat.sync(A,S,names=['LateNick'],get=get,sleep=lambda s:None,now=dec,log=lambda m:None)=={'LateNick':'[AAO285.gg]LateNick'}
assert aat.sync(A,S,names=['Mirkob'],get=get,sleep=lambda s:None,now=dec,log=lambda m:None)=={'Mirkob':'-=LGC=-Mirkob'}   # old link kept
assert aat.sync(A,S,names=['hill'],get=get,sleep=lambda s:None,now=dec,log=lambda m:None)=={'hill':'hill'}
# survives a reload
S2=Stats(os.path.join(d,'s.json'),A);assert S2.player('hill')['stats']['honor']['level']==91 and S2.player('hill')['stats']['kills']==100
# honor_from: crossing a level
import aac_stats
h=aac_stats.honor_from(85,42000,2000);assert h['level']==86 and h['into']==1000,h
assert aac_stats.honor_from(110,0,99999)['level']==110
print('aatracker sync OK')
# staff alert rules (owner 15 Nov 2026): most lookups failing, or nobody found while accounts were linked
assert aat.health(20,66,0,21) is None and aat.health(0,0,0,0) is None
assert 'failed' in aat.health(0,10,40,21) and 'no account' in aat.health(0,66,0,21)
rep={};aat.sync(A,S,names=['zibi'],get=broken,sleep=lambda s:None,log=lambda m:None,lookup=lambda q:[],report=rep);assert rep['errors']==1 and 'down' in rep['last']
print('PASS aatracker sync health / alert')
