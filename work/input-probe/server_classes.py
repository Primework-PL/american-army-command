"""Server classes for the server list and the stats tracker (docs/SERVER-CLASSES.md).

America's Army 2.x sorted servers by who ran them: "Official" (US Army servers, honor counted), "Leased-Official" /
"Authorized" (registered with the Army's server authorization system, honor counted on official leases) and
"Unauthorized" (anyone else; nothing counted). Servers running with multiplayer cheats or forced classes were marked
on the HUD as "(Cheats)" / "(FC Allowed)" and did not update honor. AAO285 keeps the same idea:

- official:     our own servers. They prove it with the server key (the tracker key in /etc/aac/tracker.env).
- authorized:   a third-party server we registered (outputs/authorized-servers.json holds the SHA-256 of its key)
                and that runs the standard configuration.
- unauthorized: any other server with the standard configuration (listed, playable, not tracked).
- modded:       any server (ours included) whose configuration is not standard: multiplayer cheats, forced classes,
                extra server packages (mods, mutators) or game rules outside the original options. Not tracked.

Only official and authorized servers count for stats (tracked=True). The class comes from the server key and the
configuration a server reports when it publishes itself; a third-party server that lies about its configuration is
dealt with by removing it from the registry (documented in SERVER-CLASSES.md)."""
import hashlib,hmac,json,os,threading
from pathlib import Path

CLASSES=('official','authorized','unauthorized','modded')
LABELS={'official':'Official','authorized':'Authorized','unauthorized':'Unauthorized','modded':'Modded'}
# The original 2.8.5 server package list (Default.ini [Engine.GameEngine] ServerPackages); anything else is a mod.
STANDARD_PACKAGES={p.lower() for p in ('Core','Engine','Fire','Editor','IpDrv','GamePlay','XInterface','Vehicles','AGP_Effects','AGP_UI','AGP',
 'AGP_Gameplay','AGP_Characters','AGP_AI','AGP_Inventory','AGP_Script','AGP_Objects','AGP_Vehicles','AGP_Interface','AGP_Armory','AGP_Game',
 'AGP_Security','AGP_Utils','DBAuth','FSTS','UTelnet','AGP_Movies',
 # AAO285's own in-game Score table (game-ui/AAO285UI): UI and read-only counters, no gameplay change (owner, 6 Nov:
 # every one of our servers is tracked with it)
 'AAO285UI')}
STANDARD_GAMES={'AGP_Gameplay.AGP_GameTeamObjective','AGP_Gameplay.AGP_GameMultiPlayer','AGP_Gameplay.AGP_GameTournament','AAO285UI.AAOGame'}  # AAOGame = our in-game UI package's game class, same rules as AGP_GameTeamObjective
FORCE_GAMEPLAY={'FORCE_None','FORCE_Normal','FORCE_MILES',''}  # the Command Post "Fire Mode" choices are standard

def key_hash(key):return hashlib.sha256(str(key).encode()).hexdigest()

def config_problems(info):
    """Reasons why a published configuration is not standard (empty list = standard). info is what aa-server.mjs
    publishes: {game, config:{cheats, forceClass, forceGameplay, packages:[...], mutators:[...]}}."""
    cfg=info.get('config') if isinstance(info.get('config'),dict) else {}
    out=[]
    game=str(info.get('game') or '')
    if game and game not in STANDARD_GAMES:out.append('game type '+game[:60])
    if cfg.get('cheats'):out.append('multiplayer cheats enabled')
    if cfg.get('forceClass'):out.append('forced classes allowed (FC)')
    if str(cfg.get('forceGameplay') or '') not in FORCE_GAMEPLAY:out.append('fire mode '+str(cfg.get('forceGameplay'))[:30])
    extra=sorted({str(p)[:40] for p in cfg.get('packages') or [] if str(p).lower() not in STANDARD_PACKAGES})
    if extra:out.append('extra packages: '+', '.join(extra[:6]))
    if cfg.get('mutators'):out.append('mutators: '+', '.join(str(m)[:40] for m in list(cfg['mutators'])[:6]))
    if cfg.get('modified'):out.append(str(cfg['modified'])[:80])
    return out

class ServerClasses:
    """Decides the class of a published server. official_key: the key our own servers present (AAC_TRACKER_KEY);
    registry: JSON file {"servers": {"<sha256 of key>": {"name": "...", "operator": "...", "added": <unix>}}}."""
    def __init__(self,official_key='',registry_path=None):
        self.official_key=official_key or '';self.path=Path(registry_path) if registry_path else None;self.lock=threading.Lock()
    def registry(self):
        try:return json.loads(self.path.read_text()).get('servers',{}) if self.path and self.path.exists() else {}
        except (OSError,ValueError):return {}
    def operator_of(self,key):
        """'official', the registry entry of an authorized key, or None."""
        if not key:return None
        if self.official_key and hmac.compare_digest(str(key),self.official_key):return 'official'
        entry=self.registry().get(key_hash(key))
        return entry if isinstance(entry,dict) and not entry.get('revoked') else None
    def classify(self,info,key=None):
        """-> {'class', 'label', 'tracked', 'reasons'}; key is the server key the server presented (never stored here)."""
        who=self.operator_of(key);problems=config_problems(info)
        if problems:cls='modded'
        elif who=='official':cls='official'
        elif who:cls='authorized'
        else:cls='unauthorized'
        return {'class':cls,'label':LABELS[cls],'tracked':cls in ('official','authorized'),'reasons':problems}
    def add(self,key,name,operator='',account=None):
        """Registers a key. account: the id of the play account that made it (self-service keys), None for admin-made ones."""
        if not self.path:raise ValueError('no registry file')
        with self.lock:
            data={'servers':self.registry()};data['servers'][key_hash(key)]={'name':str(name)[:60],'operator':str(operator)[:60],'added':int(__import__('time').time()),**({'account':str(account)} if account else {})}
            self._write(data)
    def _write(self,data):
        tmp=self.path.with_suffix('.tmp');tmp.write_text(json.dumps(data,indent=1));os.chmod(tmp,0o600);os.replace(tmp,self.path)
    # ---- self-service keys (play > Downloads > Host a server): a player makes up to MAX_KEYS, sees them, revokes them ----
    MAX_KEYS=3
    def mine(self,account):
        """[{id, name, added, revoked}] of the account's keys, newest first (the key itself is never stored)."""
        out=[{'id':h[:12],'name':e.get('name',''),'added':e.get('added',0),'revoked':bool(e.get('revoked'))} for h,e in self.registry().items() if e.get('account')==str(account)]
        return sorted(out,key=lambda x:-x['added'])
    def create(self,account,operator,name):
        """Makes a new key for the account; returns (key, entry). The key is shown once."""
        import secrets
        name=' '.join(str(name or '').split())[:60]
        if len(name)<3:raise ValueError('Give the server a name (3 to 60 characters)')
        if sum(1 for k in self.mine(account) if not k['revoked'])>=self.MAX_KEYS:raise ValueError(f'At most {self.MAX_KEYS} active server keys per account: revoke one first')
        key='aao285-'+secrets.token_urlsafe(24)
        self.add(key,name,operator,account=account)
        return key,self.mine(account)[0]
    def revoke(self,account,key_id):
        """Revokes one of the account's keys (by the 12-char id shown in the list). The server then shows as not tracked."""
        with self.lock:
            data={'servers':self.registry()}
            for h,e in data['servers'].items():
                if h.startswith(str(key_id)) and e.get('account')==str(account):
                    e['revoked']=True;e['revokedAt']=int(__import__('time').time());self._write(data);return True
        raise ValueError('No such key')
