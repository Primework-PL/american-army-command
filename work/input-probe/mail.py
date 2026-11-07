"""Email for AAO285 (docs/MAIL.md): templates, automations, sending, the admin@ inbox.

- Sending: SMTP of the domain's mail host (dhosting: SPF of aao285.gg allows only their servers, so mail is never sent
  from the VDS itself). Sender account no-reply@aao285.gg, replies to admin@aao285.gg. A worker thread sends from a
  queue with retries (1, 5, 15 min); every attempt is in outputs/aa-mail-log.jsonl.
- Templates: built-in set in mail/templates/<key>.html (the owner's 17 designs; pictures from {{asset_url}}), an
  override per template (subject/HTML edited in the console) and custom templates (console builder or uploaded HTML).
  {{name}} is replaced with the HTML-escaped value; unknown names become empty.
- Automations: platform events (EVENTS) -> template, each on/off in the console. Optional mails (social, progress) go
  only to confirmed addresses and respect the player's settings (mailSocial, mailProgress) and one-click unsubscribe.
- Inbox: IMAP of admin@aao285.gg in the console (list, read, reply, write), replies sent with the same account.
Config: outputs/aa-mail.json; passwords: outputs/aa-mail-secrets.json (0600, never returned by the API)."""
import email,hashlib,hmac,html,imaplib,json,os,queue,re,secrets,smtplib,ssl,threading,time
from email.header import decode_header,make_header
from email.message import EmailMessage
from email.utils import formataddr,formatdate,make_msgid,parseaddr,parsedate_to_datetime
from pathlib import Path

HERE=Path(__file__).resolve().parent
TEMPLATES=HERE/'mail'/'templates'
KEY=re.compile(r'^[a-z0-9][a-z0-9-]{1,39}$')
VAR=re.compile(r'\{\{\s*([a-z0-9_]+)\s*\}\}')
EMAIL=re.compile(r'^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$')
RETRY=(60,300,900)
LOG_KEEP=5000
# Built-in templates: subject, category, sample values for the preview and what the platform fills in.
# category: account / security / discipline (always sent), social / progress (optional, confirmed address only).
CATALOG={
 'welcome':{'name':'Welcome + verify link','subject':'Welcome to AAO285, {{username}} — confirm your email','category':'account','sample':{'username':'Zibi','email':'zibi@example.com','verify_url':'https://play.aao285.gg/api/mail/verify?t=sample'}},
 'verify-code':{'name':'Verification code','subject':'Your AAO285 verification code: {{code}}','category':'account','sample':{'code':'482916'}},
 'google-confirm':{'name':'Google / Discord sign-in code','subject':'Confirm your {{provider}} sign-in: {{code}}','category':'security','sample':{'email':'zibi@example.com','code':'482916','provider':'Google'}},
 'email-confirmed':{'name':'Email confirmed (review on)','subject':'Email confirmed — enlistment under review','category':'account','sample':{'email':'zibi@example.com','login_url':'https://play.aao285.gg/'}},
 'pending-review':{'name':'Account under review','subject':'Your AAO285 account is under review','category':'account','sample':{'username':'Zibi'}},
 'account-approved':{'name':'Account approved','subject':'You are cleared to deploy — Hooah!','category':'account','sample':{'username':'Zibi','login_url':'https://play.aao285.gg/'}},
 'account-rejected':{'name':'Account rejected','subject':'Your AAO285 enlistment was not approved','category':'account','sample':{'username':'Zibi','reason':'Duplicate account'}},
 'reset-password':{'name':'Password reset link','subject':'Reset your AAO285 password','category':'security','sample':{'username':'Zibi','reset_url':'https://play.aao285.gg/#/reset/sample','ip_address':'83.0.0.1','device':'Chrome on Windows','timestamp':'4 Nov 2026, 03:40 UTC'}},
 'password-changed':{'name':'Password changed','subject':'Your AAO285 password was changed','category':'security','sample':{'username':'Zibi','timestamp':'4 Nov 2026, 03:40 UTC','secure_url':'https://play.aao285.gg/api/mail/lock?t=sample','ip_address':'83.0.0.1','device':'Chrome on Windows'}},
 'temp-ban':{'name':'Temporary ban','subject':'Temporary suspension — {{username}}','category':'discipline','sample':{'username':'Zibi','reason':'Team killing','admin_name':'Head Admin','issued_at':'4 Nov 2026, 03:40 UTC','ban_until':'11 Nov 2026, 03:40 UTC','scope':'All official and community servers'}},
 'perm-ban':{'name':'Permanent ban','subject':'Permanent ban — {{username}}','category':'discipline','sample':{'username':'Zibi','reason':'PAC PAC-S01: Cheat Engine','admin_name':'PAC','issued_at':'4 Nov 2026, 03:40 UTC'}},
 'ban-lifted':{'name':'Ban lifted','subject':'Suspension lifted — welcome back, Soldier','category':'discipline','sample':{'username':'Zibi','login_url':'https://play.aao285.gg/','issued_at':'4 Nov 2026, 03:40 UTC'}},
 'nickname-changed':{'name':'Player name changed','subject':'Your call sign has been changed','category':'security','sample':{'old_username':'Zibi','new_username':'Zibi_PL','timestamp':'4 Nov 2026, 03:40 UTC','ip_address':'83.0.0.1','device':'Chrome on Windows','secure_url':'https://play.aao285.gg/api/mail/lock?t=sample'}},
 'friend-request':{'name':'New friend','subject':'{{actor_name}} wants to team up','category':'social','sample':{'actor_name':'Sarge^','actor_initial':'S','actor_rank':'Sergeant','actor_honor':'52','request_url':'https://play.aao285.gg/#/tracker/Sarge%5E','settings_url':'https://play.aao285.gg/#/account'}},
 'profile-comment':{'name':'Profile comment','subject':'{{actor_name}} commented on your profile','category':'social','sample':{'actor_name':'Sarge^','actor_initial':'S','actor_rank':'Sergeant','comment_text':'Good game!','timestamp':'4 Nov 2026, 03:40 UTC','profile_url':'https://play.aao285.gg/#/tracker/Zibi','settings_url':'https://play.aao285.gg/#/account'}},
 'rank-up':{'name':'Promotion (rank up)','subject':'You’ve been promoted to {{new_rank}}','category':'progress','sample':{'old_rank':'Private','new_rank':'Private First Class','honor':'30','next_rank':'Corporal','next_honor':'40','timestamp':'4 Nov 2026, 03:40 UTC','profile_url':'https://play.aao285.gg/#/tracker/Zibi','settings_url':'https://play.aao285.gg/#/account'}},
 'announcement':{'name':'Announcement (campaign)','subject':'{{title}}','category':'news','sample':{'eyebrow':'ANNOUNCEMENT','title':'New server in the USA','intro':'A short first line.','body_html':'<p>What is new, in a few paragraphs.</p>','cta_text':'Play now','cta_url':'https://play.aao285.gg','preheader':'New server in the USA'}},
 'policy-update':{'name':'Policy / rules update (campaign)','subject':'{{title}}','category':'account','sample':{'eyebrow':'POLICY UPDATE','title':'We updated our Terms of Service','intro':'Being transparent: here is what changed and when it applies.','body_html':'<ul><li>What changed.</li></ul>','effective':'1 December 2026','cta_text':'Read the new terms','cta_url':'https://aao285.gg/terms/','preheader':'What changed in our terms'}},
 'honor-up':{'name':'Honor level up','subject':'Your honor is now {{honor}}','category':'progress','sample':{'old_honor':'24','honor':'25','rank':'Private','next_rank':'Private First Class','next_honor':'30','timestamp':'4 Nov 2026, 03:40 UTC','profile_url':'https://play.aao285.gg/#/tracker/Zibi','settings_url':'https://play.aao285.gg/#/account'}},
}
# Platform events the automations listen to (event -> default template, what fires it).
EVENTS={
 'account.registered':{'template':'welcome','label':'Account created with an email (confirm link)'},
 'email.code':{'template':'verify-code','label':'Player adds or changes the email in Settings (6-digit code)'},
 'email.verified':{'template':'email-confirmed','label':'Email confirmed while account review is on'},
 'oauth.link':{'template':'google-confirm','label':'Google/Discord sign-in matches an existing account (link code)'},
 'review.pending':{'template':'pending-review','label':'New account waits for review (review on)'},
 'review.approved':{'template':'account-approved','label':'Staff approved an account'},
 'review.rejected':{'template':'account-rejected','label':'Staff rejected an account'},
 'password.reset':{'template':'reset-password','label':'Forgot password (reset link, 60 min, one use)'},
 'password.changed':{'template':'password-changed','label':'Password changed or reset'},
 'ban.temp':{'template':'temp-ban','label':'Temporary ban (admin, staff)'},
 'ban.perm':{'template':'perm-ban','label':'Permanent ban (admin, staff, PAC)'},
 'ban.lifted':{'template':'ban-lifted','label':'Ban lifted by staff or expired'},
 'name.changed':{'template':'nickname-changed','label':'Player name changed (player or admin)'},
 'friend.added':{'template':'friend-request','label':'Someone added the player as a friend'},
 'profile.comment':{'template':'profile-comment','label':'Someone commented on the player\'s personnel jacket'},
 'rank.up':{'template':'rank-up','label':'Rank goes up (tracker)'},
 'honor.up':{'template':'honor-up','label':'Honor level goes up without a new rank (tracker)'},
}
# Not wired yet: the template exists, the platform feature behind it does not.
WAITING={}
OPTIONAL={'social':'mailSocial','progress':'mailProgress','news':'mailNews'}  # news: announcements, opt-out (mailNews False) + List-Unsubscribe
# Per recipient and template: at most this many in an hour (codes and resets can be asked for again and again).
HOURLY={'verify-code':5,'reset-password':3,'google-confirm':5,'welcome':3,'friend-request':3}
DEFAULT_CONFIG={'enabled':False,
 'sender':{'name':'AAO285','address':'no-reply@aao285.gg','host':'smtp.dpoczta.pl','port':465,'security':'ssl','user':'no-reply@aao285.gg'},
 'inbox':{'name':'AAO285 Command','address':'admin@aao285.gg','imapHost':'imap.dpoczta.pl','imapPort':993,'smtpHost':'smtp.dpoczta.pl','smtpPort':465,'user':'admin@aao285.gg'},
 'replyTo':'admin@aao285.gg','assetUrl':'https://aao285.gg/assets/mail','playUrl':'https://play.aao285.gg',
 'review':True,'automations':{},'overrides':{},'custom':{},'hourlyLimit':300,'campaigns':[]}

class MailError(Exception):
    def __init__(self,status,message):super().__init__(message);self.status=status

def esc(v):return html.escape('' if v is None else str(v),quote=True)
def when(ts):return time.strftime('%-d %b %Y, %H:%M UTC',time.gmtime(int(ts))) if os.name!='nt' else time.strftime('%d %b %Y, %H:%M UTC',time.gmtime(int(ts)))
def device(ua):
    """'Chrome on Windows' from a User-Agent (what the security mails show)."""
    ua=str(ua or '');b=next((n for k,n in (('Edg/','Edge'),('OPR/','Opera'),('Firefox/','Firefox'),('AAO285','AAO285 app'),('Chrome/','Chrome'),('Safari/','Safari')) if k in ua),'Browser')
    o=next((n for k,n in (('Windows','Windows'),('Android','Android'),('iPhone','iPhone'),('iPad','iPad'),('Mac OS X','macOS'),('Linux','Linux'),('CrOS','ChromeOS')) if k in ua),'')
    if 'Electron' in ua or 'aao285-desktop' in ua:b='AAO285 app'
    return b+(' on '+o if o else '')
def text_of(markup):
    """Plain-text part from the HTML: links as 'label (url)', blocks on their own lines."""
    s=re.sub(r'(?is)<(style|title|head)[^>]*>.*?</\1>','',markup)
    s=re.sub(r'(?is)<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>',lambda m:re.sub('<[^>]+>','',m.group(2)).strip()+(' ('+m.group(1)+')' if m.group(1).startswith('http') else ''),s)
    s=re.sub(r'(?i)<br\s*/?>|</(p|div|tr|h[1-6]|table)>','\n',s);s=re.sub(r'<[^>]+>',' ',s);s=html.unescape(s)
    lines=[' '.join(l.split()) for l in s.split('\n')];out=[]
    for l in lines:
        if l or (out and out[-1]):out.append(l)
    return '\n'.join(out).strip()+'\n'
def hdr(v):
    try:return str(make_header(decode_header(v or '')))
    except Exception:return str(v or '')

class Mail:
    def __init__(self,data_dir,accounts=None,log=print):
        self.dir=Path(data_dir);self.accounts=accounts;self.log=log
        self.cfg_path=self.dir/'aa-mail.json';self.sec_path=self.dir/'aa-mail-secrets.json';self.log_path=self.dir/'aa-mail-log.jsonl'
        self.lock=threading.Lock();self.q=queue.Queue();self.recent=[];self.worker=None;self.sent_at=[]
        self.cfg=self._load(self.cfg_path,DEFAULT_CONFIG)
        for k,v in DEFAULT_CONFIG.items():
            if k not in self.cfg:self.cfg[k]=json.loads(json.dumps(v))
            elif isinstance(v,dict) and k in ('sender','inbox'):self.cfg[k]={**v,**self.cfg[k]}
        if self.log_path.exists():
            try:self.recent=[json.loads(l) for l in self.log_path.read_text(encoding='utf-8').splitlines()[-LOG_KEEP:] if l.strip()]
            except Exception:self.recent=[]
        self.key=self._secret('linkKey') or self._set_secret('linkKey',secrets.token_hex(32))
    # ---------- storage ----------
    @staticmethod
    def _load(path,default):
        try:return json.loads(path.read_text(encoding='utf-8'))
        except Exception:return json.loads(json.dumps(default))
    def _save(self):
        tmp=self.cfg_path.with_suffix('.tmp');tmp.write_text(json.dumps(self.cfg,indent=1,ensure_ascii=False),encoding='utf-8');os.replace(tmp,self.cfg_path)
    def _secrets(self):return self._load(self.sec_path,{})
    def _secret(self,k):return self._secrets().get(k)
    def _set_secret(self,k,v):
        s=self._secrets()
        if v:s[k]=v
        else:s.pop(k,None)
        tmp=self.sec_path.with_suffix('.tmp');tmp.write_text(json.dumps(s),encoding='utf-8');os.chmod(tmp,0o600);os.replace(tmp,self.sec_path);return v
    # ---------- templates ----------
    def template(self,key):
        """{key, name, subject, html, category, builtin, custom, overridden, vars, sample}"""
        c=self.cfg['custom'].get(key);b=CATALOG.get(key)
        if c:base={'preheader':c.get('preheader',''),'blocks':c.get('blocks'),'name':c.get('name') or key,'subject':c.get('subject',''),'html':c.get('html',''),'category':c.get('category','account'),'sample':c.get('sample') or {},'builtin':False,'custom':True}
        elif b:
            f=TEMPLATES/(key+'.html')
            base={'name':b['name'],'subject':b['subject'],'html':f.read_text(encoding='utf-8') if f.exists() else '','category':b['category'],'sample':b['sample'],'builtin':True,'custom':False}
        else:raise MailError(404,'No template '+key)
        o=self.cfg['overrides'].get(key) if not c else None
        if o:base={**base,**{k:v for k,v in o.items() if k in ('subject','html') and v}}
        base['overridden']=bool(o);base['key']=key
        base['vars']=sorted({v for v in VAR.findall(base['html']+' '+base['subject'])}-{'asset_url'})
        return base
    def templates(self):
        keys=list(CATALOG)+[k for k in self.cfg['custom'] if k not in CATALOG]
        out=[]
        for k in keys:
            t=self.template(k);used=[e for e,a in self.automations().items() if a['template']==k]
            out.append({k2:t[k2] for k2 in ('key','name','subject','category','builtin','custom','overridden','vars')}|{'events':used,'size':len(t['html'])})
        return out
    def render(self,key,values,unsub=None):
        """-> (subject, html, text). values are escaped; {{asset_url}} comes from the config."""
        t=self.template(key);v={**{k:'' for k in t['vars']},**{k:'' if x is None else str(x) for k,x in (values or {}).items()}}
        v['asset_url']=self.cfg['assetUrl'].rstrip('/')
        if 'code' in v and len(v['code'])==6:
            for i,ch in enumerate(v['code'],1):v.setdefault('code_%d'%i,ch);v['code_%d'%i]=ch
        body=VAR.sub(lambda m:(v.get(m.group(1),'') if m.group(1).endswith('_html') else esc(v.get(m.group(1),''))),t['html'])  # *_html: built server-side from escaped text (campaigns)
        if unsub:body=body.replace('</body>',f'<div style="text-align:center;padding:0 0 28px 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:11px;color:#6B7380;"><a href="{esc(unsub)}" style="color:#6B7380;">Unsubscribe from these emails</a></div></body>',1)
        subject=' '.join(VAR.sub(lambda m:v.get(m.group(1),''),t['subject']).split())[:200]
        return subject,body,text_of(body)
    def save_template(self,key,data,who):
        """Custom template (new key) or an override of a built-in one (subject/html)."""
        key=str(key or '').strip().lower()
        if not KEY.match(key):raise MailError(400,'Template key: 2-40 lowercase letters, digits, -')
        html_=str(data.get('html') or '')
        if len(html_.encode())>200*1024:raise MailError(400,'Template HTML is over 200 KB (Gmail cuts mail above ~100 KB)')
        if re.search(r'(?i)<script|javascript:|data:image',html_):raise MailError(400,'No scripts, javascript: links or embedded data: pictures (host pictures and link them)')
        subject=' '.join(str(data.get('subject') or '').split())[:200]
        with self.lock:
            if key in CATALOG and key not in self.cfg['custom']:
                self.cfg['overrides'][key]={'subject':subject,'html':html_,'by':who,'at':int(time.time())}
            else:
                if not html_ or not subject:raise MailError(400,'A custom template needs a subject and HTML')
                cat=data.get('category') if data.get('category') in ('account','security','discipline','social','progress','news') else 'news'
                self.cfg['custom'][key]={'name':str(data.get('name') or key)[:60],'subject':subject,'html':html_,'category':cat,
                    'sample':{k:str(v)[:200] for k,v in (data.get('sample') or {}).items()} if isinstance(data.get('sample'),dict) else {},
                    'blocks':data.get('blocks') if isinstance(data.get('blocks'),list) else None,'preheader':str(data.get('preheader') or '')[:150],'by':who,'at':int(time.time())}
            self._save()
        return self.template(key)
    def delete_template(self,key):
        with self.lock:
            if key in self.cfg['custom']:
                if any(a.get('template')==key for a in self.cfg['automations'].values()):raise MailError(400,'An automation uses this template')
                self.cfg['custom'].pop(key)
            elif key in self.cfg['overrides']:self.cfg['overrides'].pop(key)  # back to the built-in design
            else:raise MailError(404,'Nothing to delete')
            self._save()
    def build(self,blocks,preheader=''):
        """Console builder: blocks -> full HTML in the house style (same frame as the built-in set)."""
        frame=(TEMPLATES/'welcome.html').read_text(encoding='utf-8')
        head,rest=frame.split('<tr><td style="padding:34px 40px 14px 40px;',1);foot='<tr><td bgcolor="#0E1115"'+rest.split('<tr><td bgcolor="#0E1115"',1)[1]
        head=re.sub(r'(<span style="display:none;[^>]*>)[^<]*',lambda m:m.group(1)+esc(preheader),head,1)
        F="font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif;"
        out=[]
        for b in blocks if isinstance(blocks,list) else []:
            if not isinstance(b,dict):continue
            k=b.get('type');t=str(b.get('text') or '')
            keep=lambda s:esc(s).replace('{{','{{').replace('\n','<br>')  # {{vars}} survive escaping
            if k=='eyebrow':out.append(f'<tr><td style="padding:34px 40px 14px 40px;{F}font-size:11px;line-height:14px;font-weight:600;letter-spacing:2.2px;color:#D9A441;">{keep(t.upper())}</td></tr>')
            elif k=='heading':out.append(f'<tr><td class="pw-h1" style="padding:0 40px 18px 40px;{F}font-size:28px;line-height:34px;font-weight:600;letter-spacing:0.6px;text-transform:uppercase;color:#FFFFFF;">{keep(t)}</td></tr>')
            elif k=='text':out.append(f'<tr><td style="padding:0 40px 16px 40px;{F}font-size:15px;line-height:24px;font-weight:400;color:#AEB5BD;">{keep(t)}</td></tr>')
            elif k=='button':
                url=str(b.get('url') or '')
                if not (url.startswith('https://') or url.startswith('mailto:') or VAR.fullmatch(url.strip())):raise MailError(400,'Button link: https://, mailto: or a {{variable}}')
                out.append(f'<tr><td style="padding:8px 40px 30px 40px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#D9A441" style="border-radius:8px;"><a href="{esc(url)}" style="display:block;padding:16px 38px;{F}font-size:14px;line-height:20px;font-weight:600;color:#15181C;text-decoration:none;text-transform:uppercase;letter-spacing:1px;">{keep(t)}</a></td></tr></table></td></tr>')
            elif k=='rows':
                rows=''.join(f'<tr><td style="padding:10px 16px;{F}font-size:13px;color:#7D858F;border-bottom:1px solid #262B32;">{keep(r.get("label",""))}</td><td align="right" style="padding:10px 16px;{F}font-size:13px;color:#FFFFFF;font-weight:600;border-bottom:1px solid #262B32;">{keep(r.get("value",""))}</td></tr>' for r in b.get('rows') or [] if isinstance(r,dict))
                out.append(f'<tr><td style="padding:4px 40px 24px 40px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#0E1115;border:1px solid #262B32;border-radius:10px;">{rows}</table></td></tr>')
            elif k=='divider':out.append('<tr><td style="padding:12px 40px 24px 40px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td height="1" style="height:1px;background:#262B32;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>')
            elif k=='note':out.append(f'<tr><td style="padding:0 40px 30px 40px;{F}font-size:13px;line-height:21px;color:#A7AFB8;">{keep(t)}</td></tr>')
            elif k=='image':
                src=str(b.get('src') or '')
                if not src.startswith('https://'):raise MailError(400,'Picture: an https:// address')
                out.append(f'<tr><td style="padding:0 40px 24px 40px;"><img src="{esc(src)}" width="520" alt="{esc(t)}" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:10px;"></td></tr>')
        if not out or not out[0].startswith('<tr><td style="padding:34px'):out.insert(0,f'<tr><td style="padding:34px 40px 0 40px;"></td></tr>')
        return head+''.join(out)+foot
    # ---------- automations ----------
    def automations(self):
        out={}
        for e,d in EVENTS.items():
            a=self.cfg['automations'].get(e) or {}
            out[e]={'event':e,'label':d['label'],'template':a.get('template') or d['template'],'enabled':a.get('enabled',e not in WAITING),
                    'waiting':WAITING.get(e)}
        return out
    def set_automation(self,event,enabled=None,template=None):
        if event not in EVENTS:raise MailError(404,'No such event')
        with self.lock:
            a=self.cfg['automations'].setdefault(event,{})
            if enabled is not None:a['enabled']=bool(enabled)
            if template:
                self.template(template);a['template']=template
            self._save()
        return self.automations()[event]
    def event(self,name,user,values=None,to=None):
        """A platform event: send the automation's template to the player (or to `to`). Never raises."""
        try:
            a=self.automations().get(name)
            if not a or not a['enabled']:return None
            addr=to or (user or {}).get('email') or ''
            if not EMAIL.match(addr):return None
            t=self.template(a['template']);opt=OPTIONAL.get(t['category'])
            if opt and user is not None:
                if not user.get('emailVerified'):return None
                if (user.get('settings') or {}).get(opt) is False:return None
            unsub=self.unsub_url(user,t['category']) if opt and user else None
            return self.send(addr,a['template'],values or {},event=name,user=user,unsub=unsub)
        except Exception as e:
            self.log('mail event failed',name,repr(e));return None
    # ---------- links ----------
    def sign(self,*parts):return hmac.new(bytes.fromhex(self.key),'|'.join(map(str,parts)).encode(),hashlib.sha256).hexdigest()[:32]
    def unsub_url(self,user,category):
        return f"{self.cfg['playUrl'].rstrip('/')}/api/mail/unsubscribe?u={user['id']}&c={category}&s={self.sign('unsub',user['id'],category)}"
    def check_unsub(self,uid,category,sig):return category in OPTIONAL and hmac.compare_digest(self.sign('unsub',uid,category),str(sig or ''))
    def url(self,path):return self.cfg['playUrl'].rstrip('/')+path
    # ---------- sending ----------
    def configured(self):return bool(self.cfg.get('enabled') and self.cfg['sender'].get('host') and self._secret('sender'))
    def send(self,to,key,values,event=None,user=None,unsub=None,by=None):
        """Queue one mail; returns the log row (status queued / skipped)."""
        to=str(to or '').strip()
        if not EMAIL.match(to):raise MailError(400,'Not an email address: '+to)
        subject,body,text=self.render(key,values,unsub)
        now=time.time();row={'id':secrets.token_hex(6),'at':int(now),'to':to,'template':key,'event':event,'subject':re.sub(r'\b\d{6}\b','******',subject),'user':(user or {}).get('username'),'by':by,'status':'queued','tries':0}
        cap=HOURLY.get(key,10)
        if cap and sum(1 for r in self.recent if r['to'].lower()==to.lower() and r['template']==key and r['at']>now-3600 and r['status'] in ('sent','queued','retry'))>=cap:row['status']='limited'
        elif len([t for t in self.sent_at if t>now-3600])>=int(self.cfg.get('hourlyLimit') or 300):row['status']='limited';row['error']='hourly limit of the platform'
        elif not self.configured():row['status']='off';row['error']='mail sending is off or not configured'
        self._log(row)
        if row['status']=='queued':
            self.sent_at=[t for t in self.sent_at if t>now-3600]+[now]
            self.q.put((row,{'subject':subject,'html':body,'text':text,'unsub':unsub,'category':self.template(key)['category']}));self._start()
        return row
    # ---------- campaigns: one mail to everyone (announcements, policy updates), approved in the admin console ----------
    # A campaign is {id, template, values, subject, status: draft|sending|done, by, createdAt, total, sent, skipped,
    # failed, discord, startedAt, doneAt}. Recipients: every account with a confirmed address; news campaigns skip
    # accounts with mailNews False (the one-click unsubscribe link sets it). Sent in the background at most
    # hourlyLimit an hour (the platform limit), so a big list simply takes longer; nothing is lost on a restart
    # (the campaign keeps 'sent' addresses and continues).
    @staticmethod
    def text_to_html(text):
        """Plain text -> safe HTML paragraphs: blank line = new paragraph, lines starting with '- ' = list, URLs linked."""
        import html as _h
        out=[];buf=[];lst=[]
        def flush():
            if buf:out.append('<p style="margin:0 0 16px 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#D7DCE2;">'+'<br>'.join(buf)+'</p>');buf.clear()
            if lst:out.append('<ul style="margin:0 0 16px 20px;padding:0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#D7DCE2;">'+''.join('<li>'+x+'</li>' for x in lst)+'</ul>');lst.clear()
        link=lambda s:re.sub(r'(https?://[^\s<]+)',lambda m:f'<a href="{m.group(1)}" style="color:#D9A441;">{m.group(1)}</a>',s)
        for raw in str(text or '').replace('\r','').split('\n'):
            line=raw.strip()
            if not line:flush();continue
            if line.startswith('- ') or line.startswith('• '):
                if buf:flush()
                lst.append(link(_h.escape(line[2:])));continue
            if lst:flush()
            buf.append(link(_h.escape(line)))
        flush();return ''.join(out)
    # Rich text from the console's HTML editor: only these tags survive, links only https, no attributes but href.
    ALLOWED_TAGS={'p','br','b','strong','i','em','u','s','ul','ol','li','a','h2','h3','blockquote','hr'}
    @staticmethod
    def sanitize_html(src):
        """Allow-list sanitizer for the announcement editor: tags from ALLOWED_TAGS, <a href=https://...> only, text
        escaped, mail-client inline styles added. Everything else (scripts, styles, images, attributes) is dropped."""
        from html.parser import HTMLParser
        import html as _h
        STYLE={'p':'margin:0 0 16px 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#D7DCE2;',
               'h2':'margin:22px 0 10px 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:20px;line-height:26px;color:#FFFFFF;',
               'h3':'margin:18px 0 8px 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:22px;color:#FFFFFF;',
               'ul':'margin:0 0 16px 20px;padding:0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#D7DCE2;',
               'ol':'margin:0 0 16px 20px;padding:0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#D7DCE2;',
               'blockquote':'margin:0 0 16px 0;padding:8px 16px;border-left:3px solid #D9A441;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#B8C0C8;',
               'a':'color:#D9A441;','hr':'border:0;border-top:1px solid rgba(255,255,255,0.12);margin:16px 0;'}
        ALIAS={'div':'p','strike':'s','del':'s'}
        class P(HTMLParser):
            def __init__(self):super().__init__(convert_charrefs=True);self.out=[];self.stack=[];self.skip=0
            def handle_starttag(self,tag,attrs):
                tag=ALIAS.get(tag,tag)
                if tag in ('script','style','iframe','object','embed','svg','math'):self.skip+=1;return
                if tag not in Mail.ALLOWED_TAGS or self.skip:return
                if tag=='a':
                    href=dict(attrs).get('href') or ''
                    if not re.match(r'^https://[^\s"\'<>]+$',href):return
                    self.out.append(f'<a href="{_h.escape(href,quote=True)}" style="{STYLE["a"]}">');self.stack.append('a');return
                if tag in ('br','hr'):self.out.append(f'<{tag}'+(f' style="{STYLE[tag]}"' if tag in STYLE else '')+'>');return
                self.out.append(f'<{tag}'+(f' style="{STYLE[tag]}"' if tag in STYLE else '')+'>');self.stack.append(tag)
            def handle_endtag(self,tag):
                tag=ALIAS.get(tag,tag)
                if tag in ('script','style','iframe','object','embed','svg','math'):self.skip=max(0,self.skip-1);return
                if self.skip or tag not in Mail.ALLOWED_TAGS or tag in ('br','hr'):return
                if tag in self.stack:
                    while self.stack:
                        t=self.stack.pop();self.out.append(f'</{t}>')
                        if t==tag:break
            def handle_data(self,data):
                if not self.skip and data:self.out.append(_h.escape(data))
        p=P();p.feed(str(src or ''));p.close()
        while p.stack:p.out.append(f'</{p.stack.pop()}>')
        html_=''.join(p.out).strip()
        if html_ and not re.match(r'^<(p|h2|h3|ul|ol|blockquote|hr)\b',html_):html_=f'<p style="{STYLE["p"]}">'+html_+'</p>'
        return html_
    def campaign_values(self,body):
        """The template values of a campaign from the console form (title, intro, text, cta, effective date)."""
        kind='policy-update' if body.get('kind')=='policy' else 'announcement'
        v={'eyebrow':' '.join(str(body.get('eyebrow') or ('POLICY UPDATE' if kind=='policy-update' else 'ANNOUNCEMENT')).split())[:60],
           'title':' '.join(str(body.get('title') or '').split())[:120],'intro':' '.join(str(body.get('intro') or '').split())[:300],
           'body_html':self.sanitize_html(str(body.get('html') or '')[:40000]) if body.get('html') else self.text_to_html(str(body.get('text') or '')[:8000]),'cta_text':' '.join(str(body.get('ctaText') or '').split())[:40],
           'cta_url':str(body.get('ctaUrl') or '').strip()[:300],'effective':' '.join(str(body.get('effective') or '').split())[:60]}
        v['preheader']=v['intro'] or v['title']
        if v['cta_url'] and not re.match(r'^https://',v['cta_url']):raise MailError(400,'The button link must start with https://')
        if len(v['title'])<3:raise MailError(400,'Give the mail a title')
        if not body.get('text') and not re.sub(r'<[^>]+>','',str(body.get('html') or '')).strip():raise MailError(400,'Write the text')
        return kind,v
    def campaign_recipients(self,kind):
        """[(address, user)] for a campaign: confirmed addresses; news skips mailNews False."""
        out=[];seen=set()
        for u in (self.accounts.data['users'].values() if self.accounts else []):
            a=(u.get('email') or '').strip().lower()
            if not a or not EMAIL.match(a) or not u.get('emailVerified') or a in seen:continue
            if kind=='announcement' and (u.get('settings') or {}).get('mailNews') is False:continue
            if (u.get('ban') or {}).get('until',1) is None:continue   # permanently banned: no news
            seen.add(a);out.append((a,u))
        return out
    def campaigns(self):return list(self.cfg.get('campaigns') or [])
    def campaign_create(self,body,who):
        kind,v=self.campaign_values(body)
        c={'id':secrets.token_hex(5),'template':kind,'values':v,'subject':v['title'],'status':'draft','by':who,'createdAt':int(time.time()),
           'total':len(self.campaign_recipients(kind)),'sent':0,'skipped':0,'failed':0,'sentTo':[],'discord':bool(body.get('discord'))}
        with self.lock:self.cfg.setdefault('campaigns',[]).append(c);del self.cfg['campaigns'][:-50];self._save()
        return c
    def campaign_update(self,cid,body,who):
        c=self._campaign(cid)
        if c['status']!='draft':raise MailError(409,'This campaign was already sent')
        kind,v=self.campaign_values(body)
        with self.lock:c.update(template=kind,values=v,subject=v['title'],discord=bool(body.get('discord')),total=len(self.campaign_recipients(kind)),by=who);self._save()
        return c
    def campaign_delete(self,cid):
        with self.lock:self.cfg['campaigns']=[c for c in self.cfg.get('campaigns',[]) if c['id']!=cid or c['status']=='sending'];self._save()
    def _campaign(self,cid):
        for c in self.cfg.get('campaigns',[]):
            if c['id']==cid:return c
        raise MailError(404,'No such campaign')
    def campaign_start(self,cid,who):
        """Approval: the campaign goes out to everyone. Returns the campaign (status sending)."""
        c=self._campaign(cid)
        if c['status']!='draft':raise MailError(409,'Already sent')
        if not self.configured():raise MailError(400,'Mail sending is off or not configured')
        with self.lock:c.update(status='sending',startedAt=int(time.time()),approvedBy=who,total=len(self.campaign_recipients(c['template'])));self._save()
        self._campaign_thread()
        return c
    def _campaign_thread(self):
        t=getattr(self,'_cthread',None)
        if t and t.is_alive():return
        self._cthread=threading.Thread(target=self._campaign_run,daemon=True,name='mail-campaign');self._cthread.start()
    def _campaign_run(self):
        while True:
            c=next((x for x in self.cfg.get('campaigns',[]) if x['status']=='sending'),None)
            if not c:return
            done=set(a.lower() for a in c.get('sentTo',[]));todo=[(a,u) for a,u in self.campaign_recipients(c['template']) if a not in done]
            if not todo:
                with self.lock:c.update(status='done',doneAt=int(time.time()));self._save()
                continue
            a,u=todo[0];t=self.template(c['template']);cat=t['category'];opt=OPTIONAL.get(cat)
            unsub=self.unsub_url(u,cat) if opt else None
            row=self.send(a,c['template'],{**c['values'],'username':u['username']},event='campaign:'+c['id'],user=u,unsub=unsub,by=c.get('approvedBy'))
            with self.lock:
                c.setdefault('sentTo',[]).append(a)
                if row['status']=='queued':c['sent']=c.get('sent',0)+1
                elif row['status']=='limited':c['sentTo'].pop();c['waiting']=int(time.time())+60   # the hour's quota is used: wait a minute and look again
                else:c['failed']=c.get('failed',0)+1
                self._save()
            time.sleep(60 if row['status']=='limited' else 0.2)
    def _start(self):
        if self.worker and self.worker.is_alive():return
        self.worker=threading.Thread(target=self._run,daemon=True,name='mail');self.worker.start()
    def _run(self):
        while True:
            row,m=self.q.get()
            if row.get('wait',0)>time.time():
                threading.Timer(row['wait']-time.time(),lambda r=row,mm=m:self.q.put((r,mm))).start();continue
            try:
                self._smtp_send(self._message(row['to'],m),self.cfg['sender'],self._secret('sender'))
                row.update(status='sent',sentAt=int(time.time()),error=None)
            except Exception as e:
                row['tries']+=1;row['error']=str(e)[:300]
                if row['tries']<=len(RETRY) and not isinstance(e,smtplib.SMTPRecipientsRefused):row['status']='retry';row['wait']=time.time()+RETRY[row['tries']-1];self.q.put((row,m))
                else:row['status']='failed'
            try:self._log(row,update=True)
            except Exception as e:self.log('mail log failed',repr(e))
    def _message(self,to,m,sender=None,reply=None):
        s=sender or self.cfg['sender'];msg=EmailMessage()
        msg['From']=formataddr((s.get('name') or 'AAO285',s['address']));msg['To']=to;msg['Subject']=m['subject']
        msg['Date']=formatdate(localtime=False);msg['Message-ID']=make_msgid(domain=s['address'].split('@')[-1])
        if m.get('category') in ('account','discipline','news') and self.cfg.get('replyTo') and not sender:msg['Reply-To']=self.cfg['replyTo']
        if m.get('unsub'):msg['List-Unsubscribe']=f"<{m['unsub']}>";msg['List-Unsubscribe-Post']='List-Unsubscribe=One-Click'
        for k,v in (reply or {}).items():msg[k]=v
        msg['X-Mailer']='AAO285'
        msg.set_content(m['text'])
        if m.get('html'):msg.add_alternative(m['html'],subtype='html')
        return msg
    @staticmethod
    def _smtp_send(msg,acc,password,timeout=20):
        if not password:raise MailError(400,'No password saved for '+acc.get('user',''))
        host,port=acc.get('host') or acc.get('smtpHost'),int(acc.get('port') or acc.get('smtpPort') or 465)
        ctx=ssl.create_default_context()
        if port==465 or acc.get('security')=='ssl':s=smtplib.SMTP_SSL(host,port,timeout=timeout,context=ctx)
        else:s=smtplib.SMTP(host,port,timeout=timeout);s.starttls(context=ctx)
        try:s.login(acc['user'],password);s.send_message(msg)
        finally:
            try:s.quit()
            except Exception:pass
    def _log(self,row,update=False):
        clean={k:v for k,v in row.items() if k!='wait'}
        with self.lock:
            if update:
                for i in range(len(self.recent)-1,-1,-1):
                    if self.recent[i]['id']==row['id']:self.recent[i]=clean;break
            else:self.recent.append(clean)
            del self.recent[:-LOG_KEEP]
            with open(self.log_path,'a',encoding='utf-8') as f:f.write(json.dumps(clean,ensure_ascii=False)+'\n')
    def history(self,q=None):
        q=q or {};rows=list(reversed(self.recent))
        if q.get('status'):rows=[r for r in rows if r['status']==q['status']]
        if q.get('event'):rows=[r for r in rows if r.get('event')==q['event']]
        if q.get('q'):s=q['q'].lower();rows=[r for r in rows if s in r['to'].lower() or s in (r.get('user') or '').lower() or s in r['subject'].lower()]
        return rows[:int(q.get('limit') or 200)]
    def stats(self):
        now=time.time();out={}
        for r in self.recent:
            e=r.get('event') or 'manual';d=out.setdefault(e,{'sent24h':0,'sent7d':0,'failed7d':0,'last':None})
            if r['status']=='sent' and r['at']>now-86400:d['sent24h']+=1
            if r['status']=='sent' and r['at']>now-7*86400:d['sent7d']+=1
            if r['status'] in ('failed','off','limited') and r['at']>now-7*86400:d['failed7d']+=1
            d['last']=max(d['last'] or 0,r['at'])
        return out
    # ---------- settings ----------
    def public_config(self):
        c=json.loads(json.dumps({k:v for k,v in self.cfg.items() if k not in ('overrides','custom','automations')}))
        c['senderPassword']=bool(self._secret('sender'));c['inboxPassword']=bool(self._secret('inbox'));c['configured']=self.configured()
        c['queue']=self.q.qsize();return c
    def set_config(self,body):
        with self.lock:
            for part in ('sender','inbox'):
                if isinstance(body.get(part),dict):
                    for k,v in body[part].items():
                        if k in DEFAULT_CONFIG[part]:self.cfg[part][k]=int(v) if k.endswith('ort') or k=='port' else str(v).strip()[:120]
            for k in ('replyTo','assetUrl','playUrl'):
                if k in body:self.cfg[k]=str(body[k]).strip()[:200]
            for k in ('enabled','review'):
                if k in body:self.cfg[k]=bool(body[k])
            if 'hourlyLimit' in body:self.cfg['hourlyLimit']=max(1,min(5000,int(body['hourlyLimit'])))
            self._save()
        if body.get('senderPassword'):self._set_secret('sender',str(body['senderPassword']))
        if body.get('inboxPassword'):self._set_secret('inbox',str(body['inboxPassword']))
        return self.public_config()
    def test_connection(self,which):
        """Signs in to SMTP (sender) or IMAP + SMTP (inbox) without sending anything."""
        if which=='sender':
            a=self.cfg['sender'];p=self._secret('sender');ctx=ssl.create_default_context()
            s=smtplib.SMTP_SSL(a['host'],int(a['port']),timeout=15,context=ctx) if int(a['port'])==465 else smtplib.SMTP(a['host'],int(a['port']),timeout=15)
            try:
                if int(a['port'])!=465:s.starttls(context=ctx)
                s.login(a['user'],p or '')
            finally:s.quit()
            return {'ok':True,'detail':f"SMTP {a['host']}:{a['port']} as {a['user']}"}
        im=self._imap();im.logout()
        a=self.cfg['inbox'];p=self._secret('inbox');ctx=ssl.create_default_context()
        s=smtplib.SMTP_SSL(a['smtpHost'],int(a['smtpPort']),timeout=15,context=ctx) if int(a['smtpPort'])==465 else smtplib.SMTP(a['smtpHost'],int(a['smtpPort']),timeout=15)
        try:
            if int(a['smtpPort'])!=465:s.starttls(context=ctx)
            s.login(a['user'],p or '')
        finally:s.quit()
        return {'ok':True,'detail':f"IMAP {a['imapHost']} and SMTP {a['smtpHost']} as {a['user']}"}
    # ---------- inbox (admin@) ----------
    def _imap(self):
        a=self.cfg['inbox'];p=self._secret('inbox')
        if not p:raise MailError(400,'No inbox password saved (Mail > Settings)')
        im=imaplib.IMAP4_SSL(a['imapHost'],int(a['imapPort']),ssl_context=ssl.create_default_context(),timeout=20)
        try:im.login(a['user'],p)
        except imaplib.IMAP4.error as e:raise MailError(401,'Inbox sign-in failed: '+str(e)[:120])
        return im
    @staticmethod
    def _folder(name):
        name=str(name or 'INBOX')
        if not re.match(r'^[\w .&/\-\[\]]{1,80}$',name):raise MailError(400,'Bad folder')
        return '"'+name.replace('"','')+'"'
    def folders(self):
        im=self._imap()
        try:
            out=[]
            for raw in im.list()[1] or []:
                m=re.match(rb'\((?P<f>[^)]*)\) "(?P<d>[^"]*)" (?P<n>.+)',raw or b'')
                if m:out.append({'name':m.group('n').decode(errors='replace').strip('"'),'flags':m.group('f').decode()})
            return out
        finally:im.logout()
    def inbox(self,folder='INBOX',limit=50):
        im=self._imap()
        try:
            im.select(self._folder(folder),readonly=True);typ,data=im.uid('search',None,'ALL');uids=(data[0] or b'').split()[-int(limit):]
            out=[]
            if uids:
                typ,data=im.uid('fetch',b','.join(uids),'(FLAGS RFC822.SIZE BODY.PEEK[HEADER.FIELDS (FROM TO SUBJECT DATE)])')
                for part in data:
                    if not isinstance(part,tuple):continue
                    meta=part[0].decode(errors='replace');h=email.message_from_bytes(part[1])
                    uid=re.search(r'UID (\d+)',meta);size=re.search(r'RFC822\.SIZE (\d+)',meta)
                    try:at=int(parsedate_to_datetime(h['Date']).timestamp())
                    except Exception:at=None
                    out.append({'uid':uid.group(1) if uid else '','from':hdr(h['From']),'to':hdr(h['To']),'subject':hdr(h['Subject']),'at':at,'seen':'\\Seen' in meta,'size':int(size.group(1)) if size else 0})
            out.sort(key=lambda x:-(x['at'] or 0));return out
        finally:im.logout()
    def read(self,uid,folder='INBOX'):
        if not re.match(r'^\d+$',str(uid)):raise MailError(400,'Bad message')
        im=self._imap()
        try:
            im.select(self._folder(folder));typ,data=im.uid('fetch',str(uid),'(RFC822)')
            raw=next((p[1] for p in data if isinstance(p,tuple)),None)
            if not raw:raise MailError(404,'No such message')
            im.uid('store',str(uid),'+FLAGS','(\\Seen)')
        finally:im.logout()
        m=email.message_from_bytes(raw);text=None;body=None;files=[]
        for p in m.walk():
            if p.is_multipart():continue
            ctype=p.get_content_type();disp=str(p.get('Content-Disposition') or '')
            if 'attachment' in disp or p.get_filename():files.append({'name':hdr(p.get_filename() or 'file'),'type':ctype,'size':len(p.get_payload(decode=True) or b'')});continue
            try:val=p.get_payload(decode=True).decode(p.get_content_charset() or 'utf-8',errors='replace')
            except Exception:continue
            if ctype=='text/plain' and text is None:text=val
            elif ctype=='text/html' and body is None:body=val
        return {'uid':str(uid),'from':hdr(m['From']),'to':hdr(m['To']),'cc':hdr(m['Cc']),'subject':hdr(m['Subject']),'date':m['Date'],'messageId':m['Message-ID'],
                'references':m['References'],'replyTo':hdr(m['Reply-To']),'text':text or (text_of(body) if body else ''),'html':body,'attachments':files}
    def compose(self,to,subject,text,reply_uid=None,folder='INBOX',who=''):
        """Mail from admin@ (a new one or a reply), saved to the Sent folder."""
        to=str(to or '').strip();subject=' '.join(str(subject or '').split())[:200];text=str(text or '')
        addr=parseaddr(to)[1]
        if not EMAIL.match(addr):raise MailError(400,'Not an email address')
        if not text.strip():raise MailError(400,'Empty message')
        extra={}
        if reply_uid:
            o=self.read(reply_uid,folder)
            if o.get('messageId'):extra={'In-Reply-To':o['messageId'],'References':((o.get('references') or '')+' '+o['messageId']).strip()}
            if not subject:subject=o['subject'] if o['subject'].lower().startswith('re:') else 'Re: '+o['subject']
            quoted='\n'.join('> '+l for l in (o['text'] or '').splitlines()[:200])
            text=f"{text}\n\nOn {o['date']}, {o['from']} wrote:\n{quoted}\n"
        a=self.cfg['inbox'];acc={'host':a['smtpHost'],'port':a['smtpPort'],'user':a['user']}
        msg=self._message(to,{'subject':subject or '(no subject)','text':text,'html':None},sender={'name':a.get('name'),'address':a['address']},reply=extra)
        self._smtp_send(msg,acc,self._secret('inbox'))
        try:
            im=self._imap()
            try:
                sent=next((f['name'] for f in self.folders_of(im) if '\\Sent' in f['flags'] or f['name'].lower() in ('sent','inbox.sent','sent items','wyslane','wysłane')),None)
                if sent:im.append(self._folder(sent),'\\Seen',imaplib.Time2Internaldate(time.time()),msg.as_bytes())
            finally:im.logout()
        except Exception as e:self.log('mail: could not save to Sent',repr(e))
        row={'id':secrets.token_hex(6),'at':int(time.time()),'to':addr,'template':None,'event':'inbox.reply' if reply_uid else 'inbox.compose','subject':msg['Subject'],'user':None,'by':who,'status':'sent','tries':1}
        self._log(row);return row
    def folders_of(self,im):
        out=[]
        for raw in im.list()[1] or []:
            m=re.match(rb'\((?P<f>[^)]*)\) "(?P<d>[^"]*)" (?P<n>.+)',raw or b'')
            if m:out.append({'name':m.group('n').decode(errors='replace').strip('"'),'flags':m.group('f').decode()})
        return out
    def trash(self,uid,folder='INBOX'):
        if not re.match(r'^\d+$',str(uid)):raise MailError(400,'Bad message')
        im=self._imap()
        try:
            im.select(self._folder(folder));t=next((f['name'] for f in self.folders_of(im) if '\\Trash' in f['flags'] or f['name'].lower() in ('trash','inbox.trash','kosz','deleted items')),None)
            if not t:raise MailError(400,'This mailbox has no Trash folder; the message stays')
            if t==folder:raise MailError(400,'The message is already in the trash')
            typ,_=im.uid('move',str(uid),self._folder(t))
            if typ!='OK':  # server without MOVE: copy, then remove only this message
                im.uid('copy',str(uid),self._folder(t));im.uid('store',str(uid),'+FLAGS','(\\Deleted)')
                try:im.uid('expunge',str(uid))
                except imaplib.IMAP4.error:pass
        finally:im.logout()
        return {'ok':True}
