"""Mail (mail.py, mail_flows.py, mail_admin.py, accounts.py email parts): templates render, automations fire on the
platform events with the right values, links and codes work once, optional mails respect the settings. SMTP is a fake
that records the messages. Run: python3 test-mail.py"""
import json,re,tempfile,time,threading
from pathlib import Path
import mail as mailmod
from mail import Mail,CATALOG,EVENTS,VAR
from mail_flows import Flows
from accounts import Accounts,AccountError

sent=[]
def fake_smtp(msg,acc,password,timeout=20):sent.append(msg)
Mail._smtp_send=staticmethod(fake_smtp)

def body_of(msg):
    for p in msg.walk():
        if p.get_content_type()=='text/html':return p.get_content()
    return ''
def wait_subject(txt,t=3):
    end=time.time()+t
    while not any(txt in m['Subject'] for m in sent) and time.time()<end:time.sleep(0.02)
    assert any(txt in m['Subject'] for m in sent),'no mail: '+txt
def wait(n,t=3):
    end=time.time()+t
    while len(sent)<n and time.time()<end:time.sleep(0.02)
    assert len(sent)>=n,f'expected {n} mails, got {len(sent)}'

d=Path(tempfile.mkdtemp());A=Accounts(d/'aa-accounts.json');M=Mail(d,A,log=lambda *a:None)
class S:  # stats stand-in: totals per account id
    def __init__(s):s.data={'players':{}}
st=S();F=Flows(M,A,st)
assert M.cfg['review'] is True  # account review is on by default (owner, 4 Nov); sections 2-8 test the mails without it
M.set_config({'review':False})

# 1. every built-in template renders with its sample values: no {{...}} left, pictures from the asset URL, small HTML
for key,c in CATALOG.items():
    t=M.template(key);sub,html,text=M.render(key,c['sample'])
    assert not VAR.search(html) and not VAR.search(sub),(key,VAR.findall(html))
    assert 'https://aao285.gg/assets/mail/logo.png' in html and 'data:image' not in html and len(html)<20000,key
    assert set(t['vars'])<=set(c['sample'])|{'code_1','code_2','code_3','code_4','code_5','code_6'},(key,set(t['vars'])-set(c['sample']))
    assert text.strip() and sub,key
s,h,_=M.render('verify-code',{'code':'123456'});assert '>1<' in h and '>6<' in h and '123456' in s
assert '&lt;b&gt;' in M.render('account-rejected',{'username':'x','reason':'<b>'})[1]  # values are escaped
print('PASS templates: 17 built-in render, no placeholders left, values escaped, code digits filled')

# 2. sending is off until configured; then queued and sent
r=M.send('a@example.com','welcome',{'username':'x'});assert r['status']=='off'
M.set_config({'enabled':True,'senderPassword':'S3cret-Pw-77'});assert M.configured()
r=M.send('a@example.com','welcome',CATALOG['welcome']['sample']);wait(1)
m=sent[-1];assert m['From']=='AAO285 <no-reply@aao285.gg>' and m['To']=='a@example.com' and m['Reply-To']=='admin@aao285.gg' and 'Welcome' in m['Subject']
assert any(x['status']=='sent' for x in M.recent)
print('PASS sending: off without config, queued, From no-reply, Reply-To admin, logged as sent')

# 3. registration with an email -> welcome with a working confirm link (one use)
sent.clear();A.register('Recruit1','password1','r1@example.com','pl');wait(1)
h=body_of(sent[-1]);link=re.search(r'/api/mail/verify\?t=([\w-]+)',h).group(1);u=A.find('Recruit1')
assert not u.get('emailVerified');A.confirm_link(link);assert u.get('emailVerified')
try:A.confirm_link(link);raise SystemExit('link worked twice')
except AccountError:pass
print('PASS welcome: sent on sign-up with an email, confirm link works once')

# 4. email code in settings: code mailed to the new address, wrong code counted, right code sets it
tok=A.login('Recruit1','password1');sent.clear();uu,code=A.request_email_code(tok,'new@example.com')
M.event('email.code',uu,{'code':code},to='new@example.com');wait(1);assert sent[-1]['To']=='new@example.com' and code in sent[-1]['Subject']
try:A.confirm_email_code(tok,'000000' if code!='000000' else '111111');raise SystemExit('wrong code accepted')
except AccountError:pass
assert A.confirm_email_code(tok,code)['email']=='new@example.com' and u['emailVerified']
print('PASS email code: sent to the new address, wrong code refused, right one confirms')

# 5. forgot password -> reset link (60 min, once) -> password changed mail with lock link; sessions signed out
sent.clear()
for x in A.reset_targets('new@example.com'):M.event('password.reset',x,{'username':x['username'],'reset_url':M.url('/#/reset/'+A.reset_link(x)),**F._where()})
wait(1);rt=next(m.group(1) for m in (re.search(r'#/reset/([\w-]+)',body_of(x)) for x in reversed(sent)) if m);  # review on: 'email confirmed' may come in between
assert A.check_reset(rt)['username']=='Recruit1'
A.reset_password(rt,'newpassword');wait(2)
assert 'password was changed' in sent[-1]['Subject'];lock=re.search(r'/api/mail/lock\?t=([\w-]+)',body_of(sent[-1])).group(1)
try:A.user(tok);raise SystemExit('session survived the reset')
except AccountError:pass
tok=A.login('Recruit1','newpassword');A.lock_down(lock)
try:A.user(tok);raise SystemExit('lock down kept the session')
except AccountError:pass
assert A.reset_targets('Recruit1') and not A.reset_targets('nobody@example.com')
print('PASS reset: link once, password changed mail with lock link, lock signs out everywhere')

# 6. rename -> nickname-changed; bans -> temp / perm; unban and expiry -> lifted once
sent.clear();A.admin_rename('Recruit1','Recruit_1');wait(1);assert 'call sign' in sent[-1]['Subject'] and 'Recruit_1' in body_of(sent[-1])
n=len(sent);A.ban('Recruit_1',time.time()+3600,'Team killing','admin:boss');wait(n+1);assert 'Temporary suspension' in sent[-1]['Subject'] and 'AAO285 Command' in body_of(sent[-1])
n=len(sent);A.unban('Recruit_1');wait(n+1);assert 'lifted' in sent[-1]['Subject']
n=len(sent);A.ban('Recruit_1',None,'PAC PAC-S01: Cheat Engine','PAC');wait(n+1);assert 'Permanent ban' in sent[-1]['Subject'] and 'PAC Anticheat' in body_of(sent[-1])
A.unban('Recruit_1');wait(n+2);n=len(sent)
A.ban('Recruit_1',time.time()-1,'short','admin:boss');wait(n+1);n=len(sent)
assert F.sweep()==1 and F.sweep()==0;wait(n+1)
print('PASS discipline: rename, temp ban, perm ban (PAC), unban and expired ban each mailed once')

# 7. friend added -> optional mail only to a confirmed address, unsubscribe link, settings respected
tb=A.register('Buddy','password2','buddy@example.com','de');b=A.find('Buddy');sent.clear()
A.unban('Recruit_1');tr=A.login('Recruit_1','newpassword');A.add_friend(tr,'Buddy');time.sleep(0.3)
assert not any(m['To']=='buddy@example.com' and 'team up' in m['Subject'] for m in sent)  # not confirmed: no social mail
b['emailVerified']=int(time.time());A.decline_friend(tb,'Recruit_1');time.sleep(0.3);n=len(sent);A.add_friend(tr,'Buddy');wait(n+1)  # a new request mails again
m=sent[-1];assert 'Recruit_1 wants to team up' in m['Subject'] and m['List-Unsubscribe']
u2=re.search(r'u=(\w+)&c=social&s=(\w+)',m['List-Unsubscribe']);assert M.check_unsub(u2.group(1),'social',u2.group(2)) and not M.check_unsub(u2.group(1),'social','x')
b['settings']['mailSocial']=False;A.remove_friend(tr,'Buddy');n=len(sent);A.add_friend(tr,'Buddy');time.sleep(0.3);assert len(sent)==n
print('PASS social: only confirmed addresses, one-click unsubscribe signed, setting off = no mail')

# 8. tracker progress: first read remembers, honor up -> honor-up, new rank -> rank-up
pid=b['id'];st.data['players'][pid]={'totals':{'score':0}};F.progress([pid]);n=len(sent);assert st.data['players'][pid]['mailed']['honor']==10
st.data['players'][pid]['totals']={'score':1000};F.progress([pid]);wait(n+1);assert 'honor is now 11' in sent[-1]['Subject']
import aac_stats
need=sum(aac_stats.level_cost(l) for l in range(11,21));st.data['players'][pid]['totals']={'score':need+1};n=len(sent);F.progress([pid]);wait(n+1)
assert 'promoted to Private' in sent[-1]['Subject'];n=len(sent);F.progress([pid]);time.sleep(0.2);assert len(sent)==n
print('PASS progress: honor-up, rank-up once per level, nothing on the same level')

# 9. review mode: sign-up pending (no game ticket), approve / reject mails
M.set_config({'review':True});sent.clear();t3=A.register('Newbie','password3','nb@example.com','pl');time.sleep(0.3)
nb=A.find('Newbie');assert nb['review']['status']=='pending'
# the templates' order: 'welcome' with the confirm link at sign-up (no 'under review' mail at the same time), then
# 'email confirmed - enlistment under review' when the address is confirmed, then approved / rejected
wait(1);subs=[x['Subject'] for x in sent];assert any('confirm your email' in s for s in subs) and not any('under review' in s for s in subs),subs
A.confirm_link(re.search(r'/api/mail/verify\?t=([\w-]+)',body_of(sent[-1])).group(1));wait_subject('enlistment under review')
try:A.game_ticket(t3);raise SystemExit('pending account got a ticket')
except AccountError as e:assert e.status==403
A.set_review('Newbie','approved','', 'admin:boss');wait_subject('cleared to deploy');assert A.game_ticket(t3)
assert any(x['label'] for x in M.automations().values()) and len(A.review_queue())==0
M.set_config({'review':False})
print('PASS review: pending blocks the game, approval mailed and unblocks')

# 10. Google / Discord link code for an existing confirmed address
kind,pt=A.oauth_login('google','sub-1','buddy@example.com','Buddy');assert kind=='pending'
cand=A.link_candidate('buddy@example.com','google');assert cand is b;code=A.offer_link(pt,cand)
assert A.link_info(pt)['username']=='Buddy'
try:A.confirm_link_code(pt,'999999' if code!='999999' else '111111');raise SystemExit('wrong link code')
except AccountError:pass
sess=A.confirm_link_code(pt,code);assert A.user(sess) is b and b['identities']['google']=='sub-1'
assert A.oauth_login('google','sub-1')[0]=='session'
print('PASS oauth link: code links Google to the existing account, next sign-in goes straight in')

# 11. custom template from the builder, override of a built-in, limits
html=M.build([{'type':'eyebrow','text':'News'},{'type':'heading','text':'Hello {{username}}'},{'type':'text','text':'Line'},{'type':'button','text':'Play','url':'https://play.aao285.gg/'},
              {'type':'rows','rows':[{'label':'Map','value':'Bridge'}]},{'type':'note','text':'Bye'}],'Preheader')
M.save_template('event-night',{'name':'Event night','subject':'Event for {{username}}','html':html,'category':'news'},'boss')
s,h,_=M.render('event-night',{'username':'Zibi'});assert s=='Event for Zibi' and 'Hello Zibi' in h and 'Preheader' in h and 'aao285.gg/privacy/' in h
M.save_template('welcome',{'subject':'Hi {{username}}','html':M.template('welcome')['html']},'boss');assert M.render('welcome',{'username':'Q'})[0]=='Hi Q'
M.delete_template('welcome');assert 'Welcome to AAO285' in M.render('welcome',{'username':'Q'})[0]
for bad in ('<script>x</script>','<a href="javascript:x">','<img src="data:image/png;base64,AA">'):
    try:M.save_template('bad-one',{'subject':'s','html':bad},'boss');raise SystemExit('bad html saved')
    except mailmod.MailError:pass
for _ in range(5):M.send('lim@example.com','reset-password',{})
assert M.send('lim@example.com','reset-password',{})['status']=='limited'
print('PASS builder: custom template in the house frame, override and back, unsafe HTML refused, hourly limit')

# 12. admin routes (mail_admin.py) through a console stand-in
import mail_admin
class C:
    def __init__(s):s.mail=M;s.accounts=A;s.log=[]
    def audit(s,*a):s.log.append(a)
    def step_up(s,who,code):
        if code!='ok':
            from admin import AdminError;raise AdminError(403,'confirm')
c=C()
st_,b_,_=mail_admin.handle(c,'GET','',{},{},'boss','1.1.1.1');assert b_['config']['senderPassword'] and 'senderPassword' not in json.dumps(b_['config']).replace('"senderPassword": true','')
st_,b_,_=mail_admin.handle(c,'POST','preview',{},{'key':'temp-ban'},'boss','');assert 'Team killing' in M.previews[b_['view']][1]
st_,b_,_=mail_admin.handle(c,'POST','automation',{},{'event':'friend.added','enabled':False},'boss','');assert b_['enabled'] is False
st_,b_,_=mail_admin.handle(c,'POST','test',{},{'key':'rank-up','to':'boss@example.com'},'boss','');assert b_['status']=='queued'
try:mail_admin.handle(c,'POST','send',{},{'key':'event-night','to':'Buddy','code':'no'},'boss','');raise SystemExit('send without step-up')
except Exception as e:assert getattr(e,'status',0)==403
st_,b_,_=mail_admin.handle(c,'POST','send',{},{'key':'event-night','to':'Buddy','code':'ok'},'boss','');assert b_['to']=='buddy@example.com'
assert ('boss','mail.automation','friend.added',{'enabled':False,'template':'friend-request'},'') in c.log
assert 'S3cret-Pw-77' not in (d/'aa-mail.json').read_text() and 'S3cret-Pw-77' in (d/'aa-mail-secrets.json').read_text() and (__import__('os').name=='nt' or (d/'aa-mail-secrets.json').stat().st_mode&0o077==0)
print('PASS admin: overview without passwords, preview, automation toggle audited, test send, send needs step-up; secrets 0600')
print('PASS mail: all checks')
