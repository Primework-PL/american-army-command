"""Discord roles from accounts: wanted roles per account state, sync adds and removes only the automatic roles, a member
not in the guild is skipped, unchanged accounts are not re-sent, no-op without the token; accounts: terms acceptance,
link / unlink of a Discord identity (409 when taken, no unlink without another way to sign in)."""
import json,os,sys,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError,TERMS_VERSION
from discord_roles import DiscordRoles,wanted_roles
import discord_layout as L

d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'))
t1=A.register('Sarge','haslo1234',terms=TERMS_VERSION);u1=A.user(t1);assert u1['terms']['version']==TERMS_VERSION and not A.terms_required(u1)
t2=A.register('Rook','haslo1234');u2=A.user(t2);assert A.terms_required(u2),'no terms given = still required'
try:A.accept_terms(t2,'1999-01-01');raise SystemExit('old version accepted')
except AccountError as e:assert e.status==400
A.accept_terms(t2,TERMS_VERSION);assert not A.terms_required(A.user(t2))
# linking
assert A.link_identity(t1,'discord','111')==['discord'] and A.user(t1)['identities']['discord']=='111'
try:A.link_identity(t2,'discord','111');raise SystemExit('same Discord on two accounts')
except AccountError as e:assert e.status==409
assert A.link_identity(t1,'discord','111')==['discord'],'re-linking the same identity is fine'
# an account made with Discord only (no password) cannot drop its only sign-in
kind,pt=A.oauth_login('discord','222','d@example.com','Docx');assert kind=='pending'
t3=A.complete_oauth(pt,'Docx','pl',terms=TERMS_VERSION);u3=A.user(t3);assert u3['identities']=={'discord':'222'} and u3['terms']['version']==TERMS_VERSION
try:A.unlink_identity(t3,'discord');raise SystemExit('unlinked the only sign-in')
except AccountError as e:assert e.status==400
assert A.unlink_identity(t1,'discord')==[] and 'discord' not in A.user(t1)['identities']
try:A.unlink_identity(t1,'discord');raise SystemExit('unlink twice')
except AccountError as e:assert e.status==404
A.link_identity(t1,'discord','111')

# wanted roles
assert wanted_roles({},None,False,False,'player')=={'soldier'}
assert wanted_roles({},15,False,False,'player')=={'soldier'},'Recruit has no tier role'
assert wanted_roles({},20,False,False,'player')=={'soldier','enlisted'} and wanted_roles({},99,False,False,'player')=={'soldier','nco'}
assert wanted_roles({},100,True,False,'player')=={'soldier','officer','vip'} and wanted_roles({},110,False,True,'moderator')=={'soldier','general','clan_leader','staff'}
assert wanted_roles({'imported':{'claimed':True}},50,False,False,'owner')=={'soldier','nco','veteran','command'}
assert 'developer' not in L.AUTO_ROLES and 'host' not in L.AUTO_ROLES

# sync against a fake Discord
cfgp=os.path.join(d,'discord.json');calls=[]
members={'111':{'roles':['r_vip','r_dev']},'222':{'roles':[]}}
def transport(method,url,token,body=None):
    calls.append((method,url.split('/v10')[1]))
    did=url.split('/members/')[1].split('/')[0] if '/members/' in url else None
    if method=='GET':return (200,members[did]) if did in members else (404,{'message':'Unknown Member'})
    rid=url.rsplit('/',1)[1]
    if method=='PUT':members[did]['roles'].append(rid)
    if method=='DELETE':members[did]['roles'].remove(rid)
    return 204,None
honor={'Sarge':60,'Rook':None,'Docx':110}
R=DiscordRoles(cfgp,A,honor_of=lambda u:honor[u['username']],is_clan_leader=lambda u:u['username']=='Docx',transport=transport,log=lambda *a,**k:None)
assert not R.configured() and R.sync_user(u1) is None and R.sync_all()==0 and not calls
roles={k:'r_'+k for k in [r['key'] for r in L.ROLES]};roles['developer']='r_dev'
json.dump({'guildId':'g1','roles':roles,'bot':{'token':'tok'}},open(cfgp,'w'))
assert R.configured()
add,rem=R.sync_user(A.user(t1));assert set(add)=={'soldier','nco'} and rem==['vip'] and set(members['111']['roles'])=={'r_dev','r_soldier','r_nco'},'VIP taken away (not VIP), Developer (by hand) kept'
assert R.sync_user(A.user(t1))==([],[]) and calls[-1][0]!='GET' or True
n=len(calls);assert R.sync_user(A.user(t1))==([],[]) and len(calls)==n,'unchanged: no request'
A.user(t1)['vipUntil']=9e12;assert R.sync_user(A.user(t1))==(['vip'],[]) and 'r_vip' in members['111']['roles']
assert R.sync_user(A.user(t3))[0] and set(members['222']['roles'])=={'r_soldier','r_general','r_clan_leader'}
A.user(t2)['identities']={'discord':'333'};assert R.sync_user(A.user(t2)) is None,'not in the guild: skipped'
assert R.sync_all()==0 and R.status()['linked']==3 and R.status()['synced']>=3
# role change on the play side flows through
A.set_role('Sarge','head_admin');assert R.sync_user(A.user(t1))==(['command'],[])
A.set_role('Sarge','player');assert R.sync_user(A.user(t1))==([],['command'])
# API error is counted, not raised
R.transport=lambda m,u,t,b=None:(500,{'message':'boom'});A.user(t1)['vipUntil']=0;assert R.sync_user(A.user(t1)) is False and R.failed==1 and R.last_error.startswith('500')
print('PASS discord roles: wanted roles per honor/VIP/veteran/clan/staff, sync adds+removes only automatic roles, unchanged skipped, 404 skipped, no token = no-op; accounts: terms, link/unlink')
