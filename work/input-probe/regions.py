"""Regional game nodes (docs/REGIONS.md): a machine in another part of the world (us: USA) runs its own UDP relay
(relay_node.py) and game servers, so players there get a short path to the match. The node reports its server list
to this launcher every few seconds (POST /api/region/report with the server key); the launcher merges those servers
into /api/servers with the node's country, its public host for native PC players and its relay URL for the browser.

Browser players join a regional server by opening the WebSocket to that node's relay. Their launcher session cookie
does not travel to another host, so the launcher mints a short-lived ticket (GET /api/net-ticket) and the node
verifies it here (GET /api/net-ticket/verify with the server key) to learn the account behind the socket."""
import secrets,threading,time,re
REPORT_TTL=12      # seconds a node's report stays current without a new one
TICKET_TTL=90      # seconds a net ticket is valid
REGION_RE=re.compile(r'^[a-z]{2,8}$');COUNTRY_RE=re.compile(r'^[a-z]{2}$');HOST_RE=re.compile(r'^[A-Za-z0-9.-]{1,120}$')
RELAY_RE=re.compile(r'^wss?://[A-Za-z0-9.-]{1,120}(:\d{1,5})?/net$');MM_ID_RE=re.compile(r'^mm[0-9]{1,2}$')

class Regions:
    def __init__(self):
        self.lock=threading.Lock();self.nodes={};self.tickets={};self.pending={}
    # --- reports from nodes ---------------------------------------------------------------------------------------
    def report(self,body):
        """Stores a node's report; returns the cleaned region id or raises ValueError."""
        if not isinstance(body,dict):raise ValueError('bad report')
        region=str(body.get('region',''));country=str(body.get('country',''));host=str(body.get('host',''));relay=str(body.get('relay',''))
        if not REGION_RE.match(region):raise ValueError('bad region')
        if not COUNTRY_RE.match(country):raise ValueError('bad country')
        if not HOST_RE.match(host):raise ValueError('bad host')
        if not RELAY_RE.match(relay):raise ValueError('bad relay')
        servers=body.get('servers')
        if not isinstance(servers,list) or len(servers)>16:raise ValueError('bad servers')
        clean=[]
        for s in servers:
            if not isinstance(s,dict) or not isinstance(s.get('address'),str) or not re.fullmatch(r'\d{1,3}(\.\d{1,3}){3}',s['address']):continue
            e={k:s.get(k) for k in ('address','name','map','game','maxPlayers','password','match','tickRate','kind','order','since','public','names','roster','classInfo','config','players')}
            e['region']=region;e['kills']=[k for k in (s.get('kills') or [])[-60:] if isinstance(k,dict)]
            clean.append(e)
        mm=[str(x) for x in (body.get('mm') or []) if isinstance(x,str) and MM_ID_RE.match(x)][:16]
        with self.lock:self.nodes[region]={'at':time.time(),'country':country,'host':host,'relay':relay,'servers':clean,'mm':mm}
        return region
    def pools(self):
        """{region: [match server ids]} of the live nodes that host a ranked match pool."""
        return {r:n.get('mm') or [] for r,n in self.live_nodes().items() if n.get('mm')}
    # --- control requests for the nodes (match / matchstop, the same bodies aac-control takes on the VDS) ---------
    def control(self,region,body):
        if not REGION_RE.match(str(region)):raise ValueError('bad region')
        with self.lock:
            q=self.pending.setdefault(region,[]);q.append({**body,'queued':int(time.time())});del q[:-50]
    def take_control(self,region):
        """The node's next report takes every queued request (younger than 5 minutes)."""
        now=time.time()
        with self.lock:
            q=self.pending.pop(region,[]);return [x for x in q if now-x['queued']<300]
    def live_nodes(self):
        now=time.time()
        with self.lock:return {r:n for r,n in self.nodes.items() if now-n['at']<REPORT_TTL}
    def servers(self):
        """Server entries of every live node, each with region, country, host and relay."""
        out=[]
        for r,n in self.live_nodes().items():
            for s in n['servers']:out.append({**s,'country':n['country'],'host':n['host'],'relay':n['relay'],'native':f"{n['host']}:{(s.get('public') or {}).get('1716')}" if isinstance((s.get('public') or {}).get('1716'),int) else None})
        return out
    def find(self,address):
        return next((s for s in self.servers() if s['address']==address),None)
    def kill_events(self,address,since=0):
        s=self.find(address)
        return [k for k in (s['kills'] if s else []) if isinstance(k.get('n'),int) and k['n']>since]
    def status(self):
        now=time.time()
        with self.lock:return {r:{'country':n['country'],'host':n['host'],'relay':n['relay'],'servers':len(n['servers']),'age':round(now-n['at'],1),'live':now-n['at']<REPORT_TTL} for r,n in self.nodes.items()}
    # --- net tickets ----------------------------------------------------------------------------------------------
    def mint(self,username):
        """A one-time ticket for this account's browser to open a regional relay socket."""
        t=secrets.token_urlsafe(24);now=time.time()
        with self.lock:
            for k in [k for k,v in self.tickets.items() if v[1]<now]:self.tickets.pop(k,None)
            if len(self.tickets)>5000:self.tickets.clear()
            self.tickets[t]=(str(username),now+TICKET_TTL)
        return t
    def verify(self,ticket):
        """Account name of a valid ticket (consumed), else None."""
        with self.lock:
            v=self.tickets.pop(str(ticket),None)
        return v[0] if v and v[1]>=time.time() else None
