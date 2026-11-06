"""Removes the generated test accounts (owner, 6 Nov 2026: "usuń z archiwum tych testowych"): names like Konrad76hj,
P_xcf8qon, A_u37wzk, Alpha_9sxc, Bravo_7cxf, Jan.Tester, dmtestN, playtestN, created before 4 Nov 2026, no staff role and
no tracked playtime. Their stats records go too. Uses the same Accounts.delete_user as the admin console.

Run on the VDS while aac-launcher is STOPPED (the service keeps the data in memory and would write the old state back):
   sudo -u aac python3 prune-test-accounts.py [--apply]      (without --apply: only lists what would go)
Copy aac.db first. The wrapper aac-prune-test-accounts does stop / backup / apply / start when nobody plays."""
import os,re,sys,time
from pathlib import Path
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from accounts import Accounts
from stats_api import Stats
DATA=Path(os.environ.get('AAC_DATA') or Path(__file__).resolve().parent/'outputs')
PAT=re.compile(r'^(Konrad\w{4}|[A-Z]_\w{5,7}|Jan\.Tester|dmtest\d|playtest\d|Alpha_\w{4}|Bravo_\w{4})$')
CUT=time.mktime(time.strptime('2026-11-04','%Y-%m-%d'))
apply='--apply' in sys.argv
A=Accounts(DATA/'aa-accounts.json');S=Stats(DATA/'aa-stats.json',A)
def played(u):
    r=S.data['players'].get(A.account_id(u)) or {};return bool((r.get('totals') or {}).get('seconds') or (r.get('bots') or {}).get('seconds'))
gone=[u for u in list(A.data['users'].values()) if PAT.match(u['username']) and u.get('created',0)<CUT and not (u.get('staff') or {}).get('role') and not played(u)]
print(f"{len(gone)} test accounts of {len(A.data['users'])} ({'deleting' if apply else 'dry run'})")
for u in gone:
    pid=A.account_id(u)
    if apply:
        A.delete_user(u['username']);S.data['players'].pop(pid,None)
    else:print(' ',u['username'])
if apply:
    S._save();print('done:',len(A.data['users']),'accounts left,',len(S.data['players']),'stats records')
