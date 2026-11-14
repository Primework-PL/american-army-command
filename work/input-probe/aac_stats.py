"""Stats model of America's Army Command (design/README.md section 7, design/stats-model.html).

Points come from the game server exactly like the original; this module only derives honor, rank and the
0-100 % indicators from recorded totals."""

# Honor: points per level, by level band (levels 1-10 need 500 points each, 11-20 need 1,000, ...).
HONOR_BANDS=[(10,500),(20,1000),(30,2500),(40,4000),(50,6000),(60,9000),(70,13000),(80,23000),(90,43000),(100,83000),(110,120000)]
MAX_HONOR=110   # 2.8.5 honor tops out at 110
START_HONOR=10  # every player starts at honor 10, as in the original game

# Ranks follow honor (owner's decision, 2026-11-02): a player's honor level decides the rank, 110 is the top.
# (name, abbreviation, insignia file, honor level from which it applies)
RANKS=[('Recruit','RCT','recruit',10),('Private','PVT','pvt',20),('Private First Class','PFC','pfc',30),('Corporal','CPL','cpl',40),
 ('Sergeant','SGT','sgt',50),('Staff Sergeant','SSG','ssg',60),('Sergeant First Class','SFC','sfc',70),('Master Sergeant','MSG','msg',80),
 ('Sergeant Major','SGM','sgm',90),('Lieutenant','LT','1lt',100),('Captain','CPT','cpt',104),('Major','MAJ','maj',107),('General','GEN','gen',110)]

def honor_points(score,leader,roe):
    """Honor points = Score - Leader - ROE (leader points never count for honor)."""
    return max(0,int(score)-int(leader)-int(roe))

def level_cost(level):
    for top,cost in HONOR_BANDS:
        if level<=top:return cost
    return HONOR_BANDS[-1][1]

def honor(points):
    """Returns honor level (10..110, starting at 10), points into the current level, points needed for the next level."""
    level,left=START_HONOR,int(points)
    while level<MAX_HONOR and left>=level_cost(level+1):
        left-=level_cost(level+1);level+=1
    need=0 if level>=MAX_HONOR else level_cost(level+1)
    return {'level':level,'into':left,'need':need,'toGo':max(0,need-left),'percent':100.0 if level>=MAX_HONOR else (0 if not need else round(100*left/need,1))}

def rank(honor_level,honor_percent=0.0):
    """Rank for an honor level; percent = progress to the next rank counted in honor levels (with the current level's progress)."""
    lv=max(START_HONOR,min(MAX_HONOR,int(honor_level)));i=max(k for k,r in enumerate(RANKS) if lv>=r[3])
    name,abbr,icon,at=RANKS[i];nxt=RANKS[i+1] if i+1<len(RANKS) else None
    pct=100.0 if not nxt else round(min(100,100*((lv-at)+(honor_percent or 0)/100)/(nxt[3]-at)),1)
    return {'index':i,'name':name,'abbr':abbr,'icon':icon,'from':at,'next':nxt[3] if nxt else None,'nextName':nxt[0] if nxt else None,'percent':pct}

def clamp_percent(x):return max(0,min(100,round(100*x,1)))

def indicators(hours_30d,total_hours,friends,profile_views_30d):
    """Activity = hours in last 30 days / 30 h; Popularity = (friends*5 + profile views 30 d) / 500;
    Experience = total hours / 400 h (design proposal: Battletracker never published formulas)."""
    return {'activity':clamp_percent(hours_30d/30),'popularity':clamp_percent((friends*5+profile_views_30d)/500),'experience':clamp_percent(total_hours/400)}

def map_indicators(hours_30d,rounds,rounds_top_map,total_hours):
    """Per map: hours on map in 30 days / 10 h, rounds / rounds on the most played map, hours on map / 50 h."""
    return {'activity':clamp_percent(hours_30d/10),'popularity':clamp_percent(rounds/rounds_top_map if rounds_top_map else 0),'experience':clamp_percent(total_hours/50)}

def kd(kills,deaths):return round(kills/deaths,2) if deaths else float(kills)

def summary(t,friends=0,views_30d=0,hours_30d=0.0):
    """Headline stats for a totals row: kills, deaths, K/D, score, per-hour values, honor, rank, indicators."""
    hours=t.get('seconds',0)/3600
    hp=honor_points(t.get('score',0),t.get('leader',0),t.get('roe',0))
    per=lambda v:round(v/hours) if hours>=1 else None
    return {'kills':t.get('kills',0),'deaths':t.get('deaths',0),'kd':kd(t.get('kills',0),t.get('deaths',0)),'score':t.get('score',0),
            'killsPerHour':per(t.get('kills',0)),'deathsPerHour':per(t.get('deaths',0)),'scorePerHour':per(t.get('score',0)),
            'hours':round(hours,1),'rounds':t.get('rounds',0),'honorPoints':hp,'honor':(h:=honor(hp)),'rank':rank(h['level'],h['percent']),
            'indicators':indicators(hours_30d,hours,friends,views_30d)}

if __name__=='__main__':
    # Self-checks against the design tables.
    assert honor(0)['level']==10 and honor(level_cost(11)-1)['level']==10 and honor(level_cost(11))['level']==11
    total=sum(level_cost(l) for l in range(11,111));assert honor(total)['level']==110 and honor(total)['need']==0
    assert rank(0)['abbr']=='RCT' and rank(10)['abbr']=='RCT' and rank(20)['abbr']=='PVT' and rank(104)['abbr']=='CPT' and rank(109)['abbr']=='MAJ' and rank(110)['abbr']=='GEN' and rank(110)['next'] is None and len(RANKS)==13
    assert honor_points(1000,200,50)==750 and kd(10,0)==10.0 and kd(3,2)==1.5
    assert indicators(15,200,10,50)=={'activity':50.0,'popularity':20.0,'experience':50.0}
    print('PASS stats model: honor 10-110 (start 10), 13 ranks by honor, honor points, K/D, indicators')

def honor_from(level,into,points):
    """Honor that starts at a known level with `into` points already in it (AATracker.net sync) and gains `points` more."""
    level=max(START_HONOR,min(MAX_HONOR,int(level)));left=max(0,int(into or 0))+max(0,int(points or 0))
    while level<MAX_HONOR and left>=level_cost(level+1):
        left-=level_cost(level+1);level+=1
    need=0 if level>=MAX_HONOR else level_cost(level+1)
    return {'level':level,'into':left if need else 0,'need':need,'toGo':max(0,need-left),'percent':100.0 if level>=MAX_HONOR else (0 if not need else round(100*left/need,1))}
