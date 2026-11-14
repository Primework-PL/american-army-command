"""Stats API for the launcher: personnel jacket, ranking (players / ranks / clans) and clan profiles.

Data comes only from the tracker (design/README.md section 7): the game server reports score, kills, deaths, leader,
ROE, time and map per player, and the tracker writes them here per account. Until the multiplayer server runs the store
is empty, so every endpoint answers with real, empty data and the launcher shows empty states. Nothing is invented.

Store layout (JSON, keyed by the account id so name changes never split stats):
 players: {id: {totals: {score,kills,deaths,leader,roe,seconds,rounds},
                days: {'YYYY-MM-DD': {score,kills,deaths,seconds,rounds}},
                maps: {map: {score,kills,deaths,seconds,rounds,lastAt,lastServer,days:{date: seconds}}},
                mapDays: {map: {'YYYY-MM-DD': {score,kills,deaths,seconds,rounds,...}}}   (stats over time per map, stats_timeline.py),
                coop: totals, community: totals, longest: seconds,
                matches: [{at,server,map,with:[names],score,kills,deaths,seconds}], lastTracked: {at,server,map}}}
 clans:   {TAG: {tag,name,country,created,leader:id,members:{id: joinedTs},discord}}"""
import json,os,threading,time,datetime,urllib.parse
from pathlib import Path
import aac_stats
from datastore import Store
import medals as medals_mod

PER_PAGE=25
# Old AATracker.net history (aatracker_import.py) is kept in the store but not shown: the owner decided on 2026-11-03 that
# everyone starts from zero on our own tracker. AAC_AATRACKER_LEGACY=1 shows the imported records again.
def legacy_enabled():return os.environ.get('AAC_AATRACKER_LEGACY','0')=='1'
PERIOD_DAYS={'all':None,'30d':30,'7d':7}
TOTAL_KEYS=('score','kills','deaths','leader','roe','seconds','rounds')

def _zero():return {k:0 for k in TOTAL_KEYS}
def _add(a,b):
    for k in TOTAL_KEYS:a[k]=a.get(k,0)+int(b.get(k,0) or 0)
    return a
def _day(ts):return datetime.datetime.fromtimestamp(ts,datetime.timezone.utc).strftime('%Y-%m-%d')

class StatsError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status

class Stats:
    def __init__(self,path,accounts,legacy=None):
        self.path=Path(path);self.accounts=accounts;self.lock=threading.Lock()
        self.legacy=legacy_enabled() if legacy is None else bool(legacy)
        # aac.db (SQLite) when the data folder has one, else the JSON file (datastore.py); written by tracker.py
        self.store=Store(self.path,'stats')
        self.data=self.store.load() or {'players':{},'clans':{}}
        self.data.setdefault('players',{});self.data.setdefault('clans',{})

    def _save(self):self.store.save(self.data)

    # Honor set by staff in the admin console (owner, 9 Nov 2026: "zeby taka funkcja byla z ustawianiem honoru z panelu
    # admina"): the honorOverride field (shown like the AATracker one: level + rank, kills / score untouched), source
    # 'admin'; None removes it. Live (same store object as the tracker, under its lock), no launcher restart; the game
    # servers read /api/stats/player/<name> and show it from the next spawn.
    def set_honor(self,name,level,by=''):
        u=self._user(name)
        with self.lock:
            rec=self.data['players'].setdefault(self.accounts.account_id(u),{})
            if level is None:rec.pop('honorOverride',None)
            else:rec['honorOverride']={'source':'admin','name':u['username'],'honor':int(level),'progress':None,'scoreNeeded':None,
                                       'vHonor':None,'since':None,'by':str(by),'at':int(time.time())}
            self._save()
        return self.player(u['username'])['stats']['honor']['level']

    # Accounts: one launcher account = one player; the stats key is the account id.
    def _users(self):return self.accounts.data['users'].values()
    def _user(self,name):
        u=self.accounts.data['users'].get(str(name).lower())
        if not u:raise StatsError(404,'No player with this name')
        return u
    def _by_id(self,pid):return next((u for u in self._users() if self.accounts.account_id(u)==pid),None)
    def _rec(self,u):return self._rec_id(self.accounts.account_id(u))
    def _rec_id(self,pid):
        rec=self.data['players'].get(pid)
        if rec and rec.get('legacy') and not self.legacy:   # imported AATracker record: hidden (starts from zero)
            keep={k:rec[k] for k in ('honorOverride','aatSync') if rec.get(k)}
            return keep or None
        return rec
    # Clans live in clans.py (attach_clans); without it the clans kept in this store (older layout) are used.
    clans=None;clan_tracker=None
    def attach_clans(self,clans):
        from clan_tracker import ClanTracker
        clans.migrate(self.data.get('clans'));self.clans=clans;self.clan_tracker=ClanTracker(self,clans)
    def _clan_map(self):return self.clans.stats_view() if self.clans else self.data['clans']
    def _clan_of(self,pid):
        if self.clans:
            k=self.clans.key_of(pid);c=self.clans.clans.get(k) if k else None
            return {'tag':c['tag'],'name':c['name'],'role':c['members'][pid]['role'],'country':c.get('country'),'logo':c.get('logo')} if c else None
        return next((c for c in self.data['clans'].values() if pid in c.get('members',{})),None)

    def _totals(self,rec,days=None,map_name=None,now=None,own=False):
        """Totals for a period (None = all time) and optionally one map. All time also counts the player's AATracker.net
        numbers (aatSync, owner 14 Nov 2026: "zeby sie te statystyki laczyly"); periods are ours only (AATracker has no
        days); own=True leaves AATracker out."""
        if not rec:return _zero()
        aat=None if own or days is not None else rec.get('aatSync')
        if map_name:
            m=rec.get('maps',{}).get(map_name);am=((aat or {}).get('maps') or {}).get(map_name)
            if not m and not am:return _zero()
            if days is None:return _add(_add(_zero(),m or {}),am or {})
            src=(m or {}).get('days',{})
            cut=_day((now or time.time())-days*86400)
            return _add(_zero(),{'seconds':sum(v for d,v in src.items() if d>cut)})
        if days is None:return _add(_add(_zero(),rec.get('totals',{})),(aat or {}).get('totals') or {})
        cut=_day((now or time.time())-days*86400);t=_zero()
        for d,v in rec.get('days',{}).items():
            if d>cut:_add(t,v)
        return t

    def _hours_30d(self,rec,now):return self._totals(rec,30,now=now)['seconds']/3600

    def _ranked(self,days=None,map_name=None,now=None):
        """Every account, sorted by kills (AATracker order). Owner, 6 Nov 2026: a new account is listed from the moment
        it registers (with zeros), not only after its first tracked round. With a period or map filter only accounts with
        something tracked in it are listed."""
        rows=[]
        for u in self._users():
            t=self._totals(self._rec(u),days,map_name,now)
            # an imported AATracker account (hidden history, never registered here) is listed only once it played here
            raw=self.data['players'].get(self.accounts.account_id(u)) or {};hidden=bool(raw.get('legacy')) and not self.legacy
            if (days is None and not map_name and not hidden) or t['rounds']>0 or t['seconds']>0:rows.append((u,t))
        rows.sort(key=lambda x:(-x[1]['kills'],-x[1]['score'],x[0]['username'].lower()))
        return rows

    def _honor_points(self,t):return aac_stats.honor_points(t['score'],t['leader'],t['roe'])

    def _honor_level(self,u,t):
        rec=self._rec(u) or {};lg=rec.get('legacy') if self.legacy else None;ho=rec.get('honorOverride') or {}
        if ho.get('source')=='admin':return ho['honor']
        aat=self._aat_honor(rec)
        if aat:return aat['level']
        return (lg or {}).get('honor') or ho.get('honor') or aac_stats.honor(self._honor_points(t))['level']

    def _aat_honor(self,rec):
        """Honor of a player synced from AATracker.net: their level and progress, then our own honor points on top (the
        same level costs as AATracker: 43,000 per level at 81-90 ...), so it keeps growing here."""
        a=(rec or {}).get('aatSync') or {}
        if a.get('honor') is None:return None
        return aac_stats.honor_from(a['honor'],a.get('into') or 0,self._honor_points(self._totals(rec,own=True)))

    def _legacy(self,s,rec):
        """Players imported from AATracker keep its honor level, progress and K/D exactly (until our tracker takes over)."""
        lg=(rec or {}).get('legacy') if self.legacy else None
        # Honor and rank taken over from AATracker for a nick that exists there (owner, 7 Nov 2026): only the honor level
        # and the rank; kills, deaths and every other number stay ours, from zero. Set with aatracker_honor.py.
        ho=(rec or {}).get('honorOverride');aat=self._aat_honor(rec)
        if aat and not (ho and ho.get('source')=='admin'):   # synced AATracker honor + ours (staff override still wins)
            a=rec['aatSync']
            s['honor']={**s['honor'],**aat};s['rank']=aac_stats.rank(aat['level'],aat['percent'])
            s['imported']={'source':'aatracker.net','vHonor':a.get('vHonor'),'trackedSince':a.get('trackedSince'),'badges':[]}
            return s
        if (not lg or lg.get('honor') is None) and ho and ho.get('honor') is not None:
            lg={'honor':ho['honor'],'honorProgress':ho.get('progress'),'scoreNeeded':ho.get('scoreNeeded'),'source':ho.get('source','aatracker.net'),
                'vHonor':ho.get('vHonor'),'trackedSince':ho.get('since'),'badges':[],'name':ho.get('name')}
        if lg and lg.get('honor') is not None:
            s['honor']={**s['honor'],'level':lg['honor'],'percent':lg.get('honorProgress') if lg.get('honorProgress') is not None else s['honor'].get('percent'),
                        'need':lg.get('scoreNeeded') or s['honor'].get('need'),'toGo':lg.get('scoreNeeded') or s['honor'].get('toGo')}
            if lg['honor']>=aac_stats.MAX_HONOR:s['honor'].update({'level':aac_stats.MAX_HONOR,'percent':100.0,'need':0,'toGo':0})   # 110 is the top: no next level
            s['rank']=aac_stats.rank(s['honor']['level'],s['honor'].get('percent') or 0)
            s['imported']={'source':lg.get('source'),'vHonor':lg.get('vHonor'),'trackedSince':lg.get('trackedSince'),'badges':lg.get('badges',[])}
        return s

    def _positions(self,u):
        rows=self._ranked();rows.sort(key=lambda x:(-self._honor_level(x[0],x[1]),-self._honor_points(x[1])))
        ids=[self.accounts.account_id(x[0]) for x in rows];pid=self.accounts.account_id(u)
        t=next((x[1] for x in rows if self.accounts.account_id(x[0])==pid),None)
        if pid not in ids or not t or not (t['rounds'] or t['seconds']):return None   # listed with zeros, but no place badge yet
        same=[self.accounts.account_id(x[0]) for x in rows if x[0].get('country')==u.get('country')]
        return {'global':ids.index(pid)+1,'country':same.index(pid)+1 if u.get('country') else None}

    def _row(self,u,t,now):
        s=self._legacy(aac_stats.summary(t,friends=len(u.get('friends',[])),hours_30d=self._hours_30d(self._rec(u),now)),self._rec(u))
        clan=self._clan_of(self.accounts.account_id(u))
        return {'name':u['username'],'country':u.get('country'),'avatar':u.get('avatar'),'clan':clan['tag'] if clan else None,'honor':s['honor']['level'],
                'rank':{k:s['rank'][k] for k in ('name','abbr','icon')},'kills':t['kills'],'deaths':t['deaths'],'kd':s['kd'],
                'score':t['score'],'seconds':t['seconds'],'indicators':s['indicators'],
                # public status column in the Tracker (owner, 8 Nov 2026): online in the launcher / in game
                'online':self.accounts.is_online(u['username']),'inGame':self.accounts.is_online(u['username'],'game')}

    def card_totals(self,name):
        """Small all-time payload for native cards; absent history is not a zero-result match.

        Use the same totals and legacy handling as the tracker, without profile views,
        match history, friends, or other unrelated account data.
        """
        u=self._user(name);rec=self._rec(u)
        if not rec:return None
        t=self._totals(rec)
        if not (t['rounds'] or t['seconds']):return None
        s=self._legacy(aac_stats.summary(t),rec)
        if s.get('kills') is None or s.get('deaths') is None:return None
        return {key:s[key] for key in ('kills','deaths','kd')}

    def player(self,name,now=None):
        now=now or time.time();u=self._user(name);rec=self._rec(u) or {};t=self._totals(rec)
        pid=self.accounts.account_id(u);clan=self._clan_of(pid)
        s=self._legacy(aac_stats.summary(t,friends=len(u.get('friends',[])),hours_30d=self._hours_30d(rec,now)),rec)
        own_maps=rec.get('maps',{});aat=rec.get('aatSync') or {}
        all_maps=dict(own_maps)
        for name_,am in (aat.get('maps') or {}).items():
            m=dict(all_maps.get(name_) or {});_add(m,am)
            if not m.get('lastAt') or (am.get('lastAt') or 0)>m['lastAt']:m['lastAt']=am.get('lastAt');m['lastServer']=am.get('lastServer')
            all_maps[name_]=m
        top_rounds=max([m.get('rounds',0) for m in own_maps.values()] or [0])
        maps=[]
        for name_,m in all_maps.items():
            h30=sum(v for d,v in m.get('days',{}).items() if d>_day(now-30*86400))/3600
            maps.append({'map':name_,'score':m.get('score',0),'kills':m.get('kills',0),'deaths':m.get('deaths',0),'kd':aac_stats.kd(m.get('kills',0),m.get('deaths',0)),
                'seconds':m.get('seconds',0),'rounds':m.get('rounds',0),'lastAt':m.get('lastAt'),'lastServer':m.get('lastServer'),
                'indicators':aac_stats.map_indicators(h30,m.get('rounds',0),top_rounds,m.get('seconds',0)/3600),
                # map medals (owner 5 Nov): objectives, round wins, headshots, most kills in one round on this map
                'objectives':m.get('objectives',0),'wins':m.get('wins',0),'headshots':m.get('headshots',0),'bestRound':m.get('bestRound',0),
                'medals':medals_mod.map_medals(m)})
        if rec.get('legacy'):
            # AATracker history has time, kills and score per map but no deaths or rounds: K/D per map is unknown,
            # popularity compares time on the map with the most played map, activity counts recent tracked matches there.
            top_s=max([m['seconds'] for m in maps] or [0]);recent=[x for x in rec.get('matches',[]) if x.get('at',0)>now-30*86400]
            for m in maps:
                m['deaths']=None;m['kd']=None
                m['indicators']={'activity':aac_stats.clamp_percent(min(1,sum(1 for x in recent if x['map']==m['map'])/3)),
                                 'popularity':aac_stats.clamp_percent(m['seconds']/top_s if top_s else 0),'experience':aac_stats.clamp_percent(m['seconds']/3600/50)}
        maps.sort(key=(lambda m:(-m['seconds'],-m['score'])) if rec.get('legacy') else (lambda m:(-m['score'],-m['seconds'])))
        daily=[]
        for i in range(29,-1,-1):
            d=_day(now-i*86400);daily.append({'day':d,'score':int(rec.get('days',{}).get(d,{}).get('score',0))})
        side=lambda k:aac_stats.summary(_add(_zero(),rec[k])) if rec.get(k) else None
        return {'vip':self.accounts.is_vip(u),'name':u['username'],'serviceNo':'AAC-%06d'%self.accounts.service_number(u),'country':u.get('country'),'avatar':u.get('avatar'),'banner':u.get('banner'),
            'created':u['created'],'online':self.accounts.is_online(u['username']),'inGame':self.accounts.is_online(u['username'],'game'),
            'lastSeen':self.accounts.last_seen(u),'badge':self.accounts.badge(u) if hasattr(self.accounts,'badge') else None,'nameHistory':self.accounts.name_history(u),
            # Ban shown on the jacket (owner, 4 Nov): permanent or until a date, and whether PAC (cheating) gave it.
            # The reason text itself stays with staff.
            'banned':(lambda b:{'permanent':not b.get('until'),'until':b.get('until'),'pac':str(b.get('reason','')).startswith('PAC')} if b else None)(self.accounts.active_ban(u) if hasattr(self.accounts,'active_ban') else None),
            'clan':{'tag':clan['tag'],'name':clan['name'],**({'role':clan['role']} if clan.get('role') else {}),**({'country':clan['country']} if clan.get('country') else {}),**({'logo':clan['logo']} if clan.get('logo') else {})} if clan else None,'friends':list(u.get('friends',[])),
            'tracked':bool(t['rounds'] or t['seconds']),'stats':s,'combat':{k:int(t.get(k,0) or 0) for k in ('objectives','wins','headshots','grenadeKills','bestRound','multi3','multi5','multi10')},'positions':(pos:=self._positions(u)),
            'medals':medals_mod.compute(s,t,len(maps),pos,u.get('created')),'medalBook':medals_mod.book(s,t,len(maps),pos,u.get('created')),'mapMedalSteps':list(medals_mod.MAP_ROUNDS),'mapMedalIds':[x[0] for x in medals_mod.MAP_MEDALS],
            'longestSession':rec.get('longest',0),'lastTracked':rec.get('lastTracked'),
            'daily':daily,'maps':maps,'matches':sorted(rec.get('matches',[]),key=lambda m:-m.get('at',0))[:50],
            'coop':side('coop'),'community':side('community'),'imported':s.get('imported'),'ffa':self._ffa(rec),
            'sources':self._sources(rec)}

    def _sources(self,rec):
        """Where the all-time numbers come from (jacket line "AATracker.net + AAO285.gg"): None without an AATracker sync."""
        a=(rec or {}).get('aatSync')
        if not a:return None
        pick=lambda t:{k:int((t or {}).get(k,0) or 0) for k in ('kills','deaths','score','seconds')}
        return {'aatracker':{'name':a.get('name'),'url':'https://aatracker.net/player/'+urllib.parse.quote(a.get('name') or ''),'syncedAt':a.get('syncedAt'),
                             'trackedSince':a.get('trackedSince'),'honor':a.get('honor'),**pick(a.get('totals'))},
                'aao285':pick(self._totals(rec,own=True))}

    def match(self,mid):
        """One finished round (tracker.py _log_match): who was on the server and the tracked players' numbers, with each
        account player's current rank for the insignia."""
        m=(self.data.get('matches') or {}).get(str(mid))
        if not m:raise StatsError(404,'No such match')
        out=dict(m);rows=[]
        for r in m.get('players',[]):
            r=dict(r);u=self.accounts.data['users'].get(str(r['name']).lower()) if r.get('account') else None
            if u:
                rec=self._rec(u) or {};t=self._totals(rec);r['rank']=self._legacy(aac_stats.summary(t),rec).get('rank');r['avatar']=u.get('avatar')   # rank from honor (AATracker / staff override too)
            if r.get('deaths') is not None:r['kd']=aac_stats.kd(r.get('kills',0),r.get('deaths',0))
            rows.append(r)
        order=(lambda r:(r.get('place') is None,r.get('place') or 0,-(r.get('kills') or 0))) if m.get('mode')=='ffa' else (lambda r:(r.get('score') is None,-(r.get('score') or 0),-(r.get('kills') or 0)))
        out['players']=sorted(rows,key=order);return out

    @staticmethod
    def _ffa(rec):
        """Deathmatch stats (tracker.py 'ffa', kept apart from everything else): None until a deathmatch was tracked."""
        f=rec.get('ffa') or {};t=f.get('totals') or {}
        if not (t.get('seconds') or t.get('kills') or t.get('rounds')):return None
        n=lambda d,k:int(d.get(k,0) or 0)
        maps=sorted(({'map':m,'kills':n(v,'kills'),'deaths':n(v,'deaths'),'kd':aac_stats.kd(n(v,'kills'),n(v,'deaths')),'matches':n(v,'rounds'),
                      'seconds':n(v,'seconds'),'bestMatch':n(v,'bestRound'),'lastAt':v.get('lastAt')} for m,v in (f.get('maps') or {}).items()),key=lambda x:(-x['kills'],-x['seconds']))
        matches=sorted(f.get('matches') or [],key=lambda m:-m.get('at',0))[:20]
        return {'kills':n(t,'kills'),'deaths':n(t,'deaths'),'kd':aac_stats.kd(n(t,'kills'),n(t,'deaths')),'matches':n(t,'rounds'),'wins':n(t,'wins'),
                'seconds':n(t,'seconds'),'score':n(t,'score'),'bestMatch':n(t,'bestRound'),'headshots':n(t,'headshots'),'grenadeKills':n(t,'grenadeKills'),
                'multi3':n(t,'multi3'),'multi5':n(t,'multi5'),'multi10':n(t,'multi10'),
                'podiums':sum(1 for m in f.get('matches') or [] if m.get('place') and m['place']<=3),'maps':maps,'recent':matches}

    def ranking(self,tab='players',period='all',country='',map_name='',q='',page=1,me=None,now=None,per=None):
        now=now or time.time()
        # per: rows per page for the game menu's Tracker tab (16); the site keeps PER_PAGE
        PER_PAGE=max(5,min(50,int(per))) if per else globals()['PER_PAGE']
        if period not in PERIOD_DAYS:raise StatsError(400,'Unknown period')
        days=PERIOD_DAYS[period];rows=self._ranked(days,map_name or None,now)
        everyone=self._ranked(now=now)
        totals={'players':len(everyone),'kills':sum(t['kills'] for _,t in everyone)}
        maps=sorted({m for u in self._users() for m in (self._rec(u) or {}).get('maps',{})})
        if tab=='ranks':
            out=[]
            for i,(name,abbr,icon,at) in enumerate(aac_stats.RANKS):
                nxt=aac_stats.RANKS[i+1][3] if i+1<len(aac_stats.RANKS) else None
                lvl=lambda u,t:self._legacy(aac_stats.summary(t),self._rec(u))['honor']['level']
                members=[(u,t) for u,t in everyone if lvl(u,t)>=at and (nxt is None or lvl(u,t)<nxt)]
                ind=[aac_stats.summary(t,friends=len(u.get('friends',[])),hours_30d=self._hours_30d(self._rec(u),now))['indicators'] for u,t in members]
                avg=(lambda k:round(sum(x[k] for x in ind)/len(ind),1)) if ind else (lambda k:None)
                out.append({'name':name,'abbr':abbr,'icon':icon,'score':at,'players':len(members),
                            'indicators':{k:avg(k) for k in ('activity','popularity','experience')}})
            return {'tab':'ranks','totals':totals,'rows':out,'maps':maps}
        if tab=='clans' and self.clan_tracker:
            return {**self.clan_tracker.tracker(period,country,map_name,q,page,now=now),'totals':totals,'maps':maps}
        if tab=='clans':
            out=[]
            for c in self.data['clans'].values():
                mem=[(self._by_id(pid),pid) for pid in c.get('members',{})];mem=[(u,pid) for u,pid in mem if u]
                ts=[self._totals(self._rec_id(pid),days,map_name or None,now) for _,pid in mem]
                t=_zero()
                for x in ts:_add(t,x)
                if c.get('country') and country and c['country']!=country:continue
                if q and q.lower() not in (c['tag']+' '+c['name']).lower():continue
                honors=[aac_stats.honor(self._honor_points(x))['level'] for x in ts]
                out.append({'tag':c['tag'],'name':c['name'],'country':c.get('country'),'members':len(mem),'avgHonor':round(sum(honors)/len(honors)) if honors else 0,
                    'kills':t['kills'],'deaths':t['deaths'],'kd':aac_stats.kd(t['kills'],t['deaths']),'score':t['score'],'seconds':t['seconds']})
            out.sort(key=lambda c:(-c['score'],c['tag']))
            for i,c in enumerate(out):c['position']=i+1
            return {'tab':'clans','totals':totals,'rows':out,'maps':maps}
        if tab!='players':raise StatsError(400,'Unknown ranking')
        listed=[(i+1,u,t) for i,(u,t) in enumerate(rows)]
        if country:listed=[x for x in listed if x[1].get('country')==country]
        if q:listed=[x for x in listed if q.lower() in x[1]['username'].lower()]
        pages=max(1,-(-len(listed)//PER_PAGE));page=max(1,min(int(page),pages))
        mine=None
        if me:
            hit=next((x for x in listed if x[1] is me),None) or next(((i+1,u,t) for i,(u,t) in enumerate(rows) if u is me),None)
            if hit:mine={'position':hit[0],'page':(listed.index(hit)//PER_PAGE+1) if hit in listed else None,**self._row(hit[1],hit[2],now)}
        out=[{'position':p,**self._row(u,t,now)} for p,u,t in listed[(page-1)*PER_PAGE:page*PER_PAGE]]
        return {'tab':'players','totals':totals,'rows':out,'page':page,'pages':pages,'perPage':PER_PAGE,'count':len(listed),'me':mine,'maps':maps}

    def clan(self,tag,now=None):
        if self.clan_tracker:return self.clan_tracker.profile(tag,now)
        now=now or time.time();c=self.data['clans'].get(str(tag).upper())
        if not c:raise StatsError(404,'No clan with this tag')
        members=[];total=_zero();maps={}
        for pid,joined in c.get('members',{}).items():
            u=self._by_id(pid)
            if not u:continue
            rec=self._rec_id(pid) or {};t=self._totals(rec);_add(total,t)
            for m,v in rec.get('maps',{}).items():_add(maps.setdefault(m,_zero()),v)
            members.append({**self._row(u,t,now),'joined':joined,'leader':pid==c.get('leader'),'online':self.accounts.is_online(u['username'])})
        members.sort(key=lambda m:(not m['leader'],-m['score']))
        ranking=self.ranking('clans',now=now)['rows'];pos=next((r['position'] for r in ranking if r['tag']==c['tag']),None)
        honors=[m['honor'] for m in members]
        return {'tag':c['tag'],'name':c['name'],'country':c.get('country'),'created':c.get('created'),'discord':c.get('discord'),'position':pos,
            'members':members,'online':sum(1 for m in members if m['online']),'avgHonor':round(sum(honors)/len(honors)) if honors else 0,
            'totals':{'kills':total['kills'],'deaths':total['deaths'],'kd':aac_stats.kd(total['kills'],total['deaths']),'score':total['score'],'seconds':total['seconds']},
            'maps':sorted([{'map':m,'kills':v['kills'],'deaths':v['deaths'],'kd':aac_stats.kd(v['kills'],v['deaths']),'score':v['score'],'seconds':v['seconds'],'rounds':v['rounds']} for m,v in maps.items()],key=lambda m:-m['score'])}

    def handle(self,path,query='',token=None):
        """Routes GET /api/stats/... -> (status, body). The session token only marks the viewer's own row (Show me)."""
        try:me=self.accounts.user(token)
        except Exception:me=None
        q=dict(urllib.parse.parse_qsl(query or ''));parts=[urllib.parse.unquote(p) for p in path.split('/')[3:]]
        try:
            if len(parts)==2 and parts[0]=='player':return 200,self.player(parts[1])
            if len(parts)==3 and parts[0]=='player' and parts[2]=='timeline':   # stats over time (stats_timeline.py)
                import stats_timeline;return 200,stats_timeline.timeline(self,parts[1],q,time.time())
            if len(parts)==2 and parts[0]=='clan':return 200,self.clan(parts[1])
            if len(parts)==2 and parts[0]=='match':return 200,self.match(parts[1])   # one finished round with its roster
            if len(parts)==1 and parts[0]=='clans' and self.clan_tracker:   # clan tracker: search, sort, pages (aao285.gg/tracker and play)
                return 200,{**self.clan_tracker.tracker(q.get('period','all'),q.get('country',''),q.get('map',''),q.get('q',''),int(q.get('page','1') or 1),q.get('sort','score'),q.get('order','desc')),
                            'maps':sorted({m for u in self._users() for m in (self._rec(u) or {}).get('maps',{})})}
            if len(parts)==1 and parts[0] in ('tracker','ranking'):   # /api/stats/ranking is the old name
                # me=<name>: a game server marks its player's row (the place is public anyway); a session wins
                if not me and q.get('me'):
                    try:me=self._user(q['me'])
                    except StatsError:me=None
                return 200,self.ranking(q.get('tab','players'),q.get('period','all'),q.get('country',''),q.get('map',''),q.get('q',''),int(q.get('page','1') or 1),me,per=q.get('per') or None)
            raise StatsError(404,'Unknown stats address')
        except StatsError as e:return e.status,{'error':str(e)}
        except ValueError as e:return 400,{'error':str(e)}
