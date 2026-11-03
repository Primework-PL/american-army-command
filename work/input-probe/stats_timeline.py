"""Stats over time for the personnel jacket: GET /api/stats/player/<name>/timeline (stats_api.py routes it here).

Query: range=7d|30d|90d|all (default 30d) or from=YYYY-MM-DD&to=YYYY-MM-DD (custom, UTC days, both inclusive),
       map=<map name> (one map; default all maps), bucket=day|week|month (default: day up to 92 days, week up to
       2 years, month beyond).
Answer: {name, from, to, bucket, map, maps, first, rows:[{start,end,played,score,kills,deaths,kd,rounds,seconds,
         honor:{level,percent,points}}], totals:{score,kills,deaths,kd,rounds,seconds,days}, honor:{start,end}, best}

Data is what the tracker already keeps per player and UTC day (players[id].days, only rounds on Official/Authorized
servers ever reach it), so no extra index is needed: a request reads at most one dict entry per day of the range.
One map: players[id].mapDays[map][day] (tracker.py writes it since 2026-11-03); older days of that map only have
playtime (maps[map].days[day] = seconds) and show that. Honor is the player's overall honor at the end of each
bucket (all maps; points = score - leader - ROE, aac_stats.honor), so the line shows his honor progression.
Nothing is invented: a bucket without play has played=False and K/D None (the chart leaves a gap there)."""
import datetime,re
import aac_stats

RANGES={'7d':7,'30d':30,'90d':90,'all':None}
BUCKETS=('day','week','month')
KEYS=('score','kills','deaths','rounds','seconds')
MAX_DAYS=366*10   # a custom range is clamped to ten years
DAY_RE=re.compile(r'^\d{4}-\d{2}-\d{2}$')

class TimelineError(ValueError):pass

def _date(s,what):
    if not s or not DAY_RE.match(s):raise TimelineError('Bad %s date (YYYY-MM-DD)'%what)
    try:return datetime.date.fromisoformat(s)
    except ValueError:raise TimelineError('Bad %s date (YYYY-MM-DD)'%what)

def _bucket_start(d,bucket):
    if bucket=='week':return d-datetime.timedelta(days=d.weekday())   # Monday
    if bucket=='month':return d.replace(day=1)
    return d

def _next_start(d,bucket):
    if bucket=='week':return d+datetime.timedelta(days=7)
    if bucket=='month':return (d.replace(day=28)+datetime.timedelta(days=4)).replace(day=1)
    return d+datetime.timedelta(days=1)

def _hp(v):return aac_stats.honor_points(v.get('score',0),v.get('leader',0),v.get('roe',0))

def timeline(stats,name,q,now):
    u=stats._user(name);rec=stats._rec(u) or {}
    days=rec.get('days',{});today=datetime.datetime.fromtimestamp(now,datetime.timezone.utc).date()
    map_name=(q.get('map') or '').strip()
    first=min(days) if days else None
    # Range: custom from/to, or a preset counted back from today (UTC).
    if q.get('from') or q.get('to'):
        start=_date(q.get('from') or (first or today.isoformat()),'from');end=_date(q.get('to') or today.isoformat(),'to')
        if start>end:raise TimelineError('from is after to')
        start=max(start,end-datetime.timedelta(days=MAX_DAYS-1))
    else:
        rng=q.get('range') or '30d'
        if rng not in RANGES:raise TimelineError('Unknown range')
        end=today;n=RANGES[rng]
        start=end-datetime.timedelta(days=n-1) if n else (datetime.date.fromisoformat(first) if first else today)
        start=min(start,end)
    span=(end-start).days+1
    bucket=q.get('bucket') or ('day' if span<=92 else 'week' if span<=731 else 'month')
    if bucket not in BUCKETS:raise TimelineError('Unknown bucket')
    if bucket=='day' and span>731:bucket='week'   # keeps an answer under ~750 rows
    # Source per day: all maps, or one map (full stats where recorded, otherwise playtime only).
    if map_name:
        full=(rec.get('mapDays') or {}).get(map_name,{});secs=((rec.get('maps') or {}).get(map_name) or {}).get('days',{})
        src=lambda d:full.get(d) or ({'seconds':secs[d]} if secs.get(d) else None)
    else:src=lambda d:days.get(d)
    # Honor: overall points before the range (totals minus every recorded day keeps imported/older points), then per day.
    base=_hp(rec.get('totals',{}))-sum(_hp(v) for v in days.values())
    s0=start.isoformat();pts=base+sum(_hp(v) for d,v in days.items() if d<s0)
    honor_start=aac_stats.honor(pts)
    rows=[];tot={k:0 for k in KEYS};played_days=0
    b=_bucket_start(start,bucket)
    while b<=end:
        nb=_next_start(b,bucket);lo=max(b,start);hi=min(nb-datetime.timedelta(days=1),end)
        row={k:0 for k in KEYS};played=False;d=lo
        while d<=hi:
            key=d.isoformat();v=src(key)
            if v and (v.get('rounds') or v.get('seconds') or v.get('score') or v.get('kills') or v.get('deaths')):
                played=True;played_days+=1
                for k in KEYS:row[k]+=int(v.get(k,0) or 0)
            if key in days:pts+=_hp(days[key])
            d+=datetime.timedelta(days=1)
        for k in KEYS:tot[k]+=row[k]
        h=aac_stats.honor(pts)
        rows.append({'start':lo.isoformat(),'end':hi.isoformat(),'played':played,**row,
                     'kd':aac_stats.kd(row['kills'],row['deaths']) if played and (row['kills'] or row['deaths']) else None,
                     'honor':{'level':h['level'],'percent':h['percent'],'points':pts}})
        b=nb
    best=max(rows,key=lambda r:r['score']) if rows and any(r['score'] for r in rows) else None
    maps=sorted(set((rec.get('maps') or {}).keys())|set((rec.get('mapDays') or {}).keys()))
    return {'name':u['username'],'from':start.isoformat(),'to':end.isoformat(),'bucket':bucket,'map':map_name or None,'maps':maps,'first':first,
            'tracked':bool(days),'rows':rows,
            'totals':{**tot,'kd':aac_stats.kd(tot['kills'],tot['deaths']) if tot['kills'] or tot['deaths'] else None,'days':played_days},
            'honor':{'start':{'level':honor_start['level'],'percent':honor_start['percent']},'end':rows[-1]['honor'] if rows else None},
            'best':{'start':best['start'],'end':best['end'],'score':best['score']} if best else None}
