"""Super-admin console backend for admin.aao285.gg (docs/ADMIN-PLAN.md, section 4).

Separate from player accounts: super-admins live in outputs/aa-admins.json (created on the server with admin-create.py,
password typed hidden, 2FA secret shown once as a QR code). Sign-in needs the password and a current 6-digit code from
an authenticator app (TOTP, RFC 6238). Sessions last 8 h (60 min idle), or 30 days with "Remember me" (7 days
idle); they are kept in outputs/aa-admin-sessions.json (0600) so a service restart does not sign staff out. The cookie
is only for the admin host, and every action is appended to outputs/aa-audit.jsonl.

Game servers are controlled through a root helper: the console drops a small JSON request into AAC_CONTROL_DIR and
aac-control (a systemd path unit) runs only whitelisted systemctl commands for aac-game@<id> units. The web process
itself has no extra rights."""
import base64,hashlib,hmac,ipaddress,json,os,re,secrets,shutil,struct,subprocess,threading,time,urllib.parse
from pathlib import Path

SESSION_SECONDS=8*3600;IDLE_SECONDS=3600;REMEMBER_SECONDS=30*86400;REMEMBER_IDLE=7*86400;LOCK_FAILS=5;LOCK_SECONDS=900
SERVER_ID=re.compile(r'^[a-z0-9]{2,12}$');MAP_NAME=re.compile(r'^[A-Za-z0-9_]{2,40}$')
# Roles as planned in docs/ADMIN-PLAN.md section 2 (shown in Staff & roles). The play-side staff tools (staff.py)
# enforce these powers and caps.
ROLE_INFO=[
 {'id':'player','name':'Player','tag':'','powers':['Report players and messages'],'caps':''},
 {'id':'chat_mod','name':'Chat Moderator','tag':'MOD','powers':['Hide and delete chat messages','Mute in chat','User card'],'caps':'Mute up to 24 h'},
 {'id':'moderator','name':'Moderator','tag':'MOD','powers':['Temporary bans','Reports against a player (count)'],'caps':'Mute and ban up to 7 days'},
 {'id':'game_admin','name':'Game Admin','tag':'ADMIN','powers':['Announcements','In-game admin on our servers (planned)'],'caps':'Mute and ban up to 30 days'},
 {'id':'head_admin','name':'Head Admin','tag':'ADMIN','powers':['Permanent mutes and bans','Assign Chat Moderator, Moderator, Game Admin'],'caps':'Cannot touch Owner'},
 {'id':'owner','name':'Owner','tag':'OWNER','powers':['Everything on play','Assign Head Admins'],'caps':'Developer accounts show "AAO285 DEV" in red'}]
# Units whose state the console shows (read-only); only aac-game@<id> can be controlled, through aac-control.
SERVICES=('aac-launcher','aac-control.path','nginx')

class AdminError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status

def totp(secret,at=None,step=30,digits=6):
    key=base64.b32decode(secret.upper()+'='*(-len(secret)%8));counter=int((at or time.time())//step)
    h=hmac.new(key,struct.pack('>Q',counter),hashlib.sha1).digest();o=h[-1]&15
    return str((struct.unpack('>I',h[o:o+4])[0]&0x7fffffff)%10**digits).zfill(digits)
def totp_ok(secret,code,at=None):
    code=re.sub(r'\D','',str(code or ''));at=at or time.time()
    return len(code)==6 and any(hmac.compare_digest(totp(secret,at+d*30),code) for d in (-1,0,1))
# 2FA can be switched off for now (owner's decision 2026-11-03): AAC_ADMIN_2FA=0 -> name + password sign-in, and
# dangerous actions ask for the password again instead of a code. Default (unset or 1) keeps 2FA on.
TWO_FACTOR=os.environ.get('AAC_ADMIN_2FA','1')!='0'
def hash_password(password,salt):return hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),600000).hex()

class AdminConsole:
    def __init__(self,data_dir,accounts,chat,reports,stats,relay,tracker=None):
        self.dir=Path(data_dir);self.accounts=accounts;self.chat=chat;self.reports=reports;self.stats=stats;self.relay=relay;self.tracker=tracker
        self.store=self.dir/'aa-admins.json';self.audit_path=self.dir/'aa-audit.jsonl'
        self.sessions={};self.fails={};self.lock=threading.Lock();self.sessions_path=self.dir/'aa-admin-sessions.json';self._saved=0
        try:self.sessions={(t if re.match(r'^[0-9a-f]{64}$',t) else self._k(t)):x for t,x in json.loads(self.sessions_path.read_text()).items() if not self._expired(x,time.time())}
        except (OSError,ValueError,AttributeError,KeyError,TypeError):self.sessions={}
        self.control=Path(os.environ.get('AAC_CONTROL_DIR','/opt/aac/control'));self.servers_dir=Path(os.environ.get('AAC_SERVERS_DIR','/opt/aac/servers'))
        # Optional IP allowlist for the console (ADMIN-PLAN section 4, Security): comma-separated addresses or networks.
        self.allow=[ipaddress.ip_network(x.strip(),strict=False) for x in os.environ.get('AAC_ADMIN_ALLOW','').split(',') if x.strip()]

    # Admin identities
    def _admins(self):return json.loads(self.store.read_text()).get('admins',{}) if self.store.exists() else {}
    def create_admin(self,name,password,secret=None):
        if not re.match(r'^[A-Za-z0-9_.-]{3,24}$',name):raise AdminError(400,'Name: 3-24 letters, digits, _ . -')
        if len(password)<12:raise AdminError(400,'Password: at least 12 characters')
        data={'admins':self._admins()};salt=secrets.token_hex(16);secret=secret or base64.b32encode(secrets.token_bytes(20)).decode().rstrip('=')
        data['admins'][name.lower()]={'name':name,'salt':salt,'hash':hash_password(password,salt),'totp':secret,'created':int(time.time())}
        tmp=self.store.with_suffix('.tmp');tmp.write_text(json.dumps(data,indent=1));os.chmod(tmp,0o600);os.replace(tmp,self.store)
        return secret

    def audit(self,who,action,target='',detail=None,ip='',via=None):
        """via='play': a staff action from the launcher (who is then the player name); console actions have no via."""
        row={'at':int(time.time()),'who':who,'action':action,'target':target,'detail':detail,'ip':ip}
        if via:row['via']=via
        line=json.dumps(row,ensure_ascii=False)
        with self.lock,open(self.audit_path,'a') as f:f.write(line+'\n')
        # the backend copies every action into its security log (serve-isolated.py, docs/LOGGING.md)
        hook=getattr(self,'on_audit',None)
        if hook:
            try:hook(row)
            except Exception:pass

    @staticmethod
    def limits(s):
        """(session length, idle limit) of one session: 30 days / 7 days idle with Remember me, else 8 h / 60 min."""
        return (REMEMBER_SECONDS,REMEMBER_IDLE) if s.get('remember') else (SESSION_SECONDS,IDLE_SECONDS)
    def _expired(self,s,now):
        life,idle=self.limits(s);return now-s['start']>life or now-s['last']>idle
    def max_age(self,token):
        s=self.sessions.get(self._k(token));return int(self.limits(s)[0]) if s else 0
    def _save_sessions(self,force=True):
        """Kept on disk so a restart of aac-launcher does not sign everyone out; activity is written at most once a minute."""
        now=time.time()
        if not force and now-self._saved<60:return
        self._saved=now
        try:
            with self.lock:
                data=json.dumps({t:x for t,x in self.sessions.items() if not self._expired(x,now)})
                tmp=self.sessions_path.with_suffix('.tmp');fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
                with os.fdopen(fd,'w') as f:f.write(data)
                os.replace(tmp,self.sessions_path)
        except (OSError,RuntimeError,ValueError):pass
    def login(self,name,password,code,ip='',remember=False):
        key=str(name or '').lower();now=time.time()
        with self.lock:
            f=[t for t in self.fails.get(key,[])+self.fails.get(ip,[]) if now-t<LOCK_SECONDS]
            if len(f)>=LOCK_FAILS:raise AdminError(429,'Too many failed attempts, try again in 15 minutes')
        a=self._admins().get(key)
        ok=bool(a) and hmac.compare_digest(a['hash'],hash_password(str(password or ''),a['salt'])) and (not TWO_FACTOR or totp_ok(a['totp'],code,now))
        if not ok:
            with self.lock:
                for k in (key,ip):self.fails.setdefault(k,[]).append(now)
            self.audit(key or '?','login.failed',ip=ip);raise AdminError(401,'Wrong name, password or code')
        token=secrets.token_urlsafe(32)
        with self.lock:self.sessions[self._k(token)]={'name':a['name'],'start':now,'last':now,'ip':ip,'remember':bool(remember)};self.fails.pop(key,None)
        self._save_sessions();self.audit(a['name'],'login',detail={'remember':True} if remember else None,ip=ip);return token,a['name']
    def session(self,token,touch=True):
        """touch=False for background refreshes, so an open tab alone does not keep the session alive."""
        s=self.sessions.get(self._k(token));now=time.time()
        if not s or self._expired(s,now) or str(s.get('name','')).lower() not in self._admins():  # removed admin: session ends
            with self.lock:gone=self.sessions.pop(self._k(token),None)
            if gone:self._save_sessions()
            raise AdminError(401,'Not signed in')
        if touch:s['last']=now;self._save_sessions(force=False)
        return s['name']
    def allowed(self,ip):
        if not self.allow:return True
        try:addr=ipaddress.ip_address(ip)
        except ValueError:return False
        return any(addr in n for n in self.allow)
    def step_up(self,who,code):
        """Dangerous actions (permanent ban, role change, temporary password, account deletion) need a fresh 2FA code."""
        a=self._admins().get(who.lower())
        if not TWO_FACTOR:
            if not a or not hmac.compare_digest(a['hash'],hash_password(str(code or ''),a['salt'])):raise AdminError(403,'Enter your admin password to confirm this action')
            return
        if not a or not totp_ok(a['totp'],code):raise AdminError(403,'Enter a current 2FA code to confirm this action')
    @staticmethod
    def _sid(key):return hashlib.sha256(key.encode()).hexdigest()[:12]
    # admin sessions are stored as SHA-256 of the cookie token (security audit 5 Nov 2026)
    @staticmethod
    def _k(token):return hashlib.sha256(str(token or '').encode()).hexdigest()
    def logout(self,token):
        with self.lock:self.sessions.pop(self._k(token),None)
        self._save_sessions()

    # Read-only helpers
    @staticmethod
    def _run(args,timeout=5):
        try:return subprocess.run(args,capture_output=True,text=True,timeout=timeout).stdout
        except Exception:return ''
    def system(self):
        load=open('/proc/loadavg').read().split()[:3] if os.path.exists('/proc/loadavg') else []
        mem={}
        if os.path.exists('/proc/meminfo'):
            for line in open('/proc/meminfo'):
                k,v=line.split(':',1);mem[k]=int(v.split()[0])*1024
        du=shutil.disk_usage('/')
        return {'load':[float(x) for x in load],'cpus':os.cpu_count(),'memTotal':mem.get('MemTotal'),'memAvailable':mem.get('MemAvailable'),
                'diskTotal':du.total,'diskFree':du.free,'uptime':float(open('/proc/uptime').read().split()[0]) if os.path.exists('/proc/uptime') else None}
    def servers(self):
        live={x['name']:x for x in self.relay.server_list()} if self.relay else {}
        out=[]
        for env in sorted(self.servers_dir.glob('*.env')) if self.servers_dir.exists() else []:
            conf=dict(l.split('=',1) for l in env.read_text().splitlines() if '=' in l);sid=env.stem;unit=f'aac-game@{sid}'
            state=self._run(['systemctl','is-active',unit]).strip() or 'unknown'
            since=self._run(['systemctl','show',unit,'-p','ActiveEnterTimestamp','--value']).strip()
            r=live.get(conf.get('AAC_NAME',''),{})
            saved={}
            try:saved=json.loads((self.servers_dir/f'{sid}.json').read_text()) if (self.servers_dir/f'{sid}.json').exists() else {}
            except (OSError,ValueError):saved={}
            if not r and saved.get('name'):r=live.get(saved['name'],{})
            cls=r.get('classInfo') or {}
            out.append({'id':sid,'unit':unit,'name':saved.get('name') or conf.get('AAC_NAME',''),'map':saved.get('map') or conf.get('AAC_MAP',''),'state':state,'since':since,
                        'listed':bool(r),'players':r.get('players',0),'maxPlayers':r.get('maxPlayers'),'address':r.get('address'),
                        'class':cls.get('class'),'classLabel':cls.get('label'),'tracked':cls.get('tracked'),'control':bool(conf.get('AAC_CONTROL_PORT'))})
        return out
    def logs(self,unit,lines=200):
        if not re.fullmatch(r'aac-(launcher|control|game@[a-z0-9]{2,12})',unit):raise AdminError(400,'Unknown service')
        return self._run(['journalctl','-u',unit,'-n',str(min(1000,int(lines))),'--no-pager','-o','short-iso'],timeout=10).splitlines()
    def _control(self,action,sid,who,**extra):
        if action not in ('start','stop','restart','create','remove'):raise AdminError(400,'Bad action')
        if not SERVER_ID.match(sid):raise AdminError(400,'Server id: 2-12 lowercase letters or digits')
        self.control.mkdir(parents=True,exist_ok=True)
        req=self.control/f'{int(time.time()*1000)}-{secrets.token_hex(4)}.json'
        req.write_text(json.dumps({'action':action,'id':sid,'by':who,**extra}))
        return {'queued':action,'id':sid}

    # Live control of a running game server (aa-server.mjs control channel on 127.0.0.1:AAC_CONTROL_PORT, key derived
    # from the server key; see server-control.mjs). Commands run between engine ticks on the server.
    def _server_conf(self,sid):
        if not SERVER_ID.match(sid):raise AdminError(400,'Server id: 2-12 lowercase letters or digits')
        env=self.servers_dir/f'{sid}.env'
        if not env.exists():raise AdminError(404,'No such server')
        return dict(l.split('=',1) for l in env.read_text().splitlines() if '=' in l)
    def _control_key(self):
        k=os.environ.get('AAC_CONTROL_KEY') or (hmac.new(os.environ['AAC_TRACKER_KEY'].encode(),b'aac-control',hashlib.sha256).hexdigest() if os.environ.get('AAC_TRACKER_KEY') else '')
        if not k:raise AdminError(503,'Server control needs AAC_TRACKER_KEY on this machine')
        return k
    def _channel(self,sid,command=None):
        port=int(self._server_conf(sid).get('AAC_CONTROL_PORT') or 0)
        if not port:raise AdminError(409,'This server has no control channel (AAC_CONTROL_PORT in its .env)')
        import urllib.request
        req=urllib.request.Request(f'http://127.0.0.1:{port}/'+('command' if command else 'status'),data=json.dumps(command).encode() if command else None,
                                   headers={'X-Control-Key':self._control_key(),'Content-Type':'application/json'},method='POST' if command else 'GET')
        try:
            with urllib.request.urlopen(req,timeout=10) as r:return json.loads(r.read())
        except urllib.error.HTTPError as e:
            try:msg=json.loads(e.read()).get('error')
            except Exception:msg=None
            raise AdminError(400 if e.code==400 else 502,msg or f'Game server answered {e.code}')
        except (OSError,ValueError):raise AdminError(503,'The game server does not answer (stopped or starting)')
    def server_live(self,sid):return self._channel(sid)
    SERVER_ACTIONS=('say','kick','ban','unban','map','restartmap','timelimit','rounds','settings')
    def server_command(self,sid,body,who,ip=''):
        act=str(body.get('action',''))
        if act not in self.SERVER_ACTIONS:raise AdminError(400,'Unknown server action')
        cmd={k:v for k,v in body.items() if k in ('action','text','name','reason','hours','map','value','mapRotation','timeLimit','roundsPerMatch')};cmd['by']=who
        if act=='settings':
            try:r=self._channel(sid,cmd)
            except AdminError as e:
                if e.status!=503:raise
                r=self._write_settings(sid,cmd)  # server stopped: the runner reads the file at its next start
        else:r=self._channel(sid,cmd)
        detail={k:v for k,v in cmd.items() if k not in ('action','by')}
        self.audit(who,'server.'+act,sid,detail or None,ip);return r
    def _write_settings(self,sid,cmd):
        path=self.servers_dir/f'{sid}.json'
        try:cur=json.loads(path.read_text()) if path.exists() else {}
        except ValueError:cur={}
        if cmd.get('name') is not None:
            n=str(cmd['name']).strip()[:60]
            if not n or any(c in n for c in '\n\r="$`\\'):raise AdminError(400,'Name: one line, no quotes')
            cur['name']=n
        if cmd.get('map') is not None:
            if cmd['map'] and not MAP_NAME.match(str(cmd['map'])):raise AdminError(400,'Map: package name such as Urban_Assault')
            cur['map']=cmd['map'] or None
        if cmd.get('mapRotation') is not None:cur['mapRotation']=[m for m in cmd['mapRotation'] if MAP_NAME.match(str(m))][:30]
        for k,lo,hi in (('timeLimit',1,60),('roundsPerMatch',1,20)):
            if cmd.get(k) not in (None,''):
                n=int(float(cmd[k]))
                if not lo<=n<=hi:raise AdminError(400,f'{k}: {lo} to {hi}')
                cur[k]=n
        cur={k:v for k,v in cur.items() if v is not None}
        tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(cur,indent=1));os.replace(tmp,path)
        return {'ok':True,'settings':{k:v for k,v in cur.items() if k!='bans'},'note':'saved; applied when the server starts'}
    def server_admin_password(self,sid):
        """The in-game admin password of a server (console: adminlogin <password>), as aa-server.mjs derives it."""
        conf=self._server_conf(sid)
        if conf.get('AAC_ADMIN_PASSWORD'):return conf['AAC_ADMIN_PASSWORD']
        if not os.environ.get('AAC_TRACKER_KEY'):raise AdminError(503,'No server key on this machine')
        return hmac.new(os.environ['AAC_TRACKER_KEY'].encode(),('aac-admin:'+sid).encode(),hashlib.sha256).hexdigest()[:20]

    def services(self):
        return [{'unit':u,'state':self._run(['systemctl','is-active',u]).strip() or 'unknown'} for u in SERVICES]
    def _audit_rows(self):
        if not self.audit_path.exists():return []
        out=[]
        for l in self.audit_path.read_text().splitlines():
            try:out.append(json.loads(l))
            except ValueError:pass
        return out
    def sanctions(self,status='active'):
        rows=[]
        for u in self.accounts.data['users'].values():
            cur=self.accounts.active_ban(u)
            for b in u.get('banHistory',[]) or ([u['ban']] if u.get('ban') else []):
                # a lifted ban is never the active one, even when the next ban came in the same second (test-admin flake)
                active=bool(cur) and not b.get('liftedAt') and b.get('at')==cur.get('at') and b.get('reason')==cur.get('reason')
                if status=='active' and not active:continue
                rows.append({'player':u['username'],'kind':'ban','at':b.get('at'),'until':b.get('until'),'reason':b.get('reason',''),'by':b.get('by',''),'active':active})
            mcur=self.accounts.active_mute(u)
            for b in u.get('muteHistory',[]):
                active=bool(mcur) and b.get('at')==mcur.get('at')
                if status=='active' and not active:continue
                rows.append({'player':u['username'],'kind':'mute','at':b.get('at'),'until':b.get('until'),'reason':b.get('reason',''),'by':b.get('by',''),'active':active})
        rows.sort(key=lambda r:-(r['at'] or 0));return rows[:500]

    def dashboard(self):
        users=list(self.accounts.data['users'].values());reports=self.reports.items;now=time.time()
        tracked=self.stats.data.get('players',{});last=max([p.get('lastTracked',{}).get('at',0) for p in tracked.values()] or [0])
        servers=self.servers();system=self.system();audit=[r for r in self._audit_rows() if r.get('at',0)>now-86400]
        failed=sum(1 for r in audit if r.get('action')=='login.failed')
        bans=sum(1 for u in users for b in u.get('banHistory',[]) if (b.get('at') or 0)>now-86400)
        alerts=[]
        for x in servers:
            if x['state']=='unknown':alerts.append({'level':'warn','text':f"State of game server {x['name'] or x['id']} could not be read (systemctl not available)"})
            elif x['state'] not in ('active','activating'):alerts.append({'level':'bad','text':f"Game server {x['name'] or x['id']} is {x['state']}"})
            elif not x['listed']:alerts.append({'level':'warn','text':f"Game server {x['name'] or x['id']} runs but is not on the server list"})
        if system.get('diskTotal') and system['diskFree']/system['diskTotal']<.1:alerts.append({'level':'bad','text':'Disk is over 90% full'})
        if system.get('memTotal') and system.get('memAvailable') is not None and system['memAvailable']/system['memTotal']<.1:alerts.append({'level':'warn','text':'Less than 10% of RAM is free'})
        if system.get('load') and system.get('cpus') and system['load'][0]>system['cpus']:alerts.append({'level':'warn','text':'CPU load is above the number of cores'})
        if failed>=10:alerts.append({'level':'warn','text':f'{failed} failed console sign-ins in the last 24 h'})
        bugs=getattr(self,'bugs',None);bug_items=bugs.items if bugs else []
        brief=lambda u:{'username':u['username'],'country':u.get('country'),'created':u.get('created'),'lastSeen':self.accounts.last_seen(u),'online':self.accounts.is_online(u['username']),'role':self.accounts.role(u)}
        ideas=getattr(self,'ideas',None)
        claims=getattr(self,'claims',None)
        return {'honorClaims':claims.pending() if claims else None,'ideas':{'new':sum(1 for s in ideas.items if s['status']=='new' and not s.get('hidden')),'all':len(ideas.items)} if ideas else None,
                'bugs':{'new':sum(1 for b in bug_items if b['status']=='new'),'open':sum(1 for b in bug_items if b['status'] in ('new','confirmed','in_progress')),
                        'today':sum(1 for b in bug_items if b.get('at',0)>now-86400)} if bugs else None,
                'recentAccounts':[brief(u) for u in sorted(users,key=lambda u:-(u.get('created') or 0))[:6]],
                'recentPlayers':[brief(u) for u in sorted(users,key=lambda u:-(self.accounts.last_seen(u) or 0))[:6] if self.accounts.last_seen(u)],
                'recentLogins':[r for r in reversed(self._audit_rows()) if r.get('action') in ('login','login.failed')][:6],
                'accounts':len(users),'online':self.accounts.online(),'onlineGame':self.accounts.online('game'),
                'vip':sum(1 for u in users if self.accounts.is_vip(u)),'banned':sum(1 for u in users if self.accounts.active_ban(u)),
                'staff':sum(1 for u in users if self.accounts.role(u)!='player'),'newToday':sum(1 for u in users if (u.get('created') or 0)>now-86400),
                'review':sum(1 for u in users if (u.get('review') or {}).get('status')=='pending'),
                'reportsOpen':sum(1 for r in reports if r.get('status','open')=='open'),'reportsToday':sum(1 for r in reports if r.get('at',0)>now-86400),
                'sanctionsToday':bans,'failedLogins24h':failed,'servers':servers,'system':system,'services':self.services(),'alerts':alerts,
                'tracker':{'players':len(tracked),'lastAt':last or None,'minPlayers':getattr(self.tracker,'min_players',None)}}

    def player_detail(self,name):
        u=self.accounts.data['users'].get(str(name).lower())
        if not u:raise AdminError(404,'No such player')
        row=self.accounts.admin_row(u);row['banHistory']=u.get('banHistory',[]);row['muteHistory']=u.get('muteHistory',[]);row['nameHistory']=self.accounts.name_history(u)
        row['stats']=self.stats.player(u['username'])['stats'] if hasattr(self.stats,'player') else None
        low=u['username'].lower();names={h['name'].lower() for h in row['nameHistory']}
        row['reportsAgainst']=[r for r in self.reports.items if r.get('target','').lower() in names][-50:][::-1]
        row['reportsBy']=sum(1 for r in self.reports.items if r.get('reporter','').lower() in names)
        row['notes']=u.get('adminNotes',[]);row['sessions']=self.accounts.session_count(u);row['hasPassword']=bool(u.get('hash'))
        row['friends']=len(u.get('friends',[]));row['id']=u.get('id')
        row['history']=[r for r in reversed(self._audit_rows()) if str(r.get('target','')).lower() in names][:60]
        # Player card extras: clan, bug reports sent (newest first), tracker profile name.
        row['clan']=self.clans.brief(u['id']) if getattr(self,'clans',None) and u.get('id') else None
        bugs=getattr(self,'bugs',None)
        row['bugs']=[bugs.row(b) for b in sorted((b for b in bugs.items if (b.get('reporter') or '').lower() in names),key=lambda b:-b['at'])][:50] if bugs else []
        return row
    def _clan_tag(self,u):
        c=self.clans.brief(u['id']) if getattr(self,'clans',None) and u and u.get('id') else None
        return c['tag'] if c else None

    # Clans (clans.py): list, one clan with members and events, staff rename and disband (audited; disband needs step-up).
    def clans_list(self,q=''):
        q=str(q or '').strip().lower();out=[]
        for k,c in self.clans.stats_view().items():
            if q and q not in c['tag'].lower() and q not in c['name'].lower():continue
            lead=self.accounts.by_id(c.get('leader'))
            out.append({'tag':c['tag'],'name':c['name'],'country':c.get('country'),'created':c.get('created'),'members':len(c['members']),'open':c.get('open'),
                        'leader':lead['username'] if lead else None,'requests':c.get('requests',0),'discord':c.get('discord')})
        return sorted(out,key=lambda c:(-c['members'],c['tag'].lower()))
    def clan_detail(self,tag):
        c=self.clans.stats_view().get(str(tag).upper())
        if not c:raise AdminError(404,'No clan with this tag')
        name=lambda pid:(self.accounts.by_id(pid) or {}).get('username')
        members=[{'name':name(pid),'role':c['roles'].get(pid,'member'),'joined':j} for pid,j in c['members'].items() if name(pid)]
        order={'leader':0,'officer':1,'member':2};members.sort(key=lambda m:(order.get(m['role'],3),m['name'].lower()))
        events=[{'at':e.get('at'),'kind':e.get('kind'),'who':name(e.get('who')) if e.get('who') else None,'target':name(e.get('target')) if e.get('target') else None} for e in c.get('events',[])][-40:][::-1]
        return {'tag':c['tag'],'name':c['name'],'country':c.get('country'),'created':c.get('created'),'description':c.get('description',''),'open':c.get('open'),
                'discord':c.get('discord'),'leader':name(c.get('leader')),'members':members,'events':events,'requests':c.get('requests',0),
                'history':[r for r in reversed(self._audit_rows()) if r.get('action','').startswith('clan.') and str(r.get('target','')).upper() in (c['tag'].upper(),)][:30]}

    def audit_query(self,query):
        rows=self._audit_rows()[::-1];q=str(query.get('q','')).strip().lower();who=str(query.get('who','')).strip().lower()
        action=str(query.get('action','')).strip();days=float(query.get('days') or 0)
        if days>0:rows=[r for r in rows if r.get('at',0)>time.time()-days*86400]
        if who:rows=[r for r in rows if str(r.get('who','')).lower()==who]
        if action:rows=[r for r in rows if str(r.get('action','')).startswith(action)]
        if q:rows=[r for r in rows if q in json.dumps(r,ensure_ascii=False).lower()]
        per=100;page=max(1,int(query.get('page') or 1));total=len(rows)
        if query.get('export'):return {'total':total,'rows':rows[:20000]}
        allr=self._audit_rows()
        return {'total':total,'page':page,'pages':max(1,-(-total//per)),'rows':rows[(page-1)*per:page*per],
                'admins':sorted({str(r.get('who','')) for r in allr if r.get('who')}),'actions':sorted({str(r.get('action','')) for r in allr if r.get('action')})}

    # Request routing: (status, body, new cookie or None). Bad numbers in a request are a 400, not a crash.
    def _bug_staff(self):return sorted(u['username'] for u in self.accounts.data['users'].values() if self.accounts.role(u)!='player')
    def handle(self,method,path,query,body,token,ip):
        if not self.allowed(ip):raise AdminError(403,'This address may not use the admin console')
        try:return self._handle(method,urllib.parse.unquote(path),query,body if isinstance(body,dict) else {},token,ip)
        except (ValueError,TypeError,OverflowError) as e:raise AdminError(400,'Bad request: '+str(e)[:120])
        except AdminError:raise
        except Exception as e:
            # Errors of the shared modules (clans, bugs, accounts...) carry their own HTTP status: keep it.
            if isinstance(getattr(e,'status',None),int):raise AdminError(e.status,str(e)) from e
            raise
    def _handle(self,method,path,query,body,token,ip):
        if method=='GET' and path=='/api/admin/auth':return 200,{'twoFactor':TWO_FACTOR},None
        if method=='POST' and path=='/api/admin/login':
            t,name=self.login(body.get('name'),body.get('password'),body.get('code'),ip,remember=bool(body.get('remember')));return 200,{'ok':True,'name':name},t
        who=self.session(token,touch=query.get('passive')!='1')
        if method=='POST' and path=='/api/admin/logout':self.logout(token);self.audit(who,'logout',ip=ip);return 200,{'ok':True},''
        # Mail (mail_admin.py): templates, automations, log, inbox, settings, account review.
        if (path=='/api/admin/mail' or path.startswith('/api/admin/mail/')) and getattr(self,'mail',None):
            from mail_admin import handle as mail_handle
            return mail_handle(self,method,path[len('/api/admin/mail'):].strip('/'),query,body,who,ip)
        if method=='GET':
            if path=='/api/admin/me':
                s=self.sessions[self._k(token)];now=time.time();life,idle=self.limits(s)
                return 200,{'name':who,'idleLeft':int(idle-(now-s['last'])),'sessionLeft':int(life-(now-s['start'])),'idleSeconds':idle,'remember':bool(s.get('remember'))},None
            if path=='/api/admin/dashboard':return 200,self.dashboard(),None
            if path=='/api/admin/players':
                q=str(query.get('q',''));flt=query.get('filter','')
                if flt in ('online','vip','banned','staff'):
                    users=[u for u in self.accounts.data['users'].values() if (q.lower() in u['username'].lower() or q.lower() in (u.get('email') or '').lower())
                           and {'online':lambda u:self.accounts.is_online(u['username']),'vip':self.accounts.is_vip,'banned':self.accounts.active_ban,'staff':lambda u:self.accounts.role(u)!='player'}[flt](u)]
                    users.sort(key=lambda u:-(u.get('created') or 0));page=max(1,int(query.get('page') or 1));per=50
                    out={'total':len(users),'page':page,'pages':max(1,-(-len(users)//per)),'rows':[self.accounts.admin_row(u) for u in users[(page-1)*per:page*per]]}
                else:out=self.accounts.search(q,query.get('page',1))
                for r in out['rows']:r['clan']=self._clan_tag(self.accounts.find(r['username']))
                return 200,out,None
            m=re.fullmatch(r'/api/admin/player/([^/]+)',path)
            if m:return 200,self.player_detail(m.group(1)),None
            m=re.fullmatch(r'/api/admin/player/([^/]+)/export',path)
            if m:self.audit(who,'player.export',m.group(1),ip=ip);return 200,self.accounts.export_user(m.group(1)),None
            if path=='/api/admin/staff':
                rows=[self.accounts.admin_row(u) for u in self.accounts.data['users'].values() if self.accounts.role(u)!='player']
                order={r['id']:i for i,r in enumerate(ROLE_INFO)};rows.sort(key=lambda r:(-order[r['role']],r['username'].lower()))
                return 200,{'roles':ROLE_INFO,'rows':rows},None
            if path=='/api/admin/sanctions':return 200,{'rows':self.sanctions(query.get('status','active'))},None
            if path=='/api/admin/servers':return 200,{'servers':self.servers(),'services':self.services(),'maintenance':self.maint.public() if getattr(self,'maint',None) else None},None
            m=re.fullmatch(r'/api/admin/server/([a-z0-9]+)/live',path)
            if m:return 200,self.server_live(m.group(1)),None
            if path=='/api/admin/registry':
                reg=self.classes.registry() if getattr(self,'classes',None) else {}
                return 200,{'servers':[{'id':h[:12],**{k:v for k,v in x.items()}} for h,x in reg.items()]},None
            m=re.fullmatch(r'/api/admin/logs/([a-z0-9@.-]+)',path)
            if m:return 200,{'lines':self.logs(m.group(1),query.get('lines',200))},None
            # PAC (PAC Anticheat, pac.py): detections, hardware bans, signatures.
            if path=='/api/admin/pac' and getattr(self,'pac',None):return 200,{**self.pac.admin_view(query),'netbans':self.pac.netbans_view()},None
            # PAC 1.0 lookup (name, previous name, GUID, 8-digit GUID, IP, MAC) and a player's full PAC profile
            # identity data (IPs, hashed MACs, machine ids, e-mail): every staff lookup is written to the audit log (audit 5 Nov 2026)
            if path=='/api/admin/pac/lookup' and getattr(self,'pac',None):
                self.audit(who,'pac.lookup',str(query.get('q',''))[:60],{'type':query.get('type','auto')},ip);return 200,self.pac.lookup(query.get('q',''),query.get('type','auto')),None
            if path=='/api/admin/pac/profile' and getattr(self,'pac',None):
                from pac import PacError
                self.audit(who,'pac.profile',str(query.get('name',''))[:40],None,ip)
                try:return 200,self.pac.profile(query.get('name','')),None
                except Exception as e:raise AdminError(getattr(e,'status',404),str(e))
            if path=='/api/admin/reports':
                st=query.get('status','open');rows=[r for r in self.reports.items if st=='all' or r.get('status','open')==st]
                counts={k:sum(1 for r in self.reports.items if r.get('status','open')==k) for k in ('open','resolved','dismissed')}
                per_target={}
                for r in self.reports.items:
                    if r.get('status','open')=='open':per_target[r['target'].lower()]=per_target.get(r['target'].lower(),0)+1
                return 200,{'rows':sorted(rows,key=lambda r:-r['at'])[:300],'counts':counts,'openPerTarget':per_target},None
            # Bug reports (bugs.py, docs/BUG-REPORTS.md): inbox with filters, one report with e-mail and screenshot.
            # Suggestions (suggestions.py): the board with hidden ideas too, newest or most voted first.
            if path=='/api/admin/ideas' and getattr(self,'ideas',None):
                return 200,self.ideas.board(None,sort=query.get('sort','new'),status=query.get('status',''),category=query.get('category',''),staff=True,q=query.get('q','')),None
            if path=='/api/admin/bugs' and getattr(self,'bugs',None):
                out=self.bugs.query(query);out['staff']=self._bug_staff();return 200,out,None
            m=re.fullmatch(r'/api/admin/bug/(\d+)(/screenshot)?',path)
            if m and getattr(self,'bugs',None):
                b=self.bugs.get(m.group(1))
                if not b:raise AdminError(404,'No such bug report')
                if m.group(2):
                    shot=self.bugs.screenshot(b)
                    if not shot:raise AdminError(404,'No screenshot')
                    return 200,{'dataUrl':'data:'+shot[1]+';base64,'+base64.b64encode(shot[0]).decode()},None
                return 200,self.bugs.view(b,staff=True,email=True),None
            if path=='/api/admin/clans' and getattr(self,'clans',None):return 200,{'rows':self.clans_list(query.get('q',''))},None
            # Honor claims (honor_claims.py): AATracker history asked for by players whose stats did not sync
            if path=='/api/admin/honor-claims' and getattr(self,'claims',None):return 200,self.claims.query(query.get('status','')),None
            m=re.fullmatch(r'/api/admin/honor-claim/(\d+)/(screenshot|lookup)',path)
            if m and getattr(self,'claims',None):
                c=self.claims.get(m.group(1))
                if not c:raise AdminError(404,'No such claim')
                if m.group(2)=='screenshot':
                    shot=self.claims.screenshot(c)
                    if not shot:raise AdminError(404,'No screenshot')
                    return 200,{'dataUrl':'data:'+shot[1]+';base64,'+base64.b64encode(shot[0]).decode()},None
                return 200,{'profile':self.claims.lookup(query.get('name') or c['aatName'])},None
            # Ranked matches (matchmaking.py): list with filters (active / finished / cancelled / void, player or id)
            if path=='/api/admin/matches' and getattr(self,'mm',None):return 200,self.mm.admin_matches(query.get('status',''),query.get('q','')),None
            m=re.fullmatch(r'/api/admin/clan/([^/]+)',path)
            if m and getattr(self,'clans',None):return 200,self.clan_detail(m.group(1)),None
            if path=='/api/admin/chat':
                return 200,{'messages':[self.chat.view(m,staff=True) for m in self.chat.since(0,200)],'online':self.accounts.online_players(),'onlineCount':self.accounts.online()},None
            if path=='/api/admin/tracker':
                rows=[]
                for pid,rec in self.stats.data.get('players',{}).items():
                    u=next((x for x in self.accounts.data['users'].values() if x.get('id')==pid),None)
                    t=rec.get('totals',{});rows.append({'name':u['username'] if u else pid,'score':t.get('score',0),'kills':t.get('kills',0),'deaths':t.get('deaths',0),
                        'rounds':t.get('rounds',0),'seconds':t.get('seconds',0),'last':rec.get('lastTracked')})
                rows.sort(key=lambda r:-(r['last'] or {}).get('at',0))
                return 200,{'minPlayers':getattr(self.tracker,'min_players',None),'rows':rows[:500]},None
            if path=='/api/admin/audit':return 200,self.audit_query(query),None
            if path=='/api/admin/security':
                now=time.time();cur=self._sid(self._k(token))
                sess=[{'id':self._sid(t),'name':x['name'],'ip':x.get('ip',''),'start':int(x['start']),'last':int(x['last']),'current':self._sid(t)==cur,'remember':bool(x.get('remember'))}
                      for t,x in list(self.sessions.items()) if not self._expired(x,now)]
                logins=[r for r in reversed(self._audit_rows()) if r.get('action') in ('login','login.failed','logout')][:100]
                return 200,{'sessions':sess,'logins':logins,'allowlist':[str(n) for n in self.allow],'admins':[{'name':a['name'],'created':a.get('created')} for a in self._admins().values()],
                            'policy':{'sessionHours':SESSION_SECONDS/3600,'idleMinutes':IDLE_SECONDS/60,'lockFails':LOCK_FAILS,'lockMinutes':LOCK_SECONDS/60}},None
            raise AdminError(404,'Unknown admin address')
        if method!='POST':raise AdminError(405,'Method not allowed')
        m=re.fullmatch(r'/api/admin/player/([^/]+)/(vip|honor|ban|unban|mute|unmute|role|dev|rename|note|signout|password|delete)',path)
        if m:
            name,act=m.group(1),m.group(2)
            if act=='vip':
                days=float(body.get('days',0))
                if not 0<=days<=3650:raise AdminError(400,'VIP days: 0 to 3650')
                until=self.accounts.set_vip(name,days);self.audit(who,'player.vip',name,{'days':days},ip);return 200,{'vipUntil':until},None
            if act=='honor':
                # honor level 1-200 (empty = back to the honor the player earned); audit keeps from / to
                u=self.accounts._admin_user(name);v=body.get('honor')
                if v in (None,''):lvl=None
                else:
                    try:lvl=int(str(v).strip())
                    except ValueError:raise AdminError(400,'Honor: a whole number from 1 to 200')
                    if not 1<=lvl<=200:raise AdminError(400,'Honor: a whole number from 1 to 200')
                before=self.stats.player(u['username'])['stats']['honor']['level']
                after=self.stats.set_honor(u['username'],lvl,who);self.audit(who,'player.honor',u['username'],{'from':before,'honor':after,'manual':lvl is not None},ip)
                return 200,{'honor':after,'manual':lvl is not None},None
            if act=='ban':
                hours=body.get('hours');reason=str(body.get('reason','')).strip()
                if len(reason)<3:raise AdminError(400,'Give a reason for the ban')
                if hours not in (None,''):
                    hours=float(hours)
                    if not 0<hours<=87600:raise AdminError(400,'Ban length: 1 hour to 10 years, or permanent')
                else:hours=None;self.step_up(who,body.get('code'))
                until=time.time()+hours*3600 if hours else None
                b=self.accounts.ban(name,until,reason,who);self.audit(who,'player.ban',name,{'hours':hours,'reason':reason},ip);return 200,{'ban':b},None
            if act=='mute':
                hours=body.get('hours');reason=str(body.get('reason','')).strip()
                if len(reason)<3:raise AdminError(400,'Give a reason for the mute')
                if hours not in (None,''):
                    hours=float(hours)
                    if not 0<hours<=87600:raise AdminError(400,'Mute length: 1 minute to 10 years, or permanent')
                else:hours=None
                m=self.accounts.mute(name,time.time()+hours*3600 if hours else None,reason,who);self.audit(who,'player.mute',name,{'hours':hours,'reason':reason},ip);return 200,{'mute':m},None
            if act=='unmute':self.accounts.unmute(name);self.audit(who,'player.unmute',name,{'reason':str(body.get('reason',''))[:300]} if body.get('reason') else None,ip);return 200,{'ok':True},None
            if act=='dev':
                self.step_up(who,body.get('code'));d=self.accounts.set_dev(name,bool(body.get('dev')));self.audit(who,'player.dev',name,{'dev':d},ip);return 200,{'dev':d},None
            if act=='unban':self.accounts.unban(name);self.audit(who,'player.unban',name,{'reason':str(body.get('reason',''))[:300]} if body.get('reason') else None,ip);return 200,{'ok':True},None
            if act=='role':
                self.step_up(who,body.get('code'));before=self.accounts.role(self.accounts._admin_user(name))
                r=self.accounts.set_role(name,body.get('role'));self.audit(who,'player.role',name,{'from':before,'role':r},ip);return 200,{'role':r},None
            if act=='rename':
                old=self.accounts._admin_user(name)['username'];u=self.accounts.admin_rename(name,str(body.get('name','')).strip())
                self.audit(who,'player.rename',u['username'],{'from':old,'to':u['username']},ip);return 200,{'username':u['username']},None
            if act=='note':notes=self.accounts.add_note(name,body.get('text'),who);self.audit(who,'player.note',name,{'text':notes[0]['text']},ip);return 200,{'notes':notes},None
            if act=='signout':n=self.accounts.revoke_sessions(name);self.audit(who,'player.signout',name,{'sessions':n},ip);return 200,{'sessions':n},None
            if act=='password':
                self.step_up(who,body.get('code'));pw=self.accounts.temporary_password(name);self.audit(who,'player.password',name,ip=ip)
                return 200,{'password':pw},None
            if act=='delete':
                self.step_up(who,body.get('code'));u=self.accounts._admin_user(name)
                if str(body.get('confirm',''))!=u['username']:raise AdminError(400,'Type the player name exactly to confirm')
                if getattr(self,'dm',None) and u.get('id'):self.dm.forget_user(u['id'])
                gone=self.accounts.delete_user(name);self.audit(who,'player.delete',gone,{'id':u.get('id')},ip);return 200,{'deleted':gone},None
        m=re.fullmatch(r'/api/admin/server/([a-z0-9]+)/command',path)
        if m:return 200,self.server_command(m.group(1),body,who,ip),None
        m=re.fullmatch(r'/api/admin/server/([a-z0-9]+)/adminpassword',path)
        if m:
            self.step_up(who,body.get('code'));pw=self.server_admin_password(m.group(1));self.audit(who,'server.adminpassword',m.group(1),ip=ip);return 200,{'password':pw},None
        if path=='/api/admin/registry':
            # Register a third-party server as Authorized: a new server key is shown once (only its hash is kept).
            nm=str(body.get('name','')).strip()[:60];op=str(body.get('operator','')).strip()[:60]
            if len(nm)<3:raise AdminError(400,'Give the server name')
            self.step_up(who,body.get('code'));key=secrets.token_urlsafe(24);self.classes.add(key,nm,op)
            self.audit(who,'server.authorize',nm,{'operator':op},ip);return 200,{'key':key},None
        m=re.fullmatch(r'/api/admin/server/([a-z0-9]+)/(start|stop|restart|remove)',path)
        if m:
            r=self._control(m.group(2),m.group(1),who);self.audit(who,'server.'+m.group(2),m.group(1),ip=ip);return 200,r,None
        if path=='/api/admin/servers':
            sid=str(body.get('id','')).lower();mp=str(body.get('map',''));nm=str(body.get('name',''))[:60]
            if not MAP_NAME.match(mp):raise AdminError(400,'Map: package name such as Urban_Assault')
            if not nm.strip() or any(c in nm for c in '\n\r="$`\\'):raise AdminError(400,'Name: one line, no quotes')
            r=self._control('create',sid,who,map=mp,name=nm);self.audit(who,'server.create',sid,{'map':mp,'name':nm},ip);return 200,r,None
        # PAC: a detection's status, permanent ban for cheating (account + machine + red chat line), signatures, hardware bans.
        # update announcement (maintenance.py)
        if path in ('/api/admin/maintenance','/api/admin/maintenance/cancel') and getattr(self,'maint',None):
            from maintenance import MaintenanceError
            try:
                if path.endswith('/cancel'):r=self.maint.cancel(who);self.audit(who,'maintenance.cancel','servers',None,ip);return 200,r,None
                r=self.maint.start(body.get('minutes',5),body.get('note',''),body.get('restart',True) is not False,who)
                self.audit(who,'maintenance.start','servers',{'minutes':body.get('minutes'),'restart':body.get('restart',True),'note':body.get('note')},ip);return 200,r,None
            except MaintenanceError as e:raise AdminError(e.status,str(e))
        if path.startswith('/api/admin/pac/') and getattr(self,'pac',None):
            from pac import PacError
            act=path[len('/api/admin/pac/'):]
            try:
                if act=='detection':
                    d=self.pac.set_status(str(body.get('id','')),str(body.get('status','')),body.get('note',''),who);self.audit(who,'pac.detection.'+d['status'],d['player'],{'id':d['id'],'note':d.get('note')},ip);return 200,d,None
                if act=='ban':
                    self.step_up(who,body.get('code'));name=str(body.get('player',''));cheat=str(body.get('cheat',''))
                    b=self.pac.manual_ban(name,cheat,who);self.audit(who,'pac.ban',name,{'cheat':cheat},ip);return 200,{'ban':b},None
                if act=='signature':
                    s=self.pac.add_signature(body.get('kind'),body.get('value'),body.get('name'),who);self.audit(who,'pac.signature.add',s['name'],{'kind':s['kind'],'value':s['value']},ip);return 200,s,None
                if act=='signature/delete':
                    self.pac.remove_signature(str(body.get('id','')));self.audit(who,'pac.signature.delete',str(body.get('id','')),ip=ip);return 200,{'ok':True},None
                if act=='pacban':
                    self.step_up(who,body.get('code'));name=str(body.get('player',''))
                    r=self.pac.pac_ban(name,str(body.get('kind','')),str(body.get('reason','')),body.get('days'),who,net=body.get('net',True) is not False)
                    self.audit(who,'pac.'+str(body.get('kind')),name,{'reason':body.get('reason'),'days':body.get('days'),'netBans':r['netBans']},ip);return 200,r,None
                if act=='unban':
                    name=str(body.get('player',''));r=self.pac.pac_unban(name,who);self.audit(who,'pac.unban',name,r,ip);return 200,r,None
                if act=='netban/delete':
                    self.pac.lift_netban(str(body.get('id','')));self.audit(who,'pac.netban.lift',str(body.get('id','')),ip=ip);return 200,{'ok':True},None
                if act=='hwban/delete':
                    self.pac.lift_hwban(str(body.get('id','')));self.audit(who,'pac.hwban.lift',str(body.get('id','')),ip=ip);return 200,{'ok':True},None
            except PacError as e:raise AdminError(e.status,str(e))
            raise AdminError(404,'Unknown PAC action')
        m=re.fullmatch(r'/api/admin/report/(\d+)',path)
        if m:
            r=self.reports.resolve(m.group(1),body.get('status','resolved'),body.get('note',''),who);self.audit(who,'report.'+r['status'],str(r['id']),{'note':r.get('note'),'target':r.get('target')},ip);return 200,r,None
        m=re.fullmatch(r'/api/admin/idea/(\d+)(/delete)?',path)
        if m and getattr(self,'ideas',None):
            if m.group(2):
                s=self.ideas.get(m.group(1));r=self.ideas.delete(m.group(1));self.audit(who,'idea.delete',m.group(1),{'title':(s or {}).get('title')},ip);return 200,r,None
            v,ch=self.ideas.update(m.group(1),'admin:'+who,status=body.get('status'),answer=body.get('answer'),hidden=body.get('hidden'))
            if ch:self.audit(who,'idea.update',m.group(1),ch,ip)
            return 200,v,None
        m=re.fullmatch(r'/api/admin/honor-claim/(\d+)',path)
        if m and getattr(self,'claims',None):
            # action link (aatName may correct the nick) / reject (note to the player); audited
            v=self.claims.decide(m.group(1),who,str(body.get('action') or ''),body.get('aatName'),body.get('note'))
            self.audit(who,'honorclaim.'+str(body.get('action')),m.group(1),{'player':v['username'],'aatName':v['aatName'],'status':v['status']},ip)
            if getattr(self,'discord',None):
                try:self.discord.honor_claim_decided(v)
                except Exception as e:print('discord honor claim answer:',repr(e),flush=True)
            return 200,v,None
        m=re.fullmatch(r'/api/admin/bug/(\d+)',path)
        if m and getattr(self,'bugs',None):
            # One call: status (duplicate needs duplicateOf), assignee (a staff player's name or '' to clear), comment
            # (internal unless public). Each part is audited.
            bid=m.group(1)
            if not self.bugs.get(bid):raise AdminError(404,'No such bug report')
            if 'status' in body or 'assignee' in body:
                v,ch=self.bugs.update(bid,'admin:'+who,status=body.get('status'),assignee=body['assignee'] if 'assignee' in body else Ellipsis,
                    duplicate_of=body.get('duplicateOf'),staff_names={n.lower() for n in self._bug_staff()})
                if ch:self.audit(who,'bug.update',bid,ch,ip)
            if str(body.get('comment') or '').strip():
                c=self.bugs.comment(bid,'admin:'+who,body.get('comment'),public=bool(body.get('public')))
                self.audit(who,'bug.comment',bid,{'public':c['public'],'text':c['text'][:300]},ip)
            return 200,self.bugs.view(self.bugs.get(bid),staff=True,email=True),None
        m=re.fullmatch(r'/api/admin/clan/([^/]+)/(rename|disband)',path)
        if m and getattr(self,'clans',None):
            tag,act=m.group(1),m.group(2)
            if act=='rename':
                r=self.clans.staff_rename(tag,str(body.get('name') or '').strip() or None,str(body.get('tag') or '').strip() or None)
                self.audit(who,'clan.rename',r['tag'],{'from':r['before'],'to':{'tag':r['tag'],'name':r['name']}},ip);return 200,r,None
            c=self.clans.get(tag)
            if not c:raise AdminError(404,'No clan with this tag')
            self.step_up(who,body.get('code'))
            if str(body.get('confirm','')).upper()!=c['tag'].upper():raise AdminError(400,'Type the clan tag exactly to confirm')
            r=self.clans.staff_disband(tag);self.audit(who,'clan.disband',r['tag'],{'name':r['name']},ip);return 200,r,None
        m=re.fullmatch(r'/api/admin/match/(\d+)/(cancel|void)',path)
        if m and getattr(self,'mm',None):
            # cancel: a match in veto / starting / live ends without Elo; void: a finished match's Elo is taken back.
            reason=' '.join(str(body.get('reason') or '').split())[:200]
            if len(reason)<3:raise AdminError(400,'Give a reason')
            if m.group(2)=='void':self.step_up(who,body.get('code'))
            try:r=(self.mm.admin_cancel if m.group(2)=='cancel' else self.mm.admin_void)(m.group(1),'admin:'+who,reason)
            except Exception as e:
                if isinstance(getattr(e,'status',None),int):raise AdminError(e.status,str(e))
                raise
            self.audit(who,'match.'+m.group(2),m.group(1),{'reason':reason,'mode':r['mode']},ip);return 200,r,None
        if path=='/api/admin/season' and getattr(self,'mm',None):
            self.step_up(who,body.get('code'));r=self.mm.new_season(str(body.get('name') or '').strip() or None,soft=body.get('soft',True) is not False)
            self.audit(who,'season.new',r['current']['name'],{'soft':body.get('soft',True) is not False},ip);return 200,r,None
        if path=='/api/admin/chat/delete':
            mid=int(body.get('id'));msg=next((x for x in self.chat.messages if x['id']==mid),None)
            ok=self.chat.delete(mid);self.audit(who,'chat.delete',str(mid),{'name':msg.get('name'),'text':msg.get('text')} if msg else None,ip);return 200,{'deleted':ok},None
        if path=='/api/admin/chat/hide':
            mid=int(body.get('id'));hidden=bool(body.get('hidden',True));msg=self.chat.hide(mid,who,hidden)
            self.audit(who,'chat.hide' if hidden else 'chat.unhide',str(mid),{'name':msg.get('name'),'text':msg.get('text')},ip);return 200,{'ok':True},None
        if path=='/api/admin/chat/announce':
            msg=self.chat.announce(body.get('text'));self.audit(who,'chat.announce','',{'text':msg['text']},ip)
            if getattr(self,'discord',None):self.discord.announce(msg['text'],by=who)
            return 200,msg,None
        if path=='/api/admin/donation':
            msg=self.chat.donation(body.get('name',''),body.get('amount'),body.get('message',''),anonymous=bool(body.get('anonymous')))
            self.audit(who,'donation.record',body.get('name',''),{'amount':body.get('amount')},ip);return 200,msg,None
        if path=='/api/admin/security/revoke':
            sid=str(body.get('id',''));gone=[t for t,x in list(self.sessions.items()) if self._sid(t)==sid or (sid=='others' and t!=self._k(token))]
            with self.lock:
                for t in gone:self.sessions.pop(t,None)
            self._save_sessions()
            self.audit(who,'security.revoke',sid,{'sessions':len(gone)},ip);return 200,{'revoked':len(gone)},None
        raise AdminError(404,'Unknown admin address')
