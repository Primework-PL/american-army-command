"""Admin tool: grant or remove VIP (donor) status. VIP shows a badge next to the name, highlights chat messages and opens
the private Discord channel; it gives no in-game advantage.
Usage: python3 vip.py <player> <days>   (days 0 removes VIP; days add to an active VIP period)"""
import sys,time
from pathlib import Path
from accounts import Accounts
if len(sys.argv)!=3:raise SystemExit(__doc__)
A=Accounts(Path(__file__).resolve().parents[2]/'outputs'/'aa-accounts.json')
until=A.set_vip(sys.argv[1],float(sys.argv[2]))
print(sys.argv[1],'VIP until '+time.strftime('%Y-%m-%d',time.localtime(until)) if until else 'VIP removed')
