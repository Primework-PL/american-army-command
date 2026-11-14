"""UDP relay for browser players: each game worker opens a WebSocket (/net) and gets a virtual address 10.88.x.y.
Binary frames carry one UDP datagram each (see virtual-network.mjs udpRelayLink):
  client -> relay: dst ip (4) | dst port (2) | src port (2) | payload
  relay -> client: src ip (4) | src port (2) | dst port (2) | payload
Datagrams to x.x.x.255 or 255.255.255.255 go to every other player (LAN server discovery). Standard library only.

Cross-play with the native PC client: a dedicated server publishes itself with a text frame
  {"publish": {"name": "...", "map": "...", "ports": [1716, 1717, 8777]}}
and the relay opens the same ports as real UDP sockets (or the ones its "portMap" names, plus the relay's offset). A native client that
sends to <host>:1716 gets its own virtual address 10.88.200-254.x; its datagrams go to the server like a browser
player's, and the server's replies to that address leave through the real socket to the client (a small NAT)."""
import base64,hashlib,json,re,socket,struct,threading,time,urllib.parse
GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
MAX_FRAME=65536+8
# Abuse limits (docs/SECURITY.md). Connections from this machine without X-Real-IP (our own game servers) are trusted and
# not limited; everything that comes in through nginx is. Datagrams over a limit are dropped, the socket stays open.
MAX_CONN_PER_IP=32          # open /net sockets per address (a LAN party behind one router still fits)
MAX_SERVERS_PER_IP=3        # published dedicated servers per address
FRAME_RATE,FRAME_BURST=3000,6000      # datagrams per second per player socket (the game sends well under 200)
SERVER_RATE,SERVER_BURST=20000,40000  # per published server (it answers every player)
BCAST_RATE,BCAST_BURST=20,60          # broadcasts per second per socket: each one is copied to every other player
NATIVE_RATE,NATIVE_BURST=300,600      # per native PC client (UDP source addresses can be forged: keep floods/reflection small)
NATIVE_PEERS_PER_GATEWAY,NATIVE_PEERS_PER_IP=512,8   # native PC clients per public port, and per source address
# Ports a published server may open (the firewall opens only these; the offset is added on top).
ALLOWED_PORTS=set(range(1716,1732))|set(range(8777,8791))  # 1730/1731: the ES2 server (pl3, 14 Nov 2026)
KILLS_KEPT=30
def _kill_row(k):
 """One kill feed event from a dedicated server (kill-feed.mjs), with only the expected small fields."""
 txt=lambda v,n:str(v)[:n] if isinstance(v,str) else None
 team=lambda v:v if v in (0,1) else None
 return {'t':int(k['t']) if isinstance(k.get('t'),(int,float)) and not isinstance(k.get('t'),bool) else int(time.time()*1000),
  'killer':txt(k.get('killer'),24),'killerTeam':team(k.get('killerTeam')),'victim':txt(k.get('victim'),24),'victimTeam':team(k.get('victimTeam')),
  'weapon':re.sub(r'[^a-z0-9_]','',str(k.get('weapon') or ''))[:16] or 'bullet','weaponName':txt(k.get('weaponName'),32),'damageType':txt(k.get('damageType'),64),
  **{f:bool(k.get(f)) for f in ('headshot','grenade','suicide','teamkill')}}
def _roster_row(r):
 num=lambda v:int(v) if isinstance(v,(int,float)) and not isinstance(v,bool) and -10**7<v<10**7 else None
 team=r.get('team');return {'name':str(r.get('name'))[:24],'team':team if team in (0,1) else None,'honor':num(r.get('honor')),'kills':num(r.get('kills')),'deaths':num(r.get('deaths')),'score':num(r.get('score'))}

class Relay:
 def __init__(self,prefix=(10,88)):
  self.prefix=prefix;self.clients={};self.lock=threading.Lock();self.next=1;self.stats={'frames':0,'bytes':0,'broadcasts':0,'dropped':0,'native':0};self.pairs={};self._tl=threading.local();self.conns={};self.buckets={};self.pub_ip={}
  self.servers={};self.gateways={};self.public_host='0.0.0.0';self.port_offset=0;self.native_next=200*256+1
  self.extra_origins=set()  # regional relay (relay_node.py): the launcher's host may open sockets here too
  # Hooks set by serve-isolated.py: identify(handler) -> launcher account name of the browser that opened this socket
  # (session cookie) or None; classify(info, key) -> server class (server_classes.py). See docs/SERVER-CLASSES.md.
  self.identify=None;self.classify=None;self.owners={}
  self.kills={};self.kill_seq=0  # kill feed: last KILLS_KEPT events per server address, numbered n
  self.kill_cond=threading.Condition(self.lock)  # long poll (wait_kills) wakes when add_kills appended something
 def _assign(self):
  with self.lock:
   for _ in range(65000):
    n=self.next;self.next=self.next%65000+1;a=(self.prefix[0],self.prefix[1],(n>>8)&255,n&255)
    if a[3] not in (0,255) and a not in self.clients:return a
  raise RuntimeError('relay full')
 def serve(self,handler):
  """Admission (same-site Origin, sockets per address), then one WebSocket client until it closes (_serve)."""
  peer=handler.client_address[0];real=handler.headers.get('X-Real-IP')
  trusted=peer in ('127.0.0.1','::1') and not real;ip=real or peer
  origin=handler.headers.get('Origin')
  if origin and not trusted:
   try:same=(urllib.parse.urlsplit(origin).hostname or '').lower()==(urllib.parse.urlsplit('//'+(handler.headers.get('Host') or '')).hostname or '').lower()
   except ValueError:same=False
   if not same and (urllib.parse.urlsplit(origin).hostname or '').lower() not in self.extra_origins:handler.send_error(403);return
  with self.lock:
   n=self.conns.get(ip,0)
   if not trusted and n>=MAX_CONN_PER_IP:refused=True
   else:refused=False;self.conns[ip]=n+1
  if refused:handler.send_error(429);return
  self._tl.ip=ip;self._tl.trusted=trusted
  try:return self._serve(handler)
  finally:
   self._tl.ip=None;self._tl.trusted=False
   with self.lock:
    if self.conns.get(ip,0)<=1:self.conns.pop(ip,None)
    else:self.conns[ip]-=1
    for a in [a for a in self.buckets if a not in self.clients]:self.buckets.pop(a,None)
    for a in [a for a in self.pub_ip if a not in self.servers]:self.pub_ip.pop(a,None)
 def _admit(self,src,dst):
  """Token buckets per source address: False drops the datagram (too many, or too many broadcasts)."""
  if getattr(self._tl,'trusted',False):return True
  now=time.monotonic();b=self.buckets.get(src)
  server=src in self.servers;rate,burst=(SERVER_RATE,SERVER_BURST) if server else (NATIVE_RATE,NATIVE_BURST) if src[2]>=200 else (FRAME_RATE,FRAME_BURST)
  if b is None:
   if len(self.buckets)>100000:self.buckets.clear()
   b=self.buckets[src]=[burst,BCAST_BURST,now]
  el=now-b[2];b[2]=now;b[0]=min(burst,b[0]+el*rate);b[1]=min(BCAST_BURST,b[1]+el*BCAST_RATE)
  bcast=dst==(255,255,255,255) or dst[3]==255
  if b[0]<1 or (bcast and b[1]<1):self.stats['limited']=self.stats.get('limited',0)+1;return False
  b[0]-=1
  if bcast:b[1]-=1
  return True
 def _serve(self,handler):
  """Runs one WebSocket client on the HTTP handler's socket until it closes."""
  key=handler.headers.get('Sec-WebSocket-Key','')
  if handler.headers.get('Upgrade','').lower()!='websocket' or not key:handler.send_error(400);return
  accept=base64.b64encode(hashlib.sha1((key+GUID).encode()).digest()).decode()
  handler.send_response_only(101);handler.send_header('Upgrade','websocket');handler.send_header('Connection','Upgrade');handler.send_header('Sec-WebSocket-Accept',accept);handler.end_headers_plain()
  conn=handler.connection;wlock=threading.Lock();address=self._assign()
  def send(op,payload):
   n=len(payload);head=bytes([0x80|op])+(bytes([n]) if n<126 else bytes([126])+struct.pack('>H',n) if n<65536 else bytes([127])+struct.pack('>Q',n))
   with wlock:conn.sendall(head+payload)
  owner=None
  if self.identify:
   try:owner=self.identify(handler)
   except Exception:owner=None
  with self.lock:
   self.clients[address]=send
   if owner:self.owners[address]=owner
  try:
   send(1,json.dumps({'address':list(address)}).encode())
   rfile=handler.rfile
   while True:
    h=rfile.read(2)
    if len(h)<2:break
    op=h[0]&15;masked=h[1]&0x80;n=h[1]&127
    if n==126:n=struct.unpack('>H',rfile.read(2))[0]
    elif n==127:n=struct.unpack('>Q',rfile.read(8))[0]
    if n>MAX_FRAME or not masked:break
    mask=rfile.read(4);data=bytearray(rfile.read(n))
    for i in range(n):data[i]^=mask[i&3]
    if op==8:break
    if op==9:send(10,bytes(data));continue
    if op==2 and len(data)>=8:self.route(address,bytes(data))
    if op==1:
     try:msg=json.loads(bytes(data).decode())
     except ValueError:continue
     if isinstance(msg,dict) and isinstance(msg.get('publish'),dict):send(1,json.dumps({'published':self.publish(address,msg['publish'])}).encode())
     # A dedicated server reports who is connected (names only), for the server list and the double-join check.
     if isinstance(msg,dict) and isinstance(msg.get('names'),list):
      with self.lock:
       if address in self.servers:self.servers[address]['names']=[str(x)[:24] for x in msg['names'][:64]]
       # Optional rows for the server details: name, team (0/1/None), honor, kills, deaths, score (all small numbers).
       rows=msg.get('players')
       if address in self.servers and isinstance(rows,list):self.servers[address]['roster']=[_roster_row(r) for r in rows[:64] if isinstance(r,dict) and r.get('name')]
     # A dedicated server's kill feed events (kill-feed.mjs): kept per server for GET /api/kills.
     if isinstance(msg,dict) and isinstance(msg.get('kills'),list):self.add_kills(address,msg['kills'])
  finally:
   with self.lock:self.clients.pop(address,None);self.owners.pop(address,None)
   self.unpublish(address)
 def route(self,src,frame):
  dst=tuple(frame[0:4]);out=bytes(src)+frame[6:8]+frame[4:6]+frame[8:]
  self.stats['frames']+=1;self.stats['bytes']+=len(frame)-8
  if not self._admit(src,dst):return
  if dst==(255,255,255,255) or dst[3]==255:
   self.stats['broadcasts']+=1;targets=[s for a,s in list(self.clients.items()) if a!=src]
  else:
   s=self.clients.get(dst);targets=[s] if s else []
   if dst in self.servers:self.servers[dst].setdefault('seen',{})['.'.join(map(str,src))]=time.time()
   key='.'.join(map(str,src))+'->'+'.'.join(map(str,dst))+':'+str(int.from_bytes(frame[4:6],'big'));(self.pairs.clear() if len(self.pairs)>5000 else None);self.pairs[key]=self.pairs.get(key,0)+1
   if not s:self.stats['dropped']+=1
  for s in targets:
   try:s(2,out)
   except OSError:pass
 def status(self):
  servers=self.server_list()
  with self.lock:return {'servers':servers,'players':len(self.clients),'addresses':['.'.join(map(str,a)) for a in self.clients],**self.stats,'unicast':dict(sorted(self.pairs.items(),key=lambda x:-x[1])[:20])}

 # ---------- dedicated servers and native clients (cross-play) ----------
 def publish(self,address,info):
  """A dedicated server announces itself; its ports open as real UDP sockets for native clients. Returns the public
  ports (port + offset) or an error text."""
  ports=[int(p) for p in info.get('ports',[]) if isinstance(p,int) and 1<=p<65536][:4]
  ip=getattr(self._tl,'ip',None)
  if ip and not getattr(self._tl,'trusted',False):
   with self.lock:
    if sum(1 for a,x in self.pub_ip.items() if x==ip and a!=address and a in self.servers)>=MAX_SERVERS_PER_IP:return 'refused: too many servers from this address'
    self.pub_ip[address]=ip
  entry={'address':'.'.join(map(str,address)),'name':str(info.get('name',''))[:60],'map':str(info.get('map',''))[:40],
         'game':str(info.get('game',''))[:80],'maxPlayers':int(info.get('maxPlayers',24) or 24),'password':bool(info.get('password')),
         # ranked match servers (aa-server.mjs in match mode) say which match they host; /api/servers hides them
         'match':re.sub(r'[^0-9]','',str(info.get('match') or ''))[:9] or None,
         # server list (owner, 6 Nov 2026): the server's tick rate, its kind (mapvote / coop / ffa / test / standard: the
         # launcher's "map - mode" line) and its place in the list; all optional and checked
         'tickRate':info['tickRate'] if isinstance(info.get('tickRate'),int) and 5<=info['tickRate']<=128 else None,
         'kind':str(info['kind']) if isinstance(info.get('kind'),str) and re.fullmatch(r'[a-z][a-z0-9]{1,11}',info['kind']) else None,
         'order':info['order'] if isinstance(info.get('order'),int) and 0<=info['order']<=99 else None,
         'since':int(time.time()),'public':{}}
  # Server class (official / authorized / unauthorized / modded) from the server key and the configuration it reports;
  # the key itself is never stored or listed.
  if self.classify:
   try:entry['classInfo']=self.classify(info,info.get('key'))
   except Exception:entry['classInfo']=None
  cfg=info.get('config');entry['config']=cfg if isinstance(cfg,dict) and len(json.dumps(cfg))<4000 else {}
  # Optional port map {server port: public port}: every server on this machine gets its own public game ports (pl1
  # 1716/1717/8777, pl2 1718/1719/8778, ranked mmN next to them; native-ports.mjs); the server still listens on its port.
  pmap=info.get('portMap') if isinstance(info.get('portMap'),dict) else {}
  # publishing again: this server's earlier sockets close first (also ports it no longer asks for)
  mine={p for p,g in self.gateways.items() if g['server']==address}
  self._close_gateways(address)
  for port in ports:
   want=pmap.get(str(port),port);want=want if isinstance(want,int) else port
   public=want+self.port_offset
   # Only the game ports the firewall opens; a port another server holds is never taken over, not even by our own
   # servers on this machine (pl1 and pl2 both on 1716 left two sockets on one port and Linux gave the native players
   # to the last one bound, PC 4 Nov): every public server needs its own ports (native-ports.mjs).
   if port not in ALLOWED_PORTS or want not in ALLOWED_PORTS:entry['public'][str(port)]='unavailable: port not allowed';continue
   if public in self.gateways:entry['public'][str(port)]='unavailable: port in use';continue
   try:
    # no SO_REUSEADDR: a port another process holds fails here instead of being shared
    sock=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
    # this server's own port, closed a moment ago: give the old gateway thread a little time to let go of it
    for i in range(20 if public in mine else 1):
     try:sock.bind((self.public_host,public));break
     except OSError:
      if i==(19 if public in mine else 0):raise
      time.sleep(0.05)
   except OSError as e:entry['public'][str(port)]='unavailable: '+str(e);continue
   gw={'sock':sock,'server':address,'port':port,'peers':{},'byaddr':{}};self.gateways[public]=gw;entry['public'][str(port)]=public
   threading.Thread(target=self._gateway,args=(public,gw),daemon=True).start()
  with self.lock:self.servers[address]=entry
  return entry['public']
 def unpublish(self,address):
  with self.lock:self.servers.pop(address,None);self.kills.pop(address,None)
  self._close_gateways(address)
 def _close_gateways(self,address):
  for public,gw in list(self.gateways.items()):
   if gw['server']==address:
    self.gateways.pop(public,None)
    for virt in list(gw['byaddr']):self.clients.pop(virt,None)
    # shutdown wakes the gateway thread blocked in recvfrom; until it returns the kernel keeps the port bound
    try:gw['sock'].shutdown(socket.SHUT_RDWR)
    except OSError:pass
    try:gw['sock'].close()
    except OSError:pass
 def _native_address(self):
  with self.lock:
   for _ in range(14000):
    n=self.native_next;self.native_next=n+1 if n<254*256+254 else 200*256+1
    a=(self.prefix[0],self.prefix[1],n>>8,n&255)
    if a[3] not in (0,255) and a not in self.clients:return a
  raise RuntimeError('no native addresses left')
 def _gateway(self,public,gw):
  sock=gw['sock']
  while self.gateways.get(public) is gw:
   try:payload,peer=sock.recvfrom(65536)
   except OSError:break
   if peer is None or self.gateways.get(public) is not gw:break  # woken by shutdown (gateway closed)
   now=time.time();virt=gw['peers'].get(peer)
   if not virt:
    if len(gw['peers'])>=NATIVE_PEERS_PER_GATEWAY or sum(1 for p in gw['peers'] if p[0]==peer[0])>=NATIVE_PEERS_PER_IP:continue
    virt=self._native_address();gw['peers'][peer]=virt;gw['byaddr'][virt]={'peer':peer,'seen':now}
    def send(op,out,peer=peer,sock=sock,gw=gw):
     # relay -> client frame: src ip | src port | dst port | payload; only traffic from this gateway's server goes out
     if op==2 and len(out)>=8 and tuple(out[0:4])==gw['server']:
      try:sock.sendto(out[8:],peer)
      except OSError:pass
    with self.lock:self.clients[virt]=send
    self.stats['native']+=1
   gw['byaddr'][virt]['seen']=now
   frame=bytes(gw['server'])+struct.pack('>H',gw['port'])+struct.pack('>H',peer[1]&0xffff)+payload
   self.route(virt,frame)
   if now-gw.get('swept',0)<1:continue  # forget idle native peers at most once a second, not on every datagram
   gw['swept']=now
   for v,info in list(gw['byaddr'].items()):
    if now-info['seen']>180:
     gw['byaddr'].pop(v,None);gw['peers'].pop(info['peer'],None)
     with self.lock:self.clients.pop(v,None)
 def is_native(self,address):
  """True when this virtual address is a native PC client behind one of the UDP gateways (no launcher session)."""
  try:a=tuple(int(x) for x in str(address).split('.'))
  except ValueError:return False
  return any(a in gw['byaddr'] for gw in list(self.gateways.values()))
 def native_peer_ip(self,address):
  """Public IP of the native PC client behind this virtual address (PAC: net bans, the launcher record of that IP)."""
  try:a=tuple(int(x) for x in str(address).split('.'))
  except ValueError:return None
  for gw in list(self.gateways.values()):
   info=gw['byaddr'].get(a)
   if info:return info['peer'][0]
  return None
 def owner_of(self,address):
  """Launcher account whose browser holds this virtual address ('10.88.x.y'), None for native clients and guests."""
  try:a=tuple(int(x) for x in str(address).split('.'))
  except ValueError:return None
  with self.lock:return self.owners.get(a)
 def add_kills(self,address,kills):
  """Kill feed events from the published server at this address; kept the last KILLS_KEPT, numbered n."""
  with self.lock:
   if address not in self.servers:return
   q=self.kills.setdefault(address,[])
   for k in kills[:16]:
    if isinstance(k,dict) and isinstance(k.get('killer'),str) and isinstance(k.get('victim'),str):self.kill_seq+=1;q.append({**_kill_row(k),'n':self.kill_seq})
   del q[:-KILLS_KEPT];self.kill_cond.notify_all()
 def kill_events(self,server,since=0):
  """Kill feed events of the server at virtual address 'a.b.c.d' newer than number since (oldest first)."""
  with self.lock:
   for a,q in self.kills.items():
    if '.'.join(map(str,a))==server:return [k for k in q if k['n']>since]
  return []
 def wait_kills(self,server,since=0,timeout=0.0,extra=None):
  """kill_events, but waits up to timeout seconds (at most 25) for a new event: the browser's kill feed long-polls
  GET /api/kills?wait=20 instead of asking every second (7 Nov 2026: 24 players would be 24 requests a second).
  extra(): another source (regional nodes) looked at once a second while waiting."""
  deadline=time.time()+max(0.0,min(float(timeout or 0),25.0))
  while True:
   ks=self.kill_events(server,since) or (extra() if extra else [])
   rem=deadline-time.time()
   if ks or rem<=0:return ks
   with self.kill_cond:self.kill_cond.wait(min(1.0,rem))
 def server_list(self):
  now=time.time();out=[]
  with self.lock:
   for v in self.servers.values():
    e={k:x for k,x in v.items() if k!='seen'};e['players']=sum(1 for t in v.get('seen',{}).values() if now-t<15);out.append(e)
  return out
