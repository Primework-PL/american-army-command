"""Import players from AATracker.net (pages the owner asked for) into our accounts and stats, keeping their history.

Input: a folder of profile captures (<n>.json with the page's visible text, as saved by the profile crawler) plus the
ranking list captures (players1.json, players2.json ...). Every player becomes an imported account (no password, not
claimable by registering; an admin hands it over with claim.py) and a stats record whose totals and honor match
AATracker exactly. Re-running updates the same players (keyed by name).
Usage: AAC_AATRACKER_IMPORT=1 python3 aatracker_import.py <capture dir> [--dry-run]
Off by default since 2026-11-03: imported records are hidden unless the server runs with AAC_AATRACKER_LEGACY=1."""
import datetime,hashlib,json,os,re,sys,time
from pathlib import Path

def _num(s):return int(re.sub(r'[^0-9]','',s or '0') or 0)
def _hours(text):
    """'2144 hours 2 minutes' or '2144h02m' -> seconds"""
    m=re.search(r'(\d+)\s*h(?:ours?)?\s*(\d+)?\s*m?',text or '')
    return (int(m.group(1))*3600+int(m.group(2) or 0)*60) if m else 0

def parse_ranking(text):
    """Rows of the players table: name, kills, deaths, kdr, honor, vhonor, score, time played."""
    rows=[]
    for m in re.finditer(r'^\t?([^\t\n]+)\t(\d+)\t(\d+)\t([\d.]+)\t(\d+)\t(\d+)\t(\d+)\t(\d+h\d+m)\s*$',text,re.M):
        name,kills,deaths,kdr,honor,vhonor,score,played=m.groups()
        rows.append({'name':name.strip(),'kills':int(kills),'deaths':int(deaths),'kdr':float(kdr),'honor':int(honor),'vHonor':int(vhonor),'score':int(score),'seconds':_hours(played)})
    return rows

def parse_profile(text):
    lines=[l.strip() for l in text.split('\n')]
    def after(label):
        for i,l in enumerate(lines):
            if l==label:
                for n in lines[i+1:i+4]:
                    if n:return n
        return None
    p={}
    # header: badges line, name, honor, progress %, next honor
    try:
        i=lines.index('We are actively tracking gameplay.')+1
        head=[l for l in lines[i:i+8] if l]
        if head and not re.fullmatch(r'\d+%?',head[0]):
            badges=re.findall(r'Community Admin|Server Admin|Assist Staff|Staff|Admin|VIP|Veteran|Moderator|Developer|Donator|Supporter|Founder|Tester',head[0])
            if badges and re.sub(r'Community Admin|Server Admin|Assist Staff|Staff|Admin|VIP|Veteran|Moderator|Developer|Donator|Supporter|Founder|Tester','',head[0]).strip()=='':p['badges']=badges;head=head[1:]
            else:p['badges']=[]
        p['name']=head[0];p['honor']=_num(head[1]);p['honorProgress']=_num(head[2]) if len(head)>2 and head[2].endswith('%') else None
    except (ValueError,IndexError):pass
    for key,label in (('kills','KILLS'),('deaths','DEATHS'),('score','SCORE'),('scoreNeeded','SCORE NEEDED'),('honor','HONOR'),('vHonor','VIRTUAL HONOR')):
        v=after(label)
        if v is not None:p[key]=_num(v)
    v=after('KDR');p['kdr']=float(v) if v and re.fullmatch(r'[\d.]+',v) else None
    p['seconds']=_hours(after('TIME PLAYED') or '')
    m=re.search(r'Tracking .+ since (\d\d)/(\d\d)/(\d{4})',text)
    if m:p['trackedSince']=int(datetime.datetime(int(m.group(3)),int(m.group(1)),int(m.group(2)),tzinfo=datetime.timezone.utc).timestamp())
    matches=[]
    for m in re.finditer(r'^\t?(.+?) - (.+?)\t(\d\d)/(\d\d)/(\d{4}) (\d\d):(\d\d):(\d\d)\s*$',text,re.M):
        server,map_,mo,d,y,hh,mm,ss=m.groups()
        at=int(datetime.datetime(int(y),int(mo),int(d),int(hh),int(mm),int(ss),tzinfo=datetime.timezone.utc).timestamp())
        matches.append({'at':at,'server':server.strip(),'map':map_.strip()})
    p['matches']=matches
    m=re.search(r'MAPS \((\d+)\)\n(.*?)\n\s*\n',text,re.S)
    p['maps']=[l.strip() for l in m.group(2).split('\n') if l.strip()] if m else []
    m=re.search(r'Last Tracked: (.+?) - (.+?) - \((\d\d)/(\d\d)/(\d{4}) (\d\d):(\d\d):(\d\d)\)',text)
    if m:
        server,map_,mo,d,y,hh,mm,ss=m.groups()
        p['lastTracked']={'server':server.strip(),'map':map_.strip(),'at':int(datetime.datetime(int(y),int(mo),int(d),int(hh),int(mm),int(ss),tzinfo=datetime.timezone.utc).timestamp())}
    return p

def parse_hover(items):
    """Map breakdown read from the profile's charts (tooltips): chart 0 time played, 1 kills, 2 score -> {map: {...}}."""
    maps={}
    for x in items or []:
        tip=x.get('tip') or ''
        if ': ' not in tip:continue
        name,value=tip.split(': ',1);m=maps.setdefault(name.strip(),{})
        if x['chart']==0:
            h=re.search(r'(\d+)\s*hours?',value);mi=re.search(r'(\d+)\s*minutes?',value)
            m['seconds']=(int(h.group(1)) if h else 0)*3600+(int(mi.group(1)) if mi else 0)*60
        elif x['chart']==1:m['kills']=_num(value)
        elif x['chart']==2:m['score']=_num(value)
    return maps

def load(capture):
    capture=Path(capture);ranking={}
    for f in sorted(capture.glob('players*.json')):
        for r in parse_ranking(json.loads(f.read_text())['text']):ranking.setdefault(r['name'],r)
    players=[]
    for f in sorted(x for x in (capture/'profiles').glob('*.json') if '.chart' not in x.name):
        p=parse_profile(json.loads(f.read_text())['text'])
        if not p.get('name'):continue
        hover=f.with_name(f.stem+'.chart.json.hover.json')
        if hover.exists():p['mapStats']=parse_hover(json.loads(hover.read_text() or 'null'))
        r=ranking.get(p['name'],{})
        for k in ('kills','deaths','score','honor','vHonor','seconds','kdr'):
            if not p.get(k) and r.get(k) is not None:p[k]=r[k]
        players.append(p)
    return players

GUESS_POOL=['us','de','pl','nl','gb','fr','br','ro','cz','hu','se','it','es','pt','ca','be']
COUNTRY_TAGS={'PL':'pl','GB':'gb','UK':'gb','DE':'de','GER':'de','NL':'nl','US':'us','USA':'us','FR':'fr','BR':'br','RO':'ro','CZ':'cz','HU':'hu','IT':'it','ES':'es','SE':'se','RU':'ru','PT':'pt'}
def country_of(name,known=None):
    """Owner's list first (aatracker-countries.json), then a country tag in the name: [PL], .PL, -GB, (DE) ..."""
    if known is None:
        f=Path(__file__).with_name('aatracker-countries.json');known=json.loads(f.read_text()) if f.exists() else {}
    if name in known:return known[name]
    m=re.search(r'(?:[\[(]([A-Za-z]{2,3})[\])]|[.\-_]([A-Za-z]{2,3}))$',name)
    tag=(m.group(1) or m.group(2)).upper() if m else None
    return COUNTRY_TAGS.get(tag) if tag else None

def apply(players,accounts,stats,now=None):
    """Create/update imported accounts and their stats records."""
    now=int(now or time.time());done=[]
    with accounts.lock:
        for p in players:
            key=p['name'].lower();u=accounts.data['users'].get(key)
            if u and not u.get('imported'):continue   # a real account already uses this name: never overwrite it
            if not u:
                u={'username':p['name'],'email':'','salt':None,'hash':None,'identities':{},'country':None,'created':p.get('trackedSince') or now,'avatar':None,'friends':[],
                   'settings':{},'stats':{'rounds':0,'kills':0,'deaths':0,'honor':0,'lastPlayed':None},'nameHistory':[],
                   'id':'aat-'+hashlib.sha1(key.encode()).hexdigest()[:16],'serviceNo':accounts._next_service_no()}
                accounts.data['users'][key]=u
            u['imported']={**(u.get('imported') or {}),'source':'aatracker.net','at':now,'badges':p.get('badges',[]),'countryGuessed':False}
            c=country_of(p['name'])
            if not c:
                # Unknown nation: a stable pseudo-random flag from countries common in AA (owner's choice), marked as guessed.
                c=GUESS_POOL[int(hashlib.sha1(p['name'].encode()).hexdigest(),16)%len(GUESS_POOL)];u['imported']['countryGuessed']=True
            if not u.get('country') or not u['imported'].get('claimed'):u['country']=c   # an owner who claimed the account keeps their own choice
            done.append(u)
        accounts._save()
    with stats.lock:
        for p in players:
            u=accounts.data['users'].get(p['name'].lower())
            if not u or not u.get('imported'):continue
            pid=accounts.account_id(u)
            rounds=max(1,len(p.get('matches',[])))
            stats.data['players'][pid]={
                'totals':{'score':p.get('score',0),'kills':p.get('kills',0),'deaths':p.get('deaths',0),'leader':0,'roe':0,'seconds':p.get('seconds',0),'rounds':rounds},
                'days':{},'maps':{m:{'score':(p.get('mapStats',{}).get(m) or {}).get('score',0),'kills':(p.get('mapStats',{}).get(m) or {}).get('kills',0),'deaths':0,
                     'seconds':(p.get('mapStats',{}).get(m) or {}).get('seconds',0),'rounds':0,'days':{},
                     'lastAt':max([x['at'] for x in p.get('matches',[]) if x['map']==m] or [0]) or None,
                     'lastServer':next((x['server'] for x in sorted(p.get('matches',[]),key=lambda y:-y['at']) if x['map']==m),None)} for m in dict.fromkeys(p.get('maps',[])+list(p.get('mapStats',{})))},
                'matches':[{'at':m['at'],'server':m['server'],'map':m['map'],'with':[],'score':0,'kills':0,'deaths':0,'seconds':0} for m in p.get('matches',[])],
                'lastTracked':p.get('lastTracked'),
                # AATracker's own numbers win over our formula for these players, so nobody loses a level.
                'legacy':{'source':'aatracker.net','honor':p.get('honor'),'vHonor':p.get('vHonor'),'honorProgress':p.get('honorProgress'),
                          'scoreNeeded':p.get('scoreNeeded'),'trackedSince':p.get('trackedSince'),'badges':p.get('badges',[]),'kdr':p.get('kdr')}}
        stats._save() if hasattr(stats,'_save') else stats.path.write_text(json.dumps(stats.data))
    return done

if __name__=='__main__':
    if len(sys.argv)<2:raise SystemExit(__doc__)
    players=load(sys.argv[1])
    print(len(players),'players parsed')
    for p in players[:5]:print(' ',p['name'],p.get('honor'),p.get('kills'),p.get('deaths'),p.get('seconds'),len(p.get('maps',[])),'maps',len(p.get('matches',[])),'matches',p.get('badges'))
    if '--dry-run' in sys.argv:raise SystemExit(0)
    # Switched off on 2026-11-03 (owner: everyone starts from zero on our own tracker). The code stays; writing needs the flag.
    if os.environ.get('AAC_AATRACKER_IMPORT')!='1':raise SystemExit('AATracker import is switched off. Set AAC_AATRACKER_IMPORT=1 to write (and AAC_AATRACKER_LEGACY=1 to show it).')
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    from accounts import Accounts
    from stats_api import Stats
    out=Path(__file__).resolve().parents[2]/'outputs'
    A=Accounts(out/'aa-accounts.json');S=Stats(out/'aa-stats.json',A)
    print(len(apply(players,A,S)),'imported')
