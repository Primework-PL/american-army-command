import sys,tempfile,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts,AccountError
d=tempfile.mkdtemp();a=Accounts(os.path.join(d,'a.json'))
t=a.register('Sgt_Test','haslo1234');u=a.user(t);assert u['username']=='Sgt_Test' and 'haslo' not in str(u)
try:a.register('sgt_test','haslo1234');raise SystemExit('duplicate allowed')
except AccountError as e:assert e.status==409
try:a.login('Sgt_Test','zle');raise SystemExit('bad password accepted')
except AccountError as e:assert e.status==401
a.update_settings(t,{'resolution':'1280x720','ini':{'User.ini':'[Engine.Input]\nX=1\n'}});a.heartbeat(t,'game');assert a.servers()[0]['players']==1
try:a.update_settings(t,{'ini':{'../evil.ini':'x'}});raise SystemExit('bad ini name accepted')
except AccountError as e:assert e.status==400
a.register('Druh','haslo1234');a.add_friend(t,'druh');assert a.user(t)['friends']==['Druh']
tk=a.game_ticket(t);assert a.redeem_ticket('sgt_test',tk)['username']=='Sgt_Test'
try:a.redeem_ticket('Sgt_Test',tk);raise SystemExit('ticket reused')
except AccountError as e:assert e.status==401
tk=a.game_ticket(t)
try:a.redeem_ticket('Druh',tk);raise SystemExit('ticket for another user')
except AccountError:pass
a.logout(t)
try:a.user(t);raise SystemExit('session survived logout')
except AccountError:pass
b=Accounts(os.path.join(d,'a.json'));assert b.login('Sgt_Test','haslo1234')
print('PASS accounts: registration, duplicate names, password check, sessions, settings/ini validation, friends, presence count, one-use game tickets, persistence')
