"""Record a donation by hand until payments are connected: thanks the donor in the launcher chat.
Usage: python3 donation.py <player name> <amount USD> [message] [--anonymous]
Run where the launcher keeps its data (outputs/aa-chat.json next to the repo), with the launcher stopped or not:
the chat file is re-read by the running server only after a restart, so prefer the admin panel once it exists."""
import sys,os
from pathlib import Path
from chat import Chat
args=[a for a in sys.argv[1:] if a!='--anonymous'];anon='--anonymous' in sys.argv
if len(args)<2:sys.exit(__doc__)
chat=Chat(str(Path(__file__).resolve().parents[2]/'outputs'/'aa-chat.json'))
m=chat.donation(args[0],args[1],' '.join(args[2:]),anonymous=anon)
print('posted',m)
