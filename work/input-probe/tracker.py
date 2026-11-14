"""Tracker: turns what the game server reports into personnel-jacket stats (design/stats-model.html).

Our dedicated server (aa-server.mjs) reads the original engine's own counters for every player every 15 s
(PlayerReplicationInfo._cumTotal, _cumKills, _cumDeaths, _cumObjectives, _cumLeadership, _cumWins, _cumROE,
_cumRounds) and posts them here. Nothing is recalculated: the tracker only adds the difference between two reads to
the player's totals, per day and per map, like Battletracker did from its server queries.

Rules (stats model, section 6):
- A read counts for score, kills, deaths, objectives, leader, ROE and rounds only when at least MIN_PLAYERS people
  are playing (not spectators, not bots). Below that only playtime is added.
- Counters going down mean a new connection or a map change: that read becomes the new baseline, nothing is lost
  because everything up to the previous read is already stored.
- Players are matched to launcher accounts by name (the launcher starts the game with the account name); names
  that are not accounts are ignored.
- A finished round (the engine's round counter going up while counting) is added to the player's match list.
"""
import json,os,re,threading,time,datetime
from pathlib import Path

# owner, 6 Nov: everything counts from 2 players on (was 3)
MIN_PLAYERS=int(os.environ.get('AAC_STATS_MIN_PLAYERS','2'))
# Maps with bots (owner, 4 Nov): co-op maps such as SF Snake Plain and Interdiction, or any round where the server
# reports a bot. Those rounds count in the map's own stats only (maps, mapDays and a separate 'bots' total), never in
# the main totals, days, match history, Tracker ranking, honor or K/D: bot kills would inflate them.
BOT_MAPS={re.sub(r'[^a-z0-9]','',m.lower()) for m in os.environ.get('AAC_BOT_MAPS','SFSnakePlain,Interdiction,ES2Border').split(',') if m.strip()}
def is_bot_map(name):return re.sub(r'[^a-z0-9]','',str(name or '').split('?')[0].split('.')[0].lower()) in BOT_MAPS
MAX_GAP=60          # seconds of playtime credited per read at most (a stalled server must not add hours)
MATCHES_KEPT=50
# Every finished round is also kept once as a match of its own (owner, 7 Nov 2026): who played it (every player on the
# server at that moment, with team and country), with each tracked player's score, kills, deaths and time. Each player's
# history entry points at it ('mid'); /api/stats/match/<id> shows it; the oldest are dropped past MATCH_LOG_KEPT.
MATCH_LOG_KEPT=int(os.environ.get('AAC_MATCH_LOG_KEPT','4000'))
CUM_KEYS={'total':'score','kills':'kills','deaths':'deaths','objectives':'objectives','leadership':'leader','wins':'wins','roe':'roe','rounds':'rounds',
          # medals (aa-server round-stats.mjs, from the kill events): headshot kills, grenade kills, rounds with 3+ / 5+ / 10+ kills
          'hs':'headshots','gren':'grenadeKills','k3':'multi3','k5':'multi5','k10':'multi10',
          # deathmatch kills / deaths from the kill feed (round-stats.mjs fk / fd): in a free-for-all everyone is on one team, so
          # the engine's own _cumKills do not count them
          'fk':'ffaKills','fd':'ffaDeaths',
          # kills / deaths on every server from the kill feed (round-stats.mjs kl / dt; owner, 6 Nov 2026): the engine's
          # _cumKills / _cumDeaths / _cumTotal stay 0 without the original Army stats servers, only _cumRounds moves
          'kl':'feedKills','dt':'feedDeaths'}
# This round's score counters (aa-server.mjs report 'round': Score_Total / Objectives / Leadership / ROE). They start again
# at 0 every round, so they are added as differences between reads; a drop to 0 (or a new round) starts from the new value.
# Used only while the engine's own _cum counter for the same field gives nothing.
ROUND_KEYS={'total':'score','objectives':'objectives','leadership':'leader','roe':'roe'}
FFA_MATCHES_KEPT=20

def _day(ts):return datetime.datetime.fromtimestamp(ts,datetime.timezone.utc).strftime('%Y-%m-%d')

class TrackerError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status

class Tracker:
    def __init__(self,stats,min_players=MIN_PLAYERS):
        self.stats=stats;self.min_players=min_players;self.last={};self.round={};self.lock=threading.Lock()
        # mail_flows.Flows.progress(account ids): honor / rank mails after counted reads (set by serve-isolated.py)
        self.on_progress=None

    def _save(self):
        self.stats._save()   # aac.db or the JSON file (datastore.py)

    def _account(self,name):
        u=self.stats.accounts.data['users'].get(str(name).strip().lower())
        return (self.stats.accounts.account_id(u),u['username']) if u else (None,None)

    def ingest(self,report,now=None):
        """report: {server, map, players:[{name, spectator, bot, cum:{total,kills,deaths,objectives,leadership,wins,roe,rounds}}]}"""
        now=now or time.time()
        if not isinstance(report,dict) or not isinstance(report.get('players'),list):raise TrackerError(400,'bad report')
        server=str(report.get('server') or 'unknown')[:80];map_name=str(report.get('map') or 'unknown')[:80]
        players=[p for p in report['players'] if isinstance(p,dict) and p.get('name')]
        active=[p for p in players if not p.get('spectator') and not p.get('bot')]
        counting=len(active)>=self.min_players;today=_day(now);written=0
        with_bots=any(p.get('bot') for p in players) or is_bot_map(map_name)
        # Deathmatch (owner, 6 Nov 2026: tracked, its stats kept apart): a free-for-all server reports mode 'ffa'. Everything
        # goes to the player's own 'ffa' record (totals, maps, matches, wins), never to the main totals, days, maps, match
        # history, ranking or honor.
        ffa=report.get('mode')=='ffa'
        with self.stats.lock,self.lock:
            seen=set();moved=[];ffa_ended=[];ended=[]
            for p in active:
                pid,username=self._account(p['name'])
                if not pid:continue
                key=(server,pid);seen.add(key)
                cum={k:int((p.get('cum') or {}).get(k,0) or 0) for k in CUM_KEYS}
                rnd={k:int((p.get('round') or {}).get(k,0) or 0) for k in ROUND_KEYS} if isinstance(p.get('round'),dict) else None
                prev=self.last.get(key);self.last[key]={'at':now,'cum':cum,'map':map_name,'round':rnd}
                if not prev or prev['map']!=map_name or any(cum[k]<prev['cum'][k] for k in CUM_KEYS):
                    self.round[key]={'at':now,'score':0,'kills':0,'deaths':0,'seconds':0}
                    continue
                gain={CUM_KEYS[k]:cum[k]-prev['cum'][k] for k in CUM_KEYS} if counting else {}
                if not ffa:gain.pop('ffaKills',None);gain.pop('ffaDeaths',None)
                if counting:
                    fk=gain.pop('feedKills',0);fd=gain.pop('feedDeaths',0)
                    if not gain.get('kills'):gain['kills']=fk
                    if not gain.get('deaths'):gain['deaths']=fd
                    pr=prev.get('round')
                    if rnd is not None and pr is not None:
                        new_round=rnd['total']<pr['total'] and (rnd['total']==0 or gain.get('rounds',0)>0)
                        for k,name in ROUND_KEYS.items():
                            if not gain.get(name):gain[name]=rnd[k] if new_round else rnd[k]-pr[k]
                seconds=max(0,min(MAX_GAP,int(now-prev['at'])))
                rec=self.stats.data['players'].setdefault(pid,{})
                if rec.get('legacy') and not getattr(self.stats,'legacy',False):
                    # Imported AATracker history is not counted: the first real round starts a fresh record (the old one
                    # is kept under 'aatracker' in case the owner ever turns AAC_AATRACKER_LEGACY back on).
                    rec=self.stats.data['players'][pid]={'aatracker':rec,**{k:rec[k] for k in ('aatSync','honorOverride') if rec.get(k)}}
                if ffa:
                    g={k:v for k,v in gain.items() if k not in ('kills','deaths','wins','ffaKills','ffaDeaths')}
                    if gain:g['kills']=gain.get('ffaKills',0);g['deaths']=gain.get('ffaDeaths',0)
                    f=rec.setdefault('ffa',{});self._add(f.setdefault('totals',{}),g,seconds)
                    fm=f.setdefault('maps',{}).setdefault(map_name,{});self._add(fm,g,seconds);fm['lastAt']=int(now)
                    best=int(p.get('best') or 0) if counting else 0
                    if best>0:
                        for t_ in (f['totals'],fm):t_['bestRound']=max(int(t_.get('bestRound',0) or 0),best)
                    rec['lastTracked']={'at':int(now),'server':server,'map':map_name}
                    r=self.round.setdefault(key,{'at':now,'score':0,'kills':0,'deaths':0,'seconds':0})
                    for k in ('score','kills','deaths'):r[k]+=g.get(k,0)
                    r['seconds']+=seconds
                    if gain.get('rounds',0)>0:
                        ffa_ended.append((f,{'at':int(now),'server':server,'map':map_name,'with':[q['name'] for q in active if q is not p][:15],
                            'score':r['score'],'kills':r['kills'],'deaths':r['deaths'],'seconds':r['seconds']},p['name']))
                        self.round[key]={'at':now,'score':0,'kills':0,'deaths':0,'seconds':0}
                    written+=1;continue
                if with_bots:self._add(rec.setdefault('bots',{}),gain,seconds)
                else:
                    self._add(rec.setdefault('totals',{}),gain,seconds)
                    self._add(rec.setdefault('days',{}).setdefault(today,{}),gain,seconds)
                m=rec.setdefault('maps',{}).setdefault(map_name,{});m['bots']=bool(with_bots or m.get('bots'))
                self._add(m,gain,seconds)
                # most kills in one round (a maximum, reported by the server while counting): player and map
                best=int(p.get('best') or 0) if counting else 0
                if best>0:
                    if not with_bots:
                        tt=rec.setdefault('totals',{});tt['bestRound']=max(int(tt.get('bestRound',0) or 0),best)
                    m['bestRound']=max(int(m.get('bestRound',0) or 0),best)
                m['lastAt']=int(now);m['lastServer']=server
                md=m.setdefault('days',{});md[today]=md.get(today,0)+seconds
                # Stats over time for one map (stats_timeline.py): full counters per map and day.
                self._add(rec.setdefault('mapDays',{}).setdefault(map_name,{}).setdefault(today,{}),gain,seconds)
                rec['lastTracked']={'at':int(now),'server':server,'map':map_name}
                r=self.round.setdefault(key,{'at':now,'score':0,'kills':0,'deaths':0,'seconds':0})
                for k in ('score','kills','deaths'):r[k]+=gain.get(k,0)
                r['seconds']+=seconds
                if gain.get('rounds',0)>0 and not with_bots:
                    others=[q['name'] for q in active if q is not p][:15]
                    entry={'at':int(now),'server':server,'map':map_name,'with':others,
                        'score':r['score'],'kills':r['kills'],'deaths':r['deaths'],'seconds':r['seconds']}
                    rec.setdefault('matches',[]).insert(0,entry);ended.append((p['name'],entry))
                    del rec['matches'][MATCHES_KEPT:]
                    self.round[key]={'at':now,'score':0,'kills':0,'deaths':0,'seconds':0}
                written+=1
                if counting and not with_bots:moved.append(pid)
            # a finished deathmatch: places by kills (fewer deaths first on a tie); the first place with a kill is a win
            ffa_ended.sort(key=lambda x:(-x[1]['kills'],x[1]['deaths']))
            for i,(f,m,_) in enumerate(ffa_ended):
                m['place']=i+1;m['players']=len(ffa_ended);m['win']=i==0 and m['kills']>0
                if m['win']:f['totals']['wins']=f['totals'].get('wins',0)+1
                f.setdefault('matches',[]).insert(0,m);del f['matches'][FFA_MATCHES_KEPT:]
            if ffa_ended:self._log_match(now,server,map_name,'ffa',active,[(n,m) for f,m,n in ffa_ended])
            if ended:self._log_match(now,server,map_name,'pub',active,ended)
            for key in [k for k in self.last if k[0]==server and k not in seen]:
                self.last.pop(key,None);self.round.pop(key,None)
            if moved and self.on_progress:
                try:self.on_progress(moved)
                except Exception as e:print('progress mails failed',repr(e),flush=True)
            if written:self._save()
        return {'counting':counting,'active':len(active),'minPlayers':self.min_players,'written':written}

    def _log_match(self,now,server,map_name,mode,active,played):
        """One record for a finished round: everyone on the server at that moment (name, team, country, account or not),
        the numbers of the players whose round was tracked (played: [(name, history entry)]). Sets entry['mid']."""
        log=self.stats.data.setdefault('matches',{})
        base='%x-%s'%(int(now),re.sub(r'[^a-z0-9]','',server.lower())[-10:] or 'srv');mid=base;n=1
        while mid in log:n+=1;mid=base+'-'+str(n)
        stats={name.lower():e for name,e in played}
        users=self.stats.accounts.data['users'];rows=[]
        for q in active:
            name=str(q['name']);u=users.get(name.strip().lower());e=stats.get(name.lower())
            team=q.get('team');team=team if isinstance(team,int) and not isinstance(team,bool) and 0<=team<=1 else None
            row={'name':u['username'] if u else name,'team':team,'country':(u or {}).get('country') or None,'account':bool(u)}
            if e:
                row.update({'score':e['score'],'kills':e['kills'],'deaths':e['deaths'],'seconds':e['seconds']})
                if 'place' in e:row['place']=e['place'];row['win']=bool(e.get('win'))
            rows.append(row)
        for name,e in played:
            e['mid']=mid
            if name.lower() not in {r['name'].lower() for r in rows}:rows.append({'name':name,'team':None,'country':None,'account':True,'score':e['score'],'kills':e['kills'],'deaths':e['deaths'],'seconds':e['seconds']})
        log[mid]={'id':mid,'at':int(now),'server':server,'map':map_name,'mode':mode,'n':len(active),'players':rows}
        if len(log)>MATCH_LOG_KEPT+100:
            for k in sorted(log,key=lambda k:log[k].get('at',0))[:len(log)-MATCH_LOG_KEPT]:del log[k]
        return mid

    @staticmethod
    def _add(target,gain,seconds):
        for k,v in gain.items():target[k]=target.get(k,0)+v
        target['seconds']=target.get('seconds',0)+seconds
