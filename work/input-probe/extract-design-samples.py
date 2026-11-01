"""Read the sample data shown on the design screens (design/*.html) into launcher/design-samples.json.

The owner chose to fill the launcher with the design's own example data until the multiplayer server and the stats
tracker run. Nothing is invented here: every value is parsed from the exported screens.
Usage: python3 extract-design-samples.py <design dir> <output json>"""
import html,json,re,sys
from pathlib import Path

def clean(s):
    s=re.sub(r' style="[^"]*"','',s);s=re.sub(r'<svg.*?</svg>','',s,flags=re.S);return s

def texts(fragment):return [html.unescape(t).strip() for t in re.findall(r'>([^<>]+)<',fragment) if t.strip()]

def servers(design):
    b=clean((design/'05-server-browser.html').read_text())
    rows=re.findall(r'<button type="button" role="row"[^>]*>(.*?)</button>',b,flags=re.S);out=[]
    for r in rows:
        thumb=re.search(r'assets/maps/([a-z0-9-]+)\.jpg',r);flag=re.search(r'assets/flags/([a-z]{2})\.svg" alt="([^"]*)"',r)
        t=texts(r)
        if thumb is None:t=t[1:]   # two-letter map placeholder comes first
        name=t[0];i=1;tags=[]
        while t[i] in ('Test','Official','Password'):tags.append(t[i].lower());i+=1
        mode,country=[x.strip() for x in t[i].split('·')];mapname=t[i+1];players,maxp=[int(x) for x in t[i+2].split('/')];ping=int(t[i+3])
        out.append({'name':name,'country':flag.group(1),'countryName':flag.group(2),'tags':tags,'mode':mode,'map':mapname,
                    'thumb':thumb.group(1) if thumb else None,'players':players,'maxPlayers':maxp,'ping':ping})
    return out

def server_detail(design):
    b=clean((design/'05-server-browser.html').read_text())
    a=b[b.index('<aside aria-label="Server details">'):b.index('</aside>')]
    addr=re.search(r'(\d+\.\d+\.\d+\.\d+:\d+)',a).group(1)
    stats=dict(re.findall(r'<div><span>(Players|Round|Time)</span><span>([^<]+)</span></div>',a))
    players=[{'country':c,'name':html.unescape(n),'honor':int(h),'kills':int(k),'kia':int(d)} for c,n,h,k,d in
             re.findall(r'<div><img src="assets/flags/([a-z]{2})\.svg" alt=""><span>([^<]+)</span><span>(\d+)</span><span>(\d+)</span><span>(\d+)</span></div>',a)]
    more=re.search(r'and (\d+) more players',a)
    name=re.search(r'alt="[^"]*"><span>([^<]+)</span></div><span>\d',a).group(1)
    return {'server':name,'address':addr,'round':stats.get('Round'),'timeLeft':stats.get('Time'),'players':players,'morePlayers':int(more.group(1)) if more else 0}

if __name__=='__main__':
    design=Path(sys.argv[1]);out=Path(sys.argv[2])
    data={'source':'design/*.html (Claude design canvas export, 2026-11-01)','servers':servers(design),'serverDetail':server_detail(design)}
    out.write_text(json.dumps(data,indent=1,ensure_ascii=False))
    print('servers',len(data['servers']),'detail players',len(data['serverDetail']['players']))
