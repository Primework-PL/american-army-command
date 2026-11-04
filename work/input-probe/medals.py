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
        ('leader','leader',(100,1000,5000))]
ORDER=['founder','topTen','elite','marksman','service','veteran','leader','mapExpert','conduct']

def compute(stats,totals,maps_count=0,positions=None,created=None):
    """stats: aac_stats.summary(); totals: the Tracker totals (leader, roe...). Returns [{id, tier, value, next}]."""
    stats=stats or {};totals=totals or {};positions=positions or {}
    vals={'kills':int(stats.get('kills') or 0),'hours':float(stats.get('hours') or 0),'rounds':int(stats.get('rounds') or 0),
          'leader':int(totals.get('leader') or 0)}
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
