"""Team voice chat tokens (docs/VOICE-PLAN.md, phase P1): our backend decides who may talk where; LiveKit (the SFU on
the VDS, deploy/voice/) only checks the signature.

A player gets a token for the room of HIS team on the server he is on: srv:<server address>:t<0|1>. The check uses the
game server's roster (aa-server.mjs sends names + teams every 2 s through the relay): the account name must be on that
server and on team 0 or 1 (spectators and players still connecting get none). Muted players may listen but not talk
(canPublish false). Tokens live 10 minutes; LiveKit keeps a running connection, so a new token is only needed to
join or switch rooms. Keys: AAC_VOICE_KEY / AAC_VOICE_SECRET (/etc/aac/voice.env), AAC_VOICE_URL for the client.

JWT HS256 as LiveKit expects it (no external library): iss = API key, sub = identity (account id), name, metadata,
video grant {room, roomJoin, canPublish, canSubscribe, canPublishData, canPublishSources, canUpdateOwnMetadata}."""
import base64,hashlib,hmac,json,os,time

TTL=600


class VoiceError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status


def _b64(b):return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def sign(claims,secret):
    head=_b64(json.dumps({'alg':'HS256','typ':'JWT'},separators=(',',':')).encode())
    body=_b64(json.dumps(claims,separators=(',',':')).encode())
    sig=_b64(hmac.new(secret.encode(),f'{head}.{body}'.encode(),hashlib.sha256).digest())
    return f'{head}.{body}.{sig}'


def room_name(address,team):return f'srv:{address}:all' if team=='all' else f'srv:{address}:t{int(team)}'

# Deathmatch (every player for himself) and co-op (all humans against the bots): one room for the whole server, everyone
# hears everyone (owner, 8 Nov 2026: "na deathmatchu wszyscy sie slyszeli ... i na Snake Plain tak samo").
SHARED_KINDS=('ffa','coop')


def _side(row,shared):
    """The room part for that roster row: 'all' on a shared server (any team, also none yet), else the team 0 / 1."""
    if not row:return None
    if shared:return 'all'
    return row.get('team') if row.get('team') in (0,1) else None


class Voice:
    def __init__(self,key=None,secret=None,url=None,clock=time.time):
        self.key=key if key is not None else os.environ.get('AAC_VOICE_KEY','')
        self.secret=secret if secret is not None else os.environ.get('AAC_VOICE_SECRET','')
        self.url=url if url is not None else os.environ.get('AAC_VOICE_URL','wss://play.aao285.gg/voice')
        self.clock=clock

    def configured(self):return bool(self.key and self.secret)

    def token(self,user,address,roster,muted=False,rank=None,shared=False):
        """user: account dict; address: game server address; roster: [{name, team}] of that server; shared: deathmatch /
        co-op server (one room for everyone)."""
        if not self.configured():raise VoiceError(503,'Voice chat is not set up on this server yet')
        name=str(user.get('username') or '')
        row=next((r for r in (roster or []) if str(r.get('name','')).lower()==name.lower()),None)
        if not row:raise VoiceError(403,'Join this server first: voice is for the players on it')
        team=_side(row,shared)
        if team is None:raise VoiceError(403,'Pick a team first: voice is per team')
        now=int(self.clock());room=room_name(address,team)
        claims={'iss':self.key,'sub':str(user.get('id') or name.lower()),'nbf':now-5,'exp':now+TTL,'name':name,
                'metadata':json.dumps({'name':name,'cc':user.get('country'),'team':team,'server':address,
                                       **({'rank':{k:rank.get(k) for k in ('name','abbr','icon')}} if isinstance(rank,dict) else {})}),
                'video':{'room':room,'roomJoin':True,'canPublish':not muted,'canSubscribe':True,'canPublishData':False,
                         'canPublishSources':['microphone'],'canUpdateOwnMetadata':False}}
        return {'url':self.url,'token':sign(claims,self.secret),'room':room,'team':team,'canTalk':not muted,'expires':now+TTL}


class Talking:
    """Who is talking right now on each game server (owner, 8 Nov 2026: speaker + radio card in the original ArmyOps.exe).
    Every client reports only its OWN push-to-talk / voice-activity state (POST /api/voice/talking, session account,
    must be on that server's roster in a team); the game server polls the names (GET, tracker key) and replicates them to
    all clients (AAOGameState.SpeakIds). A report lives HOLD seconds: clients repeat it while talking, so a closed tab or
    a lost 'off' clears itself."""
    HOLD=6.0

    def __init__(self,clock=time.time):
        self.clock=clock;self.by={}   # address -> {name lower: (name, until)}

    def report(self,user,address,roster,on,shared=False):
        name=str(user.get('username') or '')
        row=next((r for r in (roster or []) if str(r.get('name','')).lower()==name.lower()),None)
        if _side(row,shared) is None:raise VoiceError(403,'Not in a team on this server')
        m=self.by.setdefault(address,{})
        if on:m[name.lower()]=(name,self.clock()+self.HOLD)
        else:m.pop(name.lower(),None)
        return {'ok':True}

    def names(self,address):
        now=self.clock();m=self.by.get(address) or {}
        for k in [k for k,(_,until) in m.items() if until<now]:m.pop(k,None)
        return sorted(n for n,_ in m.values())[:16]


class Mutes:
    """Voice mutes a player set for HIMSELF in the game's Score page (owner, 15 Nov 2026): names he does not want to hear
    and "all voice off". The game sends them through its server (AAOBootstrap 'AACAct' -> aa-server -> POST
    /api/server/act); the launcher's voice, which plays the audio (native and browser), reads them (GET
    /api/voice/mutes) and keeps those players silent. Kept per account name in a small JSON file."""
    MAX=40

    def __init__(self,path=None):
        self.path=path;self.by={}   # account name lower -> {'names': [..], 'all': bool}
        if path and os.path.exists(path):
            try:
                d=json.load(open(path,encoding='utf-8'))
                if isinstance(d,dict):self.by={str(k):{'names':[str(n)[:40] for n in (v.get('names') or [])][:self.MAX],'all':bool(v.get('all'))} for k,v in d.items() if isinstance(v,dict)}
            except Exception:self.by={}

    def _save(self):
        if not self.path:return
        tmp=self.path+'.tmp'
        with open(tmp,'w',encoding='utf-8') as f:json.dump(self.by,f,ensure_ascii=False)
        os.replace(tmp,self.path)

    def get(self,name):
        m=self.by.get(str(name or '').lower()) or {}
        return {'names':list(m.get('names') or []),'all':bool(m.get('all'))}

    def act(self,name,verb,arg=''):
        """verb: vmute <name>, vunmute <name>, vmuteall 0|1, vmuteclear. Returns the new state."""
        k=str(name or '').lower()
        if not k:raise VoiceError(400,'No player')
        m=self.by.setdefault(k,{'names':[],'all':False});arg=str(arg or '').strip()[:40]
        if verb in ('vmute','vunmute'):
            if not arg or arg.lower()==k:raise VoiceError(400,'No player to mute')
            m['names']=[n for n in m['names'] if n.lower()!=arg.lower()]
            if verb=='vmute':m['names']=(m['names']+[arg])[-self.MAX:]
        elif verb=='vmuteall':m['all']=arg in ('1','true','True','on')
        elif verb=='vmuteclear':m['names']=[];m['all']=False
        else:raise VoiceError(400,'Unknown voice command')
        if not m['names'] and not m['all']:self.by.pop(k,None)
        self._save()
        return self.get(k)
