"""The admin console (admin.aao285.gg, nginx root = admin/) uses the play launcher's look 1:1: the same design tokens,
fonts, flags, map pictures, logo and background. nginx serves only admin/, so these are copies of the launcher's files,
kept identical by this script (git stores identical files once).
   python3 sync-admin-assets.py          copy launcher -> admin
   python3 sync-admin-assets.py --check  exit 1 when a copy differs (npm test)"""
import filecmp,os,shutil,sys
HERE=os.path.dirname(os.path.abspath(__file__));L=os.path.join(HERE,'launcher');A=os.path.join(HERE,'admin')
FILES=[('tokens.css','tokens.css'),('fonts.css','fonts.css'),('assets/img/aao285-logo.png','assets/img/aao285-logo.png'),('assets/img/aao285-emblem.png','assets/img/aao285-emblem.png'),('assets/img/winter-fortress.jpg','assets/img/winter-fortress.jpg')]
DIRS=['assets/fonts','assets/flags','assets/maps']
def pairs():
    for s,d in FILES:yield os.path.join(L,s),os.path.join(A,d)
    for d in DIRS:
        src=os.path.join(L,d)
        for f in sorted(os.listdir(src)):
            # files only: launcher/assets/flags/png (the Classic XP launcher's PNG flags) is not an admin asset
            if not f.startswith('.') and os.path.isfile(os.path.join(src,f)):yield os.path.join(src,f),os.path.join(A,d,f)
def extra():
    """Files in the admin copies that the launcher no longer has."""
    for d in DIRS:
        dst=os.path.join(A,d)
        if os.path.isdir(dst):
            for f in os.listdir(dst):
                if not os.path.isfile(os.path.join(L,d,f)):yield os.path.join(dst,f)
check='--check' in sys.argv;bad=[]
for s,d in pairs():
    if os.path.exists(d) and filecmp.cmp(s,d,shallow=False):continue
    if check:bad.append(os.path.relpath(d,HERE));continue
    os.makedirs(os.path.dirname(d),exist_ok=True);shutil.copyfile(s,d)
for x in extra():
    if check:bad.append(os.path.relpath(x,HERE)+' (not in launcher)')
    else:os.remove(x)
if check:
    if bad:sys.exit('admin assets differ from the launcher (run python3 work/input-probe/sync-admin-assets.py):\n  '+'\n  '.join(bad[:20]))
    print('PASS admin assets match the launcher')
else:print('admin assets synced')
