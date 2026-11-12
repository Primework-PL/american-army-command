"""Clan tracker and clan profiles: the members' tracked stats (stats_api.py) summed per clan (clans.py).

Clan numbers are never stored: kills, deaths, score and time are the sums of the current members' tracked totals for
the period (all time, 30 or 7 days, optionally one map); K/D = kills / deaths of those sums; average honor = mean of the
members' honor levels (all time); activity = members' hours in the last 7 days. Positions follow total score (all time,
every clan), the same order the Tracker shows by default. Recent activity lists the clan's own events (created, joined,
left, promoted...) and the members' latest tracked matches."""
import time
import aac_stats

PER_PAGE=25
SORTS={'score','kills','deaths','kd','members','avgHonor','seconds','activity','created','name','online','lastActive'}

class ClanTracker:
    def __init__(self,stats,clans):
        self.stats=stats;self.clans=clans

    def _rec(self,pid):
        # stats_api hides imported AATracker records (_rec_id); older stores read the record directly.
        f=getattr(self.stats,'_rec_id',None);return f(pid) if f else self.stats.data['players'].get(pid)

    def _members(self,c):
        out=[]
        for pid,joined in c.get('members',{}).items():
            u=self.stats.accounts.by_id(pid)
            if u:out.append((u,pid,joined))
        return out

    def _sum(self,c,days=None,map_name=None,now=None):
        st=self.stats;mem=self._members(c);t={k:0 for k in ('score','kills','deaths','leader','roe','seconds','rounds')}
        honors=[];last=0;week=0;online=0
        for u,pid,_ in mem:
            rec=self._rec(pid)
            for k,v in st._totals(rec,days,map_name,now).items():t[k]+=v
            honors.append(st._row(u,st._totals(rec),now)['honor'])
            week+=st._totals(rec,7,now=now)['seconds']
            last=max(last,((rec or {}).get('lastTracked') or {}).get('at') or 0)
            online+=1 if st.accounts.is_online(u['username']) else 0
        ev=[e['at'] for e in c.get('events',[])]
        return {'tag':c['tag'],'name':c['name'],'country':c.get('country'),'logo':c.get('logo'),'members':len(mem),   # logo: the clan's avatar as a data URL (or None), for the clan rows of the Tracker (launcher, site, in-game tab)
               'avgHonor':round(sum(honors)/len(honors)) if honors else 0,
                'kills':t['kills'],'deaths':t['deaths'],'kd':aac_stats.kd(t['kills'],t['deaths']),'score':t['score'],'seconds':t['seconds'],'rounds':t['rounds'],
                'activity':round(week/3600,1),'online':online,'lastActive':max([last]+ev) or None,'created':c.get('created'),'open':bool(c.get('open'))}

    def positions(self,now=None):
        rows=[self._sum(c,now=now) for c in self.stats._clan_map().values()]
        rows.sort(key=lambda r:(-r['score'],-r['kills'],r['tag'].upper()))
        return {r['tag'].upper():i+1 for i,r in enumerate(rows)}

    def tracker(self,period='all',country='',map_name='',q='',page=1,sort='score',order='desc',now=None,per=PER_PAGE):
        """GET /api/stats/clans and the Tracker's Clans tab: search, filters, sort, pagination."""
        from stats_api import PERIOD_DAYS,StatsError
        now=now or time.time()
        if period not in PERIOD_DAYS:raise StatsError(400,'Unknown period')
        sort=sort if sort in SORTS else 'score';days=PERIOD_DAYS[period];pos=self.positions(now)
        rows=[]
        for c in self.stats._clan_map().values():
            if country and c.get('country')!=country:continue
            if q and q.lower() not in (c['tag']+' '+c['name']).lower():continue
            r=self._sum(c,days,map_name or None,now);r['position']=pos.get(c['tag'].upper());rows.append(r)
        if sort=='name':rows.sort(key=lambda r:r['name'].lower(),reverse=order=='desc')
        else:rows.sort(key=lambda r:(r[sort] if r[sort] is not None else -1,-(r['position'] or 0)),reverse=order!='asc')
        if sort=='score' and order!='asc':rows.sort(key=lambda r:r['position'] or 10**9)
        pages=max(1,-(-len(rows)//per));page=max(1,min(int(page or 1),pages))
        return {'tab':'clans','rows':rows[(page-1)*per:page*per],'page':page,'pages':pages,'perPage':per,'count':len(rows),'total':len(self.stats._clan_map()),
                'sort':sort,'order':'asc' if order=='asc' else 'desc'}

    def profile(self,tag,now=None):
        from stats_api import StatsError,_zero,_add
        now=now or time.time();st=self.stats;c=st._clan_map().get(str(tag).upper())
        if not c:raise StatsError(404,'No clan with this tag')
        roles=c.get('roles') or {};members=[];total=_zero();maps={};matches=[]
        for u,pid,joined in self._members(c):
            rec=self._rec(pid) or {};t=st._totals(rec);_add(total,t)
            for m,v in rec.get('maps',{}).items():_add(maps.setdefault(m,_zero()),v)
            for x in rec.get('matches',[])[-10:]:matches.append({**x,'player':u['username']})
            role=roles.get(pid) or ('leader' if pid==c.get('leader') else 'member')
            members.append({**st._row(u,t,now),'joined':joined,'role':role,'leader':role=='leader','online':st.accounts.is_online(u['username']),
                            'inGame':st.accounts.is_online(u['username'],'game'),'lastTracked':(rec.get('lastTracked') or {}).get('at')})
        order={'leader':0,'officer':1,'member':2}
        members.sort(key=lambda m:(order.get(m['role'],3),-m['score'],m['name'].lower()))
        honors=[m['honor'] for m in members];leader=next((m['name'] for m in members if m['role']=='leader'),None)
        name=lambda pid:(st.accounts.by_id(pid) or {}).get('username') if pid else None
        events=[{'at':e['at'],'kind':e['kind'],'who':name(e.get('who')),'target':name(e.get('target')) if e.get('kind') not in ('join','tag') else e.get('target')}   # join: how; tag: the new tag
                for e in reversed(c.get('events',[]))][:15]
        return {'tag':c['tag'],'name':c['name'],'description':c.get('description',''),'country':c.get('country'),'created':c.get('created'),'discord':c.get('discord'),
            'logo':c.get('logo'),'banner':c.get('banner'),   # the clan's own avatar and banner (clans.py set_image); the banner is on the profile only
            'open':bool(c.get('open')),'leader':leader,'position':self.positions(now).get(c['tag'].upper()),'requests':c.get('requests',0),
            'members':members,'online':sum(1 for m in members if m['online']),'avgHonor':round(sum(honors)/len(honors)) if honors else 0,
            'totals':{'kills':total['kills'],'deaths':total['deaths'],'kd':aac_stats.kd(total['kills'],total['deaths']),'score':total['score'],'seconds':total['seconds'],'rounds':total['rounds'],
                      'activity':round(sum(st._totals(self._rec(pid),7,now=now)['seconds'] for _,pid,_ in self._members(c))/3600,1)},
            'maps':sorted([{'map':m,'kills':v['kills'],'deaths':v['deaths'],'kd':aac_stats.kd(v['kills'],v['deaths']),'score':v['score'],'seconds':v['seconds'],'rounds':v['rounds']} for m,v in maps.items()],key=lambda m:-m['score']),
            'events':events,'matches':sorted(matches,key=lambda m:-m.get('at',0))[:10]}
