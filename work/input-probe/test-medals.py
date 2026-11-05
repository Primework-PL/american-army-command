"""Medals (medals.py): tiers and thresholds, single awards, order, progress to the next tier."""
import medals as M

ids=lambda r:[m['id'] for m in r]
# nothing yet: a new account after the founder date
assert M.compute({},{},0,{},M.FOUNDER_BEFORE+1)==[]
# founder only
assert ids(M.compute({},{},0,{},M.FOUNDER_BEFORE-1))==['founder']
# tiers: 99 kills no medal, 100 bronze, 1000 silver, 5000 gold (no next)
assert M.compute({'kills':99},{})==[]
r=M.compute({'kills':100},{});assert r==[{'id':'marksman','tier':1,'value':100,'next':1000}],r
assert M.compute({'kills':1000},{})[0]['tier']==2 and M.compute({'kills':1000},{})[0]['next']==5000
assert M.compute({'kills':7000},{})[0]=={'id':'marksman','tier':3,'value':7000,'next':None}
r=M.compute({'hours':55.5,'rounds':260},{'leader':1200,'roe':2})
assert [(m['id'],m['tier']) for m in r]==[('service',2),('veteran',2),('leader',2)],r
# elite: K/D 2+ with 500+ kills only
assert 'elite' not in ids(M.compute({'kills':499,'kd':3.0},{}))
assert 'elite' in ids(M.compute({'kills':500,'kd':2.0},{}))
assert 'elite' not in ids(M.compute({'kills':900,'kd':1.99},{}))
# map expert 20 maps; top ten needs rounds; conduct 100 rounds and no ROE
assert 'mapExpert' in ids(M.compute({},{},20)) and 'mapExpert' not in ids(M.compute({},{},19))
assert 'topTen' in ids(M.compute({'rounds':1},{},0,{'global':10})) and 'topTen' not in ids(M.compute({'rounds':1},{},0,{'global':11}))
assert 'topTen' not in ids(M.compute({'rounds':0},{},0,{'global':1}))
assert 'conduct' in ids(M.compute({'rounds':100},{'roe':0})) and 'conduct' not in ids(M.compute({'rounds':100},{'roe':3}))
# display order: founder, topTen, elite, tiered..., mapExpert, conduct
r=M.compute({'kills':6000,'kd':2.5,'hours':300,'rounds':1500},{'leader':6000,'roe':0},25,{'global':2},M.FOUNDER_BEFORE-5)
assert ids(r)==['founder','topTen','elite','marksman','service','veteran','leader','mapExpert','conduct'],ids(r)
print('PASS medals: tiers and thresholds, single awards, order, progress to the next tier')
# book(): every medal with progress, earned or not (jacket Medals tab)
b={m["id"]:m for m in M.book({'kills':1500,'hours':4,'rounds':60,'kd':1.2},{'leader':0},maps_count=3,positions={'global':40},created=1)}
assert list(b)==M.ORDER,list(b)
assert b['marksman']=={'id':'marksman','tier':2,'value':1500,'steps':[100,1000,5000]}
assert b['service']['tier']==0 and b['service']['value']==4 and b['veteran']['tier']==1
assert b['founder']['tier']==3 and b['elite']['tier']==0 and b['conduct']['tier']==0 and b['mapExpert']['value']==3
assert M.MAP_ROUNDS==(100,500,1000)
print('PASS medal book')
