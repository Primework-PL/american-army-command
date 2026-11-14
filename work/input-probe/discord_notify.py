"""Discord side of the launcher backend (docs/DISCORD.md): the live server board, ranked results, PAC bans, announcements,
new clans, and the staff alerts (bug reports, player reports, accounts waiting for review).

Everything goes through the webhooks discord_setup.py created, read from outputs/discord.json (mode 600): no gateway
connection, no bot process, nothing to keep alive. Posts are queued and sent by one worker thread, so a slow Discord
never delays a request; Discord's 429 answers are honoured. Not configured (no file, no webhooks) = every call is a
cheap no-op, like Mail. The server board is one message the bot edits in place (webhook message edit), a new one is
posted only when the old one is gone; its id is kept in the same file under "board".

Keys (discord_layout.webhooks()): status, ranked, anticheat, announcements, patch_notes, clans, bugs, dev_log, staff.
"""
import hashlib,json,os,queue,threading,time,urllib.parse,urllib.request,urllib.error

API='https://discord.com/api/v10'
OLIVE,GOLD,RED,BLUE,GREY,GREEN=0x4B5320,0xC9A227,0xB22222,0x3498DB,0x95A5A6,0x2ECC71
FLAGS={'pl':'🇵🇱','us':'🇺🇸','de':'🇩🇪','nl':'🇳🇱','cz':'🇨🇿','hr':'🇭🇷','es':'🇪🇸','fr':'🇫🇷','gb':'🇬🇧','uk':'🇬🇧'}
def flag(cc):
    cc=str(cc or '').lower()
    return FLAGS.get(cc) or (''.join(chr(0x1F1E6+ord(c)-97) for c in cc) if len(cc)==2 and cc.isalpha() else '🏳️')
def ts(t,style='R'):return f'<t:{int(t)}:{style}>'
def cut(s,n):
    s=str(s or '')
    return s if len(s)<=n else s[:n-1]+'…'

class Discord:
    def __init__(self,path,base_url='https://play.aao285.gg',log=print,transport=None,clock=time.time,worker=True):
        self.path=str(path);self.base=base_url.rstrip('/');self.log=log;self.clock=clock
        self.transport=transport or self._http;self.auth_transport=self._http_auth;self.q=queue.Queue();self.lock=threading.Lock()
        self.cfg={};self.sent=0;self.failed=0;self.last_error=None;self._board_hash={};self._seen_servers=None;self._started=clock()
        self.reload()
        self.worker=None
        if worker:self.worker=threading.Thread(target=self._run,name='discord',daemon=True);self.worker.start()
    # ---- config ----
    def reload(self):
        try:self.cfg=json.load(open(self.path)) if os.path.exists(self.path) else {}
        except Exception as e:self.log('discord: config unreadable',repr(e),flush=True);self.cfg={}
        self.cfg.setdefault('webhooks',{});self.cfg.setdefault('board',{})
        try:self._mtime=os.stat(self.path).st_mtime
        except OSError:self._mtime=None
        self._checked=self.clock();return self.cfg
    def _maybe_reload(self):
        """discord_setup.py (set-discord.sh on the VDS) rewrites the file: pick it up within 30 s, no restart."""
        now=self.clock()
        if now-getattr(self,'_checked',0)<30:return
        self._checked=now
        try:mt=os.stat(self.path).st_mtime
        except OSError:mt=None
        if mt!=self._mtime:
            board=self.cfg.get('board');self.reload()
            if board and not self.cfg.get('board'):self.cfg['board']=board  # keep the board message ids we already know
    def configured(self,key=None):
        self._maybe_reload();w=self.cfg.get('webhooks') or {}
        return bool(w) if key is None else bool((w.get(key) or {}).get('token'))
    def status(self):
        """For the admin console: what is wired, what was sent."""
        return {'configured':self.configured(),'webhooks':sorted(self.cfg.get('webhooks',{})),'invite':self.cfg.get('invite'),'sent':self.sent,'failed':self.failed,'lastError':self.last_error,'queued':self.q.qsize()}
    def _url(self,key,message_id=None):
        self._maybe_reload();w=self.cfg['webhooks'].get(key) or {}
        if not w.get('token'):return None
        u=f"{API}/webhooks/{w['id']}/{w['token']}"
        return u+f'/messages/{message_id}' if message_id else u+'?wait=true'
    # ---- transport ----
    @staticmethod
    def _http(method,url,body):
        req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=method,headers={'Content-Type':'application/json','User-Agent':'AAO285Bot (https://aao285.gg, 1.0)'})
        try:
            with urllib.request.urlopen(req,timeout=20) as r:raw=r.read();return r.status,(json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw=e.read()
            try:return e.code,json.loads(raw) if raw else None
            except ValueError:return e.code,None
        except Exception as e:return 0,{'error':repr(e)}
    def _send(self,job):
        for attempt in range(4):
            status,j=self.transport(job['method'],job['url'],job['body'])
            if status==429:time.sleep(min(10,float((j or {}).get('retry_after') or 1))+0.2);continue
            if status in (200,201,204):self.sent+=1;return j
            if status==404 and job.get('on404'):job['on404']();return None
            self.failed+=1;self.last_error=f"{status} {json.dumps(j)[:200] if j else ''}";self.log('discord: post failed',job['key'],self.last_error,flush=True);return None
        self.failed+=1;self.last_error='429 after retries';return None
    def _run(self):
        while True:
            job=self.q.get()
            try:
                r=self._send(job)
                if r is not None and job.get('then'):job['then'](r)
            except Exception as e:self.log('discord: worker error',repr(e),flush=True)
            finally:self.q.task_done()
    def flush(self,timeout=5):
        """Tests and shutdown: wait until the queue is sent."""
        end=time.time()+timeout
        while not self.q.empty() and time.time()<end:time.sleep(0.02)
        if self.worker is None:
            while not self.q.empty():
                job=self.q.get();r=self._send(job)
                if r is not None and job.get('then'):job['then'](r)
    # ---- posting ----
    def post(self,key,content=None,embeds=None,username=None,then=None):
        """Queue one message on the webhook `key`. Returns True when queued (configured), False when not."""
        url=self._url(key)
        if not url:return False
        body={'allowed_mentions':{'parse':[]}}
        if content:body['content']=cut(content,2000)
        if embeds:body['embeds']=embeds[:10]
        if username:body['username']=username
        self.q.put({'key':key,'method':'POST','url':url,'body':body,'then':then});return True
    def edit_or_post(self,key,name,embeds,content=None):
        """One message per (key, name) that is edited in place; the id lives in the config file under "board"."""
        if not self._url(key):return False
        body={'allowed_mentions':{'parse':[]},'embeds':embeds[:10],'content':cut(content,2000) if content else ''}
        mid=(self.cfg['board'].get(key) or {}).get(name)
        def remember(r):
            if isinstance(r,dict) and r.get('id'):
                with self.lock:self.cfg['board'].setdefault(key,{})[name]=r['id'];self._save()
        def gone():
            with self.lock:self.cfg['board'].get(key,{}).pop(name,None);self._save()
            self.q.put({'key':key,'method':'POST','url':self._url(key),'body':body,'then':remember})
        if mid:self.q.put({'key':key,'method':'PATCH','url':self._url(key,mid),'body':body,'on404':gone})
        else:self.q.put({'key':key,'method':'POST','url':self._url(key),'body':body,'then':remember})
        return True
    def _save(self):
        try:
            tmp=self.path+'.tmp';json.dump(self.cfg,open(tmp,'w'),indent=1);os.chmod(tmp,0o600);os.replace(tmp,self.path)
        except Exception as e:self.log('discord: config save failed',repr(e),flush=True)
    # ---- the live server board ----
    def server_board(self,servers,online=None,force=False):
        """servers: rows like /api/servers (name, map, players, maxPlayers, country, playerNames, class/classLabel,
        nativeAddress). Edits the board when something changed (or every 10 minutes, so "updated" stays honest) and
        announces servers that appeared or disappeared since the last call."""
        if not self.configured('status'):return False
        rows=[s for s in servers if not s.get('match')]
        rows.sort(key=lambda s:(-int(s.get('players') or 0),str(s.get('name'))))
        lines=[];total=0
        for s in rows[:20]:
            n=int(s.get('players') or 0);total+=n
            names=[str(x) for x in (s.get('playerNames') or [])][:12]
            who=(' · '+', '.join(names)+(' …' if len(s.get('playerNames') or [])>12 else '')) if names else ''
            dot='🟢';lock=' 🔒' if s.get('password') else ''
            cls='' if s.get('class') in (None,'official') else f" ({s.get('classLabel') or s.get('class')})"
            lines.append(f"{dot} {flag(s.get('country'))} **{cut(s.get('name'),48)}**{cls}{lock}\n{cut(s.get('map') or '?',32)} · **{n} / {int(s.get('maxPlayers') or 0)}**"+(f" · `{s['nativeAddress']}`" if s.get('nativeAddress') else '')+who)
        if not rows:lines.append('No server is published right now.')
        desc='\n\n'.join(lines)
        now=int(self.clock())
        emb={'title':'AAO285.gg — live servers','url':self.base,'color':GREEN if total else GREY,'description':cut(desc,4000),
             'fields':[{'name':'Players in game','value':str(total),'inline':True}]+([{'name':'Online (launcher + game)','value':str(online),'inline':True}] if online is not None else []),
             'footer':{'text':'Join from the browser or the launcher · play.aao285.gg'},'timestamp':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(now))}
        key=hashlib.sha1(json.dumps([lines,online]).encode()).hexdigest()
        last=self._board_hash.get('status')
        if not force and last and last[0]==key and now-last[1]<600:return False
        self._board_hash['status']=(key,now)
        self.edit_or_post('status','servers',[emb],content=f'Updated {ts(now)}')
        # No "is online / went offline" lines (owner 7 Nov: the green dot on the board already says it); only the
        # player pings below tell people something happened.
        self._seen_servers={str(s.get('name')) for s in rows}
        self.player_pings(rows,now)
        return True
    # ---- "players are gathering" pings (owner 7 Nov: like AATracker's #aa-servers, from 2 players) ----
    PING_MIN=2;PING_COOLDOWN=1800;PING_STEP=4
    def player_pings(self,rows,now):
        if now-self._started<180:return
        st=self.__dict__.setdefault('_ping',{})
        for s in rows:
            name=str(s.get('name'));n=int(s.get('players') or 0);e=st.setdefault(name,{'last':0,'count':0})
            if n==0:e['count']=0;continue
            if n<self.PING_MIN:continue
            due=(now-e['last']>=self.PING_COOLDOWN) or (n>=e['count']+self.PING_STEP and now-e['last']>=300)
            if not due or (e['count']>=n and now-e['last']<self.PING_COOLDOWN):continue
            names=[str(x) for x in (s.get('playerNames') or [])][:8]
            self.post('status',f"🎮 **{n} player{'s' if n!=1 else ''}** on **{cut(name,60)}** · {cut(s.get('map') or '?',32)}"+(f" · {', '.join(names)}" if names else '')+"\nJoin: https://play.aao285.gg"+(f" · PC: `{s['nativeAddress']}`" if s.get('nativeAddress') else ''))
            e['last']=now;e['count']=n
    def start_board(self,servers_fn,online_fn=None,every=60,latest=None):
        """Background ticker: calls servers_fn() (and online_fn()) every `every` seconds and refreshes the board;
        latest: path of downloads/latest.json, watched for new versions (#changelog)."""
        # Always runs: the config may appear later (set-discord.sh), server_board() is a no-op until it does.
        def tick():
            while True:
                try:
                    if self.configured('status'):self.server_board(servers_fn(),online_fn() if online_fn else None)
                    if latest and self.configured('changelog'):self.watch_changelog(latest)
                except Exception as e:self.log('discord: board error',repr(e),flush=True)
                time.sleep(every)
        t=threading.Thread(target=tick,name='discord-board',daemon=True);t.start();return t
    # ---- events from the backend ----
    def announce(self,text,by=None):
        return self.post('announcements',embeds=[{'title':'📢 Announcement','description':cut(text,4000),'color':GOLD,'footer':{'text':'AAO285 staff · '+(by or 'staff')}}])
    def announce_rich(self,title,text,url=None,image=None,fields=None,by=None,color=GOLD):
        """A full announcement (the mail campaigns post the same text here): title, body, link, picture, fields."""
        emb={'title':cut(title,250),'description':cut(text,4000),'color':color,'footer':{'text':'AAO285 staff'+(' · '+by if by else '')+' · aao285.gg'}}
        if url:emb['url']=url
        if image:emb['image']={'url':image}
        if fields:emb['fields']=[{'name':cut(f.get('name'),250),'value':cut(f.get('value'),1000),'inline':bool(f.get('inline'))} for f in fields][:10]
        return self.post('announcements',embeds=[emb])
    def changelog(self,version,text,url=None,fields=None):
        """One update: what changed (text from latest.json 'notes' or by hand), the versions per platform."""
        return self.post('changelog',embeds=[{'title':f'🧾 AAO285 {cut(version,60)}','url':url or 'https://aao285.gg/downloads/','description':cut(text,4000),'color':BLUE,'fields':fields or [],'footer':{'text':'Downloads: aao285.gg/downloads · the launcher updates itself'}}])
    patch_notes=changelog
    def watch_changelog(self,latest_path):
        """Posts to #changelog when downloads/latest.json shows a version that was not posted yet (the first run only remembers)."""
        try:L=json.load(open(latest_path))
        except Exception:return False
        xp=L.get('xp') or {}
        stamp='|'.join(str(L.get(k) or '') for k in ('winVersion','macVersion','linuxVersion','androidVersion'))+'|'+str(xp.get('version') or '')
        seen=(self.cfg.get('changelog') or {}).get('seen')
        if seen==stamp:return False
        with self.lock:self.cfg['changelog']={'seen':stamp,'at':int(self.clock())};self._save()
        if seen is None:return False
        fields=[{'name':n,'value':str(v),'inline':True} for n,v in (('Windows',L.get('winVersion')),('macOS',L.get('macVersion')),('Linux',L.get('linuxVersion')),('Android',L.get('androidVersion')),('Classic (XP-8)',xp.get('version'))) if v]
        return self.changelog(str(L.get('version') or L.get('winVersion') or '?'),str(L.get('notes') or 'A new version is live.'),fields=fields)
    @staticmethod
    def map_image(name):
        """https://aao285.gg/assets/maps/<slug>.jpg for a map name (the site keeps a thumbnail per map)."""
        import re as _re
        slug=_re.sub(r'[^a-z0-9]+','-',_re.sub(r'^\s*(\[[^\]]+\]|SMU GH|ESL)\s*','',str(name or '').lower())).strip('-')
        return f'https://aao285.gg/assets/maps/{slug}.jpg' if slug else None
    def ban_notice(self,player,hours,reason,by=None):
        """A ban given by the staff (temporary or permanent), next to PAC's own verdicts."""
        length='permanently' if not hours else f'for {int(hours)} hours' if int(hours)<48 else f'for {int(hours)//24} days'
        return self.post('anticheat',embeds=[{'title':'⛔ Ban','description':f"**{cut(player,40)}** was banned {length}.\n{cut(reason or '-',300)}",'color':RED,'footer':{'text':('By '+by+' · ' if by else '')+'Appeals: the ban-appeals forum, one post.'}}])
    # ---- tickets: one forum thread per report (bot token + the tickets forum from discord_setup) ----
    def _bot_headers(self):
        tok=(self.cfg.get('bot') or {}).get('token')
        return {'Authorization':'Bot '+tok} if tok else None
    # ---- honor claims: one post per claim in the public honor-claims forum (owner, 14 Nov 2026: "honor claim mial byc
    # synchronizowany z honor-claims i mial dzialac jako ticket") ----
    def _forum_tags(self,cid,h):
        tags=self.cfg.setdefault('forumTags',{}).get(str(cid))
        if tags is None:
            status,ch=self.auth_transport('GET',f'{API}/channels/{cid}',None,h)
            tags={t['name']:t['id'] for t in ((ch or {}).get('available_tags') or [])} if status==200 else {}
            if status==200:
                with self.lock:self.cfg['forumTags'][str(cid)]=tags;self._save()
        return tags
    def _run_bg(self,fn,name):
        if self.worker is None:fn()   # tests: synchronous
        else:threading.Thread(target=fn,name=name,daemon=True).start()
    def honor_claim(self,c,shot=None,then=None):
        """New claim -> a post in #honor-claims (tag New claim) with the game screenshot attached; then(thread_id) keeps
        the thread so the staff decision is answered there. Falls back to the staff tickets forum without that forum."""
        cid=(self.cfg.get('channels') or {}).get('honor_claims');h=self._bot_headers()
        aat='https://aatracker.net/player/'+urllib.parse.quote(str(c.get('aatName') or ''),safe='')
        emb={'title':f"🎖️ {cut(c.get('username'),40)} → {cut(c.get('aatName'),40)}",'url':aat,'color':GOLD,
             'description':cut(c.get('message') or '',600) or None,
             'fields':[{'name':'Player on AAO285.gg','value':cut(c.get('username'),40),'inline':True},
                       {'name':'AATracker','value':f"[{cut(c.get('aatName'),40)}]({aat})",'inline':True},
                       {'name':'Status','value':'⏳ Waiting for staff','inline':True}],
             'footer':{'text':f"Honor claim #{c.get('id')} · sent from the launcher (avatar → Honor claim)"}}
        du=c.get('discordUser') or {}
        if du.get('id'):
            emb['fields'].append({'name':'Discord','value':f"<@{du['id']}>"+(' ✅ linked' if c.get('discordVerified') else ' (not linked to the account yet)'),'inline':False})
            emb['footer']['text']=f"Honor claim #{c.get('id')} · sent from Discord"
        if not emb['description']:emb.pop('description')
        if not cid or not h:return self.ticket('Review',f"Honor claim: {cut(c.get('username'),40)}",emb) or self.post('staff',embeds=[emb])
        def go():
            tags=self._forum_tags(cid,h)
            msg={'embeds':[emb],'allowed_mentions':{'parse':[]}}
            if du.get('id') and not shot:   # Discord forms take no files: the player posts the screenshot in the thread
                msg['content']=f"<@{du['id']}> post your **screenshot from the game** here (it should show you playing as **{cut(c.get('aatName'),40)}**). The staff check it and answer in this thread."
                msg['allowed_mentions']={'users':[du['id']]}
            body={'name':cut(f"{c.get('username')} → {c.get('aatName')}",95),'applied_tags':[x for x in [tags.get('New claim')] if x],'message':msg}
            if shot:
                ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}.get(shot[1],'png');emb['image']={'url':f'attachment://claim.{ext}'}
                status,j=self._multipart('POST',f'{API}/channels/{cid}/threads',body,[(f'claim.{ext}',shot[0],shot[1])],h)
            else:status,j=self.auth_transport('POST',f'{API}/channels/{cid}/threads',body,h)
            if status in (200,201):
                self.sent+=1
                if then and isinstance(j,dict) and j.get('id'):then(j['id'])
            else:self.failed+=1;self.last_error=f'honor claim {status} {json.dumps(j)[:120] if j else ""}'
        self._run_bg(go,'discord-honor-claim');return True
    def honor_claim_decided(self,c):
        """Staff linked / rejected: answer in the claim's thread, set the tag (Verified / Rejected) and close it."""
        tid=c.get('discordThread');cid=(self.cfg.get('channels') or {}).get('honor_claims');h=self._bot_headers()
        if not tid or not cid or not h:return False
        ok=c.get('status')=='linked';r=c.get('result') or {}
        emb={'color':GREEN if ok else RED,'title':'✅ Linked' if ok else '❌ Rejected',
             'description':(f"AATracker stats of **{cut(c.get('aatName'),40)}** are now on **{cut(c.get('username'),40)}**'s AAO285.gg profile: "
                            f"{r.get('kills','-')} kills, Honor {r.get('honor','-')}." if ok else 'The claim could not be confirmed.')+(f"\n> {cut(c.get('note'),500)}" if c.get('note') else ''),
             'footer':{'text':f"Honor claim #{c.get('id')} · {'checked by '+str(c.get('decidedBy')) if c.get('decidedBy') else 'staff'}"}}
        def go():
            tags=self._forum_tags(cid,h)
            s1,_=self.auth_transport('POST',f'{API}/channels/{tid}/messages',{'embeds':[emb],'allowed_mentions':{'parse':[]}},h)
            s2,_=self.auth_transport('PATCH',f'{API}/channels/{tid}',{'applied_tags':[x for x in [tags.get('Verified' if ok else 'Rejected')] if x],'archived':True,'locked':True},h)
            if s1 in (200,201):self.sent+=1
            else:self.failed+=1;self.last_error=f'honor claim answer {s1}/{s2}'
            # DM like the ban appeal desk: the Discord player of a claim gets the answer
            du=(c.get('discordUser') or {}).get('id')
            if du:
                s3,dm=self.auth_transport('POST',f'{API}/users/@me/channels',{'recipient_id':str(du)},h)
                if s3 in (200,201) and isinstance(dm,dict) and dm.get('id'):
                    txt=(f"✅ **AAO285 staff**: your honor claim #{c.get('id')} was accepted. AATracker **{c.get('aatName')}** is linked to **{c.get('username')}**: {r.get('kills','-')} kills, Honor {r.get('honor','-')}."
                         if ok else f"⛔ **AAO285 staff**: your honor claim #{c.get('id')} could not be confirmed.")+(("\n> "+cut(c.get('note'),500)) if c.get('note') else '')
                    self.auth_transport('POST',f"{API}/channels/{dm['id']}/messages",{'content':txt,'allowed_mentions':{'parse':[]}},h)
        self._run_bg(go,'discord-honor-decided');return True
    def _multipart(self,method,url,payload,files,headers):
        """Discord message with attachments: payload_json + files[n] (multipart/form-data)."""
        import uuid
        b='----aao285'+uuid.uuid4().hex;parts=[]
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n'.encode()+json.dumps(payload).encode()+b'\r\n')
        for n,(name,data,mime) in enumerate(files):
            parts.append(f'--{b}\r\nContent-Disposition: form-data; name="files[{n}]"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n'.encode()+data+b'\r\n')
        parts.append(f'--{b}--\r\n'.encode())
        if self.multipart_transport:return self.multipart_transport(method,url,payload,files,headers)
        req=urllib.request.Request(url,data=b''.join(parts),method=method,headers={'Content-Type':f'multipart/form-data; boundary={b}','User-Agent':'AAO285Bot (https://aao285.gg, 1.0)',**headers})
        try:
            with urllib.request.urlopen(req,timeout=30) as r:raw=r.read();return r.status,(json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw=e.read()
            try:return e.code,json.loads(raw) if raw else None
            except ValueError:return e.code,None
        except Exception as e:return 0,{'error':repr(e)}
    multipart_transport=None
    def ticket(self,tag,title,embed):
        """Opens a thread in the 🎫 tickets forum (tag: Bug / Player report / Review). No-op without the bot token or the forum."""
        cid=(self.cfg.get('channels') or {}).get('tickets');h=self._bot_headers()
        if not cid or not h:return False
        tags=self.cfg.setdefault('forumTags',{}).get(str(cid))
        def go():
            nonlocal tags
            if tags is None:
                status,ch=self.auth_transport('GET',f'{API}/channels/{cid}',None,h)
                tags={t['name']:t['id'] for t in ((ch or {}).get('available_tags') or [])} if status==200 else {}
                if status==200:
                    with self.lock:self.cfg['forumTags'][str(cid)]=tags;self._save()   # cached only when Discord answered
            body={'name':cut(title,95),'applied_tags':[x for x in (tags.get(tag),tags.get('Open')) if x],'message':{'embeds':[embed],'allowed_mentions':{'parse':[]}}}
            status,j=self.auth_transport('POST',f'{API}/channels/{cid}/threads',body,h)
            if status in (200,201):self.sent+=1
            else:self.failed+=1;self.last_error=f'ticket {status} {json.dumps(j)[:120] if j else ""}'
        if self.worker is None:go()   # tests: synchronous
        else:threading.Thread(target=go,name='discord-ticket',daemon=True).start()
        return True
    @staticmethod
    def _http_auth(method,url,body,headers):
        req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=method,headers={'Content-Type':'application/json','User-Agent':'AAO285Bot (https://aao285.gg, 1.0)',**headers})
        try:
            with urllib.request.urlopen(req,timeout=20) as r:raw=r.read();return r.status,(json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw=e.read()
            try:return e.code,json.loads(raw) if raw else None
            except ValueError:return e.code,None
        except Exception as e:return 0,{'error':repr(e)}
    def dev_log(self,text,by=None):
        return self.post('dev_log',content=cut(text,2000),username=by)
    def match_result(self,m,name_of):
        """A finished ranked match (matchmaking.py `m` after _finish). name_of(uid) -> player name."""
        if m.get('status')!='finished' or not m.get('result'):return False
        res=m['result'];score=res.get('score') or [0,0];winner=res.get('winner');elo=m.get('elo') or {}
        def side(i):
            out=[]
            for u in m['teams'][i]:
                d=elo.get(u);st=(res.get('stats') or {}).get(u) or {}
                kd=f" {st.get('kills','-')}/{st.get('deaths','-')}" if 'kills' in st else ''
                out.append(f"{'🏅 ' if winner==i and u==m['teams'][i][0] else ''}{name_of(u)}{kd} ({'+' if (d or 0)>0 else ''}{d if d is not None else '?'})")
            return '\n'.join(out) or '-'
        verdict='Draw' if winner is None else f"Team {'A' if winner==0 else 'B'} wins"
        emb={'title':f"🏆 Ranked {m.get('mode','?')} · {m.get('map') or '?'} · {score[0]} : {score[1]}",'url':f"{self.base}/tracker",'color':GOLD if winner is not None else GREY,
             'description':f"{verdict} · {m.get('region') or ''} · {res.get('reason','finished')}",
             'fields':[{'name':'Team A'+(' 🏆' if winner==0 else ''),'value':cut(side(0),1000),'inline':True},{'name':'Team B'+(' 🏆' if winner==1 else ''),'value':cut(side(1),1000),'inline':True}],
             'footer':{'text':f"Match #{m.get('id')} · season {m.get('season','?')} · name kills/deaths (Elo change)"}}
        img=self.map_image(m.get('map'))
        if img:emb['thumbnail']={'url':img}
        return self.post('ranked',embeds=[emb])
    def pac_ban(self,player,what,days=None):
        return self.post('anticheat',embeds=[{'title':'🛡️ PAC Anticheat','description':f"**{cut(player,40)}** was banned {'permanently' if not days else f'for {days} days'}.\n{cut(what,200)}",'color':RED,
                                              'footer':{'text':'Appeals: the ban-appeals forum, one post.'}}])
    def clan_created(self,clan,leader):
        return self.post('clans',embeds=[{'title':f"🏳️ New clan: [{clan.get('tag')}] {cut(clan.get('name'),60)}",'url':f"{self.base}/tracker?clan={clan.get('tag')}",
                                          'description':cut(clan.get('description') or '',500),'color':OLIVE,
                                          'fields':[{'name':'Leader','value':cut(leader,40),'inline':True},{'name':'Country','value':flag(clan.get('country'))+' '+str(clan.get('country') or '-').upper(),'inline':True},
                                                    {'name':'Joining','value':'open' if clan.get('open') else 'by invitation','inline':True}]+([{'name':'Discord','value':clan['discord']}] if clan.get('discord') else [])}])
    # staff alerts
    def bug_report(self,bug,reporter=None):
        emb={'title':f"🐛 Bug #{bug.get('id')} · {cut(bug.get('category'),20)} · {cut(bug.get('title'),100)}",'url':f"{self.base}/admin/#bugs",'description':cut(bug.get('description') or '',800),'color':BLUE,
             'fields':[{'name':'From','value':cut(reporter or bug.get('reporter') or 'guest',40),'inline':True},{'name':'Platform','value':cut((bug.get('diagnostics') or {}).get('platform') or bug.get('platform') or '-',40),'inline':True}]}
        self.ticket('Bug',f"Bug #{bug.get('id')}: {bug.get('title') or bug.get('category')}",emb)
        return self.post('staff',embeds=[{'title':f"🐛 Bug #{bug.get('id')} · {cut(bug.get('category'),20)} · {cut(bug.get('title'),100)}",'url':f"{self.base}/admin/#bugs",
                                          'description':cut(bug.get('description') or '',800),'color':BLUE,
                                          'fields':[{'name':'From','value':cut(reporter or bug.get('reporter') or 'guest',40),'inline':True},{'name':'Platform','value':cut((bug.get('diagnostics') or {}).get('platform') or bug.get('platform') or '-',40),'inline':True}]}])
    def player_report(self,r):
        self.ticket('Player report',f"Report #{r.get('id')}: {r.get('target')} ({r.get('category')})",{'title':f"🚩 Report #{r.get('id')} · {cut(r.get('category'),20)} · {cut(r.get('target'),40)}",'url':f"{self.base}/admin/#reports",'description':cut(r.get('details') or '',800),'color':RED,
             'fields':[{'name':'Reported by','value':cut(r.get('reporter') or '?',40),'inline':True},{'name':'Evidence','value':'attached' if r.get('evidence') else '-','inline':True}]})
        return self.post('staff',embeds=[{'title':f"🚩 Report #{r.get('id')} · {cut(r.get('category'),20)}"+(f" ({r.get('kind')})" if r.get('kind') else '')+f" · {cut(r.get('target'),40)}",'url':f"{self.base}/admin/#reports",
                                          'description':cut(r.get('details') or '',800),'color':RED,
                                          'fields':[{'name':'Reported by','value':cut(r.get('reporter') or '?',40),'inline':True},{'name':'Evidence','value':'attached' if r.get('evidence') else '-','inline':True}]}])
    def account_event(self,name,user,info):
        """Chained behind mail_flows: new accounts waiting for staff review, and PAC/review decisions."""
        if name=='review.pending':
            self.ticket('Review',f"Account review: {user.get('username')}",{'title':f"🪖 Account waiting for review: {cut(user.get('username'),40)}",'url':f"{self.base}/admin/#accounts",'color':GOLD})
            return self.post('staff',embeds=[{'title':f"🪖 Account waiting for review: {cut(user.get('username'),40)}",'url':f"{self.base}/admin/#accounts",'color':GOLD,
                                              'fields':[{'name':'Country','value':flag(user.get('country'))+' '+str(user.get('country') or '-').upper(),'inline':True},{'name':'Email','value':'confirmed' if user.get('emailVerified') else 'unconfirmed','inline':True}]}])
        return False
    def maintenance(self,text,at=None):
        return self.post('announcements',embeds=[{'title':'🔧 Maintenance','description':cut(text,1000)+(f"\nServers restart {ts(at)} ({ts(at,'t')})" if at else ''),'color':GREY}])
