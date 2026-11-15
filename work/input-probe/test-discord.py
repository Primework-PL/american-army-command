"""Discord: layout sanity, setup dry run and apply against a fake Discord API (idempotent, forums after Community,
webhooks, permanent invite, pins), notify: no-op without config, board edit-in-place and re-post after a 404, event
embeds, 429 retry, allowed_mentions always off."""
import json,os,sys,tempfile,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import discord_layout as L
from discord_setup import Setup,DiscordAPI,plain
from discord_notify import Discord,flag

# ---- layout ----
keys=[ch['key'] for _,ch in L.channels()];assert len(keys)==len(set(keys)),'duplicate channel keys'
names=[plain(ch['name']) for _,ch in L.channels() if ch['type']!=L.VOICE];assert len(names)==len(set(names)),'duplicate channel names'
assert set(L.AUTO_ROLES)<={r['key'] for r in L.ROLES} and all(k in {r['key'] for r in L.ROLES} for _,k in L.RANK_TIERS)
assert set(L.webhooks())=={'announcements','changelog','status','ranked','anticheat','clans','bugs','staff'}
assert not any(c['name'] in ('🗺️ PROJECT','🌍 INTERNATIONAL') for c in L.LAYOUT) and 'command' in L.AUTO_ROLES and 'staff' not in L.AUTO_ROLES
assert {r['key'] for r in L.ROLES}>={'command','dev','developer','bot','vip','soldier'} and 'staff' not in {r['key'] for r in L.ROLES}
for _,ch in L.channels():
    assert ch['type']!=L.FORUM or ch.get('tags'),ch['key']
    assert (ch.get('preset') or 'open') in L.PRESETS
assert 'Hooah' in L.RULES and '{downloads}' in L.WELCOME and len(L.RULES)<=2000 and len(L.WELCOME)<=2000
assert plain('📜-rules')=='rules' and plain('Lobby')=='lobby' and plain('🇵🇱-polska')=='polska'

# ---- fake Discord REST ----
class Fake:
    """Enough of the REST API for the setup: guild, roles, channels, webhooks, invites, messages, pins."""
    def __init__(self,community=False,allow_community=True):
        self.n=100;self.guild={'id':'g1','name':'AAO285.gg','features':['COMMUNITY'] if community else []};self.allow=allow_community
        self.roles=[{'id':'g1','name':'@everyone','color':0,'hoist':False,'mentionable':False,'permissions':'0'}];self.threads=[]
        self.channels=[];self.webhooks=[];self.invites=[];self.messages={};self.pins=[];self.calls=0
    def nid(self):self.n+=1;return str(self.n)
    def __call__(self,method,path,body=None,ok=None):
        self.calls+=1;p=path.split('?')[0].strip('/').split('/')
        if p[:2]==['guilds','g1']:
            if len(p)==2:
                if method=='GET':return self.guild
                if 'features' in (body or {}) and 'COMMUNITY' in body['features'] and not self.allow:raise RuntimeError('PATCH -> 403: missing access')
                self.guild.update({k:v for k,v in body.items()});return self.guild
            if p[2]=='roles':
                if method=='GET':return self.roles
                if method=='PATCH' and len(p)==3:   # role positions
                    for x in body:next(r for r in self.roles if r['id']==x['id'])['position']=x['position']
                    return self.roles
                if method=='PATCH':
                    r=next(x for x in self.roles if x['id']==p[3]);r.update(body);return r
                if method=='DELETE':self.roles=[x for x in self.roles if x['id']!=p[3]];return None
                r={'id':self.nid(),'position':len(self.roles),**body};self.roles.append(r);return r
            if p[2]=='channels':
                if method=='GET':return self.channels
                assert body['type'] in (0,2,4,5,15)
                if body['type'] in (5,15):assert 'COMMUNITY' in self.guild['features'],'forum / news without community'
                c={'id':self.nid(),**body};self.channels.append(c);return c
            if p[2]=='invites':return self.invites
            if p[2]=='members':return []
            if p[2]=='threads':return {'threads':[{'id':t['id'],'parent_id':t['parent'],'name':t['name']} for t in self.threads]}
        if p[0]=='channels' and method=='DELETE':
            self.channels=[c for c in self.channels if c['id']!=p[1]];return None
        if p[0]=='channels':
            th=next((t for t in self.threads if t['id']==p[1]),None)
            if th is not None:
                if method=='PATCH':th.update(body or {});return th
                return th
            c=next(x for x in self.channels if x['id']==p[1])
            if len(p)==2:
                if method=='GET':return c
                if body.get('type') in (5,15):assert 'COMMUNITY' in self.guild['features']
                c.update(body);return c
            if p[2]=='webhooks':
                if method=='GET':return [w for w in self.webhooks if w['channel_id']==c['id']]
                w={'id':self.nid(),'token':'tok'+self.nid(),'name':body['name'],'channel_id':c['id']};self.webhooks.append(w);return w
            if p[2]=='invites':i={'code':'HOOAH'+self.nid(),'max_age':body['max_age'],'temporary':False,'channel':{'id':c['id']}};self.invites.append(i);return i
            if p[2]=='messages':
                if method=='GET':return self.messages.get(c['id'],[])
                m={'id':self.nid(),**body};self.messages.setdefault(c['id'],[]).append(m);return m
            if p[2]=='pins':self.pins.append(p[3]);return None
            if p[2]=='threads':t={'id':self.nid(),'parent':c['id'],'name':body['name'],'message':body['message']};self.threads.append(t);return t
        raise AssertionError('unexpected '+method+' '+path)

d=tempfile.mkdtemp();out=os.path.join(d,'discord.json');quiet=lambda *a,**k:None
# dry run touches nothing
f=Fake();Setup(f,'g1',apply=False,log=quiet).run(None);assert not f.channels and len(f.roles)==1 and not os.path.exists(out)
# apply: everything built, forums after Community got enabled in the same run
f=Fake();res=Setup(f,'g1',apply=True,log=quiet).run(out)
assert res['community'] and 'COMMUNITY' in f.guild['features'] and f.guild['rules_channel_id']==res['channels']['rules']
types={plain(c['name']):c['type'] for c in f.channels if c['type']!=L.CATEGORY}
assert types['support']==L.FORUM and types['announcements']==L.ANNOUNCEMENT and types['general']==L.TEXT and types['lobby']==L.VOICE
assert len([c for c in f.channels if c['type']==L.CATEGORY])==len(L.LAYOUT)
assert set(res['webhooks'])==set(L.webhooks()) and all(w['token'] for w in res['webhooks'].values())
assert res['invite'].startswith('https://discord.gg/HOOAH') and f.invites[0]['max_age']==0
assert len(f.pins)>=2 and f'<#{res["channels"]["downloads"]}>' in f.messages[res['channels']['welcome']][0]['content'] and f.messages.get(res['channels']['status']),'every text channel gets its info post'
assert any(th['parent']==res['channels']['tickets'] for th in f.threads),'forum channels get a Read me first thread'
assert all(m['allowed_mentions']=={'parse':[]} for ms in f.messages.values() for m in ms)
assert (os.name=='nt' or oct(os.stat(out).st_mode)[-3:]=='600') and json.load(open(out))['guildId']=='g1'   # Windows has no Unix modes
staff_cat=next(c for c in f.channels if c['type']==L.CATEGORY and 'STAFF' in c['name'])
assert any(o['id']=='g1' and int(o['deny'])&L.P['VIEW_CHANNEL'] for o in staff_cat['permission_overwrites']),'staff category hidden from everyone'
sup=next(c for c in f.channels if plain(c['name'])=='support' and c['type']==L.FORUM);assert {t['name'] for t in sup['available_tags']}>={'Windows','macOS','Solved'}
# second run: nothing new, webhooks and invite kept, no second pin; board ids and the bot token in the file survive
cfg=json.load(open(out));cfg['board']={'status':{'servers':'m1'}};cfg['bot']={'token':'secret'};json.dump(cfg,open(out,'w'))
n_ch,n_wh,n_inv,n_msg=len(f.channels),len(f.webhooks),len(f.invites),sum(map(len,f.messages.values()))
res2=Setup(f,'g1',apply=True,log=quiet).run(out)
assert (len(f.channels),len(f.webhooks),len(f.invites),sum(map(len,f.messages.values())))==(n_ch,n_wh,n_inv,n_msg) and res2['invite']==res['invite']
assert json.load(open(out))['board']=={'status':{'servers':'m1'}} and json.load(open(out))['bot']=={'token':'secret'}
# a role from the first build (old name) is renamed, not duplicated
old=next(r for r in f.roles if r['name']=='💎 VIP');old['name']='VIP';Setup(f,'g1',apply=True,log=quiet).run(out);assert old['name']=='💎 VIP' and sum(1 for r in f.roles if 'VIP' in r['name'])==1
f.roles.append({'id':'oldstaff','name':'🛡️ Staff','color':0,'hoist':False,'mentionable':False,'permissions':'0','position':1});f.channels.append({'id':'oldroles','name':'🎖️│roles','type':0,'parent_id':None,'position':9})
Setup(f,'g1',apply=True,log=quiet).run(out);assert not any(r['name']=='🛡️ Staff' for r in f.roles) and not any(c['name']=='🎖️│roles' for c in f.channels),'old role and empty old channel removed'
# renamed emoji: still the same channel
sup['name']='🛟-support';Setup(f,'g1',apply=True,log=quiet).run(out);assert len(f.channels)==n_ch and sup['name']=='🆘│support'
# community refused: forums become text channels, run still completes
f2=Fake(allow_community=False);r2=Setup(f2,'g1',apply=True,log=quiet).run(os.path.join(d,'d2.json'))
assert not r2['community'] and {plain(c['name']):c['type'] for c in f2.channels if c['type']!=L.CATEGORY}['support']==L.TEXT and set(r2['webhooks'])==set(L.webhooks())
# the API client: 429 then success
import io
class Resp:
    def __init__(self,status,body):self.status=status;self.b=json.dumps(body).encode()
    def read(self):return self.b
    def __enter__(self):return self
    def __exit__(self,*a):return False
seq=[(429,{'retry_after':0.01}),(200,{'id':'g1','name':'x'})]
api=DiscordAPI('t',log=quiet,opener=lambda req:Resp(*seq.pop(0)));assert api('GET','/guilds/g1')['id']=='g1' and api.calls==2

# ---- notify ----
sent=[]
def transport(method,url,body):
    sent.append((method,url,body))
    if url.endswith('/messages/gone'):return 404,{'message':'Unknown Message'}
    if body and body.get('content')=='429 once' and not any(x[2] is body for x in sent[:-1]):return 429,{'retry_after':0.01}
    return 200,{'id':'m'+str(len(sent))}
cfgp=os.path.join(d,'notify.json')
CLOCK=[1_000_000]
D=Discord(cfgp,transport=transport,log=quiet,worker=False,clock=lambda:CLOCK[0]);CLOCK[0]+=200  # past the start-up grace
assert not D.configured() and D.post('staff','x') is False and D.server_board([{'name':'a'}]) is False and D.start_board(lambda:[],every=3600) is not None
json.dump({'webhooks':{'status':{'id':'1','token':'a'},'staff':{'id':'2','token':'b'},'ranked':{'id':'3','token':'c'},'anticheat':{'id':'4','token':'d'},'clans':{'id':'5','token':'e'},'announcements':{'id':'6','token':'f'},'changelog':{'id':'7','token':'g'}},'board':{},'channels':{'tickets':'forum1'},'bot':{'token':'bt'}},open(cfgp,'w'))
D.reload();assert D.configured() and D.configured('status') and not D.configured('bugs')
auth=[]
def auth_transport(method,url,body,headers):
    auth.append((method,url,body,headers))
    if method=='GET':return 200,{'available_tags':[{'name':'Bug','id':'t1'},{'name':'Open','id':'t2'},{'name':'Player report','id':'t3'}]}
    return 201,{'id':'th1'}
D.auth_transport=auth_transport
# the board: first post, then edits, unchanged board not re-sent, new message after a 404
srv=[{'name':'AAO285.gg | Official #1','map':'Bridge','players':2,'maxPlayers':24,'country':'pl','playerNames':['Sarge','Rook'],'class':'official','nativeAddress':'play.aao285.gg:1716'},
     {'name':'Softgaming','map':'Pipeline','players':0,'maxPlayers':20,'country':'us','class':'authorized','classLabel':'Authorized','password':True}]
assert D.server_board(srv,online=5);D.flush();board=[x for x in sent if x[2].get('embeds')][-1];assert board[0]=='POST' and board[1].startswith('https://discord.com/api/v10/webhooks/1/a')
e=board[2]['embeds'][0];assert '🇵🇱' in e['description'] and 'Sarge, Rook' in e['description'] and '🔒' in e['description'] and '(Authorized)' in e['description'] and e['fields'][0]['value']=='2' and '⚪' not in e['description']
assert board[2]['allowed_mentions']=={'parse':[]} and json.load(open(cfgp))['board']['status']['servers']==('m'+str(sent.index(board)+1))
assert D.server_board(srv,online=5) is False,'unchanged board is not re-sent'
srv[0]['players']=3;srv[0]['playerNames'].append('Doc');assert D.server_board(srv,online=5);D.flush();assert any(x[0]=='PATCH' and x[1].endswith('/messages/m1') for x in sent)
D.cfg['board']['status']['servers']='gone';n=len(sent);srv.pop();assert D.server_board(srv,online=5);D.flush()
assert [x[0] for x in sent[n:] if x[2].get('embeds')]==['PATCH','POST'] and not any('went offline' in (x[2].get('content') or '') for x in sent[n:]) and json.load(open(cfgp))['board']['status']['servers']!='gone'
# events
m={'id':'7','status':'finished','mode':'1v1','map':'Bridge','region':'pl','season':3,'teams':[['u1'],['u2']],'result':{'score':[4,2],'winner':0,'stats':{'u1':{'kills':9,'deaths':4},'u2':{'kills':4,'deaths':9}},'reason':'finished'},'elo':{'u1':14,'u2':-14}}
assert D.match_result(m,lambda u:{'u1':'Sarge','u2':'Rook'}[u]);D.flush();e=sent[-1][2]['embeds'][0]
assert '4 : 2' in e['title'] and 'Team A wins' in e['description'] and 'Sarge 9/4 (+14)' in e['fields'][0]['value'] and 'Rook 4/9 (-14)' in e['fields'][1]['value']
assert D.match_result({'status':'cancelled'},str) is False
assert D.pac_ban('Cheater','Aimbot (signature 12)');D.flush();assert 'permanently' in sent[-1][2]['embeds'][0]['description'] and sent[-1][1].startswith('https://discord.com/api/v10/webhooks/4/d')
assert D.clan_created({'tag':'HQ','name':'Headquarters','country':'pl','open':True,'discord':'https://discord.gg/x'},'Sarge');D.flush();assert '[HQ] Headquarters' in sent[-1][2]['embeds'][0]['title']
assert D.player_report({'id':3,'category':'cheating','kind':'wallhack','target':'Rook','reporter':'Sarge','details':'sees through walls','evidence':{'source':'lobby'}});D.flush()
assert 'wallhack' in sent[-1][2]['embeds'][0]['title'] and sent[-1][2]['embeds'][0]['fields'][1]['value']=='attached'
assert D.bug_report({'id':12,'category':'crash','title':'Black screen on Bridge','description':'after Join','diagnostics':{'platform':'macOS'}},'Sarge');D.flush();assert 'Bug #12' in sent[-1][2]['embeds'][0]['title']
last=auth[-1];assert auth[0][0]=='GET' and last[0]=='POST' and last[1].endswith('/channels/forum1/threads') and last[2]['applied_tags']==['t1','t2'] and last[3]['Authorization']=='Bot bt' and last[2]['name'].startswith('Bug #12'),auth
assert json.load(open(cfgp))['forumTags']['forum1']['Open']=='t2','tag ids cached'
n_auth=len(auth);assert D.player_report({'id':4,'category':'cheating','target':'Rook','reporter':'Sarge','details':'x'});D.flush();assert len(auth)==n_auth+1 and auth[-1][2]['applied_tags']==['t3','t2']
pings=lambda:len([x for x in sent if '🎮' in (x[2].get('content') or '')]);p0=pings()
CLOCK[0]+=10;srv2=[{'name':'AAO285.gg | Public','map':'Bridge','players':1,'maxPlayers':24,'country':'pl','playerNames':['A']}]
D.server_board(srv2,online=1,force=True);D.flush();assert pings()==p0,'1 player: no ping'
srv2[0]['players']=2;srv2[0]['playerNames']=['A','B'];D.server_board(srv2,online=2,force=True);D.flush();ping=[x for x in sent if '🎮' in (x[2].get('content') or '')];assert pings()==p0+1 and '2 players' in ping[-1][2]['content'] and 'Bridge' in ping[-1][2]['content'],ping
srv2[0]['players']=3;srv2[0]['playerNames'].append('C');CLOCK[0]+=60;D.server_board(srv2,online=3,force=True);D.flush();assert pings()==p0+1,'no ping for +1 within the cooldown'
srv2[0]['players']=6;CLOCK[0]+=400;D.server_board(srv2,online=6,force=True);D.flush();assert pings()==p0+2,'a jump of 4 after 5 min pings again'
CLOCK[0]+=2000;D.server_board(srv2,online=6,force=True);D.flush();assert pings()==p0+3,'after the cooldown it pings again'
lp=os.path.join(d,'latest.json');json.dump({'version':'0.3.4','winVersion':'0.3.4','macVersion':'0.3.5','linuxVersion':'0.3.6','notes':'first','xp':{'version':'0.2.0'}},open(lp,'w'))
assert D.watch_changelog(lp) is False and json.load(open(cfgp))['changelog']['seen'].startswith('0.3.4|0.3.5')
json.dump({'version':'0.3.7','winVersion':'0.3.7','macVersion':'0.3.5','linuxVersion':'0.3.6','notes':'AAO285 0.3.7: fixes','xp':{'version':'0.2.0'}},open(lp,'w'))
assert D.watch_changelog(lp);D.flush();e=sent[-1][2]['embeds'][0];assert e['title']=='🧾 AAO285 0.3.7' and 'fixes' in e['description'] and sent[-1][1].startswith('https://discord.com/api/v10/webhooks/7/g') and any(f['name']=='Classic (XP-8)' for f in e['fields'])
assert D.watch_changelog(lp) is False
assert D.ban_notice('Toxic',72,'Team killing',by='zibi');D.flush();assert 'for 3 days' in sent[-1][2]['embeds'][0]['description'] and sent[-1][1].startswith('https://discord.com/api/v10/webhooks/4/d')
assert D.map_image('Bridge')=='https://aao285.gg/assets/maps/bridge.jpg' and D.map_image('[ESL] Mountain Pass')=='https://aao285.gg/assets/maps/mountain-pass.jpg'
assert D.account_event('review.pending',{'username':'Newbie','country':'de','email':'n@example.com','emailVerified':1},{});D.flush();assert 'Newbie' in sent[-1][2]['embeds'][0]['title']
assert D.account_event('name.changed',{'username':'x'},{}) is False
assert D.announce('Bridge night Friday 20:00 CET',by='zibi');D.flush();assert sent[-1][2]['embeds'][0]['footer']['text']=='AAO285 staff · zibi'
assert D.maintenance('Game servers restart.',at=1700000000);D.flush();assert '<t:1700000000:R>' in sent[-1][2]['embeds'][0]['description']
# 429 once: retried, counted once as sent; failure counted
before=D.sent;D.post('staff','429 once');D.flush();assert D.sent==before+1
D.cfg['webhooks']['dead']={'id':'9','token':'z'};transport_calls=len(sent)
def bad(method,url,body):return 400,{'message':'Invalid Form Body'}
D.transport=bad;D.post('dead','x');D.flush();assert D.failed==1 and D.last_error.startswith('400') and D.status()['failed']==1
# long content is cut, never rejected by our side
D.transport=transport;D.post('staff','x'*5000);D.flush();assert len(sent[-1][2]['content'])==2000
assert flag('pl')=='🇵🇱' and flag('br')=='🇧🇷' and flag(None)=='🏳️'
print('PASS discord: layout, setup dry run / apply / idempotent / community fallback, 429 retry, board edit + 404 re-post, events, no-op without config')
