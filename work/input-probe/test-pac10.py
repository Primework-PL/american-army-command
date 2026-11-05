"""Tests for PAC Anticheat 1.0 (pac.py): identity records, GUIDs, statuses, bans on account + IP + MAC, lookup.
python3 work/input-probe/test-pac10.py"""
import os,sys,tempfile,time,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError
from pac import Pac,PacError

d=tempfile.mkdtemp();acc=Accounts(os.path.join(d,'acc.json'));p=Pac(os.path.join(d,'pac.json'),acc)
for n in ('alpha','bravo','charlie','delta'):acc.register(n,'password123')
A,B,C,D=(acc.find(n) for n in ('alpha','bravo','charlie','delta'))
MAC1='aa-bb-cc-dd-ee-01';HW='c'*64

# GUIDs: 32 hex, stable, 8-digit short form is the end
g=p.guid(A);assert len(g)==32 and g==p.guid(A) and p.guid8(A)==g[-8:] and g!=p.guid(B),g
assert Pac(os.path.join(d,'pac.json'),acc).guid(A)==g  # key persisted

# identity records: repeats within 10 minutes refresh, new IP adds
t0=1_800_000_000
p.record(A,'10.0.0.1','web',now=t0);p.record(A,'10.0.0.1','web',now=t0+60)
assert len(p.data['logins'])==1 and p.data['logins'][0]['n']==2
p.record(A,'10.0.0.2','desktop-win32',HW,[MAC1,'00:00:00:00:00:00','bad'],now=t0+120)
idt=p.identity(A);assert set(idt['ip'])=={'10.0.0.1','10.0.0.2'} and list(idt['mac'])==[p._mh('AA:BB:CC:DD:EE:01')] and 'AA:BB:CC:DD:EE:01' not in json.dumps(p.data) and p._hw(HW) in idt['hw'] and HW not in json.dumps(p.data),idt
p.record(B,'10.0.0.2','web',now=t0+200)           # B shares A's IP
p.record(C,'192.168.5.5','xp',None,[MAC1],now=t0+300)  # C shares A's MAC
p.record(D,'172.16.0.9','web',now=t0+400)          # D: nobody

# statuses: everyone clean until a PAC Anticheat ban
assert [p.player_status(x) for x in (A,B,C,D)]==['clean']*4
assert {l['user']['username'] for l in p.linked(A)}=={'bravo','charlie'}

# lookup by every type
assert [r['name'] for r in p.lookup('alp')['results']]==['alpha']
assert p.lookup(g)['type']=='guid' and p.lookup(g)['results'][0]['name']=='alpha'
assert p.lookup(g[-8:])['type']=='guid8' and p.lookup(g[-8:])['results'][0]['name']=='alpha'
r=p.lookup('10.0.0.2');assert r['type']=='ip' and {x['name'] for x in r['results']}=={'alpha','bravo'},r
r=p.lookup('AA:BB:CC:DD:EE:01');assert r['type']=='mac' and {x['name'] for x in r['results']}=={'alpha','charlie'},r
assert p.lookup('10.0.0.')['type']=='ip' and len(p.lookup('10.0.0.')['results'])==2  # prefix

# PAC Anticheat ban: account + IPs + MACs + machine; status red, linked orange, others blue
try:p.pac_ban('alpha','anticheat','x',None,'owner');raise SystemExit('short reason accepted')
except PacError:pass
res=p.pac_ban('alpha','anticheat','Aimbot (demo)',None,'owner',now=t0+500)
assert res['netBans']==4,res  # 2 IPs, 1 MAC, 1 machine
ban=acc.active_ban(acc.find('alpha'));assert ban and ban['type']=='anticheat' and ban['until'] is None and ban['reason'].startswith('PAC Anticheat: ')
assert p.player_status(acc.find('alpha'))=='cheater' and p.player_status(B)=='linked' and p.player_status(C)=='linked' and p.player_status(D)=='clean'
# gates: banned IP / MAC / machine refused, others pass
for args in (('10.0.0.1',),('8.8.8.8',None,['AA-BB-CC-DD-EE-01']),('8.8.8.8',HW)):
 try:p.gate_check(*args);raise SystemExit('gate let '+str(args)+' through')
 except PacError as e:assert e.status==403 and 'PAC Anticheat' in str(e)
p.gate_check('8.8.8.8',None,['11:22:33:44:55:66'])
# signing in is refused for the account
try:acc.login('alpha','password123');raise SystemExit('banned login')
except AccountError as e:assert e.status==403

# public profile: status, history with type, 'Staff' instead of the admin's name
pp=p.public_profile('alpha');assert pp['status']=='cheater' and pp['guid8']==g[-8:] and pp['bans'][0]['type']=='anticheat' and pp['bans'][0]['active'] and pp['bans'][0]['by']=='Staff',pp
assert p.public_search('alp')[0]['status']=='cheater' and p.public_search(g[-8:])[0]['name']=='alpha'
assert p.public_search('10.0.0.2')==[]  # IPs are staff only

# PAC Ban (other reason, 7 days) on delta: not a cheater, history shows it
p.pac_ban('delta','ban','Toxic chat',7,'owner',net=False)
assert p.player_status(acc.find('delta'))=='clean' and acc.active_ban(acc.find('delta'))['type']=='ban'
assert p.public_profile('delta')['bans'][0]['type']=='ban' and p.public_profile('delta')['bans'][0]['until']

# unban lifts the account and its net bans; history keeps the ban (still red: cheated once)
r=p.pac_unban('alpha','owner');assert r['liftedNetBans']==4 and not acc.active_ban(acc.find('alpha'))
p.gate_check('10.0.0.1',HW,[MAC1])
h=p.public_profile('alpha')['bans'][0];assert not h['active'] and h['lifted'],h
assert p.player_status(acc.find('alpha'))=='cheater'

# staff profile
pr=p.profile('bravo');assert pr['status']=='linked' and pr['linked'][0]['name']=='alpha' and pr['linked'][0]['status']=='cheater' and pr['ips'][0]['value']=='10.0.0.2'
assert p.profile('alpha')['macs'][0]['value']==p._mh('aa-bb-cc-dd-ee-01')
print('test-pac10: all PAC 1.0 checks passed')

# native PC clients: the account whose app checked in from that IP (name preferred when several share the router)
t1=int(time.time())
E=acc.find('delta');F=acc.find('charlie')
p.record(E,'203.0.113.9','desktop-win32',now=t1-100);p.record(F,'203.0.113.9','xp',now=t1-50);p.record(D,'203.0.113.10','web',now=t1)
assert p.recent_account('203.0.113.9')['username']=='charlie'            # latest app check-in
assert p.recent_account('203.0.113.9','delta')['username']=='delta'      # the in-game name picks the right one
assert p.recent_account('203.0.113.10') is None                         # a browser visit is no app check-in
assert p.recent_account('198.51.100.1') is None
print('test-pac10: native identity checks passed')

# a false alarm on a signature ban lifts the automatic ban (account + net bans), not a staff ban
G=acc.find('bravo');p.record(G,'10.9.9.9','desktop-win32',HW.replace('c','d'),now=int(time.time()))
r=p.report(G,'process',[{'kind':'tool','path':'C:/x/cheatengine-x86_64.exe','detail':'Cheat Engine 7.5'}],HW.replace('c','d'),'play','desktop-win32','10.9.9.9')
assert r['action']=='ban' and acc.active_ban(acc.find('bravo'))
d2=p.set_status(r['id'],'cleared','was a test','owner');assert d2.get('lifted') and not acc.active_ban(acc.find('bravo'))
p.gate_check('10.9.9.9')
print('test-pac10: false alarm lifts the PAC ban')

# heartbeat: marks the app as heartbeat-capable, refreshes the IP record, reports bans
H=acc.find('charlie');assert not p.hb_capable(H)
r=p.heartbeat(H,'192.0.2.50','e'*64,['AA:00:00:00:00:77'],'desktop-win32');assert r=={'banned':False,'every':60} and p.hb_capable(H)
age=p.last_beat(H,'192.0.2.50');assert age is not None and age<5
assert p.last_beat(H,'198.18.0.1') is None
n=len(p.data['logins']);p.heartbeat(H,'192.0.2.50','e'*64,['AA:00:00:00:00:77'],'desktop-win32');assert len(p.data['logins'])==n  # same visit refreshed
p.pac_ban('charlie','anticheat','Aimbot (test)',None,'owner')
assert p.heartbeat(H,'192.0.2.50','e'*64,['AA:00:00:00:00:77'],'xp')['banned'] is True
print('test-pac10: heartbeat checks passed')

# carrier NAT: the app checks in from one address, the game comes from another of the same provider network
t2=int(time.time());V=acc.find('delta')
p.record(V,'176.124.190.10','desktop-win32',now=t2-20)
assert p.recent_account('176.124.190.7','delta')['username']=='delta'
assert p.recent_account('176.124.190.7','nobody') is None and p.recent_account('81.2.3.4','delta') is None
assert p.last_beat(V,'176.124.190.7') is not None
print('test-pac10: carrier NAT checks passed')
# Security audit 5 Nov 2026: raw MACs from older data become keyed hashes on load; old PAC records (with IPs) expire.
import tempfile as _tf,os as _os
_d=_tf.mkdtemp();_f=_os.path.join(_d,'p.json');json.dump({'logins':[{'u':'x','name':'x','at':1,'last':1,'ip':'1.2.3.4','mac':['AA:BB:CC:DD:EE:09'],'hw':None,'src':'web','n':1}],'netbans':[{'id':'b1','kind':'mac','value':'AA:BB:CC:DD:EE:09','player':'x','type':'ban','reason':'','by':'t','at':1,'until':None}],'seeded':True},open(_f,'w'))
_p=Pac(_f,p.accounts)
assert _p.data['logins'][0]['mac']==[_p._mh('AA:BB:CC:DD:EE:09')] and _p.data['netbans'][0]['value']==_p._mh('AA:BB:CC:DD:EE:09')
assert _p.gate(macs=['aa:bb:cc:dd:ee:09']) is not None   # the ban still stops that computer
_p.record({'id':'y','username':'y'},'5.6.7.8','web',now=1+400*86400)
assert [x['u'] for x in _p.data['logins']]==['y']        # the 400-day-old record is gone
print('PASS pac: MACs stored as keyed hashes (old data migrated), bans still match, old records expire')
