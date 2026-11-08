"""GIF search for the launcher chat, behind our own server (provider interface).

Why a proxy: the provider's API key stays on the server (environment only, never in git or in the page), and the
provider sees our server's address and the search words, never the player's account or IP during search. The page
then loads the chosen GIF image straight from the provider's media hosts (they send CORP cross-origin, which the
launcher's cross-origin isolation needs) with no referrer.

Provider: GIPHY (Tenor's API was shut down by Google on 2026-06-30). Configure on the server:
  AAC_GIF_KEY=<GIPHY API key>      required; without it GIFs are switched off cleanly (button hidden, API 404)
  AAC_GIF_PROVIDER=giphy           optional, the only provider built in today
  AAC_GIF_RATING=pg-13             optional content rating sent to the provider (g, pg, pg-13, r)
GIPHY's terms ask for a visible "Powered by GIPHY" mark in the picker, which the launcher shows.

Stickers (owner, 8 Nov 2026): GIPHY's transparent stickers through the same key (/v1/stickers/...); a message carries
kind 'sticker' so the launcher draws it without a frame or background.

Messages may only carry GIFs whose URL is https on the provider's media hosts (clean_gif), so chat cannot be used to
embed images from arbitrary sites (tracking pixels, unsafe content)."""
import json,os,re,threading,time,urllib.parse,urllib.request
class GifError(Exception):
 def __init__(self,status,message):super().__init__(message);self.status=status

class Giphy:
 name='giphy';label='GIPHY'
 MEDIA=re.compile(r'^https://(media[0-4]?\.giphy\.com|i\.giphy\.com)/[A-Za-z0-9_./\-]{1,300}$')
 def __init__(self,key,rating='pg-13',fetch=None):
  self.key=key;self.rating=rating if rating in ('g','pg','pg-13','r') else 'pg-13';self.fetch=fetch or self._fetch
 @staticmethod
 def _fetch(url):
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'AAO285-chat/1'}),timeout=6) as r:return json.loads(r.read(2_000_000))
 def query(self,q,offset,limit,kind='gif'):
  base='https://api.giphy.com/v1/'+('stickers' if kind=='sticker' else 'gifs')+'/'+('search' if q else 'trending')
  p={'api_key':self.key,'limit':limit,'offset':offset,'rating':self.rating}
  if kind!='sticker':p['bundle']='messaging_non_clips'
  if q:p['q']=q
  data=self.fetch(base+'?'+urllib.parse.urlencode(p))
  out=[]
  for g in data.get('data') or []:
   im=(g.get('images') or {});fw=im.get('fixed_width') or {};prev=im.get('fixed_width_small') or fw
   url=fw.get('webp') or fw.get('url');purl=prev.get('webp') or prev.get('url') or url
   try:item={'id':str(g.get('id',''))[:64],'url':url,'preview':purl,'w':int(fw.get('width') or 0),'h':int(fw.get('height') or 0),'title':str(g.get('title') or '')[:100],'kind':kind}
   except (TypeError,ValueError):continue
   if item['w'] and item['h'] and self.MEDIA.match(item['url'] or '') and self.MEDIA.match(item['preview'] or ''):out.append(item)
  return out

PROVIDERS={'giphy':Giphy}

class Gifs:
 def __init__(self,key=None,provider=None,rating=None,fetch=None):
  key=os.environ.get('AAC_GIF_KEY','') if key is None else key
  name=(provider or os.environ.get('AAC_GIF_PROVIDER') or 'giphy').lower()
  cls=PROVIDERS.get(name)
  self.provider=cls(key,rating or os.environ.get('AAC_GIF_RATING','pg-13'),fetch) if key and cls else None
  self.cache={};self.lock=threading.Lock();self.calls={}
 def info(self):return {'enabled':bool(self.provider),'provider':self.provider.label if self.provider else None}
 def search(self,user_key,q='',offset=0,now=None,kind='gif'):
  if not self.provider:raise GifError(404,'GIFs are not enabled')
  kind='sticker' if kind=='sticker' else 'gif'
  now=now or time.time();q=' '.join(str(q or '').split())[:50];offset=max(0,min(200,int(offset or 0)))
  with self.lock:
   recent=[t for t in self.calls.get(user_key,[]) if now-t<60]
   if len(recent)>=30:raise GifError(429,'Too many GIF searches, wait a moment')
   recent.append(now);self.calls[user_key]=recent
   hit=self.cache.get((kind,q.lower(),offset))
   if hit and now-hit[0]<300:return {'results':hit[1],'provider':self.provider.label}
  try:res=self.provider.query(q,offset,24,kind)
  except GifError:raise
  except Exception:raise GifError(502,'GIF search is not available right now')
  with self.lock:
   if len(self.cache)>500:self.cache.clear()
   self.cache[(kind,q.lower(),offset)]=(now,res)
  return {'results':res,'provider':self.provider.label}
 def clean_gif(self,g):
  """A GIF attached to a message: only the provider's media hosts, sane sizes; anything else is refused."""
  if g in (None,''):return None
  if not self.provider:raise GifError(400,'GIFs are not enabled')
  if not isinstance(g,dict):raise GifError(400,'Bad GIF')
  url=str(g.get('url') or '')
  try:w,h=int(g.get('w')),int(g.get('h'))
  except (TypeError,ValueError):raise GifError(400,'Bad GIF')
  if not self.provider.MEDIA.match(url) or not (0<w<=1000 and 0<h<=1000):raise GifError(400,'Only GIFs from the picker can be sent')
  title=''.join(c for c in str(g.get('title') or '') if c.isprintable())[:100]
  out={'provider':self.provider.name,'url':url,'w':w,'h':h,'title':title}
  if g.get('kind')=='sticker':out['kind']='sticker'
  return out
 def clean_fav(self,g):
  """A favourite: the message GIF fields plus the small preview (same host rule)."""
  out=self.clean_gif(g)
  if out is None:raise GifError(400,'Bad GIF')
  prev=str((g or {}).get('preview') or out['url'])
  out['preview']=prev if self.provider.MEDIA.match(prev) else out['url']
  return out
