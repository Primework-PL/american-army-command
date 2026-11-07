"""Discord roles from play.aao285.gg accounts (docs/DISCORD.md): a player who linked Discord (Sign in with Discord, or
"Link Discord" in Edit profile) gets the roles his account earns, automatically and kept current:

  Soldier         every linked account
  Enlisted / NCO / Officer / General   honor level (discord_layout.RANK_TIERS; Recruit 10-19 = Soldier only)
  VIP             accounts.is_vip
  Veteran         an imported AATracker account that was claimed (user['imported']['claimed'])
  Clan Leader     leads a clan (clans.py)
  Staff           play roles chat_mod / moderator;  Command: game_admin / head_admin / owner

The bot token and the role ids come from outputs/discord.json ("bot": {"token"} written by set-discord.sh, "roles" by
discord_setup.py). Only the roles in discord_layout.AUTO_ROLES are ever added or removed; Developer, Server Host and
anything made by hand in Discord are left alone. A member who is not in the guild is skipped (404). sync_user() is
called when a player links Discord and from a background pass every 10 minutes over every linked account (a few
REST calls each; Discord's rate limits are honoured). Nothing runs without the token.
"""
import json,os,threading,time,urllib.request,urllib.error
import discord_layout as L

API='https://discord.com/api/v10'

def wanted_roles(user,honor_level,is_vip,is_clan_leader,play_role):
    """Role keys an account earns. honor_level: int or None (no tracked stats yet)."""
    keys={'soldier'}
    if honor_level is not None:
        for at,key in L.RANK_TIERS:
            if int(honor_level)>=at:keys.add(key);break
    if is_vip:keys.add('vip')
    if (user.get('imported') or {}).get('claimed'):keys.add('veteran')
    if is_clan_leader:keys.add('clan_leader')
    if play_role in ('chat_mod','moderator'):keys.add('staff')
    elif play_role in ('game_admin','head_admin','owner'):keys.add('command')
    return keys

class DiscordRoles:
    def __init__(self,path,accounts,honor_of=None,is_clan_leader=None,play_role=None,log=print,transport=None,clock=time.time):
        self.path=str(path);self.accounts=accounts;self.log=log;self.clock=clock
        self.honor_of=honor_of or (lambda u:None);self.is_clan_leader=is_clan_leader or (lambda u:False);self.play_role=play_role or (lambda u:accounts.role(u))
        self.transport=transport or self._http;self.lock=threading.Lock();self.synced=0;self.failed=0;self.last_error=None;self._known={}
        self.cfg={};self._mtime=None;self.reload()
    # ---- config ----
    def reload(self):
        try:self.cfg=json.load(open(self.path)) if os.path.exists(self.path) else {}
        except Exception as e:self.log('discord roles: config unreadable',repr(e),flush=True);self.cfg={}
        try:self._mtime=os.stat(self.path).st_mtime
        except OSError:self._mtime=None
    def _fresh(self):
        try:mt=os.stat(self.path).st_mtime
        except OSError:mt=None
        if mt!=self._mtime:self.reload()
    def configured(self):
        self._fresh();return bool((self.cfg.get('bot') or {}).get('token') and self.cfg.get('guildId') and self.cfg.get('roles'))
    def status(self):return {'configured':self.configured(),'synced':self.synced,'failed':self.failed,'lastError':self.last_error,'linked':len(self.linked_users())}
    # ---- REST ----
    @staticmethod
    def _http(method,url,token,body=None):
        req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,method=method,headers={'Authorization':'Bot '+token,'Content-Type':'application/json','User-Agent':'AAO285Bot (https://aao285.gg, 1.0)'})
        try:
            with urllib.request.urlopen(req,timeout=20) as r:raw=r.read();return r.status,(json.loads(raw) if raw else None)
        except urllib.error.HTTPError as e:
            raw=e.read()
            try:return e.code,json.loads(raw) if raw else None
            except ValueError:return e.code,None
        except Exception as e:return 0,{'error':repr(e)}
    def _call(self,method,path,body=None):
        token=self.cfg['bot']['token']
        for _ in range(4):
            status,j=self.transport(method,API+path,token,body)
            if status==429:time.sleep(min(10,float((j or {}).get('retry_after') or 1))+0.2);continue
            return status,j
        return 429,None
    # ---- sync ----
    def linked_users(self):
        return [u for u in self.accounts.data['users'].values() if (u.get('identities') or {}).get('discord')]
    def wanted(self,user):
        try:honor=self.honor_of(user)
        except Exception:honor=None
        try:leader=bool(self.is_clan_leader(user))
        except Exception:leader=False
        return wanted_roles(user,honor,self.accounts.is_vip(user),leader,self.play_role(user))
    def sync_user(self,user,force=False):
        """Returns (added, removed) role keys, None when not configured / not a member, False on an API error."""
        if not self.configured():return None
        did=str((user.get('identities') or {}).get('discord') or '')
        if not did:return None
        roles=self.cfg['roles'];gid=self.cfg['guildId']
        want={k for k in self.wanted(user) if k in roles}
        if not force and self._known.get(did)==want:return ([],[])  # nothing changed since the last pass
        status,m=self._call('GET',f'/guilds/{gid}/members/{did}')
        if status==404:self._known[did]=want;return None
        if status!=200:self.failed+=1;self.last_error=f'{status} {json.dumps(m)[:160] if m else ""}';return False
        have=set(m.get('roles') or []);managed={roles[k]:k for k in L.AUTO_ROLES if k in roles}
        add=[k for k in want if roles[k] not in have];rem=[managed[r] for r in have if r in managed and managed[r] not in want]
        ok=True
        for k in add:
            s,_=self._call('PUT',f'/guilds/{gid}/members/{did}/roles/{roles[k]}')
            if s not in (204,200):ok=False;self.last_error=f'add {k}: {s}'
        for k in rem:
            s,_=self._call('DELETE',f'/guilds/{gid}/members/{did}/roles/{roles[k]}')
            if s not in (204,200):ok=False;self.last_error=f'remove {k}: {s}'
        if ok:self._known[did]=want;self.synced+=1
        else:self.failed+=1
        return (add,rem) if ok else False
    def sync_all(self,force=False):
        n=0
        for u in self.linked_users():
            r=self.sync_user(u,force=force)
            if r:n+=bool(r[0] or r[1])
        return n
    def start(self,every=600,first_after=90):
        """Background pass over every linked account; runs even before the token exists (checks each time)."""
        def loop():
            time.sleep(first_after)
            while True:
                try:
                    if self.configured():self.sync_all()
                except Exception as e:self.log('discord roles: pass failed',repr(e),flush=True)
                time.sleep(every)
        t=threading.Thread(target=loop,name='discord-roles',daemon=True);t.start();return t
    def sync_later(self,user):
        """After a link: one sync in a thread so the request does not wait for Discord."""
        threading.Thread(target=lambda:self.sync_user(user,force=True),name='discord-roles-one',daemon=True).start()
