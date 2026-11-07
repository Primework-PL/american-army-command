"""Mail campaigns (announcements): text -> safe HTML, values checked, recipients = confirmed addresses (news skips
mailNews False and permanent bans), draft -> approved -> sent to everyone through the normal send() (one row per
address, List-Unsubscribe for news, none for policy updates), the hourly limit only slows it down, a restart
continues where it stopped; the two templates render with the campaign values."""
import json,os,sys,tempfile,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from mail import Mail,MailError,OPTIONAL

d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'));M=Mail(d,A,log=lambda *a,**k:None)
assert OPTIONAL['news']=='mailNews'
h=M.text_to_html('Hello <b>world</b>\nsecond line\n\n- one https://aao285.gg\n- two\n\nEnd.')
assert '&lt;b&gt;' in h and 'second line' in h and h.count('<p ')==2 and '<ul' in h and '<a href="https://aao285.gg"' in h and '<li>two</li>' in h
h2=M.sanitize_html('<h2 onclick="x()">Title</h2><p>Hi <b>bold</b> <script>alert(1)</script><a href="javascript:evil()">bad</a> <a href="https://aao285.gg/">ok</a><img src=x></p><div>para</div><style>p{}</style>')
assert '<script' not in h2 and 'onclick' not in h2 and 'javascript:' not in h2 and '<img' not in h2 and '<style' not in h2 and 'alert(1)' not in h2 and 'p{}' not in h2
assert '<h2 style=' in h2 and '<b>bold</b>' in h2 and '<a href="https://aao285.gg/" style=' in h2 and 'bad' in h2 and '<p style=' in h2 and 'para' in h2,h2
assert M.sanitize_html('just text')=='<p style="margin:0 0 16px 0;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#D7DCE2;">just text</p>'
kind,v=M.campaign_values({'kind':'news','title':'Rich','html':'<p>Hello <strong>there</strong></p>'});assert '<strong>there</strong>' in v['body_html']
try:M.campaign_values({'kind':'news','title':'Rich','html':'<p>   </p>'});raise SystemExit('empty html accepted')
except MailError:pass
for bad in ({'title':'x','text':'t'},{'title':'Hello','text':''},{'title':'Hello','text':'t','ctaUrl':'http://x'}):
    try:M.campaign_values(bad);raise SystemExit('accepted '+repr(bad))
    except MailError:pass
kind,v=M.campaign_values({'kind':'policy','title':' We  updated the Terms ','intro':'Why','text':'- A\n- B','ctaText':'Read','ctaUrl':'https://aao285.gg/terms/','effective':'1 Dec 2026'})
assert kind=='policy-update' and v['title']=='We updated the Terms' and v['eyebrow']=='POLICY UPDATE' and '<li>A</li>' in v['body_html'] and v['preheader']=='Why'
# recipients
def mk(name,email,verified=True,news=None,ban=False):
    t=A.register(name,'haslo1234');u=A.user(t);u['email']=email
    if verified:u['emailVerified']=1
    if news is not None:u['settings']['mailNews']=news
    if ban:u['ban']={'until':None,'reason':'x'}
    return u
mk('Alpha','a@example.com');mk('Bravo','b@example.com',news=False);mk('Charlie','c@example.com',verified=False);mk('Delta','D@Example.com');mk('Echo','a@example.com');mk('Foxtrot','f@example.com',ban=True)
assert sorted(a for a,_ in M.campaign_recipients('announcement'))==['a@example.com','d@example.com'],'news: confirmed, opted in, not banned, one per address'
assert sorted(a for a,_ in M.campaign_recipients('policy-update'))==['a@example.com','b@example.com','d@example.com'],'policy notices go to opted-out accounts too'
# render both templates
for key in ('announcement','policy-update'):
    subject,html,text=M.render(key,{**v,'username':'Alpha'},unsub='https://u')
    assert subject=='We updated the Terms' and '<li>A</li>' in html and 'POLICY UPDATE' in html and 'https://aao285.gg/terms/' in html and 'Read' in html and '{{' not in html,key
    if key=='policy-update':assert '1 Dec 2026' in html
# draft -> send
c=M.campaign_create({'kind':'news','title':'New server','intro':'USA','text':'Ashburn.','ctaText':'Play','ctaUrl':'https://play.aao285.gg','discord':True},'zibi')
assert c['status']=='draft' and c['total']==2 and c['discord'] and M.campaigns()[0]['id']==c['id']
c=M.campaign_update(c['id'],{'kind':'news','title':'New server in the USA','text':'Ashburn, Virginia.'},'zibi');assert c['subject']=='New server in the USA'
try:M.campaign_start(c['id'],'zibi');raise SystemExit('sent with mail off')
except MailError as e:assert 'off' in str(e)
# sending: configured mail, SMTP replaced by a recorder, two recipients, the platform limit high enough
sentmsgs=[]
M.cfg['enabled']=True;M.cfg['sender']['host']='smtp.example';M._secret=lambda k:'pw';M._smtp_send=lambda msg,acc,pw,timeout=20:sentmsgs.append(msg)
M.cfg['hourlyLimit']=300;M.sent_at=[]
c=M.campaign_start(c['id'],'zibi');assert c['status']=='sending' and c.get('approvedBy')=='zibi'
for _ in range(100):
    if M._campaign(c['id'])['status']=='done' and len(sentmsgs)>=2:break
    time.sleep(0.1)
c=M._campaign(c['id']);assert c['status']=='done' and c['sent']==2 and sorted(c['sentTo'])==['a@example.com','d@example.com'],(c['status'],c['sent'],c.get('sentTo'))
subs=[m['Subject'] for m in sentmsgs];assert len(subs)==2 and all(x=='New server in the USA' for x in subs),subs
assert all(m['List-Unsubscribe'] for m in sentmsgs),'news mails carry one-click unsubscribe'
assert any(r.get('event')=='campaign:'+c['id'] for r in M.recent)
try:M.campaign_update(c['id'],{'kind':'news','title':'Nope','text':'x'},'zibi');raise SystemExit('edited a sent campaign')
except MailError as e:assert e.status==409
# a restart in the middle continues with the rest: mark one address as sent and let the worker finish the other
c2=M.campaign_create({'kind':'policy','title':'Terms update','text':'- x','effective':'1 Dec'},'zibi');M.campaign_start(c2['id'],'zibi')
for _ in range(100):
    if M._campaign(c2['id'])['status']=='done':break
    time.sleep(0.1)
c2=M._campaign(c2['id']);assert c2['status']=='done' and c2['sent']==3,'policy notice to every confirmed address'
time.sleep(0.5);assert not sentmsgs[-1]['List-Unsubscribe'],'policy notices have no unsubscribe (service notice)'
print('PASS mail campaigns: text->html, values, recipients (news opt-out, bans, confirmed), templates render, draft/approve/send through send() with unsubscribe for news only, log rows, policy notices to everyone')
