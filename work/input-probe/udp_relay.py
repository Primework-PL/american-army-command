"""UDP relay for browser players: each game worker opens a WebSocket (/net) and gets a virtual address 10.88.x.y.
Binary frames carry one UDP datagram each (see virtual-network.mjs udpRelayLink):
  client -> relay: dst ip (4) | dst port (2) | src port (2) | payload
  relay -> client: src ip (4) | src port (2) | dst port (2) | payload
Datagrams to x.x.x.255 or 255.255.255.255 go to every other player (LAN server discovery). Standard library only."""
import base64,hashlib,json,struct,threading
GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
MAX_FRAME=65536+8
class Relay:
 def __init__(self,prefix=(10,88)):
  self.prefix=prefix;self.clients={};self.lock=threading.Lock();self.next=1;self.stats={'frames':0,'bytes':0,'broadcasts':0,'dropped':0};self.pairs={}
 def _assign(self):
  with self.lock:
   for _ in range(65000):
    n=self.next;self.next=self.next%65000+1;a=(self.prefix[0],self.prefix[1],(n>>8)&255,n&255)
    if a[3] not in (0,255) and a not in self.clients:return a
  raise RuntimeError('relay full')
 def serve(self,handler):
  """Runs one WebSocket client on the HTTP handler's socket until it closes."""
  key=handler.headers.get('Sec-WebSocket-Key','')
  if handler.headers.get('Upgrade','').lower()!='websocket' or not key:handler.send_error(400);return
  accept=base64.b64encode(hashlib.sha1((key+GUID).encode()).digest()).decode()
  handler.send_response_only(101);handler.send_header('Upgrade','websocket');handler.send_header('Connection','Upgrade');handler.send_header('Sec-WebSocket-Accept',accept);handler.end_headers_plain()
  conn=handler.connection;wlock=threading.Lock();address=self._assign()
  def send(op,payload):
   n=len(payload);head=bytes([0x80|op])+(bytes([n]) if n<126 else bytes([126])+struct.pack('>H',n) if n<65536 else bytes([127])+struct.pack('>Q',n))
   with wlock:conn.sendall(head+payload)
  with self.lock:self.clients[address]=send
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
  finally:
   with self.lock:self.clients.pop(address,None)
 def route(self,src,frame):
  dst=tuple(frame[0:4]);out=bytes(src)+frame[6:8]+frame[4:6]+frame[8:]
  self.stats['frames']+=1;self.stats['bytes']+=len(frame)-8
  if dst==(255,255,255,255) or dst[3]==255:
   self.stats['broadcasts']+=1;targets=[s for a,s in list(self.clients.items()) if a!=src]
  else:
   s=self.clients.get(dst);targets=[s] if s else []
   key='.'.join(map(str,src))+'->'+'.'.join(map(str,dst))+':'+str(int.from_bytes(frame[4:6],'big'));self.pairs[key]=self.pairs.get(key,0)+1
   if not s:self.stats['dropped']+=1
  for s in targets:
   try:s(2,out)
   except OSError:pass
 def status(self):
  with self.lock:return {'players':len(self.clients),'addresses':['.'.join(map(str,a)) for a in self.clients],**self.stats,'unicast':dict(sorted(self.pairs.items(),key=lambda x:-x[1])[:20])}
