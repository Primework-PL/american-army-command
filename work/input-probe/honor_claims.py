"""Honor claims: a player whose AATracker.net history did not sync asks for it from their own account (owner, 14 Nov 2026:
"specjalny formularz w ktorym gracze beda mogli zglaszac swoje konta, wrzucac screen z gry ... dla pozostalych
graczy takich jak milo, zibi, banana nie dawaj takiej opcji bo juz maja synchronizowane").

- Who: a signed-in account whose stats record has no aatSync (aatracker_sync.py) yet. Linked accounts see no form.
- What they send: their AATracker nick (as on aatracker.net/player/<nick>), a screenshot from the game that shows them
  playing under it (PNG / JPEG / WebP, at most 700 KB, like bug reports) and an optional note.
- One open claim per account; after a rejection a new one 24 h later; at most 3 a day.
- Staff (admin console, Honor claims) see the picture and the AATracker numbers, then Link (the nick goes into
  aatracker-names.json, the owner's link list, and the profile is synced at once through the running backend: no
  restart) or Reject with a note the player reads in the launcher. Every new claim opens a staff ticket on Discord.
Store: aa-honor-claims.json / aac.db 'honorClaims'; pictures in honor-shots/<id>.<ext> (staff and the claimant only)."""
import json,os,re,threading,time,urllib.parse
from pathlib import Path
from datastore import Store
from bugs import decode_shot,clean,BugError
import aatracker_sync as aat

NICK=(2,40);NOTE=1000;REJECT_WAIT=86400;PER_DAY=3
STATUSES=('pending','linked','rejected')

class ClaimError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status

class HonorClaims:
    def __init__(self,path,accounts,stats,fetch=None,names_file=None,now=time.time):
        self.path=str(path);self.accounts=accounts;self.stats=stats;self.lock=threading.Lock();self.now=now
        self.fetch=fetch or aat.fetch;self.names_file=Path(names_file) if names_file else aat.NAMES
        self.guild=None   # () -> Discord server id, for links to a claim's thread (serve-isolated sets it)
        self.shots=os.path.join(os.path.dirname(self.path),'honor-shots')
        self.store=Store(self.path,'honorClaims',list_rows=('claims',))
        self.items=(self.store.load() or {}).get('claims',[])
    def _save(self):self.store.save({'claims':self.items})

    # ---- player side ----
    def _uid(self,u):return self.accounts.account_id(u)
    def linked(self,u):
        rec=self.stats.data['players'].get(self._uid(u)) or {}
        return (rec.get('aatSync') or {}).get('name')
    def mine(self,u):
        """{eligible, linked (AATracker nick or None), claims: newest first, without the staff fields}."""
        uid=self._uid(u);own=[c for c in self.items if c['uid']==uid]
        why=self._blocked(u,own)
        return {'eligible':why is None,'reason':why,'linked':self.linked(u),
                'claims':[{k:c.get(k) for k in ('id','at','aatName','status','note','decidedAt','result')} for c in sorted(own,key=lambda c:-c['at'])][:10]}
    def _blocked(self,u,own):
        if self.linked(u):return 'linked'
        if any(c['status']=='pending' for c in own):return 'pending'
        now=self.now()
        last=max([c.get('decidedAt') or c['at'] for c in own if c['status']=='rejected'] or [0])
        if now-last<REJECT_WAIT:return 'wait'
        if sum(1 for c in own if now-c['at']<86400)>=PER_DAY:return 'limit'
        return None
    @staticmethod
    def _nick(raw):
        nick=clean(str(raw or ''),keep_lines=False)
        nick=re.sub(r'^https?://(www\.)?aatracker\.net/player/','',nick,flags=re.I)
        try:nick=urllib.parse.unquote(nick).strip()
        except Exception:pass
        if not NICK[0]<=len(nick)<=NICK[1]:raise ClaimError(400,'Give your AATracker nickname')
        return nick
    def _check(self,u):
        why=self._blocked(u,[c for c in self.items if c['uid']==self._uid(u)])
        if why=='linked':raise ClaimError(409,'Your AATracker stats are linked already')
        if why=='pending':raise ClaimError(409,'Your claim is waiting for the staff')
        if why in ('wait','limit'):raise ClaimError(429,'Try again tomorrow')
    def _new(self,u,nick,note,**extra):
        cid=max([c['id'] for c in self.items] or [0])+1
        c={'id':cid,'uid':self._uid(u),'username':u['username'],'at':int(self.now()),'aatName':nick,'note':None,'message':clean(str(note or ''))[:NOTE],
           'status':'pending','screenshot':None,'decidedAt':None,'decidedBy':None,'result':None,'source':'launcher',**extra}
        return c
    def submit(self,u,body):
        if not u:raise ClaimError(401,'Sign in first')
        body=body if isinstance(body,dict) else {}
        with self.lock:
            self._check(u);nick=self._nick(body.get('aatName'))
            if not body.get('screenshot'):raise ClaimError(400,'Add a screenshot from the game')
            try:shot=decode_shot(body['screenshot'])
            except BugError as e:raise ClaimError(e.status,str(e))
            c=self._new(u,nick,body.get('note'))
            os.makedirs(self.shots,exist_ok=True,mode=0o700)
            name=f"{c['id']}.{shot[1]}"
            with open(os.path.join(self.shots,name),'wb') as f:f.write(shot[0])
            c['screenshot']=name;self.items.append(c);self._save()
        return c
    def submit_discord(self,discord_id,discord_name,player,aat_name,note=''):
        """A claim from the Discord form (#honor-claims button or /honorclaim, the bot). The player names their
        play.aao285.gg account; a Discord linked to another account is refused, a linked one is marked as verified.
        The screenshot goes into the claim's Discord thread (Discord forms take no files)."""
        did=str(discord_id or '').strip()
        if not re.fullmatch(r'\d{5,25}',did):raise ClaimError(400,'Bad Discord user')
        users=self.accounts.data['users'].values()
        by_discord=next((x for x in users if str((x.get('identities') or {}).get('discord') or '')==did),None)
        name=clean(str(player or ''),keep_lines=False)
        u=self.accounts.data['users'].get(name.lower()) if name else by_discord
        if not u:raise ClaimError(404,'No player "%s" on play.aao285.gg: register there first, it is free'%name)
        other=str((u.get('identities') or {}).get('discord') or '')
        if other and other!=did:raise ClaimError(403,'That account is linked to another Discord user')
        if by_discord and by_discord is not u:raise ClaimError(403,'Your Discord is linked to %s: claim for that account'%by_discord['username'])
        with self.lock:
            self._check(u);nick=self._nick(aat_name)
            c=self._new(u,nick,note,source='discord',discordUser={'id':did,'name':clean(str(discord_name or ''),keep_lines=False)[:40]},discordVerified=bool(other))
            self.items.append(c);self._save()
        return c

    # ---- staff side ----
    def get(self,cid):
        try:cid=int(cid)
        except (TypeError,ValueError):return None
        return next((c for c in self.items if c['id']==cid),None)
    def query(self,status=''):
        rows=[c for c in self.items if not status or c['status']==status]
        rows.sort(key=lambda c:(c['status']!='pending',-c['at']))
        return {'claims':[self.view(c) for c in rows[:200]],'counts':{s:sum(1 for c in self.items if c['status']==s) for s in STATUSES}}
    def view(self,c):
        u=self.accounts.data['users'].get(str(c['username']).lower())
        g=self.guild() if self.guild else None
        return {**{k:v for k,v in c.items() if k!='uid'},'hasScreenshot':bool(c.get('screenshot')),'linkedNow':self.linked(u) if u else None,
                'discordUrl':f"https://discord.com/channels/{g}/{c['discordThread']}" if g and c.get('discordThread') else None,
                'aatUrl':'https://aatracker.net/player/'+urllib.parse.quote(c['aatName'],safe='')}
    def screenshot(self,c):
        if not c.get('screenshot'):return None
        p=os.path.join(self.shots,os.path.basename(c['screenshot']))
        if not os.path.exists(p):return None
        return open(p,'rb').read(),{'png':'image/png','jpg':'image/jpeg','webp':'image/webp'}[p.rsplit('.',1)[1]]
    def lookup(self,nick):
        """The AATracker profile staff check before linking: numbers only (None = no such player)."""
        j=self.fetch(nick)
        if not j or j.get('optedOut'):return None
        return {'name':j['name'],'kills':j.get('kills'),'deaths':j.get('deaths'),'honor':j.get('honor'),'trackedSince':j.get('trackedSince'),
                'nameHistory':(j.get('nameHistory') or [])[-10:]}
    def _add_link(self,our,nick):
        """Owner's link list (aatracker_sync NAMES): the regular sync keeps refreshing the link."""
        try:j=json.loads(self.names_file.read_text(encoding='utf-8'))
        except (OSError,ValueError):j={}
        j[our]=nick;tmp=self.names_file.with_suffix('.tmp')
        tmp.write_text(json.dumps(j,indent=1,ensure_ascii=False)+'\n',encoding='utf-8');os.replace(tmp,self.names_file)
    def decide(self,cid,by,action,aat_name=None,note=''):
        """action 'link' (aat_name: staff may correct the nick) or 'reject'. Link fetches the profile now."""
        c=self.get(cid)
        if not c:raise ClaimError(404,'No such claim')
        if c['status']!='pending':raise ClaimError(409,'This claim was decided already')
        note=clean(str(note or ''))[:NOTE] or None
        if action=='reject':
            with self.lock:c.update(status='rejected',note=note,decidedAt=int(self.now()),decidedBy=str(by));self._save()
            return self.view(c)
        if action!='link':raise ClaimError(400,'Unknown action')
        nick=clean(str(aat_name or c['aatName']),keep_lines=False)
        j=self.fetch(nick)
        if not j or j.get('optedOut'):raise ClaimError(404,'AATracker has no player "%s"'%nick)
        u=self.accounts.data['users'].get(str(c['username']).lower())
        if not u:raise ClaimError(404,'The account is gone')
        with self.stats.lock:
            self.stats.data['players'].setdefault(self._uid(u),{})['aatSync']=aat.record(j,'claim',self.now());self.stats._save()
        self._add_link(u['username'],j['name'])
        with self.lock:
            c.update(status='linked',aatName=j['name'],note=note,decidedAt=int(self.now()),decidedBy=str(by),
                     result={'kills':j.get('kills'),'deaths':j.get('deaths'),'honor':j.get('honor')});self._save()
        return self.view(c)
    def set_thread(self,cid,thread_id):
        """The claim's post in the Discord honor-claims forum (discord_notify.honor_claim), answered on a decision."""
        c=self.get(cid)
        if c:
            with self.lock:c['discordThread']=str(thread_id);self._save()
    def pending(self):return sum(1 for c in self.items if c['status']=='pending')
