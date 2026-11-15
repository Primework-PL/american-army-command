"""Private messages (dm.py) and GIF search (gif.py): threads by account id, unread and read markers, block, limits,
report evidence; GIF provider off without a key, search through an injected fetch, media host allowlist, cache, limit."""
import os,sys,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from dm import DirectMessages
from chat import ChatError
from gif import Gifs,GifError
d=tempfile.mkdtemp();p=os.path.join(d,'dm.json');D=DirectMessages(p)
A={'id':'a','username':'Sarge'};B={'id':'b','username':'Rook'};C={'id':'c','username':'Spam'}
def err(f,status,cls=ChatError):
 try:f();raise SystemExit('expected %d'%status)
 except cls as e:assert e.status==status,(e.status,str(e))
m=D.send(A,B,'hi rook',now=100);D.send(A,B,'you there?',now=102)
assert D.summary('b')[0]=={'with':'a','last':{'at':102,'mine':False,'text':'you there?','gif':False},'unread':2} and D.summary('a')[0]['unread']==0
assert [x['text'] for x in D.messages('b','a')]==['hi rook','you there?'] and D.summary('b')[0]['unread']==0
r=D.send(B,A,'yes',now=103,reply_to=m['id']);assert r['replyTo']['text']=='hi rook' and r['replyTo']['from']=='a'
assert [x['text'] for x in D.messages('a','b',since=m['id'])]==['you there?','yes']
err(lambda:D.send(A,A,'me',now=200),400);err(lambda:D.send(A,None,'x',now=200),404);err(lambda:D.send(C,A,'x',now=200,blocked=True),403)
err(lambda:D.send(A,B,'',now=300),400);err(lambda:D.send(A,B,'x'*1001,now=300),400);err(lambda:D.send(A,B,'fast',now=102.5),429)
# new conversations per hour
for i in range(10):D.send(C,{'id':'u%d'%i,'username':'U%d'%i},'hello',now=1000+i*2)
err(lambda:D.send(C,{'id':'u99','username':'U99'},'hello',now=1100),429);D.send(C,{'id':'u0','username':'U0'},'old thread ok',now=1102)
# staff evidence only for a message the other player sent, with up to 4 earlier messages
for i in range(6):D.send(B,A,'msg %d'%i,now=2000+i*2)
last=D.messages('a','b')[-1];ev=D.evidence('a','b',last['id']);assert len(ev)==5 and ev[-1]['text']=='msg 5'
err(lambda:D.evidence('a','b',m['id']),404);err(lambda:D.evidence('c','b',last['id']),404)
D2=DirectMessages(p);assert D2.summary('a')[0]['last']['text']=='msg 5' and (os.name=='nt' or oct(os.stat(p).st_mode&0o777)=='0o600')
D2.forget_user('c');assert not D2.summary('c')
# GIFs
off=Gifs(key='');assert off.info()=={'enabled':False,'provider':None};err(lambda:off.search('a','cat'),404,GifError);err(lambda:off.clean_gif({'url':'https://media.giphy.com/media/x/200w.gif','w':1,'h':1}),400,GifError)
assert off.clean_gif(None) is None
calls=[]
def fake(url):
 calls.append(url);assert 'api_key=K' in url and url.startswith('https://api.giphy.com/v1/gifs/')
 return {'data':[{'id':'abc','title':'cat','images':{'fixed_width':{'url':'https://media2.giphy.com/media/abc/200w.gif','webp':'https://media2.giphy.com/media/abc/200w.webp','width':'200','height':'150'}}},
  {'id':'bad','title':'evil','images':{'fixed_width':{'url':'https://evil.example/x.gif','width':'200','height':'150'}}}]}
g=Gifs(key='K',fetch=fake);assert g.info()=={'enabled':True,'provider':'GIPHY'}
res=g.search('a','cat')['results'];assert [x['id'] for x in res]==['abc'] and res[0]['url'].endswith('200w.webp') and 'search' in calls[0] and 'q=cat' in calls[0]
g.search('a','CAT');assert len(calls)==1                      # cached
g.search('a','');assert 'trending' in calls[-1]
for i in range(27):g.search('a','q%d'%i,now=5000)
err(lambda:g.search('a','more',now=5001),429,GifError)
ok=g.clean_gif({'url':res[0]['url'],'w':200,'h':150,'title':'cat<script>'});assert ok=={'provider':'giphy','url':res[0]['url'],'w':200,'h':150,'title':'cat<script>'}
for bad in [{'url':'https://evil.example/x.gif','w':1,'h':1},{'url':'http://media.giphy.com/media/x/a.gif','w':1,'h':1},{'url':'https://media.giphy.com.evil.io/a.gif','w':1,'h':1},
            {'url':'https://media.giphy.com/media/x/a.gif','w':0,'h':1},{'url':'https://media.giphy.com/a"onerror=x.gif','w':1,'h':1},'x']:
 err(lambda:g.clean_gif(bad),400,GifError)
def boom(url):raise OSError('down')
err(lambda:Gifs(key='K',fetch=boom).search('a','x'),502,GifError)
# stickers (owner, 8 Nov 2026): same key, /v1/stickers/, own cache, kind kept on the message
sc=[]
def fake2(url):
 sc.append(url);return {'data':[{'id':'s1','title':'salute','images':{'fixed_width':{'url':'https://media1.giphy.com/media/s1/200w.gif','webp':'https://media1.giphy.com/media/s1/200w.webp','width':'200','height':'200'}}}]}
g2=Gifs(key='K',fetch=fake2);rs=g2.search('a','salute',kind='sticker')['results']
assert 'v1/stickers/search' in sc[0] and 'bundle' not in sc[0] and rs[0]['kind']=='sticker'
g2.search('a','salute');assert 'v1/gifs/search' in sc[1],'gif and sticker results are cached apart'
assert g2.clean_gif({'url':rs[0]['url'],'w':200,'h':200,'kind':'sticker'})['kind']=='sticker' and 'kind' not in g2.clean_gif({'url':rs[0]['url'],'w':200,'h':200})
print('PASS dm and gif: threads, unread, replies, block, limits, new-thread cap, evidence, persistence 0600; GIFs off without key, proxy search, host allowlist, cache, rate limit')
