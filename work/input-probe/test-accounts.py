import sys,tempfile,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'))
t=a.register('Sgt_Test','haslo1234');u=a.user(t);assert u['username']=='Sgt_Test' and 'haslo' not in str(u)
try:a.register('sgt_test','haslo1234');raise SystemExit('duplicate allowed')
except AccountError as e:assert e.status==409
try:a.login('Sgt_Test','zle');raise SystemExit('bad password accepted')
except AccountError as e:assert e.status==401
a.update_settings(t,{'resolution':'1280x720','ini':{'User.ini':'[Engine.Input]\nX=1\n'}});a.heartbeat(t,'game');assert a.servers()==[] and a.online('game')==1
try:a.update_settings(t,{'ini':{'../evil.ini':'x'}});raise SystemExit('bad ini name accepted')
except AccountError as e:assert e.status==400
# friends: Add sends a request; accepted, both are friends; declined or blocked, nothing (the 'friend-request' mail)
td=a.register('Druh','haslo1234');assert a.add_friend(t,'druh')=={'status':'requested'} and a.user(t)['friends']==[]
assert [r['from'] for r in a.user(td)['friendRequests']]==['Sgt_Test'];a.add_friend(t,'druh');assert len(a.user(td)['friendRequests'])==1  # once
assert a.accept_friend(td,'Sgt_Test')=={'status':'friends'} and a.user(t)['friends']==['Druh'] and a.user(td)['friends']==['Sgt_Test'] and not a.user(td)['friendRequests']
tq=a.register('Quiet','haslo1234');a.add_friend(t,'quiet');a.decline_friend(tq,'Sgt_Test',block=True)
try:a.add_friend(t,'quiet');raise SystemExit('blocked player got a request through')
except AccountError as e:assert e.status==403
tr=a.register('Racer','haslo1234');a.add_friend(tr,'sgt_test');assert a.add_friend(t,'racer')=={'status':'friends'}  # asking back accepts
tk=a.game_ticket(t);assert a.redeem_ticket('sgt_test',tk)['username']=='Sgt_Test'
try:a.redeem_ticket('Sgt_Test',tk);raise SystemExit('ticket reused')
except AccountError as e:assert e.status==401
tk=a.game_ticket(t)
try:a.redeem_ticket('Druh',tk);raise SystemExit('ticket for another user')
except AccountError:pass
# Server favorites are account-scoped, idempotent and survive reloads.
assert a.server_favorites(t)==[]
assert a.server_favorites(t,'EXAMPLE.com:01716',True)==['example.com:1716']
assert a.server_favorites(t,'example.com:1716',True)==['example.com:1716']
assert a.server_favorites(td)==[]
assert a.server_favorites(td,'example.com:1718',True)==['example.com:1718']
for endpoint,enabled in [('example.com:0',True),('example.com:65536',True),('bad/path:1716',True),('example.com:1716','yes')]:
 try:a.server_favorites(t,endpoint,enabled);raise AssertionError('invalid favorite accepted')
 except AccountError as e:assert e.status==400
reloaded=Accounts(os.path.join(d,'a.json'))
rt=reloaded.login('Sgt_Test','haslo1234')
assert reloaded.server_favorites(rt)==['example.com:1716']
assert a.server_favorites(t,'example.com:1716',False)==[]
assert a.server_favorites(td)==['example.com:1718']
a.logout(t)
try:a.user(t);raise SystemExit('session survived logout')
except AccountError:pass
b=Accounts(os.path.join(d,'a.json'));assert b.login('Sgt_Test','haslo1234')
# Name rules: 4-19 characters, clan tags allowed, no spaces
for bad in ('abc','x'*20,'two words'):
 try:b.register(bad,'haslo1234');raise SystemExit('bad name accepted: '+bad)
 except AccountError as e:assert e.status==400
assert b.user(b.register('=PL=Sarge^','haslo1234',country='pl'))['country']=='pl'
# Google/Discord: first sign-in leaves a pending sign-up; the name and country complete it; next sign-in is a session
kind,pt=b.oauth_login('google','1234567890','gracz@example.com','Jan Kowalski');assert kind=='pending'
assert b.pending(pt)['suggestedName']=='JanKowalski'
try:b.complete_oauth(pt,'Sgt_Test','pl');raise SystemExit('taken name accepted')
except AccountError as e:assert e.status==409
try:b.complete_oauth(pt,'NowyGracz',None);raise SystemExit('missing country accepted')
except AccountError as e:assert e.status==400
st=b.complete_oauth(pt,'NowyGracz','pl');u=b.user(st);assert u['identities']=={'google':'1234567890'} and u['email']=='gracz@example.com' and not u['hash']
try:b.pending(pt);raise SystemExit('pending reused')
except AccountError as e:assert e.status==401
kind,st2=b.oauth_login('google','1234567890');assert kind=='session' and b.user(st2)['username']=='NowyGracz'
assert b.oauth_login('discord','1234567890')[0]=='pending'
try:b.login('NowyGracz','');raise SystemExit('password login on a Google account')
except AccountError as e:assert e.status==401
# Friends list: last seen comes from presence and is kept on the account
ta=b.register('Kowal','haslo1234');b.heartbeat(ta,'launcher');pk=b.profile('kowal');assert pk['online'] and not pk['inGame'] and pk['lastSeen']
assert Accounts(os.path.join(d,'a.json')).profile('Kowal')['lastSeen']==pk['lastSeen']
# Settings tabs: new keys are validated by kind; unknown keys are ignored; ini handling is unchanged
st=b.login('Kowal','haslo1234')
full={'resolution':'ini','fpsLimit':'144','textureQuality':'low','brightness':1.2,'contrast':0.8,'gamma':2.2,'audioDevice':'a1B2-c3_d4=','speakerLayout':'surround51',
 'sampleRate':'48000','audioLatency':'low','masterVolume':1.6,'effectsVolume':0.5,'musicVolume':0,'muteInBackground':False,'mouseSensitivity':3.2,'invertMouse':True,
 'rawMouse':False,'lockKeys':True,'serverRefresh':'manual','fpsBar':False,'networkSpeed':'high','junk':'x'}
saved=b.update_settings(st,full);assert all(saved[k]==v for k,v in full.items() if k!='junk') and 'junk' not in saved and saved['language']=='en'
for bad in ({'masterVolume':2.5},{'gamma':'1'},{'brightness':True},{'invertMouse':'yes'},{'speakerLayout':'7.1'},{'serverRefresh':'10'},{'audioDevice':'<x>'},{'resolution':'big'},{'fpsLimit':'75'}):
 try:b.update_settings(st,bad);raise SystemExit('bad setting accepted: '+str(bad))
 except AccountError as e:assert e.status==400
# Phone profile (graphics preset, render scale, first-run flag).
m=b.update_settings(st,{'graphicsPreset':'battery','renderScale':0.6,'mobileSetup':True});assert m['graphicsPreset']=='battery' and m['renderScale']==0.6 and m['mobileSetup'] is True
for bad in [{'graphicsPreset':'ultra'},{'renderScale':0.2},{'mobileSetup':'yes'}]:
 try:b.update_settings(st,bad);raise SystemExit('bad phone setting accepted: '+str(bad))
 except AccountError:pass
# Touch HUD layout: kept when valid, refused when out of range or of the wrong shape.
tl={'v':1,'preset':'claw','c':{'fire':{'x':.8,'y':.6,'s':1.2,'o':.7,'h':False},'fireL':{'h':True}},'opts':{'look':1.2,'aim':.5,'gyro':'aim','gyroSens':1,'haptics':False}}
assert b.update_settings(st,{'touchLayout':tl})['touchLayout']==tl
for bad in [{'preset':'x','c':{}},{'preset':'two','c':{'fire':{'x':2}}},{'preset':'two','c':{'a b':{}}},{'preset':'two','c':{},'opts':{'gyro':'on'}},'x',{'preset':'two','c':{'fire':{'h':1}}}]:
 try:b.update_settings(st,{'touchLayout':bad});raise SystemExit('bad touch layout accepted: '+str(bad))
 except AccountError:pass
assert b.update_settings(st,{'ini':{'User.ini':'[Engine.PlayerInput]\nMouseSensitivity=3.2\n','ArmyOps.ini':'  '}})['ini']=={'User.ini':'[Engine.PlayerInput]\nMouseSensitivity=3.2\n'}
assert Accounts(os.path.join(d,'a.json')).user(st)['settings']['networkSpeed']=='high'
# A saved ArmyOps.ini naming D3DDrv (Direct3D 8, not in the AAO285 builds) is stored with D3D9Drv; older accounts are fixed on load
d3d8='[Engine.Engine]\nRenderDevice=D3DDrv.D3DRenderDevice\nViewportManager=WinDrv.WindowsClient\n'
assert b.update_settings(st,{'ini':{'ArmyOps.ini':d3d8}})['ini']['ArmyOps.ini']=='[Engine.Engine]\nRenderDevice=D3D9Drv.D3D9RenderDevice\nViewportManager=WinDrv.WindowsClient\n'
import json as _j;raw=_j.load(open(os.path.join(d,'a.json')));next(u for u in raw['users'].values() if u['username']=='=PL=Sarge^')['settings']['ini']={'ArmyOps.ini':d3d8};_j.dump(raw,open(os.path.join(d,'a.json'),'w'))
assert 'RenderDevice=D3D9Drv.D3D9RenderDevice' in Accounts(os.path.join(d,'a.json')).user(st)['settings']['ini']['ArmyOps.ini']
assert 'D3DDrv' not in open(os.path.join(d,'a.json')).read()  # the fix is saved
# Profile settings: country and password
pt2=b.login('=PL=Sarge^','haslo1234');assert b.set_country(pt2,'de')=='de' and b.user(pt2)['country']=='de'
try:b.set_country(pt2,'xyz');raise SystemExit('bad country accepted')
except AccountError as e:assert e.status==400
try:b.change_password(pt2,'zle-haslo','nowehaslo1');raise SystemExit('wrong current password accepted')
except AccountError as e:assert e.status==401
b.change_password(pt2,'haslo1234','nowehaslo1');assert b.login('=PL=Sarge^','nowehaslo1')
og=b.oauth_login('google','1234567890')[1];b.change_password(og,None,'googlehaslo1');assert b.login('NowyGracz','googlehaslo1')
# VIP (donor): off by default, granted for days, extends an active period, removed with 0, shown in public profile and online list
assert b.profile('NowyGracz')['vip'] is False
u1=b.set_vip('NowyGracz',30);assert b.profile('NowyGracz')['vip'] and b.profile('NowyGracz')['vipUntil']==u1
assert b.set_vip('nowygracz',1)-u1==86400 and b.set_vip('NowyGracz',0) is None and not b.profile('NowyGracz')['vip']
# Name change: once per 24 hours (429 with the time left), history kept; the admin console is not limited
rt=b.login('Kowal','haslo1234');assert b.next_rename_at(b.user(rt)) is None
b.rename(rt,'Kowal2');ra=b.next_rename_at(b.user(rt));assert ra and ra-time.time()>86000
try:b.rename(rt,'Kowal3');raise SystemExit('second rename within 24 h accepted')
except AccountError as e:assert e.status==429 and e.extra['code']=='rename_cooldown' and e.extra['nextRenameAt']==ra and 0<e.extra['retryAfter']<=86400
b.admin_rename('Kowal2','Kowal4');assert b.user(rt)['username']=='Kowal4' and [h['name'] for h in b.name_history(b.user(rt))]==['Kowal4','Kowal2','Kowal']
b.user(rt)['renamedAt']-=86401;assert b.next_rename_at(b.user(rt)) is None;b.rename(rt,'Kowal5');assert b.user(rt)['username']=='Kowal5'
print('PASS accounts: names 4-19 with clan tags, country, Google/Discord first sign-in -> profile setup -> session; registration, duplicate names, password check, sessions, settings/ini validation, friends, presence count, one-use game tickets, persistence, last seen, settings tabs, VIP status')
# Automatic resolution (4 Nov): new accounts start with the screen up to Full HD and the automatic display mode; the
# old untouched defaults (1024x768 in a window) are moved to automatic once, a chosen resolution stays.
c=Accounts(os.path.join(tempfile.mkdtemp(),'a.json'));ct=c.register('AutoRes1','haslo1234');assert c.user(ct)['settings']['resolution']=='auto' and c.user(ct)['settings']['displayMode']=='auto'
assert c.update_settings(ct,{'resolution':'auto','displayMode':'auto'})['resolution']=='auto'
try:c.update_settings(ct,{'displayMode':'big'});raise SystemExit('bad display mode accepted')
except AccountError as e:assert e.status==400
c.data['users']['autores1']['settings'].update(resolution='1024x768',displayMode='window');c.data['users']['autores1']['settings'].pop('autoRes',None);c._save()
ct2=c.register('Chosen1','haslo1234');c.update_settings(ct2,{'resolution':'1600x900','displayMode':'fullscreen'});c._save()
c2=Accounts(c.path);assert c2.find('AutoRes1')['settings']['resolution']=='auto' and c2.find('Chosen1')['settings']['resolution']=='1600x900'
print('PASS accounts: automatic resolution default, migration of untouched defaults, chosen resolution kept')
# Security audit 5 Nov 2026: session tokens stored as SHA-256 only; old clear tokens are migrated and still work; a password
# change signs out the other sessions of the account.
import tempfile as _t,os as _o,json as _j
_d=_t.mkdtemp();_a=Accounts(_o.path.join(_d,'a.json'));_t1=_a.register('Hashy','password123');_t2=_a.login('Hashy','password123')
_raw=open(_o.path.join(_d,'a.json')).read();assert _t1 not in _raw and _t2 not in _raw and _a._tk(_t1) in _a.data['sessions']
_x=_j.load(open(_o.path.join(_d,'a.json')));_x['sessions']['OLDCLEARTOKEN']={'user':'hashy','expires':int(time.time())+999};_j.dump(_x,open(_o.path.join(_d,'a.json'),'w'))
_b=Accounts(_o.path.join(_d,'a.json'));assert _b.user('OLDCLEARTOKEN')['username']=='Hashy' and 'OLDCLEARTOKEN' not in open(_o.path.join(_d,'a.json')).read()
_b.change_password(_t1,'password123','newpassword9');assert _b.user(_t1)['username']=='Hashy'
for _old in (_t2,'OLDCLEARTOKEN'):
 try:_b.user(_old);raise SystemExit('other session survived the password change')
 except AccountError:pass
print('PASS accounts: hashed session tokens, migration of clear tokens, password change signs out other sessions')
# 15 Nov 2026: the launcher's refresh rate / frame limit / Custom choices are accepted (a 400 here dropped the whole save)
import tempfile as _tf,os as _os
from accounts import Accounts as _A
_a=_A(_os.path.join(_tf.mkdtemp(),'a.json'));_a.register('Hzuser','haslo12345');_t=_a.login('Hzuser','haslo12345')
_t=_t[0] if isinstance(_t,tuple) else (_t.get('token') if isinstance(_t,dict) else _t)
for _k,_v in (('refreshRate','ini'),('refreshRate','360'),('refreshRate','90'),('refreshRate','orig'),('refreshRate','game'),('nativeFps','auto'),('nativeFps','360'),('nativeFps','ini'),('textureQuality','custom'),('iniSeen','1x9az')):
  assert _a.update_settings(_t,{_k:_v})[_k]==_v,(_k,_v)
print('PASS launcher Hz / FPS / Custom settings accepted')
assert _a.update_settings(_t,{'keyBinds':{'E':'','R':'LeanRight','UnknownC1':'SupportedFire'}})['keyBinds']['R']=='LeanRight'
try:_a.update_settings(_t,{'keyBinds':{'E':'set Engine.Foo 1'}});raise SystemExit('bad keyBinds accepted')
except Exception as e:assert getattr(e,'status',None)==400,e
print('PASS keyBinds stored, odd values refused')
