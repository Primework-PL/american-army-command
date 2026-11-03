"""Set a new password for a player account (when the owner of the account lost it). Run on the server:
   sudo -u aac python3 password-reset.py <player name>
The new password is typed hidden (twice); all sessions of that account are signed out. Restart the launcher
afterwards (systemctl restart aac-launcher) so the running server reads the new password."""
import getpass,json,os,secrets,sys
from pathlib import Path
from accounts import Accounts
if len(sys.argv)!=2:sys.exit(__doc__)
path=Path(__file__).resolve().parents[2]/'outputs'/'aa-accounts.json';a=Accounts(path)
user=a.data['users'].get(sys.argv[1].lower())
if not user:sys.exit('No such player: '+sys.argv[1])
pw=getpass.getpass(f"New password for {user['username']} (min 8 characters): ")
if len(pw)<8:sys.exit('Too short')
if pw!=getpass.getpass('Repeat: '):sys.exit('Passwords differ')
with a.lock:
    user['salt']=secrets.token_hex(16);user['hash']=a._hash(pw,user['salt'])
    a.data['sessions']={t:s for t,s in a.data['sessions'].items() if s['user']!=user['username'].lower()}
    a._save()
print('Password changed for',user['username'],'- now run: systemctl restart aac-launcher')
