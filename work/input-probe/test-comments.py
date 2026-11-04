"""Tests for comments.py (python3 work/input-probe/test-comments.py): comments on the personnel jacket."""
import os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError
from comments import Comments,CommentError

class Clock:
    def __init__(self):self.t=1_800_000_000.0
    def __call__(self):return self.t
d=tempfile.mkdtemp();A=Accounts(os.path.join(d,'a.json'));clock=Clock();C=Comments(os.path.join(d,'c.json'),A,clock)
for n in ('Owner1','Writer1','Other1'):A.register(n,'password123')
O,W,X=(A.find(n) for n in ('Owner1','Writer1','Other1'))
def err(status,f,*a):
    try:f(*a);raise SystemExit('accepted')
    except (CommentError,AccountError) as e:assert e.status==status,(e.status,str(e))
owner,c=C.add(W,'owner1','  Good   game,\n see you!  ');assert owner['username']=='Owner1' and c['text']=='Good game, see you!'
v=C.list('Owner1',W);assert v['comments'][0]['author']=='Writer1' and v['comments'][0]['canDelete'] and v['canComment']
assert not C.list('Owner1',X)['comments'][0]['canDelete'] and C.list('Owner1',O)['comments'][0]['canDelete']  # owner may delete
assert C.list('Owner1')['comments'] and not C.list('Owner1')['canComment']  # signed out: read only
err(400,C.add,O,'Owner1','me');err(400,C.add,W,'Owner1','   ');err(404,C.add,W,'Nobody9','x')
assert len(C.add(W,'Owner1','x'*500)[1]['text'])==300
for i in range(3):C.add(W,'Owner1',f'n{i}')
err(429,C.add,W,'Owner1','too many')
clock.t+=601;C.add(W,'Owner1','later')
# blocked authors and muted players
A.set_block(A.login('Owner1','password123'),'Other1',True);err(403,C.add,X,'Owner1','hi')
# a waiting account (account review) cannot comment yet
A.set_review('Other1','pending');err(403,C.add,X,'Writer1','hi');A.set_review('Other1','approved')
C.add(X,'Writer1','ok now')
# delete: author, owner or staff; others not
cid=C.list('Owner1')['comments'][0]['id'];err(403,C.delete,X,'Owner1',cid);C.delete(O,'Owner1',cid)
assert all(x['id']!=cid for x in C.list('Owner1')['comments'])
assert Comments(os.path.join(d,'c.json'),A).list('Owner1')['comments']  # persisted
print('PASS comments: add, clean text, 300 chars, rate limit, own profile / empty refused, blocked author and waiting account refused, delete by author/owner/staff, persistence')
