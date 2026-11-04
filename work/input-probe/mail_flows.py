"""What the platform mails, and when (docs/MAIL.md): account events (accounts.py Accounts.on), the tracker (honor and
rank going up), a sweep for expired bans, and the request details security mails show (IP, device).

serve-isolated.py calls Flows.request(ip, user_agent) at the start of every request, so events raised while a request
is handled know where it came from."""
import threading,time,urllib.parse
import aac_stats
from mail import when,device

SCOPE='All official and community servers'
CTX=threading.local()

class Flows:
    def __init__(self,mail,accounts,stats=None):
        self.mail=mail;self.accounts=accounts;self.stats=stats;accounts.on=self.on
        self.sweeper=None
    def request(self,ip,ua):CTX.ip=ip or '';CTX.ua=ua or ''
    def _where(self):return {'ip_address':getattr(CTX,'ip','') or 'unknown','device':device(getattr(CTX,'ua','')) if getattr(CTX,'ua','') else 'unknown device','timestamp':when(time.time())}
    def _play(self,path=''):return self.mail.url(path)
    def profile_url(self,name):return self._play('/#/tracker/'+urllib.parse.quote(name,safe=''))
    def _progress(self,user):
        """Honor level and rank of a player from the tracked totals (the numbers his personnel jacket shows)."""
        rec=(self.stats.data.get('players',{}).get(user['id']) if self.stats else None) or {}
        t=rec.get('totals') or {};hp=aac_stats.honor_points(t.get('score',0),t.get('leader',0),t.get('roe',0));h=aac_stats.honor(hp)
        return h['level'],aac_stats.rank(h['level'],h['percent'])
    # ---------- account events ----------
    def on(self,name,user,info):
        m=self.mail;A=self.accounts
        if name=='account.registered':
            if m.cfg.get('review'):A.set_review(user['username'],'pending',by='system',quiet=True)
            if user.get('email'):m.event('account.registered',user,{'username':user['username'],'email':user['email'],'verify_url':self._play('/api/mail/verify?t='+A.verify_link(user))})
        elif name=='account.created':
            if m.cfg.get('review'):A.set_review(user['username'],'pending',by='system')
        elif name=='email.verified':
            if (user.get('review') or {}).get('status')=='pending':m.event('email.verified',user,{'email':user['email'],'login_url':self._play('/')})
        elif name=='review.pending':
            if user.get('emailVerified') or not info.get('quiet'):m.event('review.pending',user,{'username':user['username']})
        elif name=='review.approved':m.event('review.approved',user,{'username':user['username'],'login_url':self._play('/')})
        elif name=='review.rejected':m.event('review.rejected',user,{'username':user['username'],'reason':info.get('reason') or 'Not given'})
        elif name=='password.changed':
            m.event('password.changed',user,{'username':user['username'],'secure_url':self._play('/api/mail/lock?t='+A.lock_link(user)),**self._where()})
        elif name=='name.changed':
            m.event('name.changed',user,{'old_username':info['old'],'new_username':info['new'],'secure_url':self._play('/api/mail/lock?t='+A.lock_link(user)),**self._where()})
        elif name=='ban':
            b=info;common={'username':user['username'],'reason':b.get('reason') or 'Not given','admin_name':self._by(b.get('by')),'issued_at':when(b.get('at') or time.time())}
            if b.get('until'):m.event('ban.temp',user,{**common,'ban_until':when(b['until']),'scope':SCOPE})
            else:m.event('ban.perm',user,common)
        elif name=='unban':self._lifted(user,info)
        elif name=='profile.comment':
            actor=info['actor'];lv,rk=self._progress(actor)
            m.event('profile.comment',user,{'actor_name':actor['username'],'actor_initial':actor['username'][:1].upper(),'actor_rank':rk['name'],'comment_text':info.get('text',''),
                'timestamp':when(info.get('at') or time.time()),'profile_url':self.profile_url(user['username']),'settings_url':self._play('/#/settings')})
        elif name=='friend.added':
            actor=info['actor'];lv,rk=self._progress(actor)
            m.event('friend.added',user,{'actor_name':actor['username'],'actor_initial':actor['username'][:1].upper(),'actor_rank':rk['name'],'actor_honor':lv,
                'request_url':self.profile_url(actor['username']),'settings_url':self._play('/#/settings')})
    @staticmethod
    def _by(by):
        by=str(by or '')
        if by=='PAC':return 'PAC Anticheat'
        return 'AAO285 Command' if by.startswith('admin:') or not by else by
    def _lifted(self,user,ban):
        self.mail.event('ban.lifted',user,{'username':user['username'],'login_url':self._play('/'),'issued_at':when(ban.get('at') or time.time())})
    # ---------- expired temporary bans: "ban lifted" once ----------
    def sweep(self,now=None):
        now=now or time.time();n=0
        for u in list(self.accounts.data['users'].values()):
            b=u.get('ban')
            if b and b.get('until') and b['until']<=now and not b.get('liftMailed'):
                with self.accounts.lock:b['liftMailed']=int(now);self.accounts._save()
                self._lifted(u,b);n+=1
        return n
    def start(self,every=300):
        def run():
            while True:
                time.sleep(every)
                try:self.sweep()
                except Exception as e:print('mail sweep failed',repr(e),flush=True)
        self.sweeper=threading.Thread(target=run,daemon=True,name='mail-sweep');self.sweeper.start()
    # ---------- tracker: honor and rank going up ----------
    def progress(self,pids):
        """After Tracker.ingest wrote these account ids: mail rank-up (or honor-up without a new rank) once per level."""
        for pid in pids:
            user=self.accounts.by_id(pid);rec=self.stats.data.get('players',{}).get(pid) if self.stats else None
            if not user or not rec:continue
            lv,rk=self._progress(user);seen=rec.get('mailed') or {}
            if 'honor' not in seen:rec['mailed']={'honor':lv,'rank':rk['index']};continue  # first time: remember, no mail
            if lv<=seen['honor']:continue
            old_rank=aac_stats.RANKS[seen.get('rank',0)][0];rec['mailed']={'honor':lv,'rank':rk['index']}
            common={'honor':lv,'next_rank':rk['nextName'] or 'Top rank reached','next_honor':rk['next'] or aac_stats.MAX_HONOR,'timestamp':when(time.time()),
                    'profile_url':self.profile_url(user['username']),'settings_url':self._play('/#/settings')}
            if rk['index']>seen.get('rank',0):self.mail.event('rank.up',user,{**common,'old_rank':old_rank,'new_rank':rk['name']})
            else:self.mail.event('honor.up',user,{**common,'old_honor':seen['honor'],'rank':rk['name']})
