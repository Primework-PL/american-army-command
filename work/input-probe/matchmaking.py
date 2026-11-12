"""Ranked matchmaking for AAO285 (owner's request 2026-11-03, design in docs/COMPETITIVE-PLAN.md).

Flow: queue (1v1, 4v4, 5v5; alone or as a party) -> match found -> ready check (30 s, everyone must accept) ->
lobby with map veto (captains ban in turns, one map left) -> a reserved game server is started for the match and
locked (game password + roster) -> players connect from the launcher -> the game server reports the result ->
Elo update, match record, season leaderboard.

Store (aa-matchmaking.json in the data dir, written atomically, mode 600):
 season:   current season id
 seasons:  [{id,name,start,end}]
 ratings:  {season: {mode: {account id: {r, n, w, l, d, peak, last}}}}   r = MMR (Elo), n = rated matches
 matches:  {id: match}   (see _new_match; finished ones are kept, the oldest trimmed past KEEP_MATCHES)
 penalties:{account id: {events:[[ts,kind]], until, reason}}
 next:     next match number
Queues, parties and ready checks live in memory only (a restart empties the queues; matches survive).

Elo: standard Elo with team rating = the team's average MMR, expected score E = 1/(1+10^((Rb-Ra)/400)), result S (1 win,
0.5 draw, 0 loss), each player moves by K*(S-E) with K by his rated matches (placement K=50 for the first 10, 40 up to
30, then 32). MMR starts at 1000, floor 100. The visible level 1-10 follows the MMR (LEVELS); during the first
PLACEMENT matches the level is hidden ("placement"). New season: soft reset r = 1000 + (r-1000)/2, n = 0.

Server allocation is behind a small interface (allocate(match) -> server dict, release(match)); see the allocator
classes at the end: PoolAllocator (production: reserved ids mm1..mm4 through the root helper aac-control),
LocalAllocator (development: starts node aa-server.mjs itself) and StubAllocator (tests, UI work without the engine)."""
import itertools,json,os,random,re,secrets,subprocess,threading,time
from datastore import Store
from pathlib import Path

# Two server configs (owner, 4 Nov): 1v1 on small maps, 7 rounds (first to 4, 3-min rounds); 4v4 and 5v5 share one
# config for the big maps: first to 13 round wins (at most 25 rounds), 4-min rounds. A match ends at more than
# rounds/2 wins (match-mode.mjs), so 'rounds' is the most a match can last and wins = rounds//2+1.
TEAM_CONFIG={'rounds':25,'timeLimit':4}
MODES={'1v1':{'team':1,'rounds':7,'timeLimit':3},'4v4':{'team':4,**TEAM_CONFIG},'5v5':{'team':5,**TEAM_CONFIG}}
MODE_ORDER=('1v1','4v4','5v5')
# Development only: shorter matches for local tests (AAC_MM_ROUNDS / AAC_MM_TIME_LIMIT for every mode).
for _m in MODES.values():
 if os.environ.get('AAC_MM_ROUNDS'):_m['rounds']=max(1,min(30,int(os.environ['AAC_MM_ROUNDS'])))
 if os.environ.get('AAC_MM_TIME_LIMIT'):_m['timeLimit']=max(1,min(60,int(os.environ['AAC_MM_TIME_LIMIT'])))
# Map pools. status 'confirmed' = runs on our dedicated server and browser clients join and play (verified);
# 'testing' = the map loads in the browser (free roam preload list recorded) but a dedicated-server match on it has not
# been verified. Only confirmed maps are in the active pool unless AAC_MM_TESTING_MAPS=1 (local tests, staff events).
# Pool Day ([mAAp] Pool Day by ruption & avalanche, community CQB map; its 2.8.5 package Maps/Pool_day.aao uses only
# stock 2.8.5 packages): added to the game root and verified 4 Nov (MAC), DEVICE-LOG "Pool Day".
# 4 Nov (MAC): every pool map verified on a local dedicated server with a browser client that loaded it (server travel,
# spawn) - DEVICE-LOG 2026-11-04 "free roam sweep"; SFSnakePlain co-op joined and spawned in the browser.
MAPS={'Urban_Assault':'confirmed','SFSnakePlain':'confirmed',
      'Tunnel':'confirmed','Insurgent_Camp':'confirmed','Pipeline':'confirmed','Rummage':'confirmed','Radio_Tower':'confirmed',
      'Bridge':'confirmed','Weapons_Cache':'confirmed','MOUT_McKenna':'confirmed','HQ_Raid':'confirmed','JRTC_Farm':'confirmed',
      'SFDockside':'confirmed','FLS':'confirmed','Mountain_Pass':'confirmed','Pool_day':'confirmed'}
# 7 Nov (MAC, OWNER-TASKS 22): eleven small community maps from the owner's archive load and run in browser free roam
# (preload lists recorded, thumbnails); the dedicated-server duel could not be verified that day (the MAC was at load 18,
# where browser clients cannot join at all) - 'testing' until a quiet-machine duel run confirms them. Not in any pool yet:
# the owner picks the 1v1 additions after that run (candidates by size: Pball, BigRoom, Bunker, GlassKillhouse,
# Depot_Cruchot, Capitol_Building_Maccam912, Office_Ambush_Overburned).
MAPS.update({m:'testing' for m in ('Pball','BigRoom','Bunker','GlassKillhouse','Depot_Cruchot','Capitol_Building_Maccam912',
      'Office_Ambush_Overburned','Army_Raid','Breakdown','Insanity','Residence26P')})
# 1v1 (owner, 4 Nov): small maps only; SF Snake Plain (big co-op map with bots) is out, MOUT McKenna in, Pool Day 8th.
TEAM_POOL=['Urban_Assault','Bridge','Weapons_Cache','MOUT_McKenna','HQ_Raid','JRTC_Farm','SFDockside','FLS','Mountain_Pass']
POOLS={'1v1':['Urban_Assault','MOUT_McKenna','Tunnel','Insurgent_Camp','Pipeline','Rummage','Radio_Tower','Pool_day'],
       # 4v4 and 5v5: one pool of the big maps (SF Snake Plain is a co-op map with bots: not ranked)
       '4v4':TEAM_POOL,'5v5':TEAM_POOL}
START=1000;FLOOR=100;PLACEMENT=10
# Visible level from MMR (FACEIT-like 1-10 scale, our own insignia): level n from LEVELS[n-1].
LEVELS=(100,501,751,901,1051,1201,1351,1531,1751,2001)
# 30 s to accept (owner, 9 Nov 2026: "daj 30 sekund na zaakceptowanie wszystkim graczom"; the match-found track is 30 s)
READY_SECONDS=int(os.environ.get('AAC_MM_READY_SECONDS') or 30)
BAN_SECONDS=int(os.environ.get('AAC_MM_BAN_SECONDS') or 15)
CHAT_MAX_LEN,CHAT_KEEP,CHAT_MIN_GAP=300,80,1.0   # match chat: message length, messages kept per match, burst guard
SERVER_WAIT=int(os.environ.get('AAC_MM_SERVER_WAIT') or 240)     # allocation -> server listed on the relay
RELEASE_AFTER=int(os.environ.get('AAC_MM_RELEASE_AFTER') or 90)   # result -> server stopped (players see the score)
MAX_MATCH_SECONDS=int(os.environ.get('AAC_MM_MAX_MATCH') or 2*3600)
# Ready check penalties: declines / no-accepts in the last 24 h -> cooldown seconds (escalating).
DECLINE_COOLDOWN=(60,300,900,3600,7200)
NOSHOW_COOLDOWN=1800;LEAVE_COOLDOWN=1800
PARTY_MAX=5;PARTY_INVITE_SECONDS=300;KEEP_MATCHES=5000
TEAM_NAMES=('Team A','Team B')
# Match server regions (docs/REGIONS.md, owner 7 Nov: "wybierało graczom najlepsze serwery wedle lokalizacji i
# informowało co to za serwer"). 'pl' = the central VDS (Wrocław); other regions are nodes that report a match pool.
REGION_INFO={'pl':{'country':'pl','city':'Wrocław'},'us':{'country':'us','city':'Ashburn'},'br':{'country':'br','city':'São Paulo'}}
AMERICAS={'us','ca','mx','gt','bz','sv','hn','ni','cr','pa','cu','do','ht','jm','pr','tt','bs','bb','ag','dm','gd','kn','lc','vc','bm','ky','tc','vg','vi','aw','cw','sx','gl',
          'br','ar','cl','co','pe','ve','ec','uy','py','bo','gy','sr','gf','fk'}
SOUTH_AMERICA={'br','ar','cl','co','pe','ve','ec','uy','py','bo','gy','sr','gf','fk'}
def region_of_country(c):
 c=str(c or '').lower()
 if c in SOUTH_AMERICA:return 'br'
 if c in AMERICAS:return 'us'
 return 'pl'
def pick_region(countries,available=('pl',)):
 """The region most of the players are closest to, among the regions that can host a match now; ties and unknown
 countries go to the central 'pl'. Returns (wanted, chosen)."""
 votes={}
 for c in countries:votes[region_of_country(c)]=votes.get(region_of_country(c),0)+1
 wanted=max(votes,key=lambda r:(votes[r],r=='pl')) if votes else 'pl'
 chosen=wanted if wanted in available else ('us' if wanted=='br' and 'us' in available else 'pl')
 return wanted,chosen
# Cross-play (owner, 2026-11-03): browser, desktop launcher and native PC players share the same queues and servers. The
# queue entry keeps the platform for a possible "mobile only" option later; matching ignores it.
PLATFORMS=('any','browser','desktop','native','mobile')
ID=re.compile(r'^\d{1,9}$')

class MatchmakingError(Exception):
 def __init__(self,status,message,extra=None):super().__init__(message);self.status=status;self.extra=extra or {}

def level_of(r):
 lv=1
 for i,lo in enumerate(LEVELS):
  if r>=lo:lv=i+1
 return lv
def expected(a,b):return 1/(1+10**((b-a)/400))
def k_factor(n):return 50 if n<PLACEMENT else 40 if n<30 else 32
def elo_deltas(teams,ratings,score):
 """teams: [[uid..],[uid..]]; ratings: uid -> {r,n}; score: [a,b] round wins. Returns uid -> integer change."""
 avg=[sum(ratings[u]['r'] for u in t)/len(t) for t in teams]
 s0=1.0 if score[0]>score[1] else 0.0 if score[0]<score[1] else 0.5
 out={}
 for ti,t in enumerate(teams):
  e=expected(avg[ti],avg[1-ti]);s=s0 if ti==0 else 1-s0
  for u in t:
   d=round(k_factor(ratings[u]['n'])*(s-e))
   if s==1 and d<1:d=1
   if s==0 and d>-1:d=-1
   out[u]=d
 return out
def best_split(entries,size):
 """Split queue entries (each {uids, mmr}) into two teams of `size` players, parties kept together, with the closest
 average MMR. Returns (teamA entries, teamB entries) or None."""
 n=len(entries);best=None
 for mask in range(1<<n):
  if mask&1:continue  # symmetry: entry 0 always in team B
  a=[entries[i] for i in range(n) if mask>>i&1];b=[entries[i] for i in range(n) if not mask>>i&1]
  if sum(len(e['uids']) for e in a)!=size or sum(len(e['uids']) for e in b)!=size:continue
  sa=sum(e['mmr']*len(e['uids']) for e in a)/size;sb=sum(e['mmr']*len(e['uids']) for e in b)/size;diff=abs(sa-sb)
  if best is None or diff<best[0]:best=(diff,a,b)
 return (best[1],best[2]) if best else None

class Matchmaking:
 def __init__(self,path,accounts,allocator=None,find_server=None,clock=time.time,testing_maps=None):
  self.path=Path(path) if path else None;self.accounts=accounts;self.lock=threading.RLock();self.clock=clock
  self.allocator=allocator or StubAllocator();self.find_server=find_server or (lambda match_id:None)
  self.testing_maps=os.environ.get('AAC_MM_TESTING_MAPS')=='1' if testing_maps is None else testing_maps
  # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py)
  self.store=Store(self.path,'matchmaking') if self.path else None
  d=(self.store.load() if self.store else None) or {}
  self.data={'season':d.get('season',1),'seasons':d.get('seasons') or [{'id':1,'name':'Season 1','start':int(clock()),'end':None}],
             'ratings':d.get('ratings',{}),'matches':d.get('matches',{}),'penalties':d.get('penalties',{}),'next':d.get('next',1)}
  self.queues={m:[] for m in MODES};self.ready={};self.parties={};self.party_of={};self.invites={}
  self._thread=None
 # ---------- store ----------
 def _save(self):
  if not self.store:return
  self.store.save(self.data)
 def _season(self):return str(self.data['season'])
 def rating(self,uid,mode,season=None):
  s=self.data['ratings'].setdefault(str(season or self._season()),{}).setdefault(mode,{})
  return s.get(uid) or {'r':START,'n':0,'w':0,'l':0,'d':0,'peak':START,'last':None}
 def _set_rating(self,uid,mode,rec):self.data['ratings'].setdefault(self._season(),{}).setdefault(mode,{})[uid]=rec
 def rating_view(self,uid,mode,season=None):
  x=self.rating(uid,mode,season);placed=x['n']>=PLACEMENT
  return {'elo':x['r'] if placed else None,'mmr':x['r'],'level':level_of(x['r']) if placed else None,'matches':x['n'],'wins':x['w'],'losses':x['l'],'draws':x['d'],
          'placementLeft':max(0,PLACEMENT-x['n']),'peak':x['peak'] if placed else None}
 def card_rating(self,uid,mode='5v5'):
  """Public native-card level; use tracker thresholds, never expose placement MMR."""
  if mode not in MODES:raise MatchmakingError(400,'Unknown ranked mode')
  with self.lock:
   x=self.data['ratings'].get(self._season(),{}).get(mode,{}).get(uid)
   if not x or x['n']<PLACEMENT:
    return {'mode':mode,'level':None,'progress':0.0}
   lv=level_of(x['r'])
   progress=1.0 if lv==len(LEVELS) else max(0.0,min(1.0,(x['r']-LEVELS[lv-1])/(LEVELS[lv]-LEVELS[lv-1])))
   return {'mode':mode,'level':lv,'progress':progress}
 def pool(self,mode):return [m for m in POOLS[mode] if MAPS.get(m)=='confirmed' or self.testing_maps]
 # ---------- helpers ----------
 def _user(self,uid):return self.accounts.by_id(uid)
 def _name(self,uid):u=self._user(uid);return u['username'] if u else '?'
 def _penalty(self,uid):
  p=self.data['penalties'].get(uid)
  if p and p.get('until',0)>self.clock():return {'until':p['until'],'reason':p.get('reason')}
  return None
 def _punish(self,uid,kind):
  now=self.clock();p=self.data['penalties'].setdefault(uid,{'events':[]})
  p['events']=[e for e in p.get('events',[]) if e[0]>now-86400]+[[int(now),kind]]
  if kind=='decline':n=sum(1 for e in p['events'] if e[1]=='decline');secs=DECLINE_COOLDOWN[min(n,len(DECLINE_COOLDOWN))-1]
  else:secs=NOSHOW_COOLDOWN if kind=='noshow' else LEAVE_COOLDOWN
  p['until']=max(p.get('until',0),int(now+secs));p['reason']=kind
 def _busy(self,uid):
  """Where a player already is: ('queue', mode) / ('ready', id) / ('match', id) / None."""
  for m,q in self.queues.items():
   if any(uid in e['uids'] for e in q):return ('queue',m)
  for rid,rc in self.ready.items():
   if uid in rc['uids']:return ('ready',rid)
  for mid,m in self.data['matches'].items():
   if m['status'] in ('veto','starting','live') and uid in m['teams'][0]+m['teams'][1]:return ('match',mid)
  return None
 # ---------- parties ----------
 def _party(self,uid):pid=self.party_of.get(uid);return self.parties.get(pid) if pid else None
 def party_invite(self,user,name):
  with self.lock:
   other=self.accounts.find(name)
   if not other:raise MatchmakingError(404,'No such player')
   if other['id']==user['id']:raise MatchmakingError(400,'You cannot invite yourself')
   p=self._party(user['id'])
   if p and p['leader']!=user['id']:raise MatchmakingError(403,'Only the party leader invites')
   if self._party(other['id']):raise MatchmakingError(409,'This player is already in a party')
   if self.accounts.is_blocked(other,user):raise MatchmakingError(403,'This player does not accept invitations from you')
   if not p:
    pid=secrets.token_hex(4);p={'id':pid,'leader':user['id'],'members':[user['id']],'created':int(self.clock())};self.parties[pid]=p;self.party_of[user['id']]=pid
   if len(p['members'])>=PARTY_MAX:raise MatchmakingError(409,'The party is full')
   if self._busy(user['id']):raise MatchmakingError(409,'Leave the queue first')
   self.invites[(p['id'],other['id'])]=self.clock()
   return self.party_view(user['id'])
 def party_answer(self,user,leader_name,accept):
  with self.lock:
   leader=self.accounts.find(leader_name);p=self._party(leader['id']) if leader else None
   if not p or (p['id'],user['id']) not in self.invites:raise MatchmakingError(404,'No such invitation')
   at=self.invites.pop((p['id'],user['id']))
   if not accept:return {'ok':True}
   if self.clock()-at>PARTY_INVITE_SECONDS:raise MatchmakingError(410,'The invitation has expired')
   if self._party(user['id']):raise MatchmakingError(409,'Leave your party first')
   if self._busy(user['id']) or self._busy(p['leader']):raise MatchmakingError(409,'Leave the queue first')
   if len(p['members'])>=PARTY_MAX:raise MatchmakingError(409,'The party is full')
   p['members'].append(user['id']);self.party_of[user['id']]=p['id']
   return self.party_view(user['id'])
 def party_leave(self,user,kick=None):
  with self.lock:
   p=self._party(user['id'])
   if not p:return {'ok':True}
   target=user['id']
   if kick:
    k=self.accounts.find(kick)
    if p['leader']!=user['id']:raise MatchmakingError(403,'Only the party leader removes players')
    if not k or k['id'] not in p['members']:raise MatchmakingError(404,'Not in your party')
    target=k['id']
   b=self._busy(target)
   if b and b[0]!='queue':raise MatchmakingError(409,'Not while a match is on')
   self._leave_queue(p['leader'])
   p['members'].remove(target);self.party_of.pop(target,None)
   if not p['members'] or len(p['members'])==1:
    for u in p['members']:self.party_of.pop(u,None)
    self.parties.pop(p['id'],None)
    for key in [k for k in self.invites if k[0]==p['id']]:self.invites.pop(key,None)
   elif p['leader']==target:p['leader']=p['members'][0]
   return {'ok':True}
 def party_view(self,uid):
  p=self._party(uid)
  invites=[{'from':self._name(self.parties[pid]['leader']),'size':len(self.parties[pid]['members']),'at':int(at)} for (pid,u),at in self.invites.items()
           if u==uid and pid in self.parties and self.clock()-at<=PARTY_INVITE_SECONDS]
  if not p:return {'party':None,'invites':invites}
  return {'party':{'leader':self._name(p['leader']),'members':[self._player(u,None,uid) for u in p['members']],
                   'invited':[self._name(u) for (pid,u),at in self.invites.items() if pid==p['id'] and self.clock()-at<=PARTY_INVITE_SECONDS]},'invites':invites}
 # ---------- queue ----------
 def join_queue(self,user,mode,platform='any'):
  if mode not in MODES:raise MatchmakingError(400,'Unknown mode')
  with self.lock:
   p=self._party(user['id']);uids=p['members'] if p else [user['id']]
   if p and p['leader']!=user['id']:raise MatchmakingError(403,'Only the party leader starts the search')
   if len(uids)>MODES[mode]['team']:raise MatchmakingError(409,f'Your party is too big for {mode}')
   if not self.pool(mode):raise MatchmakingError(503,'No maps in this pool')
   for u in uids:
    b=self._busy(u)
    if b:raise MatchmakingError(409,'Already searching or in a match' if u==user['id'] else f'{self._name(u)} is already searching or in a match')
    pen=self._penalty(u)
    if pen:raise MatchmakingError(429,('You' if u==user['id'] else self._name(u))+' cannot search yet (cooldown)',{'penalty':pen})
    acc=self._user(u)
    if acc and self.accounts.active_ban(acc):raise MatchmakingError(403,'Banned players cannot play ranked')
   mmr=sum(self.rating(u,mode)['r'] for u in uids)/len(uids)
   # platform (browser / desktop / native / later mobile) is kept but not used: one cross-play queue for everyone
   plat=platform if platform in PLATFORMS else 'any'
   self.queues[mode].append({'id':secrets.token_hex(4),'uids':list(uids),'mode':mode,'since':self.clock(),'front':False,'mmr':mmr,'platform':plat})
   self.tick()
   return self.state(user)
 def _leave_queue(self,uid):
  for q in self.queues.values():
   for e in list(q):
    if uid in e['uids']:q.remove(e);return True
  return False
 def leave_queue(self,user):
  with self.lock:self._leave_queue(user['id']);return self.state(user)
 def _window(self,e,now):return 100+10*(now-e['since'])+(400 if e['front'] else 0)
 def _match_queue(self,mode):
  q=self.queues[mode];size=MODES[mode]['team'];need=2*size;now=self.clock()
  order=sorted(q,key=lambda e:(not e['front'],e['since']))
  for anchor in order:
   w=self._window(anchor,now)
   cands=[anchor]+[e for e in order if e is not anchor and abs(e['mmr']-anchor['mmr'])<=max(w,self._window(e,now))][:19]
   pick=self._fill(cands,need,size)
   if pick:
    for e in pick:q.remove(e)
    return pick
  return None
 def _fill(self,cands,need,size):
  # first combination (in queue order, anchor always in) that has exactly `need` players and splits into two teams
  def rec(i,chosen,total):
   if total==need:return chosen if best_split(chosen,size) else None
   for j in range(i,len(cands)):
    n=len(cands[j]['uids'])
    if total+n<=need:
     r=rec(j+1,chosen+[cands[j]],total+n)
     if r:return r
   return None
  return rec(1,[cands[0]],len(cands[0]['uids']))
 # ---------- ready check ----------
 def _start_ready(self,mode,entries):
  rid=secrets.token_hex(5);uids=[u for e in entries for u in e['uids']]
  self.ready[rid]={'id':rid,'mode':mode,'entries':entries,'uids':uids,'accepted':{u:False for u in uids},'deadline':self.clock()+READY_SECONDS,'created':self.clock()}
 def accept(self,user,rid,ok=True):
  with self.lock:
   rc=self.ready.get(rid)
   if not rc or user['id'] not in rc['uids']:raise MatchmakingError(404,'This match is no longer waiting for you')
   if ok:
    rc['accepted'][user['id']]=True
    if all(rc['accepted'].values()):self.ready.pop(rid);self._new_match(rc)
   else:self._fail_ready(rc,{user['id']})
   self._save_if_needed()
   return self.state(user)
 def _fail_ready(self,rc,bad):
  self.ready.pop(rc['id'],None)
  for u in bad:self._punish(u,'decline')
  for e in rc['entries']:
   if any(u in bad for u in e['uids']):continue
   e['front']=True;self.queues[rc['mode']].append(e)   # accepted players go back to the front, original wait time kept
  self._dirty=True
 # ---------- match ----------
 def _new_match(self,rc):
  mode=rc['mode'];size=MODES[mode]['team'];a,b=best_split(rc['entries'],size)
  teams=[[u for e in b for u in e['uids']],[u for e in a for u in e['uids']]]
  r={u:self.rating(u,mode) for t in teams for u in t}
  for t in teams:t.sort(key=lambda u:-r[u]['r'])
  avg=[round(sum(r[u]['r'] for u in t)/len(t)) for t in teams]
  mid=str(self.data['next']);self.data['next']+=1;now=self.clock();pool=self.pool(mode)
  m={'id':mid,'season':self.data['season'],'mode':mode,'status':'veto','created':int(now),'teams':teams,'captains':[t[0] for t in teams],'avg':avg,
     'mmr':{u:r[u]['r'] for u in r},'pool':pool,'bans':[],'turn':0 if avg[0]<=avg[1] else 1,'turnDeadline':now+BAN_SECONDS,'map':None,
     'server':None,'result':None,'elo':None,'events':[[int(now),'created']],'rounds':MODES[mode]['rounds'],'timeLimit':MODES[mode]['timeLimit'],'chat':[]}
  avail=('pl',)+tuple(self.allocator.regions() if hasattr(self.allocator,'regions') else ())
  m['regionWanted'],m['region']=pick_region([(self._user(u) or {}).get('country') for t in teams for u in t],avail)
  m['events'].append([int(now),'region '+m['region']+('' if m['region']==m['regionWanted'] else ' (wanted '+m['regionWanted']+')')])
  self.data['matches'][mid]=m
  if len(pool)==1:self._pick(m,pool[0])
  self._dirty=True;return m
 def ban(self,user,mid,mp,auto=False):
  with self.lock:
   m=self.data['matches'].get(str(mid))
   if not m or m['status']!='veto':raise MatchmakingError(409,'The map veto is over')
   team=m['turn']
   if not auto and m['captains'][team]!=user['id']:raise MatchmakingError(403,'Not your turn' if user['id'] in m['captains'] else 'Only the captain bans maps')
   left=self._left(m)
   if mp not in left:raise MatchmakingError(400,'This map is not in the pool any more')
   m['bans'].append({'map':mp,'team':team,'auto':auto,'at':int(self.clock())})
   left=self._left(m)
   if len(left)==1:self._pick(m,left[0])
   else:m['turn']=1-team;m['turnDeadline']=self.clock()+BAN_SECONDS
   self._dirty=True;self._save_if_needed()
   return self.state(user) if user else None
 def _left(self,m):banned={b['map'] for b in m['bans']};return [x for x in m['pool'] if x not in banned]
 def chat(self,user,mid,text):
  """Match chat (owner, 7 Nov): the two teams talk in the lobby from the map veto until the match ends."""
  text=re.sub(r'\s+',' ',str(text or '')).strip()[:CHAT_MAX_LEN]
  if not text:raise MatchmakingError(400,'Write something first')
  with self.lock:
   m=self.data['matches'].get(str(mid))
   if not m or user['id'] not in m['teams'][0]+m['teams'][1]:raise MatchmakingError(403,'You are not in this match')
   if m['status'] not in ('veto','starting','live'):raise MatchmakingError(409,'This match is over')
   q=m.setdefault('chat',[]);last=q[-1] if q else None
   if last and last['uid']==user['id'] and self.clock()-last['at']<CHAT_MIN_GAP and len(q)>=3 and all(x['uid']==user['id'] for x in q[-3:]):raise MatchmakingError(429,'Slow down')
   n=(last['n'] if last else 0)+1;team=0 if user['id'] in m['teams'][0] else 1
   q.append({'n':n,'at':int(self.clock()),'uid':user['id'],'name':user['username'],'country':user.get('country'),'team':team,'text':text})
   del q[:-CHAT_KEEP]
   self._dirty=True;self._save_if_needed()
   return self.state(user)
 def _pick(self,m,mp):
  m['map']=mp;m['status']='starting';m['turnDeadline']=None;m['events'].append([int(self.clock()),'map '+mp])
  m['serverKey']=secrets.token_hex(16);m['password']=secrets.token_hex(5)
  try:m['server']=self.allocator.allocate(m)
  except Exception as e:self._cancel(m,'no server: '+str(e)[:120]);return
  if not m['server']:self._cancel(m,'no free match server');return
  m['allocatedAt']=int(self.clock())
  if m['server'].get('instant'):m['status']='live';m['liveAt']=int(self.clock())
 def _cancel(self,m,reason,by=None):
  m['status']='cancelled';m['reason']=reason;m['endedAt']=int(self.clock());m['events'].append([int(self.clock()),'cancelled: '+reason+(' by '+by if by else '')])
  self._release(m)
 def _release(self,m):
  if m.get('server') and not m.get('released'):
   m['released']=int(self.clock())
   try:self.allocator.release(m)
   except Exception:pass
 # ---------- result from the game server ----------
 def server_info(self,mid,key):
  """For the match's game server (official key checked by the caller, match key here): roster with teams."""
  with self.lock:
   m=self._server_match(mid,key)
   return {'match':m['id'],'mode':m['mode'],'map':m['map'],'teamSize':MODES[m['mode']]['team'],'rounds':m['rounds'],'timeLimit':m['timeLimit'],'status':m['status'],
           'players':[{'name':self._name(u),'team':ti} for ti,t in enumerate(m['teams']) for u in t]}
 def _server_match(self,mid,key):
  import hmac
  m=self.data['matches'].get(str(mid))
  if not m or not m.get('serverKey') or not hmac.compare_digest(str(key or ''),m['serverKey']):raise MatchmakingError(403,'forbidden')
  return m
 def server_event(self,mid,key,body):
  """The game server says: 'live' (everyone is in, the match starts), 'result' (final score), 'noshow' (not everyone
  joined: cancelled, the missing players get a cooldown) or 'abandoned' (everybody left: cancelled, no penalty)."""
  with self.lock:
   m=self._server_match(mid,key);kind=str(body.get('event') or 'result')
   if m['status'] not in ('starting','live'):return {'ok':False,'status':m['status']}
   if kind=='live':
    m['status']='live';m.setdefault('liveAt',int(self.clock()));m['events'].append([int(self.clock()),'all players in'])
   elif kind=='noshow':
    present={str(n).lower() for n in body.get('present') or []}
    gone=[u for t in m['teams'] for u in t if self._name(u).lower() not in present]
    for u in gone:self._punish(u,'noshow')
    self._cancel(m,'not everyone joined: '+', '.join(self._name(u) for u in gone));m['noShow']=gone
   elif kind=='abandoned':self._cancel(m,'everybody left the server')   # crash or server trouble: no Elo, no penalty
   elif kind=='result':self._finish(m,body)
   else:raise MatchmakingError(400,'Unknown event')
   self._dirty=True;self._save_if_needed();return {'ok':True,'status':m['status']}
 def _finish(self,m,body):
  score=body.get('score')
  if not (isinstance(score,list) and len(score)==2 and all(isinstance(x,int) and 0<=x<=99 for x in score)):raise MatchmakingError(400,'score: [team A, team B]')
  rows={str(p.get('name','')).lower():p for p in body.get('players') or [] if isinstance(p,dict)}
  stats={}
  for t in m['teams']:
   for u in t:
    p=rows.get(self._name(u).lower(),{})
    stats[u]={k:int(p[k]) for k in ('kills','deaths','score') if isinstance(p.get(k),(int,float))};stats[u]['present']=bool(p.get('present',bool(p)))
  ratings={u:self.rating(u,m['mode']) for t in m['teams'] for u in t}
  deltas=elo_deltas(m['teams'],ratings,score)
  # A player who left before the end (FACEIT rule): twice the loss when his team lost or drew, half the gain when it
  # won; plus a cooldown. His team is not refunded.
  for t in m['teams']:
   for u in t:
    if not stats[u]['present']:
     deltas[u]=deltas[u]*2 if deltas[u]<=0 else max(1,deltas[u]//2);self._punish(u,'leave')
  winner=0 if score[0]>score[1] else 1 if score[1]>score[0] else None
  for ti,t in enumerate(m['teams']):
   for u in t:
    x=dict(ratings[u]);x['r']=max(FLOOR,x['r']+deltas[u]);x['n']+=1
    res='w' if winner==ti else 'd' if winner is None else 'l'
    x[res]+=1;x['peak']=max(x.get('peak',START),x['r']) if x['n']>=PLACEMENT else x.get('peak',START);x['last']=int(self.clock())
    self._set_rating(u,m['mode'],x)
  m['result']={'score':score,'winner':winner,'stats':stats,'reason':str(body.get('reason') or 'finished')[:40]}
  # round by round, as the match server counted it (match-mode.mjs): winner 0 / 1 / None, who was still alive, the
  # second it ended; shown on the match page (owner 12 Nov 2026). At most 40 rounds, numbers only.
  rounds=[]
  for r in (body.get('rounds') or [])[:40]:
   if not isinstance(r,dict):continue
   w=r.get('w');alive=r.get('alive') if isinstance(r.get('alive'),list) else []
   rounds.append({'w':w if w in (0,1) else None,'alive':[int(x) if isinstance(x,(int,float)) and 0<=x<=64 else 0 for x in (alive+[0,0])[:2]],
                  't':int(r['t']) if isinstance(r.get('t'),(int,float)) and 0<=r['t']<=86400 else None})
  if rounds:m['result']['rounds']=rounds
  m['elo']=deltas;m['status']='finished';m['endedAt']=int(self.clock());m['events'].append([int(self.clock()),'result %d:%d'%tuple(score)])
  self._trim()
 def _trim(self):
  done=[k for k,x in self.data['matches'].items() if x['status'] in ('finished','cancelled','void')]
  for k in sorted(done,key=int)[:max(0,len(done)-KEEP_MATCHES)]:self.data['matches'].pop(k,None)
 # ---------- staff ----------
 def admin_cancel(self,mid,who,reason):
  with self.lock:
   m=self.data['matches'].get(str(mid))
   if not m:raise MatchmakingError(404,'No such match')
   if m['status'] in ('finished','void','cancelled'):raise MatchmakingError(409,'The match is already over (void it instead)' if m['status']=='finished' else 'The match is already over')
   self._cancel(m,reason or 'cancelled by staff',who);self._dirty=True;self._save_if_needed();return self.match_view(m)
 def admin_void(self,mid,who,reason):
  """A finished match is taken back: every player's Elo change and win/loss is undone."""
  with self.lock:
   m=self.data['matches'].get(str(mid))
   if not m:raise MatchmakingError(404,'No such match')
   if m['status']!='finished':raise MatchmakingError(409,'Only a finished match can be voided')
   season=str(m['season']);w=m['result']['winner']
   for ti,t in enumerate(m['teams']):
    for u in t:
     x=dict(self.rating(u,m['mode'],season));x['r']=max(FLOOR,x['r']-m['elo'].get(u,0));x['n']=max(0,x['n']-1)
     res='w' if w==ti else 'd' if w is None else 'l'
     x[res]=max(0,x[res]-1);self.data['ratings'].setdefault(season,{}).setdefault(m['mode'],{})[u]=x
   m['status']='void';m['reason']=reason or 'voided by staff';m['events'].append([int(self.clock()),'void by '+who+': '+m['reason']])
   self._dirty=True;self._save_if_needed();return self.match_view(m)
 def new_season(self,name=None,soft=True):
  with self.lock:
   old=self._season();sid=max(s['id'] for s in self.data['seasons'])+1;now=int(self.clock())
   for s in self.data['seasons']:
    if s['id']==int(old):s['end']=now
   self.data['seasons'].append({'id':sid,'name':(name or f'Season {sid}')[:40],'start':now,'end':None});self.data['season']=sid
   for mode,rows in self.data['ratings'].get(old,{}).items():
    for u,x in rows.items():
     r=round(START+(x['r']-START)/2) if soft else START
     self.data['ratings'].setdefault(str(sid),{}).setdefault(mode,{})[u]={'r':r,'n':0,'w':0,'l':0,'d':0,'peak':r,'last':None}
   self._save();return self.season_view()
 def season_view(self):
  cur=next(s for s in self.data['seasons'] if s['id']==int(self._season()))
  return {'current':cur,'seasons':self.data['seasons']}
 def admin_matches(self,status='',q='',limit=200):
  with self.lock:
   rows=sorted(self.data['matches'].values(),key=lambda m:-int(m['id']))
   if status=='active':rows=[m for m in rows if m['status'] in ('veto','starting','live')]
   elif status:rows=[m for m in rows if m['status']==status]
   if q:ql=q.lower();rows=[m for m in rows if any(ql in self._name(u).lower() for t in m['teams'] for u in t) or ql==m['id']]
   return {'matches':[self.match_view(m,admin=True) for m in rows[:limit]],'season':self.season_view(),
           'queues':{k:sum(len(e['uids']) for e in v) for k,v in self.queues.items()},'ready':len(self.ready),'servers':self.allocator.describe()}
 # ---------- timers ----------
 _dirty=False
 def _save_if_needed(self):
  if self._dirty:self._dirty=False;self._save()
 def tick(self):
  with self.lock:
   now=self.clock()
   for rc in list(self.ready.values()):
    if now>=rc['deadline']:self._fail_ready(rc,{u for u,ok in rc['accepted'].items() if not ok})
   for mode in MODES:
    while True:
     pick=self._match_queue(mode)
     if not pick:break
     self._start_ready(mode,pick)
   for m in self.data['matches'].values():
    st=m['status']
    if st=='veto' and m.get('turnDeadline') and now>=m['turnDeadline']:
     self.ban(None,m['id'],random.choice(self._left(m)),auto=True)
    elif st=='starting':
     addr=self._found(m['id'])
     if addr and m['server'] and m['server'].get('address')!=addr['address']:
      m['server']['address']=addr['address'];m['server']['native']=addr.get('native');m['server']['relay']=addr.get('relay');m['events'].append([int(now),'server up '+addr['address']]);self._dirty=True
     if not (m['server'] or {}).get('address') and now-m.get('allocatedAt',now)>SERVER_WAIT:self._cancel(m,'the match server did not start');self._dirty=True
    elif st=='live':
     if m['server'] and not m['server'].get('address'):
      addr=self._found(m['id'])
      if addr:m['server']['address']=addr['address'];m['server']['native']=addr.get('native');m['server']['relay']=addr.get('relay');self._dirty=True
     if now-m.get('liveAt',now)>MAX_MATCH_SECONDS:self._cancel(m,'no result from the server');self._dirty=True
    elif st in ('finished','cancelled','void') and m.get('server') and not m.get('released') and now-m.get('endedAt',now)>=RELEASE_AFTER:
     self._release(m);self._dirty=True
   self._save_if_needed()
 def _found(self,mid):
  try:a=self.find_server(mid)
  except Exception:return None
  return {'address':a} if isinstance(a,str) else a if isinstance(a,dict) and a.get('address') else None
 def start(self,every=1.0):
  def loop():
   while True:
    time.sleep(every)
    try:self.tick()
    except Exception as e:print('matchmaking tick:',e,flush=True)
  self._thread=threading.Thread(target=loop,daemon=True);self._thread.start()
 # ---------- views ----------
 def _player(self,uid,mode,me=None):
  u=self._user(uid);out={'name':u['username'] if u else '?','country':(u or {}).get('country'),'me':uid==me}
  if mode:out.update({k:v for k,v in self.rating_view(uid,mode).items() if k in ('elo','level','placementLeft','matches')})
  return out
 def match_view(self,m,me=None,admin=False):
  mode=m['mode'];myteam=next((i for i,t in enumerate(m['teams']) if me in t),None)
  left=self._left(m) if m['status']=='veto' else []
  teams=[{'name':TEAM_NAMES[i],'avg':m['avg'][i],'captain':self._name(m['captains'][i]),
          'players':[{**self._player(u,mode,me),'captain':u==m['captains'][i],'mmr':m['mmr'].get(u),'delta':(m['elo'] or {}).get(u),
                      **({'stats':(m['result'] or {}).get('stats',{}).get(u)} if m.get('result') else {})} for u in t]} for i,t in enumerate(m['teams'])]
  out={'id':m['id'],'mode':mode,'status':m['status'],'created':m['created'],'season':m['season'],'teams':teams,'myTeam':myteam,
       'iAmCaptain':me in m['captains'] and m['captains'].index(me)==m['turn'] if me else False,'captainOf':m['captains'].index(me) if me in m['captains'] else None,
       'pool':[{'map':x,'status':MAPS.get(x),'banned':next(({'team':b['team'],'auto':b['auto']} for b in m['bans'] if b['map']==x),None),'picked':x==m['map']} for x in m['pool']],
       'turn':m['turn'] if m['status']=='veto' else None,'turnLeft':max(0,round(m['turnDeadline']-self.clock())) if m.get('turnDeadline') else None,'banSeconds':BAN_SECONDS,
       'map':m['map'],'rounds':m['rounds'],'timeLimit':m['timeLimit'],'result':{k:v for k,v in (m['result'] or {}).items() if k!='stats'} or None,'reason':m.get('reason'),
       'endedAt':m.get('endedAt'),'left':len(left)}
  srv=m.get('server') or {}
  if srv:
   out['server']={'name':srv.get('name'),'address':srv.get('address'),'ready':bool(srv.get('address')),'stub':bool(srv.get('stub')),'native':srv.get('native'),'relay':srv.get('relay'),'region':srv.get('region') or m.get('region')}
   # the game password only for the match's players (the launcher joins with it); never in public views
   if myteam is not None and m['status'] in ('starting','live'):out['server']['password']=m.get('password')
  if admin:
   out['server']={**srv,**out.get('server',{})};out['events']=m['events'][-20:]
  if me and m.get('elo') and me in m['elo']:out['myDelta']=m['elo'][me]
  # the server's region (decided when the match was made, so the veto screen shows it already) and whether it is the
  # one the players are closest to; the lobby names it with a flag and city
  reg=m.get('region') or 'pl';info=REGION_INFO.get(reg) or REGION_INFO['pl']
  out['region']={'id':reg,'country':info['country'],'city':info['city'],'wanted':m.get('regionWanted') or reg,'fallback':bool(m.get('regionWanted')) and m.get('regionWanted')!=reg}
  if myteam is not None:out['chat']=[{k:v for k,v in c.items() if k!='uid'} for c in (m.get('chat') or [])[-CHAT_KEEP:]]
  return out
 def state(self,user):
  with self.lock:
   uid=user['id'];now=self.clock();out={'now':int(now),'season':self.season_view()['current'],'status':'idle',
    'modes':[{'id':k,'teamSize':MODES[k]['team'],'searching':sum(len(e['uids']) for e in self.queues[k]),'pool':self.pool(k),'rating':self.rating_view(uid,k),
              'rounds':MODES[k]['rounds'],'timeLimit':MODES[k]['timeLimit']} for k in MODE_ORDER],
    'penalty':self._penalty(uid),**self.party_view(uid),'levels':list(LEVELS)}
   b=self._busy(uid)
   if b and b[0]=='queue':
    e=next(e for e in self.queues[b[1]] if uid in e['uids']);out['status']='queued';out['queue']={'mode':b[1],'since':int(e['since']),'waited':int(now-e['since']),'front':e['front'],'size':len(e['uids'])}
   elif b and b[0]=='ready':
    rc=self.ready[b[1]];out['status']='ready'
    out['ready']={'id':rc['id'],'mode':rc['mode'],'left':max(0,round(rc['deadline']-now,1)),'seconds':READY_SECONDS,'total':len(rc['uids']),
                  'accepted':sum(rc['accepted'].values()),'slots':[rc['accepted'][u] for u in rc['uids']],'me':rc['accepted'][uid]}
   elif b and b[0]=='match':out['status']='match';out['match']=self.match_view(self.data['matches'][b[1]],uid)
   # the last finished match (results screen) for 10 minutes
   if out['status']=='idle':
    last=max((m for m in self.data['matches'].values() if m['status'] in ('finished','cancelled','void') and uid in m['teams'][0]+m['teams'][1]),key=lambda m:int(m['id']),default=None)
    if last and now-last.get('endedAt',0)<600:out['last']=self.match_view(last,uid)
   return out
 def history(self,name,mode=None,limit=20):
  with self.lock:
   u=self.accounts.find(name)
   if not u:raise MatchmakingError(404,'No such player')
   uid=u['id'];rows=[]
   for m in sorted(self.data['matches'].values(),key=lambda m:-int(m['id'])):
    if uid not in m['teams'][0]+m['teams'][1] or m['status'] not in ('finished','void','cancelled'):continue
    if mode and m['mode']!=mode:continue
    ti=0 if uid in m['teams'][0] else 1;res=m.get('result') or {}
    sc=res.get('score');outcome=None
    if m['status']=='finished':outcome='win' if res.get('winner')==ti else 'draw' if res.get('winner') is None else 'loss'
    st=(res.get('stats') or {}).get(uid) or {}
    rows.append({'id':m['id'],'mode':m['mode'],'map':m['map'],'status':m['status'],'at':m.get('endedAt') or m['created'],'outcome':outcome,
                 'score':[sc[ti],sc[1-ti]] if sc else None,'delta':(m.get('elo') or {}).get(uid) if m['status']=='finished' else None,
                 'kills':st.get('kills'),'deaths':st.get('deaths')})
    if len(rows)>=limit:break
   return {'name':u['username'],'season':self.season_view()['current'],'ratings':{k:self.rating_view(uid,k) for k in MODE_ORDER},'matches':rows}
 def public_match(self,mid):
  """One match as anyone may see it (the launcher's match page, #/matchmaking/match/<id>): both teams with every
  player's level, Elo before and its change, kills / deaths / score, the map veto in order, the score, the rounds, when
  and how long. Never the server address, the game password or the match chat."""
  with self.lock:
   m=self.data['matches'].get(str(mid))
   if not m:raise MatchmakingError(404,'No such match')
   v=self.match_view(m)
   srv=v.pop('server',None) or {}
   for k in ('myTeam','iAmCaptain','captainOf','turn','turnLeft','banSeconds','left','chat'):v.pop(k,None)
   v['server']={'name':srv.get('name'),'region':srv.get('region')} if srv.get('name') or srv.get('region') else None
   v['bans']=[{'map':b['map'],'team':b['team'],'auto':bool(b.get('auto'))} for b in m['bans']]
   v['seasonName']=next((s['name'] for s in self.data['seasons'] if s['id']==m['season']),None)
   v['firstTo']=m['rounds']//2+1
   v['startedAt']=m.get('liveAt');v['duration']=max(0,m['endedAt']-m['liveAt']) if m.get('endedAt') and m.get('liveAt') else None
   # the player of the match: the highest score among those who stayed to the end (finished matches only)
   best=None
   if m['status']=='finished':
    for t in v['teams']:
     for p in t['players']:
      st=p.get('stats') or {}
      if st.get('present') and st.get('score') is not None and (best is None or st['score']>best[0]):best=(st['score'],p['name'])
   v['mvp']=best[1] if best else None
   return v
 def leaderboard(self,mode,season=None,page=1,per=50,me=None):
  if mode not in MODES:raise MatchmakingError(400,'Unknown mode')
  with self.lock:
   season=str(season or self._season());rows=[]
   for uid,x in self.data['ratings'].get(season,{}).get(mode,{}).items():
    if x['n']<PLACEMENT:continue
    u=self._user(uid)
    if not u:continue
    rows.append({'name':u['username'],'country':u.get('country'),'elo':x['r'],'level':level_of(x['r']),'matches':x['n'],'wins':x['w'],'losses':x['l'],'draws':x['d'],
                 'winRate':round(100*x['w']/x['n']) if x['n'] else 0,'peak':x.get('peak',x['r'])})
   rows.sort(key=lambda r:(-r['elo'],-r['matches'],r['name'].lower()))
   for i,r in enumerate(rows):r['position']=i+1
   pages=max(1,(len(rows)+per-1)//per);page=max(1,min(pages,int(page or 1)))
   mine=next((r for r in rows if me and r['name'].lower()==me.lower()),None)
   seasons=self.data['seasons']
   return {'mode':mode,'season':next((s for s in seasons if str(s['id'])==season),None),'seasons':seasons,'rows':rows[(page-1)*per:page*per],
           'page':page,'pages':pages,'total':len(rows),'placement':PLACEMENT,'levels':list(LEVELS),
           'me':{**mine,'page':(mine['position']-1)//per+1} if mine else None}

# ---------- server allocation ----------
class StubAllocator:
 """No real server: the match goes live at once without an address (tests, UI work without the engine)."""
 def __init__(self):self.started=[];self.stopped=[]
 def allocate(self,m):
  self.started.append(m['id']);return {'id':'stub','name':match_name(m),'stub':True,'instant':True}
 def release(self,m):self.stopped.append(m['id'])
 def describe(self):return {'kind':'stub'}
def match_name(m):return f"AAO285.gg | Ranked {m['mode']} #{m['id']}"
SERVER_ID=re.compile(r'^mm[0-9]{1,2}$')
def _busy_ids(mm):return {((x['server'].get('region') or 'pl')+':'+str(x['server'].get('id'))) for x in mm.data['matches'].values() if x.get('server') and not x.get('released')}
class PoolAllocator:
 """Production: reserved server ids (AAC_MM_SERVERS, default mm1..mm4) run as aac-game@mmN. The launcher (user aac) drops
 a request for the root helper aac-control (/opt/aac/control/*.json, same channel as the admin console); the helper
 writes /opt/aac/servers/mmN.env with the match settings and restarts the unit (action 'match'), or stops it
 ('matchstop'). Control port of mmN: 18810+N."""
 def __init__(self,mm_ref,ids=None,control_dir=None,regions=None):
  self.mm_ref=mm_ref;self.ids=[x for x in (ids or os.environ.get('AAC_MM_SERVERS','mm1,mm2,mm3,mm4')).split(',') if SERVER_ID.match(x.strip())]
  self.control=Path(control_dir or os.environ.get('AAC_CONTROL_DIR','/opt/aac/control'))
  # Regional nodes (regions.py): regions.pools() -> {region: [mm ids]} of the live nodes, regions.control(region, body)
  # queues a request the node fetches with its next report. None: central pool only.
  self.regions_ref=regions
 def regions(self):
  try:return [r for r,ids in (self.regions_ref.pools() if self.regions_ref else {}).items() if ids]
  except Exception:return []
 def _request(self,body,region='pl'):
  if region!='pl':return self.regions_ref.control(region,body)
  self.control.mkdir(parents=True,exist_ok=True);req=self.control/f'{int(time.time()*1000)}-{secrets.token_hex(4)}.json'
  tmp=req.with_suffix('.part');tmp.write_text(json.dumps(body));os.replace(tmp,req)
 def allocate(self,m):
  busy=_busy_ids(self.mm_ref());region=m.get('region') or 'pl'
  ids=self.ids if region=='pl' else (self.regions_ref.pools() if self.regions_ref else {}).get(region) or []
  sid=next((x for x in ids if region+':'+x not in busy),None)
  if not sid and region!='pl':  # the regional pool filled up meanwhile: the central pool, and the lobby says so
   region='pl';m['region']='pl';sid=next((x for x in self.ids if 'pl:'+x not in busy),None)
  if not sid:return None
  size=MODES[m['mode']]['team']
  self._request({'action':'match','id':sid,'map':m['map'],'name':match_name(m),'password':m['password'],'matchId':m['id'],'matchKey':m['serverKey'],
                 'timeLimit':m['timeLimit'],'rounds':m['rounds'],'teamSize':size,'maxPlayers':2*size,'controlPort':18810+int(sid[2:]),'by':'matchmaking'},region)
  return {'id':sid,'name':match_name(m),'region':region}
 def release(self,m):
  srv=m.get('server') or {};sid=srv.get('id')
  if sid and SERVER_ID.match(sid):self._request({'action':'matchstop','id':sid,'by':'matchmaking'},srv.get('region') or 'pl')
 def describe(self):busy=_busy_ids(self.mm_ref());return {'kind':'pool','ids':self.ids,'regions':(self.regions_ref.pools() if self.regions_ref else {}),'busy':sorted(x for x in busy if x)}
class LocalAllocator:
 """Development: starts `node aa-server.mjs` for each match on this machine (AAC_GAME_ROOT needed) and stops it after
 the match. The relay address comes from AAC_MM_RELAY (default ws://127.0.0.1:<launcher port>/net)."""
 def __init__(self,mm_ref,relay,launcher,tracker_key,log_dir):
  self.mm_ref=mm_ref;self.relay=relay;self.launcher=launcher;self.key=tracker_key;self.log_dir=Path(log_dir);self.procs={}
 def allocate(self,m):
  size=MODES[m['mode']]['team'];sid='local'+m['id']
  env={**os.environ,'AAC_MATCH_ID':m['id'],'AAC_MATCH_KEY':m['serverKey'],'AAC_GAME_PASSWORD':m['password'],'AAC_TIME_LIMIT':str(m['timeLimit']),
       'AAC_ROUNDS':str(m['rounds']),'AAC_TEAM_SIZE':str(size),'AAC_GAME_UI':'0','AAC_MAX_PLAYERS':str(2*size),'AAC_TRACKER_KEY':self.key,
       'AAC_TRACKER_URL':self.launcher.rstrip('/')+'/api/tracker','AAC_SERVER_ID':sid}
  env.pop('AAC_SETTINGS_FILE',None);env.pop('AAC_CONTROL_PORT',None)
  self.log_dir.mkdir(parents=True,exist_ok=True);log=open(self.log_dir/f'match-{m["id"]}.log','w')
  here=Path(__file__).resolve().parent
  p=subprocess.Popen(['node','aa-server.mjs','--map',m['map'],'--name',match_name(m),'--relay',self.relay],cwd=str(here),env=env,stdin=subprocess.PIPE,stdout=log,stderr=subprocess.STDOUT)
  self.procs[m['id']]=p;return {'id':sid,'name':match_name(m),'pid':p.pid}
 def release(self,m):
  p=self.procs.pop(m['id'],None)
  if p and p.poll() is None:
   try:p.stdin.write(b'quit\n');p.stdin.flush();p.wait(5)
   except Exception:p.kill()
 def describe(self):return {'kind':'local','running':[k for k,p in self.procs.items() if p.poll() is None]}
