"""Chat features: replies (quote snapshot), reactions (toggle, counts, names, mine), hide (players get no text, staff do),
delete (tombstone in poll), revision-based poll (updates, deleted, reset), duplicate and link limits, persistence."""
import os,sys,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from chat import Chat,ChatError,REACTIONS
d=tempfile.mkdtemp();p=os.path.join(d,'c.json');c=Chat(p)
a={'username':'Sarge','id':'a1','country':'pl'};b={'username':'Rook','id':'b2'}
def err(f,status):
 try:f();raise SystemExit('expected %d'%status)
 except ChatError as e:assert e.status==status,(e.status,str(e))
m1=c.post(a,'hello all',now=100);s=c.poll(0,0,'b2');assert [x['text'] for x in s['messages']]==['hello all'] and s['rev']==m1['rev'] and 'uid' not in s['messages'][0]
r=c.post(b,'hi '*50,now=101,reply_to=m1['id']);assert r['replyTo']=={'id':m1['id'],'name':'Sarge','text':'hello all','gif':False}
long=c.post(a,'x'*200,now=103);q=c.post(b,'re',now=105,reply_to=long['id']);assert q['replyTo']['text'].endswith('…') and len(q['replyTo']['text'])==121
err(lambda:c.post(b,'gone',now=110,reply_to=999),404)
err(lambda:c.post(a,'hello all',now=120),429)          # same text within 30 s
c.post(a,'hello all',now=140)                            # fine after 30 s
err(lambda:c.post(a,'a http://1 http://2 http://3 http://4',now=150),400)
err(lambda:c.post(a,'',now=160),400)
rev=c.poll(0,0)['rev'];last=c.poll(0,0)['messages'][-1]['id']
c.react(b,m1['id'],'👍');c.react(a,m1['id'],'👍');c.react(a,m1['id'],'🔥')
s=c.poll(last,rev,'b2');u=[x for x in s['updates'] if x['id']==m1['id']][0]
thumbs=[x for x in u['reactions'] if x['e']=='👍'][0];assert thumbs['n']==2 and thumbs['mine'] and set(thumbs['names'])=={'Sarge','Rook'}
c.react(b,m1['id'],'👍');u=c.view(c.get(m1['id']),'b2');assert [x for x in u['reactions'] if x['e']=='👍'][0]=={'e':'👍','n':1,'names':['Sarge'],'mine':False}
err(lambda:c.react(b,m1['id'],'💩'),400);err(lambda:c.react(b,999,'👍'),404)
assert len(REACTIONS)==8
z={'username':'Spam','id':'z9'}
for i in range(20):c.react(z,r['id'],REACTIONS[i%8],now=500+i*.1)
err(lambda:c.react(z,r['id'],'👍',now=502),429)
for e in REACTIONS:
 if e in (c.get(r['id']).get('reactions') or {}):c.react(z,r['id'],e,now=600)
# hide: players see no text and no quote text; staff see everything
rev=c.poll(0,0)['rev'];c.hide(m1['id'],'Mod')
s=c.poll(last,rev,'b2');hid=[x for x in s['updates'] if x['id']==m1['id']][0];assert hid['hidden'] and hid['text']=='' and not hid['reactions'] and 'hiddenBy' not in hid
rq=[x for x in s['updates'] if x['id']==r['id']][0];assert rq['replyTo']['text']=='' and rq['replyTo']['hidden']
st=c.view(c.get(m1['id']),staff=True);assert st['text']=='hello all' and st['hiddenBy']=='Mod'
assert c.view(c.get(r['id']),staff=True)['replyTo']['text']=='hello all'
err(lambda:c.react(b,m1['id'],'👍'),404);err(lambda:c.post(b,'reply hidden',now=600,reply_to=m1['id']),404)
c.hide(m1['id'],'Mod',False);assert not c.view(c.get(m1['id'])).get('hidden') and 'hidden' not in c.get(r['id'])['replyTo']
# delete: tombstone and quote cleared
rev=c.poll(0,0)['rev'];assert c.delete(m1['id']) and not c.delete(m1['id'])
s=c.poll(last,rev);assert m1['id'] in s['deleted'] and [x for x in s['updates'] if x['id']==r['id']][0]['replyTo']=={'id':m1['id'],'name':'Sarge','text':'','deleted':True}
# a client ahead of the server (data reset) is told to reload
assert c.poll(10**6,0)['reset'] and not c.poll(0,0)['reset']
# persistence keeps revision and tombstones
c2=Chat(p);assert c2.rev==c.rev and c2.poll(last,rev)['deleted']==[m1['id']]
# decorate hook
s=c2.poll(0,0,decorate=lambda o,m:o.__setitem__('badge',{'tag':'X'}) if m.get('uid')=='a1' else None)
assert all(('badge' in x)==(x['name']=='Sarge') for x in s['messages'])
print('PASS chat features: replies, reactions, hide/unhide, delete, revision poll, duplicate and link limits, persistence')
