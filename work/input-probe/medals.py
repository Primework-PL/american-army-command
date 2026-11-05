"""Medals on the personnel jacket (owner, 4 Nov 2026: "medals, rank, Elo when you open a player").

Our own ribbons (not copies of real decorations), earned from what the Tracker records: kills, hours, rounds, leader
points, ROE, maps, the Tracker position and the account's age. Tiered medals have bronze / silver / gold (1-3); the
others are a single award (tier 0). compute() returns the earned medals in display order with the progress to the next
tier, so the jacket and the in-game player card can show "1 000 / 5 000 kills to gold"."""

FOUNDER_BEFORE=1796083200  # 1 Dec 2026 00:00 UTC: accounts created before then are founders

# id, value key, thresholds for tiers 1..3 (tiered) or None (single award, see SINGLE)
TIERED=[('marksman','kills',(100,1000,5000)),
        ('service','hours',(10,50,200)),
        ('veteran','rounds',(50,250,1000)),
        ('leader','leader',(100,1000,5000)),
        # 5 Nov 2026 (owner): kills in one round 3 / 5 / 10, headshots, grenades (round-stats.mjs) and the engine's own
        # objective and round-win counters
        ('multiKill','bestRound',(3,5,10)),
        ('headhunter','headshots',(100,1000,3000)),
        ('grenadier','grenadeKills',(25,250,1000)),
        ('objective','objectives',(10,50,250)),
        ('winner','wins',(10,100,500))]
ORDER=['founder','topTen','elite','multiKill','marksman','headhunter','grenadier','objective','winner','service','veteran','leader','mapExpert','conduct']

def compute(stats,totals,maps_count=0,positions=None,created=None):
    """stats: aac_stats.summary(); totals: the Tracker totals (leader, roe...). Returns [{id, tier, value, next}]."""
    stats=stats or {};totals=totals or {};positions=positions or {}
    vals={'kills':int(stats.get('kills') or 0),'hours':float(stats.get('hours') or 0),'rounds':int(stats.get('rounds') or 0),
          'leader':int(totals.get('leader') or 0)}
    for k in ('bestRound','headshots','grenadeKills','objectives','wins'):vals[k]=int(totals.get(k) or 0)
    out={}
    for mid,key,steps in TIERED:
        v=vals[key];tier=sum(1 for s in steps if v>=s)
        if tier:out[mid]={'id':mid,'tier':tier,'value':v,'next':steps[tier] if tier<3 else None}
    kd=stats.get('kd') or 0
    if vals['kills']>=500 and kd>=2.0:out['elite']={'id':'elite','tier':0,'value':kd,'next':None}
    if maps_count>=20:out['mapExpert']={'id':'mapExpert','tier':0,'value':maps_count,'next':None}
    g=positions.get('global')
    if isinstance(g,int) and 1<=g<=10 and vals['rounds']>0:out['topTen']={'id':'topTen','tier':0,'value':g,'next':None}
    if vals['rounds']>=100 and int(totals.get('roe') or 0)==0:out['conduct']={'id':'conduct','tier':0,'value':vals['rounds'],'next':None}
    if isinstance(created,(int,float)) and created<FOUNDER_BEFORE:out['founder']={'id':'founder','tier':0,'value':int(created),'next':None}
    return [out[k] for k in ORDER if k in out]

# Map medals (owner, 5 Nov 2026: every map has its own medals to collect). Rounds played on the map is counted today;
# kills in one round, objectives, rounds won and headshots per map need per-round counting on the server (not yet).
MAP_ROUNDS=(100,500,1000)
# every map: medal id, map value key, bronze / silver / gold
MAP_MEDALS=[('mapRounds','rounds',(100,500,1000)),('mapMulti','bestRound',(3,5,10)),('mapObjective','objectives',(10,50,200)),
            ('mapWins','wins',(25,100,250)),('mapHeadshots','headshots',(50,250,1000))]

def map_medals(m):
    """One map's medals: [{id, tier, value, steps}] from its per-map counters (stats_api maps entry or tracker map record)."""
    out=[]
    for mid,key,steps in MAP_MEDALS:
        v=int((m or {}).get(key) or 0);out.append({'id':mid,'tier':sum(1 for x in steps if v>=x),'value':v,'steps':list(steps)})
    return out

def book(stats,totals,maps_count=0,positions=None,created=None,now=None):
    """Every medal with its progress for the jacket's Medals tab, earned or not: [{id, tier, value, steps}] where
    steps are the tier thresholds (tiered) or [] (single award; tier 3 = earned, 0 = not yet)."""
    import time
    stats=stats or {};totals=totals or {};positions=positions or {};now=now or time.time()
    earned={m['id']:m for m in compute(stats,totals,maps_count,positions,created)}
    vals={'kills':int(stats.get('kills') or 0),'hours':float(stats.get('hours') or 0),'rounds':int(stats.get('rounds') or 0),
          'leader':int(totals.get('leader') or 0)}
    for k in ('bestRound','headshots','grenadeKills','objectives','wins'):vals[k]=int(totals.get(k) or 0)
    out=[]
    for mid in ORDER:
        tiered=next((x for x in TIERED if x[0]==mid),None)
        if tiered:
            v=vals[tiered[1]];out.append({'id':mid,'tier':sum(1 for s in tiered[2] if v>=s),'value':v,'steps':list(tiered[2])})
        else:
            v={'founder':1 if mid in earned else 0,'topTen':positions.get('global'),'elite':stats.get('kd') or 0,
               'mapExpert':maps_count,'conduct':vals['rounds']}.get(mid)
            out.append({'id':mid,'tier':3 if mid in earned else 0,'value':v,'steps':[]})
    return out
