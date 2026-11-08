"""Chat: sender from the account, length and control characters, rate limit, since(), persistence."""
import os,sys,tempfile;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from chat import Chat,ChatError
d=tempfile.mkdtemp();p=os.path.join(d,'c.json');c=Chat(p);u={'username':'Sarge','country':'pl'};v={'username':'Rook'}
m=c.post(u,'  hello\x07 world ',now=100);assert m['text']=='hello world' and m['name']=='Sarge' and m['country']=='pl' and m['id']==1
for bad in ['','   ','x'*1001,None]:
 try:c.post(v,bad,now=200);raise SystemExit('bad message accepted: '+repr(bad))
 except ChatError as e:assert e.status==400
try:c.post(u,'again',now=100.5);raise SystemExit('rate limit (1/s) not applied')
except ChatError as e:assert e.status==429
for i in range(4):c.post(u,'m%d'%i,now=101+i*1.1)
try:c.post(u,'sixth',now=106);raise SystemExit('rate limit (5/10s) not applied')
except ChatError as e:assert e.status==429
assert [x['text'] for x in c.since(3)]==['m2','m3']
c2=Chat(p);assert c2.since(0)[-1]['text']=='m3' and c2.post(v,'hi',now=300)['id']==6
w={'username':'Donor','vip':True};assert c2.post(w,'vip here',now=400)['vip'] is True and 'vip' not in c2.post(v,'plain',now=500)
print('PASS chat: account name as sender, cleaning and length, rate limits, since(), persistence')
# line breaks (owner, 8 Nov 2026): kept, CRLF normalised, at most 2 empty lines in a row and 20 lines, control chars gone
from chat import clean_multiline
assert clean_multiline('a\r\nb\rc')=='a\nb\nc' and clean_multiline('a\n\n\n\n\nb')=='a\n\n\nb' and clean_multiline('  \n x \x07\n\n')=='x'
assert len(clean_multiline('\n'.join('l%d'%i for i in range(40))).split('\n'))==20
print('PASS chat line breaks')
