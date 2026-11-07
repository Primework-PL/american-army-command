"""Honor and rank from AATracker.net for players who have the same nick there (owner, 7 Nov 2026: "update only honor
and rank, kills stay from zero, keep the tracks that exist").

Input: a JSON file {our account name: {"name": AATracker nick, "honor": 84, "progress": 91, "scoreNeeded": 3688,
"vHonor": 84, "since": "08/06/2023"}}. Every listed account gets stats record field honorOverride; totals, matches and
maps are not touched. stats_api._legacy shows the honor level, progress and the rank from it (no AAC_AATRACKER_LEGACY
needed); aa-server reads the level over /api/stats/player/<name> and sets it in the game.
Usage: python3 aatracker_honor.py <mapping.json> [--remove]   (run with aac-launcher stopped: it holds the store in memory)"""
import json,os,sys
from pathlib import Path

def apply(mapping,A,S,remove=False):
    done=[]
    for our,info in mapping.items():
        u=A.data['users'].get(str(our).lower())
        if not u:print('no account:',our);continue
        pid=A.account_id(u);rec=S.data['players'].setdefault(pid,{})
        if remove:rec.pop('honorOverride',None)
        else:rec['honorOverride']={'source':'aatracker.net','name':info.get('name',our),'honor':int(info['honor']),'progress':info.get('progress'),
                                   'scoreNeeded':info.get('scoreNeeded'),'vHonor':info.get('vHonor'),'since':info.get('since')}
        done.append(our)
    S._save();return done

if __name__=='__main__':
    if len(sys.argv)<2:raise SystemExit(__doc__)
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
    from accounts import Accounts
    from stats_api import Stats
    out=Path(__file__).resolve().parents[2]/'outputs'
    A=Accounts(out/'aa-accounts.json');S=Stats(out/'aa-stats.json',A)
    mapping=json.load(open(sys.argv[1]))
    done=apply(mapping,A,S,remove='--remove' in sys.argv)
    for n in done:print(n,'->',S.player(n)['stats']['honor']['level'],S.player(n)['stats']['rank']['abbr'])
    print(len(done),'updated')
