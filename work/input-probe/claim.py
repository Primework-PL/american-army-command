"""Admin tool: hand an imported AATracker account to its real owner (after checking who they are, e.g. on Discord).
Sets a password so the owner can sign in with that player name; their AATracker history stays on the account.
Usage: python3 claim.py <player name> <new password>   (at least 8 characters; the player can change it later)
Stop the launcher server first or restart it afterwards, so it reloads the accounts file."""
import secrets,sys
from pathlib import Path
from accounts import Accounts
if len(sys.argv)!=3:raise SystemExit(__doc__)
name,password=sys.argv[1],sys.argv[2]
if len(password)<8:raise SystemExit('Password must have at least 8 characters')
A=Accounts(Path(__file__).resolve().parents[2]/'outputs'/'aa-accounts.json')
u=A.data['users'].get(name.lower())
if not u:raise SystemExit('No player with this name')
if not u.get('imported'):raise SystemExit('This account was not imported; it already has an owner')
with A.lock:
    u['salt']=secrets.token_hex(16);u['hash']=A._hash(password,u['salt']);u['imported']['claimed']=True;A._save()
print(f'{u["username"]} can now sign in with the new password (AATracker history kept).')
