"""Local-only development server with isolation required by worker waits, plus the launcher account API."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from http.cookies import SimpleCookie
from pathlib import Path
import argparse,json,os,re,time
from accounts import Accounts,AccountError,TERMS_VERSION
from settings_policy import check_files as check_settings_files,summary as settings_summary
from pac import Pac,PacError,CODES
from oauth import OAuth,OAuthError
from udp_relay import Relay
from chat import Chat,ChatError
from reports import Reports,ReportError
from stats_api import Stats
from tracker import Tracker,TrackerError,is_bot_map
from admin import AdminConsole,AdminError
from staff import Staff,StaffError
from dm import DirectMessages
from gif import Gifs,GifError
from clans import Clans,ClanError
from bugs import Bugs,BugError,STATUSES as BUG_STATUSES
from suggestions import Suggestions,SuggestionError
from voice import Voice,VoiceError,Talking,Mutes,SHARED_KINDS
from mail import Mail,MailError
from mail_flows import Flows
from comments import Comments,CommentError
import hmac
import html,urllib.parse
ROOT=Path(__file__).resolve().parent
# Data directory (accounts, chat, reports, stats, admins, audit): outputs/ by default; AAC_DATA_DIR for a throwaway local copy.
DATA=Path(os.environ.get('AAC_DATA_DIR') or ROOT.parents[1]/'outputs')
ACCOUNTS=Accounts(DATA/'aa-accounts.json')
COOKIE='aa_session'
# Logs (aaolog.py, docs/LOGGING.md): one JSON line per event. On the VDS (AAC_LOG_DIR=/var/log/aao285) they go to
# backend/app.log (start, stop, errors with stack traces), backend/request.log (every API call: method, route, status,
# duration, account, session, request id, IP) and backend/security.log (sign-ins, limits, refusals, staff actions).
import aaolog,secrets,signal,sys,threading
LOG=aaolog.Logger('backend');REQLOG=LOG.stream('request');SECLOG=LOG.stream('security')
# our own servers' calls, several a second: written only at AAC_LOG_LEVEL=DEBUG while they answer normally
QUIET_ROUTES=('/api/voice/talking','/api/voice/mutes','/api/region/report','/api/tracker')
AUTH_ROUTES={'/api/login':'login','/api/register':'register','/api/login-code/redeem':'login_code'}
# The newest launcher / browser session of each signed-in account (X-AAO-Session on its API calls). The game traffic
# itself is the original UDP protocol and cannot carry an ID, so a game server learns the session when it asks who a
# joining player is (/api/game/identity) and writes it into its own join line: client, backend and game server logs of
# one play session then share one session_id.
LAST_SESSION={};SESSION_FRESH=12*3600
def session_of(user):
 x=LAST_SESSION.get((user or {}).get('username')) if user else None
 return x[0] if x and time.time()-x[1]<SESSION_FRESH else None
GAME_ROOT=os.path.realpath(os.environ['AAC_GAME_ROOT']) if os.environ.get('AAC_GAME_ROOT') else ''
RELAY=Relay()
CHAT=Chat(str(DATA/'aa-chat.json'))
REPORTS=Reports(str(DATA/'aa-reports.json'))
STATS=Stats(DATA/'aa-stats.json',ACCOUNTS)
TRACKER=Tracker(STATS)
# Game servers post their players' counters with this key (environment only, never in git); without it the tracker
# endpoint is closed.
TRACKER_KEY=os.environ.get('AAC_TRACKER_KEY','')
ADMIN=AdminConsole(DATA,ACCOUNTS,CHAT,REPORTS,STATS,RELAY,TRACKER)
# Server classes (docs/SERVER-CLASSES.md): our servers present the tracker key when they publish themselves on the
# relay (official); registered third-party servers present their own key (authorized, outputs/authorized-servers.json).
from server_classes import ServerClasses
# Regional nodes (regions.py, docs/REGIONS.md): relay + game servers in another country report their list here.
from regions import Regions
REGIONS=Regions()
CLASSES=ServerClasses(TRACKER_KEY,DATA/'authorized-servers.json');ADMIN.classes=CLASSES
# 'ours': published with our own server key, whatever its config (only those may host ranked matches, _match_server)
RELAY.classify=lambda info,key=None:{**CLASSES.classify(info,key),'ours':CLASSES.operator_of(key)=='official'}
def _relay_owner(handler):
 try:return ACCOUNTS.user(handler._token())['username']
 except Exception:return None
RELAY.identify=_relay_owner  # browser game sockets carry the launcher session cookie: virtual address -> account
UNCLASSIFIED={'class':'unauthorized','label':'Unauthorized','tracked':False,'reasons':[]}
def server_class_of(entry):return entry.get('classInfo') or UNCLASSIFIED
OAUTH=OAuth(str(DATA/'oauth.json'))
# Staff tools on play (staff.py) share the accounts, chat, reports and audit log with the admin console.
ADMIN.on_audit=lambda row:SECLOG.info('admin.action',f"{row.get('who')} {row.get('action')} {row.get('target') or ''}".strip(),{k:row.get(k) for k in ('who','action','target','detail','ip','via') if row.get(k) not in (None,'')})
STAFF=Staff(ACCOUNTS,CHAT,REPORTS,ADMIN.audit,STATS)
# PAC Anticheat (pac.py, docs/PAC-PLAN.md): detections, signatures, hardware bans; reports to staff, red line in the chat.
PAC=Pac(str(DATA/'aa-pac.json'),ACCOUNTS,REPORTS,CHAT);ADMIN.pac=PAC
DMS=DirectMessages(str(DATA/'aa-dm.json'));ADMIN.dm=DMS
GIFS=Gifs()
# Clans (clans.py, aa-clans.json); their stats are the members' tracked stats summed by stats_api/clan_tracker.
CLANS=Clans(DATA/'aa-clans.json',ACCOUNTS);STATS.attach_clans(CLANS);ADMIN.clans=CLANS
# AATracker.net sync (aatracker_sync.py, owner 14 Nov 2026): our players' AATracker numbers summed with ours, every N hours
if float(os.environ.get('AAC_AATRACKER_SYNC_HOURS','0') or 0)>0:
    import aatracker_sync;aatracker_sync.start_background(ACCOUNTS,STATS,float(os.environ['AAC_AATRACKER_SYNC_HOURS']),log=lambda m:print(m,flush=True),
      alert=lambda text:DISCORD.post('staff',content=text))   # staff channel when the sync starts / stops failing
# Bug reports (bugs.py, aa-bugs.json + bug-shots/): players and guests send, staff triage in play, admins in the console.
BUGS=Bugs(DATA/'aa-bugs.json');ADMIN.bugs=BUGS
# Suggestions (suggestions.py, aa-suggestions.json): "Suggest a change" on the launcher's right edge, votes, staff answers.
IDEAS=Suggestions(DATA/'aa-suggestions.json');ADMIN.ideas=IDEAS
# Honor claims (honor_claims.py, owner 14 Nov 2026): players whose AATracker history did not sync ask for it with a
# screenshot; staff link it in the admin console (Honor claims), live, no restart.
from honor_claims import HonorClaims,ClaimError
import aao5_tracker
AAO5=aao5_tracker.Aao5Tracker(DATA/'aao5_tracker.json')
CLAIMS=HonorClaims(DATA/'aa-honor-claims.json',ACCOUNTS,STATS);ADMIN.claims=CLAIMS
# Team voice (voice.py, docs/VOICE-PLAN.md): tokens for the LiveKit SFU; keys in /etc/aac/voice.env
VOICE=Voice();TALKING=Talking();MUTES=Mutes(str(DATA/'aa-voice-mutes.json'))   # Score page voice mutes per account
# Email (mail.py, mail_flows.py, docs/MAIL.md): templates, automations, the admin@ inbox; Mail in the admin console.
MAIL=Mail(DATA,ACCOUNTS);COMMENTS=Comments(str(DATA/'aa-comments.json'),ACCOUNTS)
FLOWS=Flows(MAIL,ACCOUNTS,STATS);TRACKER.on_progress=FLOWS.progress;ADMIN.mail=MAIL;ADMIN.flows=FLOWS
# Discord (discord_notify.py, docs/DISCORD.md): live server board, ranked results, PAC bans, announcements, staff alerts.
# Webhooks from outputs/discord.json (discord_setup.py); without the file every call is a no-op.
from discord_notify import Discord
DISCORD=Discord(str(DATA/'discord.json'),base_url='https://'+(os.environ.get('AAC_PUBLIC_HOST') or 'play.aao285.gg'));ADMIN.discord=DISCORD;PAC.discord=DISCORD
CLAIMS.guild=lambda:DISCORD.cfg.get('guildId')   # links to a claim's Discord thread in the admin console
def _account_event(name,user,info,_mail=ACCOUNTS.on):
  if _mail:_mail(name,user,info)
  DISCORD.account_event(name,user,info)
ACCOUNTS.on=_account_event
# Discord roles from the account (discord_roles.py): linked players get Soldier, rank tier, VIP, Veteran, Clan Leader, Staff.
from discord_roles import DiscordRoles
def _rank_of(u):
 try:return STATS.player(u['username'])['stats']['rank']
 except Exception:return None
def _honor_level(u):
 try:return STATS.player(u['username'])['stats']['honor']['level']
 except Exception:return None
DISCORD_ROLES=DiscordRoles(str(DATA/'discord.json'),ACCOUNTS,honor_of=_honor_level,is_clan_leader=lambda u:any(c.get('leader')==u['id'] for c in CLANS.clans.values()),play_role=ACCOUNTS.role)
DISCORD_ROLES.start();ADMIN.discord_roles=DISCORD_ROLES
FORGOT={}  # ip -> times of 'forgot password' requests (10 per hour)
def _zone_tab():
 out={}
 for f in ('/usr/share/zoneinfo/zone.tab','/usr/share/zoneinfo/zone1970.tab'):
  try:
   for l in open(f,encoding='utf-8'):
    if l.startswith('#'):continue
    p=l.rstrip('\n').split('\t')
    if len(p)>=3:out.setdefault(p[2],p[0].split(',')[0].lower())
  except OSError:pass
 return out
ZONES=_zone_tab()
def geo_country(tz,accept_language=''):
 c=ZONES.get(str(tz or '')[:64])
 if c:return c
 m=re.search(r'[a-z]{2,3}-([A-Za-z]{2})\b',str(accept_language or ''))
 return m.group(1).lower() if m else None
REVIEW_GATED=('/api/pac/status','/api/chat','/api/chat/react','/api/dm/send','/api/mm/queue','/api/mm/party/invite','/api/mm/party/accept',
 # release audit (4 Nov): a waiting account also cannot make public changes or send things to other players
 '/api/friends/add','/api/avatar','/api/banner','/api/rename','/api/report')
CLIENT_ERR={}  # ip -> times of client error reports (10 per hour)
PAC_RATE={}  # account id -> times of PAC reports (20 per 10 minutes)
# Ranked matchmaking (matchmaking.py, docs/COMPETITIVE-PLAN.md): queues, ready check, veto, match servers, Elo, seasons.
# Match servers: AAC_MM_ALLOCATOR=pool (reserved aac-game@mm1..mm4 through aac-control; default when /opt/aac/servers
# exists), local (starts node aa-server.mjs here, development) or stub (no server, UI work and tests).
from matchmaking import Matchmaking,MatchmakingError,StubAllocator,PoolAllocator,LocalAllocator
PUBLIC_HOST=os.environ.get('AAC_PUBLIC_HOST','')  # shown to native PC players in the match lobby (e.g. play.aao285.gg)
def _match_server(mid):
 # the relay entry of the server that published itself for this match (aa-server.mjs sends {"match": id}); native PC
 # players connect to its public game port (cross-play: browser, desktop launcher and native clients share the server)
 # only a server that published with our own server key can host a ranked match (a third-party server claiming the
 # match id would otherwise get the players: audit 4 Nov)
 x=next((x for x in RELAY.server_list() if str(x.get('match') or '')==str(mid) and server_class_of(x).get('ours')),None)
 if not x:
  # a match server on a regional node (docs/REGIONS.md): the node reports it with its own native host:port and relay
  x=next((x for x in REGIONS.servers() if str(x.get('match') or '')==str(mid) and server_class_of(x).get('ours')),None)
  return {'address':x['address'],'native':x.get('native'),'relay':x.get('relay'),'region':x.get('region')} if x else None
 port=(x.get('public') or {}).get('1716')
 return {'address':x['address'],'native':f'{PUBLIC_HOST or RELAY.public_host}:{port}' if isinstance(port,int) else None}
MM=Matchmaking(DATA/'aa-matchmaking.json',ACCOUNTS,find_server=_match_server)
_alloc=os.environ.get('AAC_MM_ALLOCATOR') or ('pool' if os.path.isdir('/opt/aac/servers') else 'stub')
if _alloc=='pool':MM.allocator=PoolAllocator(lambda:MM,regions=REGIONS)
elif _alloc=='local':MM.allocator=LocalAllocator(lambda:MM,os.environ.get('AAC_MM_RELAY',''),os.environ.get('AAC_MM_LAUNCHER',''),TRACKER_KEY,DATA/'match-logs')
ADMIN.mm=MM
# Update announcement (maintenance.py): countdown in game and in the launchers, no new matches, servers restart at the end
from maintenance import Maintenance,MaintenanceError
MAINT=Maintenance(str(DATA/'aa-maintenance.json'),ADMIN,CHAT,MM);ADMIN.maint=MAINT;MAINT.ensure_thread()
def _board_servers():
 """Public servers for the Discord board (#server-status): the relay's and the regional nodes', ranked match servers left out."""
 out=[]
 for x in RELAY.server_list()+REGIONS.servers():
  if x.get('match'):continue
  p16=(x.get('public') or {}).get('1716');host=x.get('host') or PUBLIC_HOST;cls=server_class_of(x)
  roster=x.get('roster');names=[r.get('name') for r in roster if isinstance(r,dict) and r.get('name')] if isinstance(roster,list) else list(x.get('names') or [])
  out.append({'name':x.get('name') or 'AAC Server','map':server_map_title(x),'players':len(names) if isinstance(roster,list) else int(x.get('players') or 0),'maxPlayers':int(x.get('maxPlayers') or 24),
              'country':x.get('country') or 'pl','playerNames':names,'password':bool(x.get('password')),'class':cls['class'],'classLabel':cls['label'],
              'nativeAddress':f'{host}:{p16}' if host and isinstance(p16,int) else None})
 return out
DISCORD.start_board(_board_servers,ACCOUNTS.online,every=60,latest=os.path.join(os.environ.get('AAC_DOWNLOADS_DIR','/var/www/aao285/downloads'),'latest.json'))
STAFF.discord=DISCORD
# Deploy migration: the account named in AAC_OWNER (e.g. zibi) gets the Owner role and the red "AAO285 DEV" mark at
# start; written to the audit log once, when something changed.
OWNER=os.environ.get('AAC_OWNER','').strip()
import re as _re
def map_title(package):
    """Readable map name from the package: Urban_Assault -> Urban Assault, SFSnakePlain -> SF Snake Plain, ES2Bridge -> ES2 Bridge."""
    t=str(package or '').replace('_',' ')
    t=_re.sub(r'^SF(?=[A-Za-z])',lambda m:'SF ',t)
    t=_re.sub(r'^ES2(?=[A-Za-z])',lambda m:'ES2 ',t)  # ES2Bridge -> ES2 Bridge (thumbnail es2-bridge)
    t=_re.sub(r'(?<=[a-z])(?=[A-Z])',' ',t)
    return ' '.join(w[:1].upper()+w[1:] for w in t.split())

def server_map_title(x):
    """The map name a server shows in the lists: on the ES2 server (kind es2) every map is played with its ES2
    objects, so the classic ones get the ES2 mark in front like the ES2 files have (Urban Assault -> ES2 Urban Assault;
    owner 14 Nov 2026). The name also picks the es2- thumbnail. Joining uses mapPackage, never this name."""
    t=map_title(x.get('map') or '')
    return 'ES2 '+t if x.get('kind')=='es2' and t and not t.upper().startswith('ES2') else t

def server_players(roster,names):
    """Rows for a server's details panel: every player the game server reports (still listed after Exit until the
    engine drops the connection), with the account's country. Honor, kills and KIA come from the game (honor is the
    profile honor, the server keeps PlayerReplicationInfo._iTrust equal to it); '-' when the game has no number yet."""
    rows=roster if isinstance(roster,list) else [{'name':n} for n in names or []]
    out=[]
    for r in rows[:64]:
        u=ACCOUNTS.find(r.get('name'));c=(u or {}).get('country')
        val=lambda k:r.get(k) if isinstance(r.get(k),int) else '-'
        out.append({'name':(u or {}).get('username') or r.get('name'),'country':c if isinstance(c,str) and _re.fullmatch(r'[a-z]{2}',c or '') else None,
                    'team':r.get('team'),'honor':val('honor'),'kills':val('kills'),'kia':val('deaths'),'score':val('score')})
    return out

def apply_owner():
 if not OWNER:return
 ch=ACCOUNTS.ensure_owner(OWNER)
 if ch:ADMIN.audit('system','player.owner',ACCOUNTS.find(OWNER)['username'],ch,'',None)
apply_owner()
def badge_of(out,m):
 u=ACCOUNTS.by_id(m.get('uid')) if m.get('uid') else (ACCOUNTS.find(m['name']) if m.get('name') and not m.get('kind') else None)
 if u:
  b=ACCOUNTS.badge(u)
  if b:out['badge']=b
def mute_error(u):
 m=ACCOUNTS.active_mute(u)
 if m:
  until='permanently' if not m.get('until') else 'until '+time.strftime('%Y-%m-%d %H:%M UTC',time.gmtime(m['until']))
  raise ChatError(403,f"You are muted {until}. Reason: {m.get('reason') or 'not given'}",{'mute':{'until':m.get('until'),'reason':m.get('reason')}})
def dm_view(me,m):
 o={'id':m['id'],'at':m['at'],'mine':m['from']==me['id'],'text':m['text']}
 if m.get('gif'):o['gif']=m['gif']
 if m.get('replyTo'):
  r=m['replyTo'];ru=ACCOUNTS.by_id(r['from']);o['replyTo']={'id':r['id'],'name':ru['username'] if ru else '?','text':r['text'],'gif':r.get('gif')}
 return o
def dm_summary(me):
 out=[]
 for x in DMS.summary(me['id']):
  u=ACCOUNTS.by_id(x['with'])
  if not u:continue
  out.append({'name':u['username'],'country':u.get('country'),'online':ACCOUNTS.is_online(u['username']),'badge':ACCOUNTS.badge(u),'blocked':ACCOUNTS.is_blocked(me,u),
              'last':x['last'],'unread':0 if ACCOUNTS.is_blocked(me,u) else x['unread']})
 return out
# Security (docs/SECURITY.md): sign-in / sign-up brute-force limits, one cross-site check for every state-changing API
# call, Secure cookies behind HTTPS, a bounded number of browser test reports.
from ratelimit import AuthLimiter,Limited
LIMITER=AuthLimiter()
# POSTs that are not made by the launcher page itself: the game servers' tracker feed (server key) and the admin console
# (own X-AAC-Admin header check in _admin).
CSRF_EXEMPT=('/api/tracker','/api/admin/','/api/mm/server/','/api/mail/unsubscribe','/api/mail/lock')
def cross_site(headers):
 """True when a POST did not come from our own page: an Origin of another host, a browser that says cross-site, or a
 body that is not JSON (HTML forms can only send form encodings and text/plain, never application/json)."""
 try:host=(urllib.parse.urlsplit('//'+(headers.get('Host') or '')).hostname or '').lower()
 except ValueError:return True
 origin=headers.get('Origin')
 try:
  if origin and (urllib.parse.urlsplit(origin).hostname or '').lower()!=host:return True
 except ValueError:return True
 if (headers.get('Sec-Fetch-Site') or '').lower()=='cross-site':return True
 return 'application/json' not in (headers.get('Content-Type') or '').lower()
TEST_RESULTS_KEEP=300  # browser-init-*.json reports kept in outputs/ (oldest removed first)
# Cookies: the session stays SameSite=Strict; the OAuth state and the pending sign-up must survive the redirect back
# from Google/Discord (a cross-site top-level GET), so they are SameSite=Lax, HttpOnly and short-lived.
def cookie_header(name,value,max_age,same_site='Strict',path='/'):
 return f'{name}={value}; Path={path}; HttpOnly; SameSite={same_site}; Max-Age={max_age if value else 0}'

# Score page reasons (AAOScore.ReportKey) -> report category / cheat type (as launcher.js MENU_REPORT)
GAME_REPORT={'cheat':('cheating','other'),'tk':('griefing',None),'voice':('abuse',None),'grief':('griefing',None),'name':('abuse',None),'other':('other',None)}
GAME_REASON={'cheat':'Cheating','tk':'Team killing','voice':'Voice / chat abuse','grief':'Griefing','name':'Offensive name','other':'Other'}
def _report_post(rep,u,target,category,kind,details,evidence=None):
 """What Discord shows for a report (reports.submit returns only id + status)."""
 return {**rep,'reporter':u['username'],'target':target['username'] if target else '?','category':category,'kind':kind,'details':details,'evidence':bool(evidence)}
def server_act(address,by,text):
 """One Score page action of player `by` on the game server `address` (aa-server.mjs serverAct)."""
 address=str(address or '');by=str(by or '').strip()[:40];text=str(text or '').strip()[:120]
 srv=next((x for x in RELAY.server_list()+REGIONS.servers() if x.get('address')==address),None)   # regional nodes too (US)
 names=[str(r.get('name','')) for r in (srv or {}).get('roster') or []] or [str(n) for n in (srv or {}).get('names') or []]
 if not srv or by.lower() not in {n.lower() for n in names}:raise VoiceError(404,'That player is not on that server')
 verb,_,rest=text.partition(' ');verb=verb.lower()
 if verb in ('vmute','vunmute','vmuteall','vmuteclear'):return {'ok':True,'mutes':MUTES.act(by,verb,rest)}
 if verb=='report':
  key,_,who=rest.partition(' ');key=key.lower();who=who.strip()
  if key not in GAME_REPORT:raise ReportError(400,'Choose a reason')
  u=ACCOUNTS.find(by);target=ACCOUNTS.find(who)
  if not u:raise ReportError(404,'No such reporter')
  category,kind=GAME_REPORT[key]
  details=f"In-game report from the Score page: {GAME_REASON[key]}. Server: {srv.get('name') or address}, map: {srv.get('map') or '?'}."
  rep=REPORTS.submit(u,target,category,kind,details)
  DISCORD.player_report(_report_post(rep,u,target,category,kind,details))
  return {'ok':True,'report':rep}
 raise VoiceError(400,'Unknown command')

class Handler(SimpleHTTPRequestHandler):
 # Every request starts here: its own request id, the launcher's session id (X-AAO-Session, made once per launcher /
 # browser start) and the signed-in account are attached to every log line this request writes.
 def parse_request(self):
  aaolog.unbind();self._t0=time.monotonic();self._status=None;self._last_body=None;self._user=None;self._rid=secrets.token_urlsafe(9)
  ok=super().parse_request()
  if ok:
   sid=self.headers.get('X-AAO-Session');aaolog.bind(request_id=self._rid,session_id=sid if aaolog.valid_id(sid) else None)
   if self.path.startswith('/api/') and COOKIE in (self.headers.get('Cookie') or ''):
    try:
     u=ACCOUNTS.user(self._token());self._user=u['username'];aaolog.bind(account_id=u.get('id') or u['username'])
     if aaolog.valid_id(sid):LAST_SESSION[u['username']]=(sid,time.time())
    except Exception:pass
  return ok
 # One line per answered request (request.log). API calls and the game socket always; files only when they fail
 # (nginx keeps its own access log for those). 403 answers also go to security.log.
 def log_request(self,code='-',size='-'):
  try:
   route,_,query=str(getattr(self,'path','') or '').partition('?');status=int(code) if str(code).isdigit() else 0
   api=route.startswith('/api/') or route=='/net'
   if not api and status<400:return
   headers=getattr(self,'headers',None);ip=(headers.get('X-Real-IP') if headers else None) or self.client_address[0]
   d={'method':self.command,'route':route[:200],'status':status,'ms':round((time.monotonic()-getattr(self,'_t0',time.monotonic()))*1000,1),'ip':ip}
   if query:d['query']=query[:300]
   if getattr(self,'_user',None):d['user']=self._user
   level='ERROR' if status>=500 else 'DEBUG' if status<400 and route in QUIET_ROUTES else 'INFO'
   REQLOG.log(level,'http.request',f'{self.command} {route[:200]} {status}',d)
   if status==403 and api and route not in AUTH_ROUTES:SECLOG.warn('http.forbidden',f'{self.command} {route[:200]} refused',d)
  except Exception:pass
 def log_message(self,format,*args):
  # http.server's own notes (bad request lines, send_error texts): into the log instead of bare stderr lines
  try:LOG.warn('http.message',format%args,{'ip':self.client_address[0]})
  except Exception:pass
 # A browser that closes the page mid-answer (a long poll, a big list) raised BrokenPipeError through http.server and
 # wrote a 12-line traceback to the journal (7 Nov 2026): nothing to do about it, so it is dropped quietly.
 # Any other error a request did not handle is logged with its stack trace (app.log, level ERROR) and answered with
 # 500 and the request id, so a player's report can be matched to the line.
 def handle(self):
  try:super().handle()
  except (BrokenPipeError,ConnectionResetError):pass
  except Exception as error:
   route=str(getattr(self,'path','') or '').split('?')[0][:200]
   LOG.exception('http.unhandled',f"{getattr(self,'command',None)} {route}: {type(error).__name__}: {error}",error,{'method':getattr(self,'command',None),'route':route,'user':getattr(self,'_user',None)})
   if not getattr(self,'_status',None):
    try:self._json(500,{'error':'Server error','requestId':getattr(self,'_rid','')})
    except Exception:pass
 def _auth_log(self,path):
  """Sign-in / sign-up results into security.log: success, wrong password, limit reached, banned address or account."""
  try:
   kind=AUTH_ROUTES[path];b=self._last_body if isinstance(self._last_body,dict) else {};name=str(b.get('username') or '')[:64];st=self._status
   d={'username':name,'ip':self._ip(),'status':st,'source':str(b.get('source') or 'web')[:32]}
   if st==200:
    u=ACCOUNTS.find(name) if name else None;SECLOG.info('auth.'+kind,f'{name or "?"}: {kind} ok',d,account_id=(u or {}).get('id'))
   elif st==429:SECLOG.warn('auth.rate_limited',f'{name or "?"}: {kind} held back (too many tries)',d)
   elif st==403:SECLOG.warn('auth.refused',f'{name or "?"}: {kind} refused (banned account, address or machine)',d)
   elif st==401:SECLOG.warn('auth.'+kind+'_failed',f'{name or "?"}: {kind} failed',d)
   else:SECLOG.info('auth.'+kind+'_rejected',f'{name or "?"}: {kind} not accepted ({st})',d)
  except Exception:pass
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def translate_path(self,path):
  # Optional second root for game build outputs (startup.wasm, worker, staged files) kept outside this checkout.
  own=super().translate_path(path)
  if GAME_ROOT and not os.path.exists(own):
   alt=os.path.realpath(os.path.join(GAME_ROOT,os.path.relpath(own,str(ROOT))))
   if alt.startswith(GAME_ROOT+os.sep) and os.path.exists(alt):return alt
  return own
 def _token(self):
  c=SimpleCookie(self.headers.get('Cookie',''));return c[COOKIE].value if COOKIE in c else None
 def _json(self,status,body,cookie=None,persist=True):
  data=json.dumps(body).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)))
  if cookie is not None:self.send_header('Set-Cookie',f'{COOKIE}={cookie}; Path=/; HttpOnly; SameSite=Strict'+(f'; Max-Age={30*86400 if cookie else 0}' if persist or not cookie else '')+self._secure())
  self.end_headers();self.wfile.write(data)
 def _cookie(self,name):
  c=SimpleCookie(self.headers.get('Cookie',''));return c[name].value if name in c else None
 def _send(self,status,body,ctype,cookies=(),headers=()):
  data=body.encode() if isinstance(body,str) else body;self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(data)))
  for c in cookies:self.send_header('Set-Cookie',c+self._secure())
  for k,v in headers:self.send_header(k,v)
  self.end_headers();self.wfile.write(data)
 def _back_to_launcher(self,cookies=(),error=None,query=None):
  # A same-origin page that moves on to the launcher, so the Strict session cookie is sent on that navigation.
  url='/launcher.html'+('?oauth_error='+urllib.parse.quote(error) if error else '?'+urllib.parse.urlencode(query) if query else '')
  self._send(200,f'<!doctype html><meta charset="utf-8"><title>America\'s Army Command</title><script>location.replace({json.dumps(url)})</script><a href="{html.escape(url)}">Continue</a>','text/html; charset=utf-8',cookies)
 def _oauth(self,path,query):
  parts=path.split('/');provider=parts[3] if len(parts)>4 else '';step=parts[4] if len(parts)>4 else ''
  host=self.headers.get('Host','127.0.0.1')
  if step=='start':
   try:url,state=OAUTH.start(provider,host)
   except OAuthError as e:return self._back_to_launcher(error=str(e))
   # ?link=1 from Edit profile: the provider's identity is attached to the signed-in account instead of signing in.
   link=''
   if query.get('link'):
    try:ACCOUNTS.user(self._cookie(COOKIE));link=provider
    except AccountError:return self._back_to_launcher(error='not_signed_in')
   return self._send(302,'','text/plain',[cookie_header('aa_oauth',state,600,'Lax','/api/oauth'),cookie_header('aa_oauth_link',link,600 if link else 0,'Lax','/api/oauth')],[('Location',url)])
  if step=='callback':
   clear=cookie_header('aa_oauth','',0,'Lax','/api/oauth')
   try:subject,email,suggested=OAUTH.finish(provider,host,query,self._cookie('aa_oauth'))
   except OAuthError as e:return self._back_to_launcher([clear],str(e))
   try:PAC.gate_check(self._ip())
   except PacError as e:return self._back_to_launcher([clear],str(e))
   clear_link=cookie_header('aa_oauth_link','',0,'Lax','/api/oauth')
   if self._cookie('aa_oauth_link')==provider:
    try:ACCOUNTS.link_identity(self._cookie(COOKIE),provider,subject)
    except AccountError as e:return self._back_to_launcher([clear,clear_link],str(e))
    if provider=='discord':DISCORD_ROLES.sync_later(ACCOUNTS.user(self._cookie(COOKIE)))
    return self._back_to_launcher([clear,clear_link],query={'linked':provider})
   try:kind,token=ACCOUNTS.oauth_login(provider,subject,email,suggested)
   except AccountError as e:return self._back_to_launcher([clear],str(e))
   if kind=='session':
    try:PAC.record(ACCOUNTS.user(token),self._ip(),'oauth')
    except AccountError:pass
   if kind=='session':return self._back_to_launcher([clear,cookie_header(COOKIE,token,30*86400),cookie_header('aa_pending','',0,'Lax')])
   # The provider's (verified) address belongs to an existing account: a code goes there; entered in the launcher it
   # links this Google/Discord login to that account (the player can still make a new account instead).
   cand=ACCOUNTS.link_candidate(email,provider)
   if cand and MAIL.configured() and MAIL.automations()['oauth.link']['enabled']:
    code=ACCOUNTS.offer_link(token,cand)
    MAIL.event('oauth.link',cand,{'email':cand['email'],'code':code,'provider':provider.capitalize()})
   return self._back_to_launcher([clear,cookie_header('aa_pending',token,1800,'Lax')])
  self.send_error(404)
 def _body(self):
  if getattr(self,'_peeked',None) is not None:return self._peeked  # already read by do_POST (sign-in limits)
  length=int(self.headers.get('Content-Length','0'))
  if not 0<=length<=1048576:raise AccountError(413,'Za duże żądanie')
  b=json.loads(self.rfile.read(length) or b'{}')
  if not isinstance(b,dict):raise AccountError(400,'Bad request')
  self._last_body=b;return b
 # Super-admin console (admin.aao285.gg only): own cookie limited to /api/admin, custom header on every change (CSRF).
 def _admin(self,method,path):
  host=(self.headers.get('Host') or '').split(':')[0].lower()
  if not (host.startswith('admin.') or host in ('127.0.0.1','localhost')):return self._json(404,{'error':'not found'})
  if method=='POST' and self.headers.get('X-AAC-Admin')!='1':return self._json(403,{'error':'missing admin header'})
  c=SimpleCookie(self.headers.get('Cookie',''));tok=c['aa_admin'].value if 'aa_admin' in c else None
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));ip=self.headers.get('X-Real-IP') or self.client_address[0]
  try:
   status,body,new=ADMIN.handle(method,path,q,self._body() if method=='POST' else {},tok,ip)
  except (AdminError,AccountError,ReportError,ChatError,StaffError,BugError) as e:return self._json(getattr(e,'status',400),{'error':str(e)})
  except ValueError:return self._json(400,{'error':'Bad request'})  # malformed JSON body
  if isinstance(body,dict) and '__html__' in body:
   # Mail previews and inbox messages (mail_admin.py): a document of its own for a sandboxed frame in the console,
   # inline styles and https pictures only, no scripts (nginx gives /api/admin/mail/render/ the same policy).
   data=body['__html__'].encode();self.send_response(status);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)))
   self.send_header('Content-Security-Policy',body.get('__csp__') or "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:; frame-ancestors 'self'");self.send_header('Cache-Control','no-store')
   self.end_headers_plain();self.wfile.write(data);return
  data=json.dumps(body,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(data)))
  if new is not None:self.send_header('Set-Cookie',f"aa_admin={new}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age={ADMIN.max_age(new) if new else 0}")
  self.send_header('Cache-Control','no-store');self.end_headers_plain();self.wfile.write(data)
 def _pac_signed(self,b,token):
  """Sign-in / sign-up answered: the identity record (IP, and MACs / machine id the apps send) for PAC 1.0."""
  try:PAC.record(ACCOUNTS.user(token),self._ip(),b.get('source') or 'web',b.get('hwid'),b.get('macs'))
  except AccountError:pass
  # Remember me off (shared PCs): a session cookie without Max-Age, gone when the browser closes (audit 4 Nov)
  return self._json(200,{'ok':True},cookie=token,persist=b.get('remember') is not False)
 def _api(self,method):
  path=self.path.split('?')[0];t=self._token()
  FLOWS.request(self._ip(),self.headers.get('User-Agent',''))
  if path.startswith('/api/mail/'):return self._mail_link(method,path)
  if path.startswith('/api/admin/'):return self._admin(method,path)
  # AAO5 (the new UE5 game, owner 15 Nov 2026): its own tracker, separate from the AAO285 one (aao5_tracker.py)
  if path.startswith('/api/aao5/'):return aao5_tracker.handle(self,method,path,t,ACCOUNTS,AAO5)
  if method=='GET' and path.startswith('/api/oauth/') and path.count('/')==4:
   return self._oauth(path,dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query)))
  try:
   if method=='GET' and path=='/api/chat':
    # One poll for the whole chat window: lobby changes since (id, revision), online counter, private-message
    # summary and, when a thread is open (dm=<name>), its new messages (they are marked read).
    u=ACCOUNTS.user(t);q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
    body=CHAT.poll(q.get('since',0),q.get('rev',0),u['id'],STAFF.is_staff(u),badge_of)
    body['online']={'total':ACCOUNTS.online(),'game':ACCOUNTS.online('game')}
    if q.get('dm'):
     other=ACCOUNTS.find(q['dm'])
     if other:body['thread']={'with':other['username'],'messages':[dm_view(u,m) for m in DMS.messages(u['id'],other['id'],q.get('dmSince',0))]}
    threads=dm_summary(u);body['dm']={'unread':sum(x['unread'] for x in threads),'threads':threads}
    m=ACCOUNTS.active_mute(u);body['mute']={'until':m.get('until'),'reason':m.get('reason')} if m else None
    return self._json(200,body)
   if method=='GET' and path=='/api/gif':
    u=ACCOUNTS.user(t);q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
    try:return self._json(200,GIFS.search(u['id'],q.get('q',''),q.get('offset',0),kind=q.get('kind','gif')))
    except GifError as e:return self._json(e.status,{'error':str(e)})
   # Dev "view as player" (owner, 4 Nov): the owner (dev) looks at another account read-only - its launcher settings
   # (video, audio, controls, game), saved ini files, PAC status and game-file detections - to check for forbidden
   # settings. Nothing can be changed or played as that player; every view is in the audit log.
   if method=='GET' and path.startswith('/api/staff/view/'):
    u=ACCOUNTS.user(t)
    if ACCOUNTS.role(u)!='owner':return self._json(403,{'error':'Only the developer account can view other accounts'})
    v=ACCOUNTS.find(urllib.parse.unquote(path.rsplit('/',1)[1]))
    if not v:return self._json(404,{'error':'No such player'})
    try:pac=PAC.profile(v['username'])
    except Exception:pac=None
    STAFF.audit(u,'account.view',v['username'],None,self.headers.get('X-Real-IP') or self.client_address[0])
    return self._json(200,{'username':v['username'],'country':v.get('country'),'created':v.get('created'),'role':ACCOUNTS.role(v),'review':(v.get('review') or {}).get('status'),
     'lastSeen':ACCOUNTS.last_seen(v),'online':ACCOUNTS.is_online(v['username']),'settings':v.get('settings') or {},
     'pacStatus':PAC.player_status(v) if pac is not None else None,'pac':{'detections':(pac or {}).get('detections',[])[:50],'bans':(pac or {}).get('bans',[])[:20]} if pac else None})
   if method=='GET' and path.startswith('/api/staff/card/'):
    u=ACCOUNTS.user(t)
    try:c=STAFF.card(u,urllib.parse.unquote(path.rsplit('/',1)[1]))
    except StaffError as e:return self._json(e.status,{'error':str(e)})
    if STAFF.can(u,'bug.view'):c['bugs']=BUGS.by_reporter(h['name'] for h in ACCOUNTS.name_history(ACCOUNTS.find(c['username'])))
    return self._json(200,c)
   # PAC Anticheat 1.0 public history (tracker): search by name, GUID or 8-digit GUID; a player's status and bans.
   if method=='GET' and path=='/api/pac/search':
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));return self._json(200,{'results':PAC.public_search(q.get('q',''))})
   if method=='GET' and path.startswith('/api/pac/player/'):
    try:return self._json(200,PAC.public_profile(urllib.parse.unquote(path.rsplit('/',1)[1])))
    except PacError as e:return self._json(e.status,{'error':str(e)})
   # the country a new player is from, without asking: the browser's time zone (zone.tab), else Accept-Language
   # comments on the personnel jacket (comments.py): GET /api/comments/<name>; POST /api/comments/<name> {text};
   # POST /api/comments/<name>/delete {id}
   if path.startswith('/api/comments/'):
    parts=urllib.parse.unquote(path[len('/api/comments/'):]).split('/');name=parts[0];viewer=None
    try:viewer=ACCOUNTS.user(t) if t else None
    except AccountError:viewer=None
    try:
     if method=='GET':return self._json(200,COMMENTS.list(name,viewer,bool(viewer) and STAFF.is_staff(viewer)))
     if not viewer:raise AccountError(401,'Sign in to comment')
     b=self._body()
     if len(parts)>1 and parts[1]=='delete':return self._json(200,COMMENTS.delete(viewer,name,str(b.get('id','')),STAFF.is_staff(viewer)))
     # report a comment that breaks the rules (the 'profile-comment' mail says so): to the staff's reports inbox
     if len(parts)>1 and parts[1]=='report':
      c=next((x for x in COMMENTS.list(name,viewer)['comments'] if x['id']==str(b.get('id',''))),None)
      if not c:raise CommentError(404,'No such comment')
      au=ACCOUNTS.find(c['author'])
      if au:REPORTS.system_alert(au,f"Profile comment on {name} reported by {viewer['username']}: \"{c['text'][:200]}\"")
      return self._json(200,{'ok':True})
     owner,c=COMMENTS.add(viewer,name,b.get('text'))
     try:FLOWS.on('profile.comment',owner,{'actor':viewer,'text':c['text'],'at':c['at']})
     except Exception as e:LOG.exception('mail.comment_failed','comment mail: '+str(e),e)
     return self._json(200,COMMENTS.list(name,viewer,STAFF.is_staff(viewer)))
    except CommentError as e:return self._json(e.status,{'error':str(e)})
   if method=='GET' and path=='/api/geo':
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));return self._json(200,{'country':geo_country(q.get('tz',''),self.headers.get('Accept-Language',''))})
   if method=='GET' and path=='/api/oauth/providers':return self._json(200,OAUTH.enabled())
   if method=='GET' and path=='/api/terms':return self._json(200,{'version':TERMS_VERSION})
   if method=='POST' and path=='/api/discord/honor-claim':
    # The Discord bot's honor claim form (#honor-claims): same queue as the launcher's (honor_claims.py)
    key=self.headers.get('X-Tracker-Key','')
    if not TRACKER_KEY or not hmac.compare_digest(key,TRACKER_KEY):return self._json(403,{'error':'forbidden'})
    b=self._body() or {}
    try:c=CLAIMS.submit_discord(b.get('discordId'),b.get('discordName'),b.get('player'),b.get('aatName'),b.get('note'))
    except ClaimError as e:return self._json(e.status,{'error':str(e)})
    try:DISCORD.honor_claim(c,None,then=lambda tid,cid=c['id']:CLAIMS.set_thread(cid,tid))
    except Exception as e:print('discord honor claim:',repr(e),flush=True)
    return self._json(200,{'id':c['id'],'player':c['username'],'aatName':c['aatName']})
   if method=='POST' and path=='/api/discord/joined':
    # The Discord bot (deploy/vds/discord-bot) on guildMemberAdd: give the member his roles now when his account is linked.
    key=self.headers.get('X-Tracker-Key','')
    if not TRACKER_KEY or not hmac.compare_digest(key,TRACKER_KEY):return self._json(403,{'error':'forbidden'})
    did=str((self._body() or {}).get('id') or '')
    u=next((x for x in ACCOUNTS.data['users'].values() if (x.get('identities') or {}).get('discord')==did),None) if did else None
    if u:DISCORD_ROLES.sync_later(u)
    return self._json(200,{'linked':bool(u)})
   if method=='GET' and path=='/api/host':
    # the server package (server_package.py writes <downloads>/server/server.json) and, signed in, the player's keys
    info={}
    try:info=json.load(open(os.path.join(os.environ.get('AAC_DOWNLOADS_DIR','/var/www/aao285/downloads'),'server','server.json')))
    except Exception:pass
    keys=None
    try:keys=CLASSES.mine(ACCOUNTS.user(t)['id'])
    except AccountError:pass
    return self._json(200,{'package':info,'keys':keys,'maxKeys':CLASSES.MAX_KEYS,'guide':'https://aao285.gg/host/'})
   if method=='GET' and path=='/api/oauth/pending':
    pt=self._cookie('aa_pending');return self._json(200,{**ACCOUNTS.pending(pt),'link':ACCOUNTS.link_info(pt)})
   if method=='GET' and path=='/api/password/reset':
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));return self._json(200,ACCOUNTS.check_reset(q.get('t')))
   if method=='GET' and path=='/api/me':
    u=ACCOUNTS.user(t);m=ACCOUNTS.active_mute(u);PAC.record(u,self._ip(),self.headers.get('X-AAO285-Client') or 'web')
    if OWNER and u['username'].lower()==OWNER.lower() and not (u.get('dev') and ACCOUNTS.role(u)=='owner'):apply_owner()  # owner registered after start
    return self._json(200,{**ACCOUNTS.public(u),'email':u['email'],'hasPassword':bool(u.get('hash')),'linked':sorted(u.get('identities',{})),'settings':u['settings'],
     'terms':{'version':TERMS_VERSION,'required':ACCOUNTS.terms_required(u)},'oauth':OAUTH.enabled(),
     'staff':STAFF.info(u),'mute':{'until':m.get('until'),'reason':m.get('reason')} if m else None,'blocked':ACCOUNTS.blocked_names(u),'gif':GIFS.info(),
     'nextRenameAt':ACCOUNTS.next_rename_at(u),'friendRequests':[r['from'] for r in u.get('friendRequests',[])],'friendRequestsSent':ACCOUNTS.sent_requests(u),'emailState':ACCOUNTS.email_state(u),'review':(u.get('review') or {}).get('status'),'mailOn':MAIL.configured(),
     # Bug reports: the player's reports with news from staff; staff also get the number of new reports in the inbox.
     'bugs':{'unseen':BUGS.unseen(u),**({'new':sum(1 for x in BUGS.items if x['status']=='new')} if STAFF.can(u,'bug.view') else {})},
     # Suggestions: answers from staff on the player's ideas; staff see new ideas; admins the accounts waiting for approval.
     'ideas':{'unseen':IDEAS.unseen(u),**({'new':sum(1 for x in IDEAS.items if x['status']=='new' and not x.get('hidden'))} if STAFF.can(u,'idea.manage') else {})},
     **({'reviewWaiting':len(ACCOUNTS.review_queue())} if STAFF.can(u,'account.review') else {})})
   if method=='GET' and path=='/api/kills':
    # Kill feed (docs/KILL-FEED.md): ?server=<virtual address from /api/servers>&since=<last n seen>.
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
    try:since=int(q.get('since') or 0);wait=float(q.get('wait') or 0)
    except ValueError:since=0;wait=0
    srv=str(q.get('server',''))[:15]
    # ?wait=<s>: long poll, the answer comes with the next kill or after wait seconds (at most 25; nginx allows 3600)
    ks=RELAY.wait_kills(srv,since,wait,extra=lambda:REGIONS.kill_events(srv,since)) if wait>0 else (RELAY.kill_events(srv,since) or REGIONS.kill_events(srv,since))
    return self._json(200,{'kills':ks,'last':ks[-1]['n'] if ks else since})
   if method=='GET' and path=='/api/server-favorites':
    return self._json(200,{'favorites':ACCOUNTS.server_favorites(t)})
   if method=='GET' and path=='/api/servers':
    # Every dedicated server currently published on the relay (browser and native players share them).
    live=[{'id':'srv:'+x['address'],'name':x['name'] or 'AAC Server','map':server_map_title(x),'mapPackage':x['map'],'gameClass':x['game'],'address':x['address'],
           'listen':False,'mode':'Standard','country':'pl','official':server_class_of(x)['class']=='official','test':False,'password':x['password'],'players':x['players'],'maxPlayers':x['maxPlayers'],
           'status':'online','publicPorts':x['public'],'playerNames':x.get('names',[]),
           'tickRate':x.get('tickRate'),'kind':x.get('kind'),'order':x.get('order'),
           # the public UDP game port native PC players (original ArmyOps.exe) connect to on this host; None: browser only
           'publicPort':x['public'].get('1716') if isinstance(x['public'].get('1716'),int) else None,
           'nativeAddress':f"{PUBLIC_HOST}:{x['public']['1716']}" if PUBLIC_HOST and isinstance(x['public'].get('1716'),int) else None,
           # official / authorized / unauthorized / modded, its display label, whether stats count, and why it is modded.
           'class':server_class_of(x)['class'],'classLabel':server_class_of(x)['label'],'tracked':server_class_of(x)['tracked'],'classReasons':server_class_of(x)['reasons']} for x in RELAY.server_list() if not x.get('match') or self._server_key_ok()]  # ranked match servers are private (their players get the address from /api/mm; our game servers with the key see them)
    # Regional nodes (docs/REGIONS.md): their servers with the node's country, native host and relay URL (the browser
    # opens that relay with a net ticket, native PC players connect to host:port straight away).
    for x in REGIONS.servers():
     if x.get('match') and not self._server_key_ok():continue
     p16=(x.get('public') or {}).get('1716')
     live.append({'id':'srv:'+x['region']+':'+x['address'],'name':x.get('name') or 'AAC Server','map':server_map_title(x),'mapPackage':x.get('map'),'gameClass':x.get('game'),'address':x['address'],
           'listen':False,'mode':'Standard','country':x['country'],'region':x['region'],'relay':x['relay'],'official':server_class_of(x)['class']=='official','test':False,'password':bool(x.get('password')),'players':int(x.get('players') or 0),'maxPlayers':int(x.get('maxPlayers') or 24),
           'status':'online','publicPorts':x.get('public') or {},'playerNames':x.get('names') or [],'tickRate':x.get('tickRate'),'kind':x.get('kind'),'order':x.get('order'),
           'publicPort':p16 if isinstance(p16,int) else None,'nativeAddress':f"{x['host']}:{p16}" if isinstance(p16,int) else None,
           'class':server_class_of(x)['class'],'classLabel':server_class_of(x)['label'],'tracked':server_class_of(x)['tracked'],'classReasons':server_class_of(x)['reasons']})
    # the server's own list place (AAC_LIST_ORDER / settings 'order'), else '#N' in the name (Official Server #1 before #2)
    live.sort(key=lambda s:(s['order'] if isinstance(s.get('order'),int) else int(_re.search(r'#(\d+)',s['name']).group(1)) if _re.search(r'#(\d+)',s['name']) else 999,s['name'].lower()))
    roster={x['address']:x.get('roster') for x in RELAY.server_list()+REGIONS.servers()}
    for x in live:
     x['playerList']=server_players(roster.get(x['address']),x['playerNames'])
     # The count follows the list (owner, 4 Nov): relay traffic counts a player while he is still connecting, before
     # his name is known, so "1 / 24" showed with an empty list. Servers that send a roster are counted by it.
     if roster.get(x['address']) is not None or x['playerNames']:x['players']=len(x['playerList'])
     # maps with bots (tracker.BOT_MAPS, co-op): tracked like any official map, but only into that map's own stats
     # (kills, deaths, score per map; never the main totals, K/D or honor) - owner, 6 Nov: the list shows them tracked
     x['botMap']=is_bot_map(x['mapPackage'])
    return self._json(200,{'servers':live+ACCOUNTS.servers(),'online':ACCOUNTS.online(),'maintenance':MAINT.public()})
   if method=='GET' and path=='/api/net-ticket':
    # Browser player about to open a regional relay (docs/REGIONS.md): a short-lived ticket names the account there.
    u=ACCOUNTS.user(t);return self._json(200,{'ticket':REGIONS.mint(u['username']),'ttl':90})
   if method=='GET' and path=='/api/net-ticket/verify':
    if not self._server_key_ok():return self._json(403,{'error':'forbidden'})
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));name=REGIONS.verify(q.get('ticket',''))
    return self._json(200,{'username':name})
   if method=='POST' and path=='/api/server/act':
    # Score page actions from our game servers (aa-server 'AACAct' lines, owner 15 Nov 2026): the player's own voice
    # mutes, and player reports straight to staff + Discord (native and browser clients alike).
    if not self._server_key_ok():return self._json(403,{'error':'forbidden'})
    b=self._body()
    try:return self._json(200,server_act(b.get('server'),b.get('by'),b.get('text')))
    except (VoiceError,ReportError) as e:return self._json(e.status,{'error':str(e)})
   if method=='POST' and path=='/api/region/report':
    if not self._server_key_ok():return self._json(403,{'error':'forbidden'})
    try:region=REGIONS.report(self._body())
    except ValueError as e:return self._json(400,{'error':str(e)})
    # the answer carries the match-server requests queued for this node (matchmaking PoolAllocator -> aac-control there)
    return self._json(200,{'ok':True,'region':region,'control':REGIONS.take_control(region)})
   if method=='GET' and path=='/api/region/status':
    if not self._server_key_ok() and self._ip() not in ('127.0.0.1','::1'):return self._json(403,{'error':'forbidden'})
    return self._json(200,{'regions':REGIONS.status()})
   if method=='GET' and path=='/api/voice/talking':
    # For our own game servers (tracker key): names talking now on that server (voice.Talking), replicated in-game.
    key=self.headers.get('X-Tracker-Key','')
    if not TRACKER_KEY or not hmac.compare_digest(key,TRACKER_KEY):return self._json(403,{'error':'forbidden'})
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
    return self._json(200,{'names':TALKING.names(str(q.get('server') or ''))})
   if method=='GET' and path=='/api/game/identity':
    # For our own game servers only (official key): which launcher account holds a player's virtual address, and
    # whether that account is server admin (staff from Game Admin up), so staff are logged in as admin on join.
    key=self.headers.get('X-Tracker-Key','')
    if not TRACKER_KEY or not hmac.compare_digest(key,TRACKER_KEY):return self._json(403,{'error':'forbidden'})
    q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));addr=q.get('address','');name=RELAY.owner_of(addr);u=ACCOUNTS.find(name) if name else None
    native=RELAY.is_native(addr);peer=RELAY.native_peer_ip(addr) if native else None;gate=None
    # A regional node (relay_node.py, key-authenticated) asks for a socket on its own relay: it says who holds it.
    if q.get('region'):
     name=q.get('owner') or None;u=ACCOUNTS.find(name) if name else None;native=q.get('native')=='1';peer=(q.get('peer') or None) if native else None
    # PAC 1.0: a native PC client (original ArmyOps.exe through a UDP gateway) is the account whose app checked in from
    # the same public IP in the last 30 minutes (desktop app / XP launcher /api/pac/status, game ticket); its IP is
    # checked against the PAC net bans. The in-game name of a banned account is refused too.
    if native and peer:u=PAC.recent_account(peer,q.get('name'));gate=PAC.gate(peer)
    role=ACCOUNTS.role(u) if u else 'player';ban=ACCOUNTS.active_ban(u) if u else None
    nm=ACCOUNTS.find(q.get('name','')) if q.get('name') else None;nban=ACCOUNTS.active_ban(nm) if nm else None
    for x in (u,nm):  # the socket's account and the account of the in-game name (audit 4 Nov: a waiting player in a private window)
     if not (ban or nban) and x and (x.get('review') or {}).get('status') in ('pending','rejected'):nban={'reason':'Account waiting for approval by the AAO285 staff'}
    why=(ban or nban or gate or {}).get('reason')
    # heartbeat: seconds since the app's last beat from that IP, and whether this account's app sends beats at all
    beat=PAC.last_beat(u,peer) if native and u else None
    # Use the authenticated socket/PAC account, never the requested display name.
    country=(u or {}).get('country')
    country=country.upper() if isinstance(country,str) and re.fullmatch(r'[a-zA-Z]{2}',country) else None
    # in-game Score page badge (design/f1-menu, owner 7 Nov): staff (from Game Admin up, or dev) > VIP > veteran (claimed AATracker account)
    tier='staff' if u and (role in ('game_admin','head_admin','owner') or u.get('dev')) else 'vip' if u and ACCOUNTS.is_vip(u) else 'veteran' if u and (u.get('imported') or {}).get('claimed') else ''
    return self._json(200,{'account':u['username'] if u else None,'accountId':(u.get('id') or u['username']) if u else None,'session':session_of(u),'tier':tier,'tracker':STATS.card_totals(u['username']) if u else None,'ranked':MM.card_rating(u['id']) if u else None,'country':country,'role':role,'admin':role in ('game_admin','head_admin','owner'),'banned':bool(ban or nban or gate),'reason':why,
                           'native':native,'viaApp':bool(native and u),'beatAge':beat,'heartbeat':PAC.hb_capable(u) if native and u else False})  # native PC client through a UDP gateway (no launcher session)
   if method=='POST' and path=='/api/tracker':
    key=self.headers.get('X-Tracker-Key','')
    if not key or CLASSES.operator_of(key) is None:return self._json(403,{'error':'forbidden'})
    # Only official and authorized servers with the standard configuration count (docs/SERVER-CLASSES.md); the class is
    # the one the relay gave the reporting server when it published itself (same address), else decided from the report.
    report=self._body();addr=str(report.get('address','')) if isinstance(report,dict) else ''
    live=next((x for x in RELAY.server_list() if x['address']==addr),None)
    cls=server_class_of(live) if live else CLASSES.classify(report if isinstance(report,dict) else {},key)
    if not cls['tracked']:return self._json(200,{'counting':False,'ignored':cls['class'],'reasons':cls['reasons'],'written':0})
    try:return self._json(200,TRACKER.ingest(report))
    except TrackerError as e:return self._json(e.status,{'error':str(e)})
   if path.startswith('/api/mm/') or path=='/api/stats/ranked':return self._mm(method,path,t)
   if method=='GET' and path.startswith('/api/stats/'):
    status,body=STATS.handle(path,urllib.parse.urlsplit(self.path).query,t)
    # Personnel jacket: the player's matchmaking (Elo, level per mode, last ranked matches) next to the server stats.
    if status==200 and path.startswith('/api/stats/player/') and isinstance(body,dict) and body.get('name'):
     try:body['ranked']=MM.history(body['name'],limit=10)
     except Exception:body['ranked']=None
    return self._json(status,body)
   # Public avatar picture by name (DM list, thread head, staff card): real image bytes, short cache, no data URLs in polls.
   if method=='GET' and path.startswith('/api/avatar/'):
    pu=ACCOUNTS.find(urllib.parse.unquote(path.rsplit('/',1)[1]));d=(pu or {}).get('avatar') or ''
    m=re.match(r'^data:(image/(?:png|jpeg|webp));base64,(.+)$',d)
    if not m:return self._send(302,b'','text/plain',headers=[('Location','/launcher/assets/img/default-avatar.jpg'),('Cache-Control','public, max-age=300')])
    import base64,hashlib;img=base64.b64decode(m.group(2));tag='"'+hashlib.sha1(img).hexdigest()[:16]+'"'
    if self.headers.get('If-None-Match')==tag:return self._send(304,b'','text/plain',headers=[('ETag',tag),('Cache-Control','public, max-age=300')])
    return self._send(200,img,m.group(1),headers=[('ETag',tag),('Cache-Control','public, max-age=300')])
   if method=='GET' and path.startswith('/api/profile/'):
    body=ACCOUNTS.profile(urllib.parse.unquote(path.rsplit('/',1)[1]));pu=ACCOUNTS.find(body['username']);body['clan']=CLANS.brief(pu['id']) if pu else None
    return self._json(200,body)
   if path=='/api/clans' or path.startswith('/api/clans/'):return self._clans(method,path,t)
   if path=='/api/bugs' or path.startswith('/api/bugs/'):return self._bugs(method,path,t)
   if path=='/api/ideas' or path.startswith('/api/ideas/'):return self._ideas(method,path,t)
   if path in ('/api/honor-claims','/api/honor-claims/mine'):return self._claims(method,path,t)
   if path=='/api/staff/review':return self._staff_review(method,t)
   if path=='/api/voice/talking':
    if method!='POST':return self._json(405,{'error':'Method not allowed'})
    if cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})
    u=ACCOUNTS.user(t);b=self._body();addr=str(b.get('server') or '').replace('srv:','')
    srv=next((x for x in RELAY.server_list()+REGIONS.servers() if x.get('address')==addr),None)   # regional nodes too (US voice, 15 Nov 2026)
    if not srv:return self._json(404,{'error':'That server is not online'})
    if ACCOUNTS.active_mute(u):return self._json(403,{'error':'Voice muted'})
    try:return self._json(200,TALKING.report(u,addr,srv.get('roster') or [],bool(b.get('on')),shared=srv.get('kind') in SHARED_KINDS))
    except VoiceError as e:return self._json(e.status,{'error':str(e)})
   if path=='/api/voice/mutes':
    # the launcher's voice: whom this player muted in the game's Score page, and "all voice off"
    u=ACCOUNTS.user(t);return self._json(200,MUTES.get(u['username']))
   if path=='/api/voice/token':
    if method!='POST':return self._json(405,{'error':'Method not allowed'})
    if cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})
    u=ACCOUNTS.user(t);ACCOUNTS.check_review(u);b=self._body();addr=str(b.get('server') or '').replace('srv:','')
    srv=next((x for x in RELAY.server_list()+REGIONS.servers() if x.get('address')==addr),None)   # regional nodes too (US voice, 15 Nov 2026)
    if not srv:return self._json(404,{'error':'That server is not online'})
    try:return self._json(200,VOICE.token(u,addr,srv.get('roster') or [{'name':n,'team':None} for n in srv.get('names',[])],muted=bool(ACCOUNTS.active_mute(u)),rank=_rank_of(u),shared=srv.get('kind') in SHARED_KINDS))
    except VoiceError as e:return self._json(e.status,{'error':str(e)})
   if method!='POST':raise AccountError(404,'Nieznany adres API')
   b=self._body()
   if path in ('/api/register','/api/login','/api/login-code/redeem'):PAC.gate_check(self._ip(),b.get('hwid'),b.get('macs'))
   # sign-up: an e-mail address is required (owner, 4 Nov): the confirmation and welcome mails go there (mail_flows)
   if path=='/api/register' and not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$',str(b.get('email') or '').strip()):raise AccountError(400,'Enter your email address: the confirmation link goes there.')
   if path in ('/api/register','/api/oauth/complete') and b.get('terms')!=TERMS_VERSION:raise AccountError(400,'Accept the Terms of Service and the Privacy Policy to make an account.')
   if path=='/api/register':return self._pac_signed(b,ACCOUNTS.register(b.get('username'),b.get('password'),b.get('email',''),b.get('country') or None,terms=b.get('terms')))
   if path=='/api/oauth/complete':
    token=ACCOUNTS.complete_oauth(self._cookie('aa_pending'),b.get('username'),b.get('country'),terms=b.get('terms'))
    try:
     nu=ACCOUNTS.user(token)
     if 'discord' in (nu.get('identities') or {}):DISCORD_ROLES.sync_later(nu)
    except AccountError:pass
    return self._send(200,json.dumps({'ok':True}),'application/json; charset=utf-8',[cookie_header(COOKIE,token,30*86400),cookie_header('aa_pending','',0,'Lax')])
   if path=='/api/login':return self._pac_signed(b,ACCOUNTS.login(b.get('username'),b.get('password')))
   # Sign-in code (accounts.py new_login_code): shown on play to a signed-in player, typed into the AAO285 Classic
   # launcher (or any app) that has no Google/Discord sign-in. Redeem = /api/login with a code: same session cookie, PAC
   # net-ban and account-ban checks, PAC identity record with the client's source + "-code" (signed in with a code).
   if path=='/api/login-code/new':
    code,exp=ACCOUNTS.new_login_code(t);return self._json(200,{'code':code,'expiresAt':exp,'ttl':max(0,exp-int(time.time()))})
   if path=='/api/login-code/redeem':
    src=re.sub(r'[^a-z]','',str(b.get('source') or 'web').lower())[:12] or 'web'
    return self._pac_signed({**b,'source':src+'-code'},ACCOUNTS.redeem_login_code(b.get('code')))
   if path=='/api/oauth/link':
    token=ACCOUNTS.confirm_link_code(self._cookie('aa_pending'),b.get('code'))
    return self._send(200,json.dumps({'ok':True}),'application/json; charset=utf-8',[cookie_header(COOKIE,token,30*86400),cookie_header('aa_pending','',0,'Lax')])
   if path=='/api/password/forgot':
    # Same answer whether or not the name / address exists (no account lookup from outside); 10 requests per IP an hour.
    now=time.time();ip=self._ip();FORGOT[ip]=[x for x in FORGOT.get(ip,[]) if x>now-3600]
    if len(FORGOT[ip])>=10:return self._json(429,{'error':'Too many requests, try again later'})
    FORGOT[ip].append(now)
    if not MAIL.configured():return self._json(503,{'error':'Password reset by email is not available yet. Ask on Discord or write to admin@aao285.gg.'})
    for u in ACCOUNTS.reset_targets(b.get('who')):
     MAIL.event('password.reset',u,{'username':u['username'],'reset_url':MAIL.url('/#/reset/'+ACCOUNTS.reset_link(u)),**FLOWS._where()})
    return self._json(200,{'ok':True})
   if path=='/api/password/reset':ACCOUNTS.reset_password(b.get('token'),b.get('password'));return self._json(200,{'ok':True})
   if path=='/api/email':
    if not MAIL.configured():raise AccountError(503,'Email is not available yet')
    u,code=ACCOUNTS.request_email_code(t,b.get('email'))
    row=MAIL.event('email.code',u,{'code':code},to=u['emailCode']['email'])
    if not row or row['status'] not in ('queued','sent'):raise AccountError(429 if row and row['status']=='limited' else 503,'The code could not be sent now, try again later')
    return self._json(200,{'pending':u['emailCode']['email']})
   if path=='/api/email/confirm':return self._json(200,ACCOUNTS.confirm_email_code(t,b.get('code')))
   if path=='/api/email/remove':return self._json(200,ACCOUNTS.remove_email(t))
   if path=='/api/email/resend':
    u=ACCOUNTS.user(t)
    if not u.get('email') or u.get('emailVerified'):raise AccountError(400,'Nothing to confirm')
    if time.time()-(u.get('verifySentAt') or 0)<600:raise AccountError(429,'A confirmation link was sent a moment ago. Check your inbox and spam folder.')
    with ACCOUNTS.lock:u['verifySentAt']=int(time.time())
    row=MAIL.event('account.registered',u,{'username':u['username'],'email':u['email'],'verify_url':MAIL.url('/api/mail/verify?t='+ACCOUNTS.verify_link(u))})
    return self._json(200,{'status':(row or {}).get('status','off')})
   if path=='/api/game-ticket':
    u=ACCOUNTS.user(t);PAC.gate_check(self._ip(),b.get('hwid'),b.get('macs'));PAC.record(u,self._ip(),b.get('source') or 'game',b.get('hwid'),b.get('macs'))
    return self._json(200,{'ticket':ACCOUNTS.game_ticket(t)})
   if path=='/api/logout':ACCOUNTS.logout(t);return self._json(200,{'ok':True},cookie='')
   if path=='/api/server-favorites':
    return self._json(200,{'favorites':ACCOUNTS.server_favorites(t,b.get('endpoint',''),b.get('enabled'))})
   if path=='/api/settings':
    # Custom ini files with banned values (settings_policy.py) are refused, and staff get an Anticheat report.
    if isinstance(b.get('ini'),dict):
     bad,_=check_settings_files({k:v for k,v in b['ini'].items() if isinstance(v,str)})
     if bad:
      u=ACCOUNTS.user(t);REPORTS.system_alert(u,'Banned settings (browser, custom ini saved): '+'; '.join(settings_summary(bad)))
      raise AccountError(400,'Banned settings: '+', '.join(settings_summary(bad)),{'violations':bad})
    return self._json(200,{'settings':ACCOUNTS.update_settings(t,b)})
   # The desktop app checks the ini files it starts ArmyOps.exe with (stage "start") and the files after the game
   # closed ("exit"): violations come back set to their defaults and are reported to staff (AAO285 Anticheat).
   if path=='/api/settings/check':
    u=ACCOUNTS.user(t);files=b.get('files') if isinstance(b.get('files'),dict) else {}
    files={k:v for k,v in files.items() if k in ('ArmyOps.ini','User.ini') and isinstance(v,str) and len(v.encode())<=512*1024}
    bad,fixed=check_settings_files(files)
    if bad:PAC.report(u,'settings',[{'kind':'ini','path':v['file'],'detail':s} for v,s in zip(bad,settings_summary(bad))],b.get('hwid'),b.get('stage'),b.get('source') or 'desktop',self._ip())
    return self._json(200,{'violations':bad,'fixed':fixed})
   # PAC reports from the desktop app (files before a start, the game process while it runs) -> {action, code}:
   # ok, fixed, block (no start on our servers), review (staff look), ban (signature: permanent, chat line).
   if path=='/api/pac/report':
    u=ACCOUNTS.user(t);now=time.time();PAC_RATE[u['id']]=[x for x in PAC_RATE.get(u['id'],[]) if x>now-600]
    if len(PAC_RATE[u['id']])>=20:return self._json(429,{'error':'Too many PAC reports'})
    PAC_RATE[u['id']].append(now)
    try:return self._json(200,PAC.report(u,str(b.get('layer') or ''),b.get('findings'),b.get('hwid'),b.get('stage'),b.get('source'),self._ip()))
    except PacError as e:return self._json(e.status,{'error':str(e)})
   # launcher start errors from a browser where the page did not start (launcher.html start check), into the log
   if path=='/api/client-error':
    ip=self._ip();now=time.time();CLIENT_ERR[ip]=[x for x in CLIENT_ERR.get(ip,[]) if x>now-3600]
    if len(CLIENT_ERR[ip])<10:
     CLIENT_ERR[ip].append(now);errs=[str(x)[:300] for x in (b.get('errors') or [])[:20]]
     LOG.warn('client.start_error','launcher page did not start',{'ip':ip,'ua':str(b.get('ua',''))[:200],'errors':errs},platform='browser')
    return self._json(200,{'ok':True})
   # account review (owner, 4 Nov): a new account signs in but plays, queues and chats only once staff approved it
   if path in REVIEW_GATED and t:
    try:ru=ACCOUNTS.user(t)
    except AccountError:ru=None
    if ru:ACCOUNTS.check_review(ru)
   if path=='/api/pac/heartbeat':return self._json(200,PAC.heartbeat(ACCOUNTS.user(t),self._ip(),b.get('hwid'),b.get('macs'),b.get('source') or 'desktop'))
   if path=='/api/pac/status':
    u=ACCOUNTS.user(t);PAC.record(u,self._ip(),b.get('source') or 'desktop',b.get('hwid'),b.get('macs'));g=PAC.gate(self._ip(),b.get('hwid'),b.get('macs'))
    if g:return self._json(200,{'banned':True,'code':CODES['hwban'],'reason':g.get('reason'),'until':g.get('until')})
    return self._json(200,PAC.status(u,b.get('hwid')))
   if path=='/api/rename':u=ACCOUNTS.rename(t,b.get('username'));return self._json(200,{'ok':True,'nextRenameAt':ACCOUNTS.next_rename_at(u)})
   if path in ('/api/chat','/api/chat/react','/api/dm/send'):
    u=ACCOUNTS.user(t)
    try:
     mute_error(u)
     if path=='/api/chat/react':return self._json(200,CHAT.view(CHAT.react(u,b.get('id'),b.get('emoji')),u['id'],STAFF.is_staff(u),badge_of))
     gif=GIFS.clean_gif(b.get('gif'))
     if path=='/api/chat':return self._json(200,CHAT.view(CHAT.post({**u,'vip':ACCOUNTS.is_vip(u)},b.get('text'),reply_to=b.get('replyTo'),gif=gif),u['id'],STAFF.is_staff(u),badge_of))
     to=ACCOUNTS.find(b.get('to'))
     m=DMS.send(u,to,b.get('text'),reply_to=b.get('replyTo'),gif=gif,blocked=bool(to) and (ACCOUNTS.is_blocked(to,u) or ACCOUNTS.is_blocked(u,to)))
     return self._json(200,dm_view(u,m))
    except (ChatError,GifError) as e:return self._json(e.status,{'error':str(e),**getattr(e,'extra',{})})
   if path=='/api/dm/read':
    u=ACCOUNTS.user(t);other=ACCOUNTS.find(b.get('with'))
    if other:DMS.mark_read(u['id'],other['id'])
    return self._json(200,{'ok':True})
   if path=='/api/block':return self._json(200,{'blocked':ACCOUNTS.set_block(t,b.get('username'),bool(b.get('block',True)))})
   if path.startswith('/api/staff/'):
    u=ACCOUNTS.user(t);act=path.rsplit('/',1)[1];ip=self.headers.get('X-Real-IP') or self.client_address[0];p=b.get('player')
    try:
     if act=='hide':return self._json(200,STAFF.hide(u,b.get('id'),bool(b.get('hidden',True)),ip))
     if act=='delete':return self._json(200,STAFF.delete(u,b.get('id'),ip))
     if act=='announce':return self._json(200,STAFF.announce(u,b.get('text'),ip))
     if act=='mute':return self._json(200,STAFF.mute(u,p,b.get('hours'),b.get('reason'),ip))
     if act=='unmute':return self._json(200,STAFF.unmute(u,p,b.get('reason',''),ip))
     if act=='ban':return self._json(200,STAFF.ban(u,p,b.get('hours'),b.get('reason'),b.get('password'),ip))
     if act=='unban':return self._json(200,STAFF.unban(u,p,b.get('reason',''),ip))
     if act=='role':return self._json(200,STAFF.set_role(u,p,b.get('role'),b.get('password'),ip))
    except (StaffError,ChatError) as e:return self._json(e.status,{'error':str(e)})
    raise AccountError(404,'Nieznany adres API')
   if path=='/api/report':
    u=ACCOUNTS.user(t);target=ACCOUNTS.data['users'].get(ACCOUNTS._key(str(b.get('player',''))))
    try:
     evidence=None
     # Reporting a message attaches a copy of it: a lobby message, or a private message with up to 4 earlier ones
     # (the only way staff ever see private messages).
     if target and b.get('chatId') not in (None,''):
      m=CHAT.get(b.get('chatId'))
      if not m or m.get('name','').lower()!=target['username'].lower():raise ReportError(404,'No such message')
      evidence={'source':'lobby','messages':[{'id':m['id'],'at':m['at'],'from':m['name'],'text':m['text'],'gif':(m.get('gif') or {}).get('url')}]}
     elif target and b.get('dmId') not in (None,''):
      try:ev=DMS.evidence(u['id'],target['id'],b.get('dmId'))
      except ChatError as e:raise ReportError(e.status,str(e))
      names={u['id']:u['username'],target['id']:target['username']}
      evidence={'source':'dm','messages':[{**x,'from':names.get(x['from'],'?')} for x in ev]}
     rep=REPORTS.submit(u,target,b.get('category'),b.get('kind'),b.get('details',''),evidence=evidence);DISCORD.player_report(_report_post(rep,u,target,b.get('category'),b.get('kind'),b.get('details',''),evidence))
     return self._json(200,rep)
    except ReportError as e:return self._json(e.status,{'error':str(e)})
   if path=='/api/country':return self._json(200,{'country':ACCOUNTS.set_country(t,b.get('country'))})
   if path=='/api/terms/accept':return self._json(200,{'terms':ACCOUNTS.accept_terms(t,b.get('version'))})
   # Host a server (docs/SERVER-HOSTING.md, server_package.py): self-service server keys, shown once.
   if path=='/api/host/keys':
    u=ACCOUNTS.user(t)
    if ACCOUNTS.terms_required(u):raise AccountError(403,'Accept the Terms first')
    try:key,entry=CLASSES.create(u['id'],u['username'],b.get('name'))
    except ValueError as e:raise AccountError(400,str(e))
    ADMIN.audit(u['username'],'host.key','',{'name':entry['name'],'id':entry['id']},self._ip())
    return self._json(200,{'key':key,'entry':entry,'keys':CLASSES.mine(u['id'])})
   if path=='/api/host/keys/revoke':
    u=ACCOUNTS.user(t)
    try:CLASSES.revoke(u['id'],str(b.get('id') or ''))
    except ValueError as e:raise AccountError(404,str(e))
    ADMIN.audit(u['username'],'host.key.revoke','',{'id':str(b.get('id'))[:12]},self._ip())
    return self._json(200,{'keys':CLASSES.mine(u['id'])})
   if path=='/api/oauth/unlink':return self._json(200,{'linked':ACCOUNTS.unlink_identity(t,str(b.get('provider') or ''))})
   if path=='/api/password':ACCOUNTS.change_password(t,b.get('current'),b.get('password'));return self._json(200,{'ok':True})
   if path=='/api/avatar':ACCOUNTS.set_avatar(t,b.get('avatar'));return self._json(200,{'ok':True})
   if path=='/api/banner':ACCOUNTS.set_banner(t,b.get('banner'));return self._json(200,{'ok':True})
   if path=='/api/gif/fav':
    try:return self._json(200,{'favs':ACCOUNTS.toggle_gif_fav(t,GIFS.clean_fav(b.get('gif')),bool(b.get('on')))})
    except GifError as e:return self._json(e.status,{'error':str(e)})
   if path=='/api/friends/add':return self._json(200,{'ok':True,**ACCOUNTS.add_friend(t,b.get('username'))})
   if path=='/api/friends/accept':return self._json(200,{'ok':True,**ACCOUNTS.accept_friend(t,b.get('username'))})
   if path=='/api/friends/cancel':return self._json(200,{'ok':True,**ACCOUNTS.cancel_friend(t,b.get('username'))})
   if path=='/api/friends/decline':return self._json(200,{'ok':True,**ACCOUNTS.decline_friend(t,b.get('username'),bool(b.get('block')))})
   if path=='/api/friends/remove':ACCOUNTS.remove_friend(t,b.get('username'));return self._json(200,{'ok':True})
   if path=='/api/presence':ACCOUNTS.heartbeat(t,b.get('where'));return self._json(200,{'online':ACCOUNTS.online()})
   raise AccountError(404,'Nieznany adres API')
  except AccountError as e:return self._json(e.status,{'error':str(e),**e.extra})
  except PacError as e:return self._json(e.status,{'error':str(e)})
  except (ValueError,TypeError) as e:return self._json(400,{'error':'Nieprawidłowe dane: '+str(e)})
 # Links in the mails (mail.py): confirm the address, lock the account down, unsubscribe. They open in a browser, so
 # each answers with a page that moves on to the launcher (?mail=<result>) or a small page of its own.
 def _mail_link(self,method,path):
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
  def back(result):return self._send(200,f'<!doctype html><meta charset="utf-8"><title>AAO285</title><script>location.replace("/?mail={result}")</script><a href="/?mail={result}">Continue</a>','text/html; charset=utf-8')
  try:
   if path=='/api/mail/verify':ACCOUNTS.confirm_link(q.get('t'));return back('verified')
   if path=='/api/mail/lock' and method!='POST':
    t=html.escape(str(q.get('t') or ''))
    return self._send(200,f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lock down your account · AAO285</title><body style="background:#0B0E12;color:#AEB5BD;font:15px Segoe UI,Arial,sans-serif;text-align:center;padding:60px 20px"><h1 style="color:#fff;font-size:22px">Lock down your AAO285 account?</h1><p>Every device is signed out and a link to set a new password goes to your email.</p><form method="post" action="/api/mail/lock?t={t}"><button style="background:#D9A441;color:#15181C;border:0;border-radius:8px;padding:14px 30px;font:600 14px Segoe UI,Arial;text-transform:uppercase;letter-spacing:1px;cursor:pointer">Lock down my account</button></form>','text/html; charset=utf-8')
   if path=='/api/mail/lock':
    u=ACCOUNTS.lock_down(q.get('t'))
    if u.get('email'):MAIL.event('password.reset',u,{'username':u['username'],'reset_url':MAIL.url('/#/reset/'+ACCOUNTS.reset_link(u)),**FLOWS._where()})
    return back('locked')
   if path=='/api/mail/unsubscribe':
    u=ACCOUNTS.by_id(q.get('u'));c=q.get('c')
    if not u or not MAIL.check_unsub(u['id'],c,q.get('s')):return self._send(400,'Bad unsubscribe link','text/plain; charset=utf-8')
    from mail import OPTIONAL
    with ACCOUNTS.lock:u['settings'][OPTIONAL[c]]=False;ACCOUNTS._save()
    label={'social':'friend and profile emails','progress':'rank and honor emails'}[c]
    return self._send(200,f'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unsubscribed</title><body style="background:#0B0E12;color:#AEB5BD;font:15px Segoe UI,Arial,sans-serif;text-align:center;padding:60px 20px"><h1 style="color:#fff;font-size:22px">Unsubscribed</h1><p>{u["username"]} will not get {label} any more. You can turn them back on in the launcher settings.</p><p><a style="color:#D9A441" href="/#/account">Open settings</a></p>','text/html; charset=utf-8')
  except AccountError:return back('expired')
  return self._send(404,'Not found','text/plain')
 # Clans: GET /api/clans (tracker), /api/clans/me (own clan, invites, requests), /api/clans/<tag> (profile + the
 # viewer's relation); POST /api/clans/<action> with the session cookie. POSTs must come from this origin (Origin header
 # equal to the Host) as JSON, so another site cannot send them with the player's cookie.
 def _clans(self,method,path,t):
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));rest=urllib.parse.unquote(path[len('/api/clans'):].lstrip('/'))
  try:
   if method=='POST':ACCOUNTS.check_review(ACCOUNTS.user(t))  # waiting accounts cannot make or change clans (audit 4 Nov)
   if method=='GET':
    if not rest:return self._json(*STATS.handle('/api/stats/clans',urllib.parse.urlsplit(self.path).query,t))
    if rest=='me':return self._json(200,CLANS.mine(ACCOUNTS.user(t)))
    status,body=STATS.handle('/api/stats/clan/'+urllib.parse.quote(rest,safe=''),'',t)
    if status==200:
     try:body['viewer']=CLANS.viewer(ACCOUNTS.user(t),rest)
     except AccountError:body['viewer']=None
    return self._json(status,body)
   origin=self.headers.get('Origin');host=self.headers.get('Host','')
   if (origin and urllib.parse.urlsplit(origin).netloc!=host) or 'application/json' not in (self.headers.get('Content-Type') or ''):return self._json(403,{'error':'Cross-site request refused'})
   u=ACCOUNTS.user(t);b=self._body();p=b.get('player');tag=b.get('tag');ip=self.headers.get('X-Real-IP') or self.client_address[0]
   def _create():
    r=CLANS.create(u,tag,b.get('name'),b.get('description',''),bool(b.get('open')),b.get('country'))
    c=CLANS.clans.get(str(tag or '').upper())
    if c:DISCORD.clan_created(c,u['username'])
    return r
   acts={'create':_create,
    'invite':lambda:CLANS.invite(u,p),'revoke':lambda:CLANS.revoke(u,p),'accept':lambda:CLANS.accept(u,tag),'decline':lambda:CLANS.decline(u,tag),
    'request':lambda:CLANS.request(u,tag),'cancel':lambda:CLANS.cancel_request(u,tag),'approve':lambda:CLANS.answer(u,p,True),'reject':lambda:CLANS.answer(u,p,False),
    'leave':lambda:CLANS.leave(u),'kick':lambda:CLANS.kick(u,p),'role':lambda:CLANS.set_role(u,p,b.get('role')),'transfer':lambda:CLANS.transfer(u,p),
    'disband':lambda:CLANS.disband(u,b.get('confirm')),'settings':lambda:CLANS.settings(u,{k:b[k] for k in ('description','open','discord','country') if k in b}),
    # the clan's own avatar and banner (owner, 12 Nov 2026): a data URL, or null to remove it
    'retag':lambda:CLANS.set_tag(u,b.get('newTag')),   # the leader's own tag change, once per 24 h
    'logo':lambda:CLANS.set_image(u,'logo',b.get('logo')),'banner':lambda:CLANS.set_image(u,'banner',b.get('banner'))}
   if rest in ('staff/rename','staff/disband','staff/images'):
    if not STAFF.can(u,'clan.manage'):return self._json(403,{'error':'Your role does not allow this'})
    reason=' '.join(str(b.get('reason') or '').split())[:300]
    if len(reason)<3:return self._json(400,{'error':'Give a reason'})
    r=CLANS.staff_rename(tag,b.get('name'),b.get('newTag')) if rest=='staff/rename' else CLANS.staff_clear_images(tag) if rest=='staff/images' else CLANS.staff_disband(tag)
    STAFF.audit(u,'clan.'+rest.split('/')[1],str(tag),{**r,'reason':reason},ip);return self._json(200,r)
   if rest not in acts:return self._json(404,{'error':'Unknown clan action'})
   return self._json(200,acts[rest]())
  except ClanError as e:return self._json(e.status,{'error':str(e)})
 # Bug reports (bugs.py, docs/BUG-REPORTS.md). POST /api/bugs sends one (signed in or guest); GET /api/bugs/mine,
 # POST /api/bugs/seen and /api/bugs/<id>/comment for the reporter; GET /api/bugs (inbox), /api/bugs/<id>,
 # /api/bugs/<id>/screenshot and POST /api/bugs/<id>/update for staff (bug.view / bug.manage). POSTs: same origin, JSON.
 def _claims(self,method,path,t):
  # GET /api/honor-claims/mine: can I claim, my claims; POST /api/honor-claims: send one (signed in, same origin, JSON)
  try:
   u=ACCOUNTS.user(t)
   if method=='GET' and path.endswith('/mine'):return self._json(200,CLAIMS.mine(u))
   if method=='POST' and path=='/api/honor-claims':
    if cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})
    c=CLAIMS.submit(u,self._body())
    try:DISCORD.honor_claim(c,CLAIMS.screenshot(c),then=lambda tid,cid=c['id']:CLAIMS.set_thread(cid,tid))
    except Exception as e:print('discord honor claim:',repr(e),flush=True)
    return self._json(200,{'id':c['id'],'status':c['status']})
   return self._json(405,{'error':'Method not allowed'})
  except ClaimError as e:return self._json(e.status,{'error':str(e)})
  except AccountError as e:return self._json(getattr(e,'status',401) or 401,{'error':str(e)})
 def _bugs(self,method,path,t):
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));rest=path[len('/api/bugs'):].strip('/');ip=self.headers.get('X-Real-IP') or self.client_address[0]
  def who():
   try:return ACCOUNTS.user(t)
   except AccountError:return None
  try:
   if method=='POST':
    if cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})  # host names compared, so a proxy port does not matter
    b=self._body()
    if not rest:
     r=BUGS.submit(who(),b,ip);bug=BUGS.get(r['id']) or r;DISCORD.bug_report(bug,(who() or {}).get('username'))
     return self._json(200,r)
    u=ACCOUNTS.user(t)
    if rest=='seen':return self._json(200,BUGS.mark_seen(u))
    m=re.fullmatch(r'(\d+)/(comment|update)',rest)
    if not m:return self._json(404,{'error':'Unknown bug report address'})
    bug=BUGS.get(m.group(1))
    if not bug:return self._json(404,{'error':'No such bug report'})
    staff=STAFF.can(u,'bug.manage')
    if m.group(2)=='comment':
     if not staff and not BUGS.owns(u,bug):return self._json(403,{'error':'Your role does not allow this'})
     c=BUGS.comment(bug['id'],u['username'],b.get('text'),public=bool(b.get('public')),staff=staff)
     if staff:STAFF.audit(u,'bug.comment',str(bug['id']),{'public':c['public'],'text':c['text'][:300]},ip)
     return self._json(200,BUGS.view(bug,staff=staff) if staff else {'comment':c})
    if not staff:return self._json(403,{'error':'Your role does not allow this'})
    names={x['username'].lower() for x in ACCOUNTS.data['users'].values() if STAFF.can(x,'bug.view')}
    v,ch=BUGS.update(bug['id'],u['username'],status=b.get('status'),assignee=b['assignee'] if 'assignee' in b else Ellipsis,duplicate_of=b.get('duplicateOf'),staff_names=names)
    if ch:STAFF.audit(u,'bug.update',str(bug['id']),ch,ip)
    return self._json(200,v)
   if rest=='mine':return self._json(200,{'reports':BUGS.mine(ACCOUNTS.user(t))})
   u=ACCOUNTS.user(t);staff=STAFF.can(u,'bug.view')
   if not rest:
    if not staff:return self._json(403,{'error':'Your role does not allow this'})
    out=BUGS.query({**q,'me':u['username']})
    out['staff']=sorted(x['username'] for x in ACCOUNTS.data['users'].values() if STAFF.can(x,'bug.view'));out['statuses']=list(BUG_STATUSES)
    return self._json(200,out)
   m=re.fullmatch(r'(\d+)(/screenshot)?',rest)
   bug=BUGS.get(m.group(1)) if m else None
   if not bug:return self._json(404,{'error':'No such bug report'})
   if not staff and not BUGS.owns(u,bug):return self._json(403,{'error':'Your role does not allow this'})
   if m.group(2):
    shot=BUGS.screenshot(bug)
    if not shot:return self._json(404,{'error':'No screenshot'})
    return self._send(200,shot[0],shot[1],headers=[('X-Content-Type-Options','nosniff'),('Content-Security-Policy',"default-src 'none'")])
   return self._json(200,BUGS.view(bug,staff=staff))
  except BugError as e:return self._json(e.status,{'error':str(e)})
 # Suggestions (suggestions.py): GET /api/ideas?sort=top|new&status=&category=&mine=1&q= (signed out: read only);
 # POST /api/ideas (new idea), /api/ideas/<id>/vote {on}, /api/ideas/seen; staff: /api/ideas/<id>/update {status, answer, hidden}.
 def _ideas(self,method,path,t):
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query));rest=path[len('/api/ideas'):].strip('/');ip=self.headers.get('X-Real-IP') or self.client_address[0]
  try:
   if method=='GET':
    try:u=ACCOUNTS.user(t) if t else None
    except AccountError:u=None
    staff=bool(u) and STAFF.can(u,'idea.manage')
    if rest:return self._json(404,{'error':'Unknown address'})
    out=IDEAS.board(u,sort=q.get('sort','top'),status=q.get('status',''),category=q.get('category',''),mine=q.get('mine')=='1',staff=staff,q=q.get('q',''))
    out['staff']=staff;out['signedIn']=bool(u);return self._json(200,out)
   if method!='POST':return self._json(405,{'error':'Method not allowed'})
   if cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})
   b=self._body();u=ACCOUNTS.user(t)
   if not rest:
    ACCOUNTS.check_review(u)
    if ACCOUNTS.active_mute(u):return self._json(403,{'error':'You are muted and cannot post right now'})
    return self._json(200,IDEAS.submit(u,b))
   if rest=='seen':return self._json(200,IDEAS.mark_seen(u))
   m=re.fullmatch(r'(\d+)/(vote|update|delete)',rest)
   if not m:return self._json(404,{'error':'Unknown address'})
   if m.group(2)=='vote':ACCOUNTS.check_review(u);return self._json(200,IDEAS.vote(u,m.group(1),bool(b.get('on',True))))
   if not STAFF.can(u,'idea.manage'):return self._json(403,{'error':'Your role does not allow this'})
   if m.group(2)=='delete':
    if not STAFF.can(u,'chat.announce'):return self._json(403,{'error':'Your role does not allow this'})
    s=IDEAS.get(m.group(1));r=IDEAS.delete(m.group(1));STAFF.audit(u,'idea.delete',m.group(1),{'title':(s or {}).get('title')},ip);return self._json(200,r)
   v,ch=IDEAS.update(m.group(1),u['username'],status=b.get('status'),answer=b.get('answer'),hidden=b.get('hidden'))
   if ch:STAFF.audit(u,'idea.update',m.group(1),ch,ip)
   return self._json(200,v)
  except SuggestionError as e:return self._json(e.status,{'error':str(e)})
 # Account approvals on play (owner, 4 Nov): admins (Game Admin and up) see who waits and approve or reject, as in the
 # console (Players > Approvals). GET /api/staff/review; POST {player, status: approved|rejected, reason}.
 def _staff_review(self,method,t):
  u=ACCOUNTS.user(t);ip=self.headers.get('X-Real-IP') or self.client_address[0]
  if not STAFF.can(u,'account.review'):return self._json(403,{'error':'Your role does not allow this'})
  if method=='GET':
   rows=[{'username':r['username'],'country':r.get('country'),'created':r.get('created'),'emailVerified':bool((ACCOUNTS.find(r['username']) or {}).get('emailVerified')),
          'providers':r.get('providers',[]),'review':r.get('review')} for r in ACCOUNTS.review_queue()]
   return self._json(200,{'rows':rows,'enabled':bool(MAIL.cfg.get('review'))})
  if method!='POST':return self._json(405,{'error':'Method not allowed'})
  if cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})
  b=self._body();st=b.get('status');reason=str(b.get('reason') or '').strip()[:300];name=str(b.get('player') or '')
  if st not in ('approved','rejected'):return self._json(400,{'error':'Choose approve or reject'})
  if st=='rejected' and len(reason)<3:return self._json(400,{'error':'Give a reason for the rejection (it goes to the player)'})
  target=ACCOUNTS.find(name)
  if not target or (target.get('review') or {}).get('status')!='pending':return self._json(404,{'error':'This account is not waiting for approval'})
  r=ACCOUNTS.set_review(target['username'],st,reason,u['username']);STAFF.audit(u,'review.'+st,target['username'],{'reason':reason} if reason else None,ip)
  return self._json(200,{'ok':True,'review':r,'waiting':len(ACCOUNTS.review_queue())})
 # Ranked matchmaking (matchmaking.py). Players: GET /api/mm/state (poll), /api/mm/history/<name>; POST /api/mm/queue
 # {mode}, /leave, /accept {id}, /decline {id}, /ban {match,map}, /party/invite {player}, /party/accept|decline {leader},
 # /party/leave, /party/kick {player}. Public: GET /api/stats/ranked?mode=&season=&page= (website CORS like /api/stats/).
 # Match game servers (official key + the match's own key): GET /api/mm/server/<id>, POST /api/mm/server/<id> {event}.
 def _server_key_ok(self):
  key=self.headers.get('X-Tracker-Key','');return bool(TRACKER_KEY) and hmac.compare_digest(key,TRACKER_KEY)
 def _mm(self,method,path,t):
  q=dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
  try:
   m=re.fullmatch(r'/api/mm/server/(\d{1,9})',path)
   if m:
    key=self.headers.get('X-Tracker-Key','')
    if not TRACKER_KEY or not hmac.compare_digest(key,TRACKER_KEY):return self._json(403,{'error':'forbidden'})
    mk=self.headers.get('X-Match-Key','')
    if method=='GET':return self._json(200,MM.server_info(m.group(1),mk))
    ev=MM.server_event(m.group(1),mk,self._body())
    if ev.get('status')=='finished':DISCORD.match_result(MM.data['matches'].get(m.group(1)) or {},MM._name)
    return self._json(200,ev)
   if method=='GET' and path=='/api/stats/ranked':
    try:me=ACCOUNTS.user(t)['username']
    except AccountError:me=None
    return self._json(200,MM.leaderboard(q.get('mode','5v5'),q.get('season') or None,q.get('page',1),me=me))
   # one match for its page in the launcher (public, like the history: no address, password or chat in it)
   m=re.fullmatch(r'/api/mm/match/(\d{1,9})',path)
   if m and method=='GET':return self._json(200,MM.public_match(m.group(1)))
   if method=='GET' and path.startswith('/api/mm/history/'):
    return self._json(200,MM.history(urllib.parse.unquote(path.rsplit('/',1)[1]),q.get('mode') or None))
   u=ACCOUNTS.user(t)
   if method=='GET' and path=='/api/mm/state':return self._json(200,MM.state(u))
   if method!='POST':return self._json(404,{'error':'Unknown matchmaking address'})
   b=self._body();act=path[len('/api/mm/'):]
   if act in ('queue','party/invite','party/accept'):
    try:ACCOUNTS.check_review(u)
    except AccountError as e:return self._json(e.status,{'error':str(e)})
    try:MAINT.check_queue()
    except MaintenanceError as e:return self._json(e.status,{'error':str(e)})
   acts={'queue':lambda:MM.join_queue(u,str(b.get('mode','')),str(b.get('platform') or 'any')),'leave':lambda:MM.leave_queue(u),
         'accept':lambda:MM.accept(u,str(b.get('id',''))),'decline':lambda:MM.accept(u,str(b.get('id','')),ok=False),
         'ban':lambda:MM.ban(u,str(b.get('match','')),str(b.get('map',''))),'chat':lambda:MM.chat(u,str(b.get('match','')),b.get('text')),
         'party/invite':lambda:MM.party_invite(u,str(b.get('player',''))),'party/accept':lambda:MM.party_answer(u,str(b.get('leader','')),True),
         'party/decline':lambda:MM.party_answer(u,str(b.get('leader','')),False),'party/leave':lambda:MM.party_leave(u),
         'party/kick':lambda:MM.party_leave(u,kick=str(b.get('player','')))}
   if act not in acts:return self._json(404,{'error':'Unknown matchmaking action'})
   acts[act]();return self._json(200,MM.state(u))
  except MatchmakingError as e:return self._json(e.status,{'error':str(e),**e.extra})
 def end_headers_plain(self):super().end_headers()
 def send_head(self):
  # Byte ranges (206) for static files: browsers need them to seek in video and audio.
  rng=self.headers.get('Range','')
  m=re.fullmatch(r'bytes=(\d*)-(\d*)',rng.strip()) if rng else None
  path=self.translate_path(self.path)
  if not m or os.path.isdir(path) or not os.path.isfile(path):return super().send_head()
  size=os.path.getsize(path);a,b=m.group(1),m.group(2)
  start=int(a) if a else max(0,size-int(b or 0));end=int(b) if a and b else size-1;end=min(end,size-1)
  if start>end or start>=size:self.send_response(416);self.send_header('Content-Range',f'bytes */{size}');self.end_headers();return None
  f=open(path,'rb');f.seek(start);self.send_response(206);self.send_header('Content-Type',self.guess_type(path));self.send_header('Accept-Ranges','bytes')
  self.send_header('Content-Range',f'bytes {start}-{end}/{size}');self.send_header('Content-Length',str(end-start+1));self.end_headers()
  import io;data=f.read(end-start+1);f.close();return io.BytesIO(data)
 def do_GET(self):
  # Game traffic: the browser's UDP datagrams travel over this WebSocket (see udp_relay.py).
  if self.path.split('?')[0]=='/net':self.close_connection=True;return RELAY.serve(self)
  if self.path=='/api/net/status':return self._json(200,RELAY.status())
  if self.path.startswith('/api/'):return self._api('GET')
  # Shared Tracker links (/tracker, /tracker/<name>) open the launcher (nginx does the same on the VDS).
  if re.fullmatch(r'/tracker(/[^?]*)?',self.path.split('?')[0]):self.path='/launcher.html'
  # Account data never leaves through the static file handler.
  # (and the database: aac.db, its snapshot and the pre-migration .migrated copies, datastore.py)
  if re.search(r'aa-accounts|aa-pac|aa-stats|oauth\.json|aac\.db|aac-snapshot|\.migrated|\.sqlite',self.path):return self.send_error(404)
  # Android app (desktop/android/): Digital Asset Links for the Trusted Web Activity (nginx serves the same file).
  if self.path.split('?')[0]=='/.well-known/assetlinks.json':self.path='/well-known/assetlinks.json'
  super().do_GET()
 def _secure(self):
  # Behind nginx with HTTPS the cookies are Secure (never sent over plain http); local http:// development keeps working.
  return '; Secure' if (self.headers.get('X-Forwarded-Proto') or '').lower()=='https' else ''
 def _ip(self):return self.headers.get('X-Real-IP') or self.client_address[0]
 def send_response(self,code,message=None):
  self._status=code;super().send_response(code,message)
 def _limited_auth(self,path):
  """Sign-in and sign-up with brute-force limits (ratelimit.py): the body is read here once, then _api handles it."""
  try:self._peeked=self._body();self._last_body=self._peeked
  except AccountError as e:return self._json(e.status,{'error':str(e)})
  except ValueError:return self._json(400,{'error':'Bad request'})
  if not isinstance(self._peeked,dict):return self._json(400,{'error':'Bad request'})
  ip=self._ip();name=str(self._peeked.get('username') or '')[:64]
  try:
   if path=='/api/login-code/redeem':LIMITER.code_check(ip)
   elif path=='/api/login':LIMITER.check(ip,name)
   else:LIMITER.register_check(ip)
  except Limited as e:return self._send(429,json.dumps({'error':str(e),'retryAfter':e.retry_after}),'application/json; charset=utf-8',headers=[('Retry-After',str(e.retry_after))])
  self._status=None;self._api('POST')
  if path=='/api/login-code/redeem':
   if self._status==401:LIMITER.code_failed(ip)
  elif path=='/api/login':
   if self._status==200:LIMITER.succeeded(ip,name)
   elif self._status==401:LIMITER.failed(ip,name)
  elif self._status==200:LIMITER.registered(ip)
 def do_POST(self):
  self._peeked=None
  try:
   if self.path.startswith('/api/'):
    path=self.path.split('?')[0]
    if not path.startswith(CSRF_EXEMPT) and cross_site(self.headers):return self._json(403,{'error':'Cross-site request refused'})
    # Limits apply to everything that comes through nginx (X-Real-IP); direct local calls (tests, tools) are not limited.
    if path in AUTH_ROUTES:
     try:return self._limited_auth(path) if self.headers.get('X-Real-IP') else self._api('POST')
     finally:self._auth_log(path)
    return self._api('POST')
  finally:self._peeked=None
  if self.path!='/__test-result':self.send_error(404);return
  try:
   length=int(self.headers.get('Content-Length','0'))
   if not 0<length<=1048576:raise ValueError('Invalid report size')
   result=json.loads(self.rfile.read(length))
   run_id=result.get('runId','')
   if not re.fullmatch(r'[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}',run_id):raise ValueError('Invalid run ID')
   if result.get('status') not in ['RUNNING','PARTIAL','FAIL','PASS']:raise ValueError('Invalid status')
   destination=ROOT.parents[1]/'outputs'/('browser-init-'+run_id+'.json')
   destination.write_text(json.dumps(result,indent=2)+'\n')
   # Anyone who loads the game can post these: keep only the newest TEST_RESULTS_KEEP so the disk cannot be filled.
   try:
    old=sorted(destination.parent.glob('browser-init-*.json'),key=lambda p:p.stat().st_mtime)
    for p in old[:max(0,len(old)-TEST_RESULTS_KEEP)]:p.unlink(missing_ok=True)
   except OSError:pass
  except (ValueError,TypeError,AttributeError) as error:self.send_error(400,str(error));return
  self.send_response(204);self.end_headers()
 def end_headers(self):
  self.send_header('Cross-Origin-Opener-Policy','same-origin')
  self.send_header('Cross-Origin-Embedder-Policy','require-corp')
  self.send_header('Cache-Control','no-store')
  super().end_headers()
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8766)
 # Cross-play: dedicated servers' ports open as real UDP sockets for the native PC client (host and port offset).
 parser.add_argument('--udp-host',default=os.environ.get('AAC_UDP_HOST','0.0.0.0'));parser.add_argument('--udp-offset',type=int,default=int(os.environ.get('AAC_UDP_OFFSET','0')))
 args=parser.parse_args();RELAY.public_host=args.udp_host;RELAY.port_offset=args.udp_offset
 print(f'http://127.0.0.1:{args.port}/launcher.html',flush=True)
 LOG.info('server.start',f'backend up on port {args.port}',{'port':args.port,'pid':os.getpid(),'python':sys.version.split()[0],'log_dir':LOG.directory or None})
 # errors nobody caught: background threads (matchmaking, mail, relay ...) and the main thread
 threading.excepthook=lambda a:LOG.exception('thread.crash',f'{getattr(a.thread,"name","?")}: {a.exc_type.__name__}: {a.exc_value}',a.exc_value,{'thread':getattr(a.thread,'name',None)})
 sys.excepthook=lambda t,e,tb:LOG.exception('server.crash',f'{t.__name__}: {e}',e,level='FATAL')
 def _stopping(sig,_frame):
  # systemd stop / restart: note it, then end exactly as before (the default action of the signal)
  LOG.info('server.stop','backend stopping',{'signal':signal.Signals(sig).name});signal.signal(sig,signal.SIG_DFL);os.kill(os.getpid(),sig)
 try:signal.signal(signal.SIGTERM,_stopping)
 except (ValueError,OSError):pass
 MM.start();FLOWS.start()
 # aao285.gg downloads: "AAO285 Launcher.zip" and the macOS / Linux symlinks follow latest.json by themselves (stable_downloads.py)
 try:
  import stable_downloads;stable_downloads.start_loop(os.environ.get('AAC_DOWNLOADS_DIR',stable_downloads.DEFAULT_DIR),log=lambda m:LOG.info('downloads.note',str(m)))
  # the self-service server package (server_package.py): zip of the server + game-file manifest under downloads/server/
  import server_package;server_package.start_loop(os.environ.get('AAC_DOWNLOADS_DIR',stable_downloads.DEFAULT_DIR),os.environ.get('AAC_GAME_ROOT',''),log=lambda m:LOG.info('downloads.note',str(m)))
 except Exception as e:LOG.warn('downloads.off','stable downloads: off ('+str(e)+')')
 ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
