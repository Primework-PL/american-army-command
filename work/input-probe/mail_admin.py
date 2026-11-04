"""Admin console routes for Mail (admin.aao285.gg > Mail): overview, templates (preview, edit, builder, test send),
automations, the send log, the admin@ inbox, settings (SMTP / IMAP accounts) and account review.

Called by AdminConsole._handle for /api/admin/mail[/...] with the signed-in admin (who). Changes are audited; saving
mailbox passwords and sending to players need the step-up confirmation (2FA code or admin password)."""
import re,secrets,time
from mail import MailError,CATALOG,EVENTS,WAITING,EMAIL

def view(M,html):
    """Keep a rendered document for 10 minutes; the console shows it in a sandboxed frame (/api/admin/mail/render/<id>)."""
    if not hasattr(M,'previews'):M.previews={}
    now=time.time();M.previews={k:v for k,v in M.previews.items() if v[0]>now};vid=secrets.token_hex(8);M.previews[vid]=(now+600,html);return vid
def handle(console,method,rest,query,body,who,ip):
    M=console.mail;A=console.accounts;audit=lambda act,target='',detail=None:console.audit(who,act,target,detail,ip)
    try:
        if method=='GET':
            if rest=='':
                return 200,{'config':M.public_config(),'stats':M.stats(),'automations':list(M.automations().values()),
                            'templates':len(M.templates()),'review':len(A.review_queue()),'recent':M.history({'limit':8})},None
            if rest=='templates':return 200,{'templates':M.templates(),'catalog':sorted(CATALOG)},None
            m=re.fullmatch(r'template/([a-z0-9-]+)',rest)
            if m:return 200,M.template(m.group(1)),None
            if rest=='automations':return 200,{'automations':list(M.automations().values()),'stats':M.stats(),'templates':[{'key':t['key'],'name':t['name']} for t in M.templates()]},None
            if rest=='log':return 200,{'rows':M.history(query),'events':sorted(EVENTS)},None
            if rest=='settings':return 200,M.public_config(),None
            if rest=='inbox':return 200,{'folder':query.get('folder','INBOX'),'messages':M.inbox(query.get('folder','INBOX'),int(query.get('limit') or 50))},None
            if rest=='inbox/folders':return 200,{'folders':M.folders()},None
            m=re.fullmatch(r'inbox/(\d+)',rest)
            if m:
                r=M.read(m.group(1),query.get('folder','INBOX'))
                if r.get('html'):r['view']=view(M,r.pop('html'))
                return 200,r,None
            if rest=='review':return 200,{'rows':A.review_queue(),'enabled':bool(M.cfg.get('review'))},None
            m=re.fullmatch(r'render/([a-f0-9]{16})',rest)
            if m:
                h=M.previews.get(m.group(1))
                return (200,{'__html__':h[1]},None) if h and h[0]>time.time() else (404,{'__html__':'<p>Preview expired</p>'},None)
            raise MailError(404,'Unknown mail address')
        # ---------- POST ----------
        if rest=='preview':
            # a saved template (key) or a draft (subject + html or builder blocks) with sample / given values
            if body.get('blocks') is not None:html=M.build(body.get('blocks'),body.get('preheader',''));subject=str(body.get('subject') or '')
            elif body.get('html') is not None:html=str(body['html']);subject=str(body.get('subject') or '')
            else:
                t=M.template(str(body.get('key')));sample={**t['sample'],**(body.get('values') or {})}
                s,h,x=M.render(t['key'],sample);return 200,{'subject':s,'view':view(M,h),'text':x,'vars':t['vars'],'size':len(h)},None
            # render a draft without saving: through a temporary custom entry
            vals=body.get('values') if isinstance(body.get('values'),dict) else {}
            from mail import VAR,esc,text_of
            v={**vals,'asset_url':M.cfg['assetUrl'].rstrip('/')}
            out=VAR.sub(lambda mm:esc(v.get(mm.group(1),'{{'+mm.group(1)+'}}')),html)
            return 200,{'subject':VAR.sub(lambda mm:str(v.get(mm.group(1),'{{'+mm.group(1)+'}}')),subject),'view':view(M,out),'html':html,'text':text_of(out),'size':len(out),'vars':sorted(set(VAR.findall(html+' '+subject))-{'asset_url'})},None
        if rest=='build':return 200,{'html':M.build(body.get('blocks'),body.get('preheader',''))},None
        if rest=='template':
            data=dict(body)
            if isinstance(body.get('blocks'),list):data['html']=M.build(body['blocks'],body.get('preheader',''))
            t=M.save_template(body.get('key'),data,who);audit('mail.template.save',t['key'],{'custom':t['custom'],'subject':t['subject']});return 200,t,None
        if rest=='template/delete':
            M.delete_template(str(body.get('key')));audit('mail.template.delete',str(body.get('key')));return 200,{'ok':True},None
        if rest=='automation':
            a=M.set_automation(str(body.get('event')),body.get('enabled'),body.get('template'));audit('mail.automation',a['event'],{'enabled':a['enabled'],'template':a['template']});return 200,a,None
        if rest=='test':
            # test send of a template with its sample values to an admin's own address
            to=str(body.get('to') or '').strip();t=M.template(str(body.get('key')))
            row=M.send(to,t['key'],{**t['sample'],**(body.get('values') or {})},event='test',by=who);audit('mail.test',t['key'],{'to':to,'status':row['status']});return 200,row,None
        if rest=='send':
            # one mail to a player (by name) or an address, e.g. an answer to an appeal with a custom template
            console.step_up(who,body.get('code'))
            target=str(body.get('to') or '').strip();user=None
            if not EMAIL.match(target):
                user=A.find(target)
                if not user or not user.get('email'):raise MailError(400,'No such player with an email address')
                target=user['email']
            t=M.template(str(body.get('key')));vals={'username':user['username'] if user else '',**(body.get('values') or {})}
            row=M.send(target,t['key'],vals,event='manual',user=user,by=who);audit('mail.send',t['key'],{'to':target,'player':user['username'] if user else None,'status':row['status']});return 200,row,None
        if rest=='settings':
            if body.get('senderPassword') or body.get('inboxPassword'):console.step_up(who,body.get('code'))
            c=M.set_config({k:v for k,v in body.items() if k!='code'})
            audit('mail.settings','',{'enabled':c['enabled'],'review':c['review'],'senderPassword':bool(body.get('senderPassword')),'inboxPassword':bool(body.get('inboxPassword'))});return 200,c,None
        if rest=='settings/test':
            try:r=M.test_connection('inbox' if body.get('which')=='inbox' else 'sender')
            except MailError:raise
            except Exception as e:raise MailError(502,'Connection failed: '+str(e)[:200])
            return 200,r,None
        if rest=='inbox/reply':
            row=M.compose(body.get('to'),body.get('subject'),body.get('text'),reply_uid=str(body.get('uid') or '') or None,folder=body.get('folder','INBOX'),who=who)
            audit('mail.reply',row['to'],{'subject':row['subject']});return 200,row,None
        if rest=='inbox/compose':
            row=M.compose(body.get('to'),body.get('subject'),body.get('text'),who=who);audit('mail.compose',row['to'],{'subject':row['subject']});return 200,row,None
        if rest=='inbox/trash':
            r=M.trash(str(body.get('uid')),body.get('folder','INBOX'));audit('mail.trash',str(body.get('uid')));return 200,r,None
        if rest=='review':
            st=str(body.get('status'));reason=' '.join(str(body.get('reason') or '').split())[:300]
            if st=='rejected' and len(reason)<3:raise MailError(400,'Give a reason (the player gets it by email)')
            r=A.set_review(str(body.get('player')),st,reason,'admin:'+who);audit('review.'+st,str(body.get('player')),{'reason':reason});return 200,r,None
        raise MailError(404,'Unknown mail action')
    except MailError as e:
        from admin import AdminError
        raise AdminError(e.status,str(e))
