"""Tests for suggestions.py (python3 work/input-probe/test-suggestions.py): Suggest a change, votes, staff answers,
plus the play-side account approval power (staff.py account.review)."""
import os,sys,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from suggestions import Suggestions,SuggestionError
from staff import PERMS

class Clock:
    def __init__(self):self.t=1_800_000_000.0
    def __call__(self):return self.t
def err(status,f,*a,**k):
    try:f(*a,**k);raise SystemExit('accepted')
    except SuggestionError as e:assert e.status==status,(e.status,str(e))
d=tempfile.mkdtemp();clock=Clock();S=Suggestions(os.path.join(d,'s.json'),clock)
A={'id':'a1','username':'Alpha'};B={'id':'b2','username':'Bravo'};C={'id':'c3','username':'Charlie'}
err(400,S.submit,A,{'category':'nope','title':'Better server list','text':'Show the ping first please'})
err(400,S.submit,A,{'category':'launcher','title':'short','text':'Show the ping first please'})
err(400,S.submit,A,{'category':'launcher','title':'Better server list','text':'too short'})
s1=S.submit(A,{'category':'launcher','title':'  Better   server list ','text':'Show the ping\n\n\n\nfirst please'})
assert s1['title']=='Better server list' and s1['text']=='Show the ping\n\nfirst please' and s1['votes']==1 and s1['voted'] and s1['mine'] and s1['status']=='new'
err(429,S.submit,A,{'category':'game','title':'Second idea here','text':'Something else to change'})  # 60 s gap
clock.t+=61;S.submit(A,{'category':'game','title':'Second idea here','text':'Something else to change'})
clock.t+=61;S.submit(A,{'category':'maps','title':'Third idea here','text':'Something else to change'})
clock.t+=61;err(429,S.submit,A,{'category':'maps','title':'Fourth idea here','text':'Something else to change'})  # 3 per hour
# votes: once per account, can be taken back; sorted by votes
S.vote(B,s1['id']);S.vote(B,s1['id']);assert S.board(B)['items'][0]['id']==s1['id'] and S.board(B)['items'][0]['votes']==2 and S.board(B)['items'][0]['voted']
assert not S.board(C)['items'][0]['voted'];S.vote(B,s1['id'],on=False);assert S.get(s1['id'])['voters']==['a1']
assert [x['title'] for x in S.board(None,sort='new')['items']][0]=='Third idea here' and S.board(A,mine=True)['items'] and not S.board(B,mine=True)['items']
assert [x['category'] for x in S.board(None,category='maps')['items']]==['maps']
# staff: status and public answer; the author gets 'unseen'; done closes voting; hidden only for staff and the author
v,ch=S.update(s1['id'],'Zibi',status='planned',answer='Good one, on the list');assert ch['status']==['new','planned'] and v['answer']=='Good one, on the list' and v['answerBy']=='Zibi'
assert S.unseen(A)==1;S.mark_seen(A);assert S.unseen(A)==0
err(400,S.update,s1['id'],'Zibi',status='maybe')
S.update(s1['id'],'Zibi',status='done');err(400,S.vote,C,s1['id'])
hid=S.board(None,sort='new')['items'][0]['id'];S.update(hid,'Zibi',hidden=True)
assert all(x['id']!=hid for x in S.board(C)['items']) and any(x['id']==hid for x in S.board(A)['items']) and any(x['id']==hid for x in S.board(None,staff=True)['items'])
err(404,S.vote,C,hid)
assert S.board(None,staff=True)['counts']['done']==1 and 'history' in S.board(None,staff=True)['items'][0]
assert Suggestions(os.path.join(d,'s.json')).get(s1['id'])['answer']=='Good one, on the list'  # persisted
S.delete(hid);assert S.get(hid) is None
# Staff powers: every staff role manages suggestions; account approvals for Game Admin and up only
assert all('idea.manage' in PERMS[r] for r in ('chat_mod','moderator','game_admin','head_admin','owner')) and 'idea.manage' not in PERMS['player']
assert [r for r in PERMS if 'account.review' in PERMS[r]]==['game_admin','head_admin','owner']
print('PASS suggestions: categories and lengths, rate limit, votes once and back, top/new/mine/category, staff status and answer, unseen, voting closed when done, hidden for others, persistence, delete; staff powers idea.manage and account.review')
