"""Clans (clans.py) and the clan tracker (clan_tracker.py): create with tag/name rules, one clan per player, invites,
requests and open joining, roles, kick, transfer, leave, disband, staff rename/disband, limits, deleted accounts,
persistence 0600, migration of the old stats-store clans, tracker sums/sort/search/pages and the clan profile."""
import os,sys,tempfile,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats,_day
import clans as clans_mod
from clans import Clans,ClanError
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'));st=Stats(os.path.join(d,'s.json'),a)
for n in ('Sarge','Rook','Medic','Sniper','Loner','Spammer','Blocker'):a.register(n,'haslo1234',country='pl')
U=lambda n:a.find(n)
cp=os.path.join(d,'clans.json');C=Clans(cp,a);st.attach_clans(C)
def err(f,status):
 try:f();raise SystemExit('expected %d'%status)
 except ClanError as e:assert e.status==status,(e.status,str(e))

# create: tag 2-6, unique without case, reserved tags and names, name rules, one clan per player
for tag,name in (('A','Alpha'),('TOOLONG','Alpha'),('a b','Alpha'),('ADMIN','Alpha'),('==','Alpha'),('AB','x'),('AB','<script>'),('AB','Staff')):err(lambda:C.create(U('Sarge'),tag,name),400)
b=C.create(U('Sarge'),'=PL=','  Polish   Army ','We  play\x07\n\n\n\nevery night',now=1000)
assert b=={'tag':'=PL=','name':'Polish Army','role':'leader'} and C.get('=pl=')['description']=='We  play\n\nevery night'
err(lambda:C.create(U('Sarge'),'XY','Other'),409)                      # already in a clan
err(lambda:C.create(U('Rook'),'=pl=','Other'),409);err(lambda:C.create(U('Rook'),'XY','polish army'),409)
err(lambda:C.create(U('Rook'),'XY','Other','x'*501),400)

# invites: officers+ only, not to members of a clan, blocked, duplicate; accept / decline
err(lambda:C.invite(U('Rook'),'Medic'),400)                            # Rook has no clan
C.invite(U('Sarge'),'Rook',now=1001);err(lambda:C.invite(U('Sarge'),'Rook',now=1002),409);err(lambda:C.invite(U('Sarge'),'Sarge'),400);err(lambda:C.invite(U('Sarge'),'Nobody'),404)
a.set_block(a.login('Blocker','haslo1234'),'Sarge',True);err(lambda:C.invite(U('Sarge'),'Blocker'),403)
m=C.mine(U('Rook'),now=1003);assert m['invites'][0]['tag']=='=PL=' and m['invites'][0]['by']=='Sarge' and m['clan'] is None
assert C.viewer(U('Rook'),'=PL=')=={'role':None,'inClan':False,'invited':True,'requested':False}
C.accept(U('Rook'),'=pl=',now=1004);assert C.brief(U('Rook')['id'])['role']=='member' and C.mine(U('Rook'))['invites']==[]
err(lambda:C.invite(U('Rook'),'Medic'),403)                            # members cannot invite
C.invite(U('Sarge'),'Medic',now=1005);C.decline(U('Medic'),'=PL=');err(lambda:C.accept(U('Medic'),'=PL='),404);err(lambda:C.decline(U('Medic'),'=PL='),404)

# requests: closed clan asks, officer approves/rejects; open clan joins at once; invited player who requests joins
assert C.request(U('Medic'),'=PL=',now=1006)=={'requested':True};err(lambda:C.request(U('Medic'),'=PL=',now=1007),409)
assert C.mine(U('Sarge'))['pending']['requests'][0]['name']=='Medic' and C.mine(U('Rook'))['pending'] is None
err(lambda:C.answer(U('Rook'),'Medic',True),403);C.answer(U('Sarge'),'Medic',True,now=1008);assert C.brief(U('Medic')['id'])['tag']=='=PL='
C.create(U('Loner'),'LONE','Lone Wolves',open_join=True,now=1010)
assert C.request(U('Sniper'),'lone',now=1011)['joined'] and C.brief(U('Sniper')['id'])['tag']=='LONE'
err(lambda:C.request(U('Sniper'),'=PL='),409)                          # one clan per player
C.request(U('Spammer'),'=PL=',now=1012);C.answer(U('Sarge'),'Spammer',False);assert not C.get('=PL=')['requests']
C.request(U('Spammer'),'=PL=',now=1013);C.cancel_request(U('Spammer'),'=PL=');err(lambda:C.cancel_request(U('Spammer'),'=PL='),404)
C.request(U('Spammer'),'=PL=',now=1014);C.invite(U('Sarge'),'Spammer',now=1015)   # invite answers the open request
assert C.brief(U('Spammer')['id'])['tag']=='=PL='

# roles: leader promotes/demotes, officers invite and kick members but not officers; transfer; leave rules
err(lambda:C.set_role(U('Rook'),'Medic','officer'),403);err(lambda:C.set_role(U('Sarge'),'Medic','leader'),400)
C.set_role(U('Sarge'),'Rook','officer',now=1020);C.set_role(U('Sarge'),'Medic','officer');C.set_role(U('Sarge'),'Medic','member')
err(lambda:C.kick(U('Medic'),'Spammer'),403);C.kick(U('Rook'),'Spammer',now=1021);assert C.brief(U('Spammer')['id']) is None
C.set_role(U('Sarge'),'Medic','officer');err(lambda:C.kick(U('Rook'),'Medic'),403);err(lambda:C.kick(U('Rook'),'Sarge'),403);C.set_role(U('Sarge'),'Medic','member')
err(lambda:C.leave(U('Sarge')),409);C.transfer(U('Sarge'),'Rook',now=1022)
assert C.get('=PL=')['leader']==U('Rook')['id'] and C.brief(U('Sarge')['id'])['role']=='officer'
err(lambda:C.settings(U('Sarge'),{'open':True}),403);C.settings(U('Rook'),{'description':'New','open':True,'discord':'https://discord.gg/abc123'})
err(lambda:C.settings(U('Rook'),{'discord':'https://evil.example/x'}),400)
C.leave(U('Medic'),now=1023);assert C.brief(U('Medic')['id']) is None

# limits
lim=Clans(None,a);lim.create(U('Medic'),'LIM','Limit Test',now=6000);lim.create(U('Spammer'),'LIM2','Limit Two',now=6000)
err(lambda:lim.create(U('Spammer'),'LIM3','Limit Three',now=6001),409)
for i in range(clans_mod.LIMITS['invite'][0]):lim.hits.setdefault((U('Medic')['id'],'invite'),[]).append(6000)
err(lambda:lim.invite(U('Medic'),'Sniper',now=6001),429);assert lim.invite(U('Medic'),'Sniper',now=6000+3601)['invited']

# persistence (0600), staff rename and disband, disband by leader needs the tag typed
D=Clans(cp,a);assert D.get('=PL=')['open'] and (os.name=='nt' or oct(os.stat(cp).st_mode&0o777)=='0o600')
r=C.staff_rename('lone','Lone Rangers','LR');assert r['tag']=='LR' and C.get('LR')['name']=='Lone Rangers' and C.get('LONE') is None and C.brief(U('Sniper')['id'])['tag']=='LR'
err(lambda:C.staff_rename('LR',new_tag='=pl='),409);err(lambda:C.disband(U('Loner'),'nope'),400);C.disband(U('Loner'),'lr');assert C.get('LR') is None and C.brief(U('Sniper')['id']) is None

# deleted accounts leave; a leaderless clan gets the next officer
C.invite(U('Rook'),'Loner',now=1030);C.accept(U('Loner'),'=PL=',now=1031);a.delete_user('Rook')
v=st._clan_map()['=PL='];assert C.get('=PL=')['leader']==U('Sarge')['id'] and len(v['members'])==2 and v['roles'][U('Sarge')['id']]=='leader'

# tracker and profile: sums of the members' tracked stats, average honor, positions, sort, search, pages
now=time.time();today=_day(now)
st.data['players'][U('Sarge')['id']]={'totals':{'score':9000,'kills':300,'deaths':100,'leader':0,'roe':0,'seconds':36000,'rounds':20},'days':{today:{'score':9000,'kills':300,'deaths':100,'seconds':36000,'rounds':20}},
 'maps':{'Bridge':{'score':9000,'kills':300,'deaths':100,'seconds':36000,'rounds':20}},'matches':[{'at':int(now)-60,'server':'#1','map':'Bridge','score':50,'kills':3,'deaths':1,'seconds':900}],'lastTracked':{'at':int(now)-60}}
st.data['players'][U('Loner')['id']]={'totals':{'score':1000,'kills':100,'deaths':200,'leader':0,'roe':0,'seconds':3600,'rounds':2}}
C.create(U('Medic'),'MED','Medics',now=1040)
t=st.clan_tracker.tracker(now=now);assert [r['tag'] for r in t['rows']]==['=PL=','MED'] and t['rows'][0]['kills']==400 and t['rows'][0]['deaths']==300 and t['rows'][0]['kd']==1.33
assert t['rows'][0]['members']==2 and t['rows'][0]['position']==1 and t['rows'][0]['activity']==10.0 and t['rows'][1]['position']==2 and t['count']==2
assert [r['tag'] for r in st.clan_tracker.tracker(sort='members',order='asc',now=now)['rows']]==['MED','=PL='] and [r['tag'] for r in st.clan_tracker.tracker(q='medic',now=now)['rows']]==['MED']
pg=st.clan_tracker.tracker(page=2,per=1,now=now);assert pg['pages']==2 and pg['rows'][0]['tag']=='MED' and pg['rows'][0]['position']==2
assert st.ranking('clans',now=now)['rows'][0]['tag']=='=PL='
s,body=st.handle('/api/stats/clans','sort=kd&order=desc');assert s==200 and body['rows'][0]['tag']=='=PL='
p=st.clan('=pl=',now);assert p['leader']=='Sarge' and p['members'][0]['role']=='leader' and p['totals']['score']==10000 and p['description']=='New' and p['open']
assert p['maps'][0]['map']=='Bridge' and p['matches'][0]['player']=='Sarge' and any(e['kind']=='transfer' for e in p['events']) and p['position']==1
assert st.player('Sarge')['clan']=={'tag':'=PL=','name':'Polish Army','role':'leader','country':'pl'} and st.ranking(now=now)['rows'][0]['clan']=='=PL='

# clan avatar and banner: leader only, PNG / JPEG / WebP data URLs within the size limits, null removes, staff can clear both
PIC='data:image/png;base64,'+'A'*64
err(lambda:C.set_image(U('Loner'),'logo',PIC),403);err(lambda:C.set_image(U('Sarge'),'logo','data:text/html;base64,AAAA'),400);err(lambda:C.set_image(U('Sarge'),'icon',PIC),400)
err(lambda:C.set_image(U('Sarge'),'logo','data:image/png;base64,'+'A'*(200*1024*4//3+65)),400)
C.set_image(U('Sarge'),'logo',PIC);C.set_image(U('Sarge'),'banner','data:image/jpeg;base64,'+'B'*(400*1024))
p=st.clan('=pl=',now);assert p['logo']==PIC and p['banner'].startswith('data:image/jpeg') and st.clan_tracker.tracker(now=now)['rows'][0]['logo']==PIC and st.clan_tracker.tracker(now=now)['rows'][1]['logo'] is None
assert st.player('Sarge')['clan']['logo']==PIC and 'logo' not in st.player('Medic')['clan']   # the jacket's clan card; the banner stays on the profile
C.set_image(U('Sarge'),'banner',None);assert st.clan('=pl=',now)['banner'] is None and Clans(cp,a).get('=PL=')['logo']==PIC
assert C.staff_clear_images('=pl=')['removed']==['logo'] and st.clan('=pl=',now)['logo'] is None

# the leader changes the tag: same rules, unique, once per 24 hours; invites and the members' clan follow; the event names the new tag
C.invite(U('Sarge'),'Sniper',now=7000)
err(lambda:C.set_tag(U('Loner'),'PL2'),403);err(lambda:C.set_tag(U('Sarge'),'med',now=8000),409);err(lambda:C.set_tag(U('Sarge'),'ADMIN',now=8000),400)
assert C.set_tag(U('Sarge'),'=PL=',now=8000)['tag']=='=PL=' and 'tagChanged' not in C.get('=PL=')   # the same tag is no change
assert C.set_tag(U('Sarge'),'PL*',now=8000)['tag']=='PL*' and C.get('=PL=') is None and C.brief(U('Loner')['id'])['tag']=='PL*' and C.mine(U('Sniper'),now=8000)['invites'][0]['tag']=='PL*'
err(lambda:C.set_tag(U('Sarge'),'PL2',now=8000+3600),429);assert C.set_tag(U('Sarge'),'pl*',now=8000+86400)['tag']=='pl*'
ev=st.clan('PL*',now)['events'][0];assert ev['kind']=='tag' and ev['who']=='Sarge' and ev['target']=='pl*'

# migration of clans from the older stats store
a2=Accounts(os.path.join(d,'a2.json'));a2.register('Old1','haslo1234');a2.register('Old2','haslo1234');i1,i2=a2.find('Old1')['id'],a2.find('Old2')['id']
st2=Stats(os.path.join(d,'s2.json'),a2);st2.data['clans']['OLD']={'tag':'OLD','name':'Old Guard','country':'pl','created':5,'leader':i1,'members':{i1:5,i2:6}}
st2.attach_clans(Clans(os.path.join(d,'c2.json'),a2));assert st2.clans.brief(i1)['role']=='leader' and st2.clans.brief(i2)['role']=='member' and st2.clan('old')['leader']=='Old1'
print('PASS clans: tag/name rules, one clan per player, invites, requests, open join, roles, kick, transfer, leave, disband, staff rename/disband, limits, deleted accounts, 0600, migration; tracker sums, positions, sort, search, pages; clan profile; clan avatar and banner; tag change by the leader')
