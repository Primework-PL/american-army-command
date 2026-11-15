"""AATracker.net sync: our players' numbers from AATracker are added to their aao285.gg stats (owner, 14 Nov 2026:
"zsynchronizuj teraz wszystkie dane z aatracker.net ... wszystkich pobierz jak maja takie same nicki tam", "zeby sie te
statystyki laczyly", everything summed).

Which AATracker profile belongs to which of our accounts, first hit wins:
 1. the owner's mapping (aatracker-honor-2026-11-07.json: same person with a clan tag there, e.g. -=Milo=- = -=LGC=-Milo); aatracker-names.json:
    later links {our nick: AATracker nick}),
 2. the nick with our tag: [AAO285.gg]<nick> or <nick>[AAO285.gg] (players prove the profile is theirs this way),
 3. the same nick,
 4. their name search: exactly one profile whose nick without the clan tag is ours (-=LGC=-Mirkob = Mirkob) or
    that played under our nick before (nameHistory); several or none = no link (owner: no guessing).
The profile (their public API, the one their own site uses) is stored in the stats record field aatSync: totals,
maps, honor; stats_api adds it to the all-time numbers and shows the source on the jacket. A profile that is gone or
opted out removes aatSync; a network error keeps the last one. Gentle: one request at a time with a pause.

Usage (VDS, as aac, launcher may run: it is only safe through the running server, see serve-isolated.py
AAC_AATRACKER_SYNC_HOURS): python3 aatracker_sync.py [--dry-run] [nick ...]   (stand-alone: launcher stopped)"""
import datetime,json,os,re,sys,time,urllib.error,urllib.parse,urllib.request
from pathlib import Path

API='https://aatracker.net/api/players/'
TOKEN=os.environ.get('AAC_AATRACKER_TOKEN','aat-api-public-tkn-00113cad')   # public token from their own web app
TAG='[AAO285.gg]'
DELAY=float(os.environ.get('AAC_AATRACKER_DELAY','2'))
MAPPING=Path(__file__).with_name('aatracker-honor-2026-11-07.json')

def fetch(name,timeout=20):
    """Profile JSON, or None when AATracker has no such player. Network / server errors raise."""
    req=urllib.request.Request(API+urllib.parse.quote(name,safe=''),headers={'Authorization':'Bearer '+TOKEN,'Accept':'application/json',
                               'User-Agent':'aao285-tracker-sync/1.0'})
    try:
        with urllib.request.urlopen(req,timeout=timeout) as r:body=r.read()
    except urllib.error.HTTPError as e:
        if e.code in (400,404):return None   # AATracker answers 400 for an unknown nick
        raise
    j=json.loads(body or b'null')
    return j if isinstance(j,dict) and j.get('name') else None

def search(query,timeout=20):
    """Their name search: [{name, nameHistory}] (also finds nicks with a clan tag in front)."""
    req=urllib.request.Request(API+'names?query='+urllib.parse.quote(query,safe=''),headers={'Authorization':'Bearer '+TOKEN,
                               'Accept':'application/json','User-Agent':'aao285-tracker-sync/1.0'})
    try:
        with urllib.request.urlopen(req,timeout=timeout) as r:j=json.loads(r.read() or b'[]')
    except urllib.error.HTTPError as e:
        if e.code in (400,404):return []
        raise
    return [x for x in j if isinstance(x,dict) and x.get('name')] if isinstance(j,list) else []

TAG_RE=r'(?:\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|-=[^=]*=-|=[^=]*=|\|[^|]*\|)'
def core(nick):
    """Nick without clan tags in front / behind and the decoration around it: -=LGC=-Mirkob, [Lil].X!, -=Milo=- -> Milo."""
    n=str(nick).strip()
    for _ in range(3):
        n=re.sub('^'+TAG_RE,'',n).strip();n=re.sub(TAG_RE+'$','',n).strip();n=n.strip('.-_!^~*+ ')
    return (n or str(nick).strip('-=[](){}|.!_^~*+ ')).lower()   # the whole nick looked like a tag: -=Milo=- -> milo

def by_search(nick,results):
    """The one search hit that is surely this player, else None."""
    want=core(nick);low=str(nick).lower()
    if not want:return None
    hits={x['name'] for x in results if core(x['name'])==want or low in [str(h).lower() for h in (x.get('nameHistory') or [])]}
    return hits.pop() if len(hits)==1 else None

def _ts(s):
    """'03/13/2026 21:14:50' or '08/06/2023' (AATracker, month first, UTC) -> unix seconds."""
    for f in ('%m/%d/%Y %H:%M:%S','%m/%d/%Y'):
        try:return int(datetime.datetime.strptime(str(s),f).replace(tzinfo=datetime.timezone.utc).timestamp())
        except (ValueError,TypeError):pass
    return None

def record(j,by,now):
    """AATracker profile -> aatSync field."""
    n=lambda v:int(v or 0)
    maps={}
    for m in j.get('mapStats') or []:
        if not m.get('map'):continue
        maps[m['map']]={'kills':n(m.get('kills')),'deaths':n(m.get('deaths')),'score':n(m.get('score')),'seconds':n(m.get('minutesPlayed'))*60,
                        'lastAt':_ts(m.get('lastSeen')),'lastServer':m.get('lastSeenServer')}
    return {'source':'aatracker.net','name':j['name'],'by':by,'syncedAt':int(now),'trackedSince':j.get('trackedSince'),
            'totals':{'kills':n(j.get('kills')),'deaths':n(j.get('deaths')),'score':n(j.get('score')),'seconds':n(j.get('minutesPlayed'))*60},
            'honor':j.get('honor'),'into':n(j.get('remainder') if j.get('remainder') is not None else j.get('scoreRemainder')),
            'scoreNeeded':j.get('scoreNeeded'),'vHonor':j.get('virtualHonor'),'maps':maps}

# Owner, 14 Nov 2026: open matching (same nick, name search) until the end of November; from then on a NEW link needs
# the [AAO285.gg] tag in the AATracker nick. Links made before (and the owner's own links) stay and are refreshed.
OPEN_UNTIL=os.environ.get('AAC_AATRACKER_OPEN_UNTIL','2026-11-30')
def open_matching(now=None):
    try:end=datetime.datetime.strptime(OPEN_UNTIL,'%Y-%m-%d').replace(tzinfo=datetime.timezone.utc)+datetime.timedelta(days=1)
    except ValueError:return False
    return (now or time.time())<end.timestamp()

def candidates(nick,mapping,linked=None,open_=True):
    out=[]
    if nick in mapping and mapping[nick].get('name'):out.append((mapping[nick]['name'],'owner'))
    if linked:out.append((linked,'linked'))
    out+=[(TAG+nick,'tag'),(nick+TAG,'tag')]
    if open_:out.append((nick,'nick'))
    seen=set();return [x for x in out if not (x[0] in seen or seen.add(x[0]))]

# Owner's links added later (our nick -> AATracker nick), e.g. 14 Nov 2026: Nagakipa = [Lil].Nagakiba
NAMES=Path(__file__).with_name('aatracker-names.json')

def load_mapping():
    out={}
    for f in (MAPPING,NAMES):
        try:j=json.loads(f.read_text(encoding='utf-8'))
        except (OSError,ValueError):continue
        for our,v in j.items():out[our]=v if isinstance(v,dict) else {'name':str(v)}
    return out

def real_account(u):
    """Registered accounts only (an unclaimed imported AATracker placeholder is not a player here)."""
    imp=u.get('imported') or {}
    return not imp or imp.get('claimed') or u.get('hash') or u.get('identities')

def find(nick,mapping,get=fetch,delay=DELAY,sleep=time.sleep,lookup=search,linked=None,open_=True):
    """(profile, how matched) or (None, None); raises on a network error (caller keeps the old data)."""
    tried=set()
    if not open_:lookup=None
    for i,(name,by) in enumerate(candidates(nick,mapping,linked,open_)):
        if i:sleep(delay)
        tried.add(name);j=get(name)
        if j and not j.get('optedOut'):return j,by
    if lookup and len(core(nick))>=3:
        sleep(delay);name=by_search(nick,lookup(core(nick)))
        if name and name not in tried:
            sleep(delay);j=get(name)
            if j and not j.get('optedOut'):return j,'search'
    return None,None

def sync(A,S,names=None,get=fetch,delay=DELAY,sleep=time.sleep,now=None,log=print,save=True,lookup=search,report=None):
    """Look up every registered account (or `names`) and write aatSync. Returns {nick: AATracker name or None}."""
    mapping=load_mapping();out={}
    users=[u for u in list(A.data['users'].values()) if real_account(u) and (not names or u['username'] in names)]
    for k,u in enumerate(users):
        if k:sleep(delay)
        old=((S.data['players'].get(A.account_id(u)) or {}).get('aatSync') or {}).get('name')
        try:j,by=find(u['username'],mapping,get,delay,sleep,lookup,linked=old,open_=open_matching(now))
        except Exception as e:   # AATracker down / slow: keep what we had
            log('aatracker sync: %s: %s (kept)'%(u['username'],e))
            if report is not None:report['errors']=report.get('errors',0)+1;report['last']=str(e)[:200]
            continue
        pid=A.account_id(u)
        with S.lock:
            rec=S.data['players'].get(pid)
            if j:S.data['players'].setdefault(pid,{})['aatSync']=record(j,by,now or time.time())
            elif rec:rec.pop('aatSync',None)
        out[u['username']]=j['name'] if j else None
    if save:
        with S.lock:S._save()
    return out

def health(found,checked,errors,linked_before):
    """None when the run looks fine, else the reason for a staff alert (owner, 15 Nov 2026: AATracker may change its
    token or block us; then the sync would stop quietly)."""
    total=checked+errors
    if total and errors>=max(5,total//2):return '%d of %d AATracker lookups failed'%(errors,total)
    if linked_before and not found:return 'no account found on AATracker.net (%d linked before)'%linked_before
    return None

def start_background(A,S,hours,log=print,alert=None):
    """Inside serve-isolated.py: sync now and every `hours` (same store object as the tracker, so no restart needed).
    alert(text): one staff message when the sync starts failing and one when it works again."""
    import threading
    state={'bad':False}
    def loop():
        time.sleep(60)
        while True:
            rep={};why=None
            try:
                before=sum(1 for p in S.data['players'].values() if p.get('aatSync'))
                r=sync(A,S,log=lambda m:log(m),report=rep);found=sum(1 for v in r.values() if v)
                log('aatracker sync: %d of %d accounts found on AATracker.net'%(found,len(r)))
                why=health(found,len(r),rep.get('errors',0),before)
            except Exception as e:log('aatracker sync failed: %s'%e);why='sync crashed: %s'%str(e)[:200]
            if alert and bool(why)!=state['bad']:
                state['bad']=bool(why)
                try:alert('⚠️ AATracker sync: '+why+((' — last error: '+rep['last']) if rep.get('last') else '') if why else '✅ AATracker sync works again')
                except Exception as e:log('aatracker alert: %s'%e)
            time.sleep(max(1.0,hours)*3600)
    threading.Thread(target=loop,name='aatracker-sync',daemon=True).start()

if __name__=='__main__':
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    names=[a for a in sys.argv[1:] if not a.startswith('--')]
    if '--dry-run' in sys.argv:
        mapping=load_mapping()
        for nick in names:
            j,by=find(nick,mapping);print(nick,'->',(j['name'],by,j.get('kills'),j.get('honor')) if j else None)
        raise SystemExit(0)
    from accounts import Accounts
    from stats_api import Stats
    out=Path(os.environ.get('AAC_DATA_DIR') or Path(__file__).resolve().parents[2]/'outputs')
    A=Accounts(out/'aa-accounts.json');S=Stats(out/'aa-stats.json',A)
    r=sync(A,S,names or None)
    for k,v in sorted(r.items(),key=lambda x:x[0].lower()):print(k,'->',v)
    print(sum(1 for v in r.values() if v),'of',len(r),'found')
