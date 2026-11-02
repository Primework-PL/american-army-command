"""Super-admin console backend for admin.aao285.gg (docs/ADMIN-PLAN.md, section 4).

Separate from player accounts: super-admins live in outputs/aa-admins.json (created on the server with admin-create.py,
password typed hidden, 2FA secret shown once as a QR code). Sign-in needs the password and a current 6-digit code from
an authenticator app (TOTP, RFC 6238). Sessions are in memory (8 h, 60 min idle), the cookie is only for the admin
host, and every action is appended to outputs/aa-audit.jsonl.

Game servers are controlled through a root helper: the console drops a small JSON request into AAC_CONTROL_DIR and
aac-control (a systemd path unit) runs only whitelisted systemctl commands for aac-game@<id> units. The web process
itself has no extra rights."""
import base64,hashlib,hmac,json,os,re,secrets,shutil,struct,subprocess,threading,time
from pathlib import Path

SESSION_SECONDS=8*3600;IDLE_SECONDS=3600;LOCK_FAILS=5;LOCK_SECONDS=900
SERVER_ID=re.compile(r'^[a-z0-9]{2,12}$');MAP_NAME=re.compile(r'^[A-Za-z0-9_]{2,40}$')

class AdminError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status

def totp(secret,at=None,step=30,digits=6):
    key=base64.b32decode(secret.upper()+'='*(-len(secret)%8));counter=int((at or time.time())//step)
    h=hmac.new(key,struct.pack('>Q',counter),hashlib.sha1).digest();o=h[-1]&15
    return str((struct.unpack('>I',h[o:o+4])[0]&0x7fffffff)%10**digits).zfill(digits)
def totp_ok(secret,code,at=None):
    code=re.sub(r'\D','',str(code or ''));at=at or time.time()
    return len(code)==6 and any(hmac.compare_digest(totp(secret,at+d*30),code) for d in (-1,0,1))
def hash_password(password,salt):return hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),600000).hex()

class AdminConsole:
    def __init__(self,data_dir,accounts,chat,reports,stats,relay,tracker=None):
        self.dir=Path(data_dir);self.accounts=accounts;self.chat=chat;self.reports=reports;self.stats=stats;self.relay=relay;self.tracker=tracker
        self.store=self.dir/'aa-admins.json';self.audit_path=self.dir/'aa-audit.jsonl'
        self.sessions={};self.fails={};self.lock=threading.Lock()
        self.control=Path(os.environ.get('AAC_CONTROL_DIR','/opt/aac/control'));self.servers_dir=Path(os.environ.get('AAC_SERVERS_DIR','/opt/aac/servers'))

    # Admin identities
    def _admins(self):return json.loads(self.store.read_text()).get('admins',{}) if self.store.exists() else {}
    def create_admin(self,name,password,secret=None):
        if not re.match(r'^[A-Za-z0-9_.-]{3,24}$',name):raise AdminError(400,'Name: 3-24 letters, digits, _ . -')
        if len(password)<12:raise AdminError(400,'Password: at least 12 characters')
        data={'admins':self._admins()};salt=secrets.token_hex(16);secret=secret or base64.b32encode(secrets.token_bytes(20)).decode().rstrip('=')
        data['admins'][name.lower()]={'name':name,'salt':salt,'hash':hash_password(password,salt),'totp':secret,'created':int(time.time())}
        tmp=self.store.with_suffix('.tmp');tmp.write_text(json.dumps(data,indent=1));os.chmod(tmp,0o600);os.replace(tmp,self.store)
        return secret

    def audit(self,who,action,target='',detail=None,ip=''):
        line=json.dumps({'at':int(time.time()),'who':who,'action':action,'target':target,'detail':detail,'ip':ip},ensure_ascii=False)
        with self.lock,open(self.audit_path,'a') as f:f.write(line+'\n')

    def login(self,name,password,code,ip=''):
        key=str(name or '').lower();now=time.time()
        with self.lock:
            f=[t for t in self.fails.get(key,[])+self.fails.get(ip,[]) if now-t<LOCK_SECONDS]
            if len(f)>=LOCK_FAILS:raise AdminError(429,'Too many failed attempts, try again in 15 minutes')
        a=self._admins().get(key)
        ok=bool(a) and hmac.compare_digest(a['hash'],hash_password(str(password or ''),a['salt'])) and totp_ok(a['totp'],code,now)
        if not ok:
            with self.lock:
                for k in (key,ip):self.fails.setdefault(k,[]).append(now)
            self.audit(key or '?','login.failed',ip=ip);raise AdminError(401,'Wrong name, password or code')
        token=secrets.token_urlsafe(32)
        with self.lock:self.sessions[token]={'name':a['name'],'start':now,'last':now};self.fails.pop(key,None)
        self.audit(a['name'],'login',ip=ip);return token,a['name']
    def session(self,token):
        s=self.sessions.get(token or '');now=time.time()
        if not s or now-s['start']>SESSION_SECONDS or now-s['last']>IDLE_SECONDS:
            self.sessions.pop(token or '',None);raise AdminError(401,'Not signed in')
        s['last']=now;return s['name']
    def logout(self,token):self.sessions.pop(token or '',None)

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
            out.append({'id':sid,'unit':unit,'name':conf.get('AAC_NAME',''),'map':conf.get('AAC_MAP',''),'state':state,'since':since,
                        'listed':bool(r),'players':r.get('players',0),'maxPlayers':r.get('maxPlayers'),'address':r.get('address')})
        return out
    def logs(self,unit,lines=200):
        if not re.match(r'^aac-(launcher|game@[a-z0-9]{2,12})$',unit):raise AdminError(400,'Unknown service')
        return self._run(['journalctl','-u',unit,'-n',str(min(1000,int(lines))),'--no-pager','-o','short-iso'],timeout=10).splitlines()
    def _control(self,action,sid,who,**extra):
        if action not in ('start','stop','restart','create','remove'):raise AdminError(400,'Bad action')
        if not SERVER_ID.match(sid):raise AdminError(400,'Server id: 2-12 lowercase letters or digits')
        self.control.mkdir(parents=True,exist_ok=True)
        req=self.control/f'{int(time.time()*1000)}-{secrets.token_hex(4)}.json'
        req.write_text(json.dumps({'action':action,'id':sid,'by':who,**extra}))
        return {'queued':action,'id':sid}

    def dashboard(self):
        users=list(self.accounts.data['users'].values());reports=self.reports.items
        tracked=self.stats.data.get('players',{});last=max([p.get('lastTracked',{}).get('at',0) for p in tracked.values()] or [0])
        return {'accounts':len(users),'online':self.accounts.online(),'onlineGame':self.accounts.online('game'),
                'vip':sum(1 for u in users if self.accounts.is_vip(u)),'banned':sum(1 for u in users if self.accounts.active_ban(u)),
                'staff':sum(1 for u in users if self.accounts.role(u)!='player'),'newToday':sum(1 for u in users if (u.get('created') or 0)>time.time()-86400),
                'reportsOpen':sum(1 for r in reports if r.get('status')=='open'),'servers':self.servers(),'system':self.system(),
                'tracker':{'players':len(tracked),'lastAt':last or None,'minPlayers':getattr(self.tracker,'min_players',None)}}

    # Request routing: (status, body)
    def handle(self,method,path,query,body,token,ip):
        if method=='POST' and path=='/api/admin/login':
            t,name=self.login(body.get('name'),body.get('password'),body.get('code'),ip);return 200,{'ok':True,'name':name},t
        who=self.session(token)
        if method=='POST' and path=='/api/admin/logout':self.logout(token);self.audit(who,'logout',ip=ip);return 200,{'ok':True},''
        if method=='GET':
            if path=='/api/admin/me':return 200,{'name':who},None
            if path=='/api/admin/dashboard':return 200,self.dashboard(),None
            if path=='/api/admin/players':return 200,self.accounts.search(query.get('q',''),query.get('page',1)),None
            m=re.fullmatch(r'/api/admin/player/([^/]+)',path)
            if m:
                u=self.accounts.data['users'].get(m.group(1).lower())
                if not u:raise AdminError(404,'No such player')
                row=self.accounts.admin_row(u);row['banHistory']=u.get('banHistory',[]);row['nameHistory']=u.get('nameHistory',[])
                row['stats']=self.stats.player(u['username'])['stats'] if hasattr(self.stats,'player') else None
                row['reportsAgainst']=[r for r in self.reports.items if r.get('target','').lower()==u['username'].lower()][-20:]
                return 200,row,None
            if path=='/api/admin/servers':return 200,{'servers':self.servers()},None
            m=re.fullmatch(r'/api/admin/logs/([a-z0-9@-]+)',path)
            if m:return 200,{'lines':self.logs(m.group(1),query.get('lines',200))},None
            if path=='/api/admin/reports':
                st=query.get('status','open');rows=[r for r in self.reports.items if st=='all' or r.get('status','open')==st]
                return 200,{'rows':sorted(rows,key=lambda r:-r['at'])[:200]},None
            if path=='/api/admin/chat':return 200,{'messages':self.chat.since(0,200)},None
            if path=='/api/admin/tracker':
                rows=[]
                for pid,rec in self.stats.data.get('players',{}).items():
                    u=next((x for x in self.accounts.data['users'].values() if x.get('id')==pid),None)
                    t=rec.get('totals',{});rows.append({'name':u['username'] if u else pid,'score':t.get('score',0),'kills':t.get('kills',0),'deaths':t.get('deaths',0),
                        'rounds':t.get('rounds',0),'seconds':t.get('seconds',0),'last':rec.get('lastTracked')})
                rows.sort(key=lambda r:-(r['last'] or {}).get('at',0))
                return 200,{'minPlayers':getattr(self.tracker,'min_players',None),'rows':rows[:200]},None
            if path=='/api/admin/audit':
                lines=self.audit_path.read_text().splitlines()[-300:] if self.audit_path.exists() else []
                return 200,{'rows':[json.loads(l) for l in reversed(lines)]},None
            raise AdminError(404,'Unknown admin address')
        if method!='POST':raise AdminError(405,'Method not allowed')
        m=re.fullmatch(r'/api/admin/player/([^/]+)/(vip|ban|unban|role)',path)
        if m:
            name,act=m.group(1),m.group(2)
            if act=='vip':
                days=float(body.get('days',0));until=self.accounts.set_vip(name,days);self.audit(who,'player.vip',name,{'days':days},ip);return 200,{'vipUntil':until},None
            if act=='ban':
                hours=body.get('hours');until=time.time()+float(hours)*3600 if hours else None
                b=self.accounts.ban(name,until,body.get('reason',''),who);self.audit(who,'player.ban',name,{'hours':hours,'reason':body.get('reason','')},ip);return 200,{'ban':b},None
            if act=='unban':self.accounts.unban(name);self.audit(who,'player.unban',name,ip=ip);return 200,{'ok':True},None
            if act=='role':r=self.accounts.set_role(name,body.get('role'));self.audit(who,'player.role',name,{'role':r},ip);return 200,{'role':r},None
        m=re.fullmatch(r'/api/admin/server/([a-z0-9]+)/(start|stop|restart|remove)',path)
        if m:
            r=self._control(m.group(2),m.group(1),who);self.audit(who,'server.'+m.group(2),m.group(1),ip=ip);return 200,r,None
        if path=='/api/admin/servers':
            sid=str(body.get('id','')).lower();mp=str(body.get('map',''));nm=str(body.get('name',''))[:60]
            if not MAP_NAME.match(mp):raise AdminError(400,'Map: package name such as Urban_Assault')
            if not nm.strip() or any(c in nm for c in '\n\r="$`\\'):raise AdminError(400,'Name: one line, no quotes')
            r=self._control('create',sid,who,map=mp,name=nm);self.audit(who,'server.create',sid,{'map':mp,'name':nm},ip);return 200,r,None
        m=re.fullmatch(r'/api/admin/report/(\d+)',path)
        if m:
            r=self.reports.resolve(m.group(1),body.get('status','resolved'),body.get('note',''),who);self.audit(who,'report.'+r['status'],str(r['id']),{'note':r.get('note')},ip);return 200,r,None
        if path=='/api/admin/chat/delete':
            ok=self.chat.delete(body.get('id'));self.audit(who,'chat.delete',str(body.get('id')),ip=ip);return 200,{'deleted':ok},None
        if path=='/api/admin/chat/announce':
            msg=self.chat.announce(body.get('text'));self.audit(who,'chat.announce','',{'text':msg['text']},ip);return 200,msg,None
        if path=='/api/admin/donation':
            msg=self.chat.donation(body.get('name',''),body.get('amount'),body.get('message',''),anonymous=bool(body.get('anonymous')))
            self.audit(who,'donation.record',body.get('name',''),{'amount':body.get('amount')},ip);return 200,msg,None
        raise AdminError(404,'Unknown admin address')
