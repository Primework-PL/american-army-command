#!/bin/bash
# deploy-ingame-ui.sh: puts the staged in-game menu package (Skin 1 = design/f1-menu archive 8) live. Run ON the VDS as root,
# only after the owner said "deploy" (DEVICE-LOG [MAC] 8 Nov). Steps:
#  1. checks the staged package /root/stage-skin-AAO285UI.u against the expected sha256 (argument 1)
#  2. backs up game-root files.json, raw-files.json, pac-manifest.json and the live package to /root/backup-ingame-ui-<time>
#  3. installs the package, updates size in files.json and size+sha256 in pac-manifest.json (raw-files.json already lists it)
#  4. optional --enable pl1,pl2,dm: sets AAC_GAME_UI=1 for those servers (pl*.env, aac-dm-preview drop-in)
#  5. restarts with aac-safe-restart --wait (waits until nobody plays). Code (aa-server.mjs etc.) must be rsynced from main FIRST:
#     aa-server.mjs with AAC_GAME_UI=1 starts the game class AAO285UI.AAOGame, which only exists in the new package.
set -euo pipefail
want=${1:?usage: deploy-ingame-ui.sh <sha256> [--enable pl1,pl2,dm]}; enable=""
[ "${2:-}" = "--enable" ] && enable=${3:-}
root=/opt/aac/game-root; pkg=/root/stage-skin-AAO285UI.u; rel=System/AAO285UI.u
have=$(sha256sum "$pkg" | cut -d' ' -f1); [ "$have" = "$want" ] || { echo "staged package sha256 $have != $want"; exit 1; }
# the browser page store keys game files by size: a new package with the live size would keep players on the old one
[ "$(stat -c %s "$pkg")" != "$(stat -c %s "$root/raw-files/$rel")" ] || { echo "staged package has the same size as the live one: rebuild (build.py adds a stamp)"; exit 1; }
grep -q 'AAO285UI.AAOGame' /opt/aac/repo/work/input-probe/aa-server.mjs || { echo "aa-server.mjs on the VDS is older than the AAOGame change: rsync the code first"; exit 1; }
bk=/root/backup-ingame-ui-$(date +%Y%m%d-%H%M%S); mkdir -p "$bk"
cp -p "$root/files.json" "$root/raw-files.json" "$root/pac-manifest.json" "$root/raw-files/$rel" "$bk/"
install -m 644 -o aac -g aac "$pkg" "$root/raw-files/$rel"
python3 - "$root" "$rel" "$want" <<'PY'
import json,os,sys,time
root,rel,sha=sys.argv[1:4]; size=os.path.getsize(os.path.join(root,'raw-files',rel))
def save(name,value):
    tmp=os.path.join(root,name+'.ui-tmp'); open(tmp,'w').write(json.dumps(value,separators=(',',':'))); os.chmod(tmp,0o644); os.replace(tmp,os.path.join(root,name))
f=json.load(open(os.path.join(root,'files.json'))); f[rel]=size; save('files.json',f)
p=json.load(open(os.path.join(root,'pac-manifest.json'))); p['files'][rel]={'size':size,'sha256':sha}; p['generated']=int(time.time()); save('pac-manifest.json',p)
r=json.load(open(os.path.join(root,'raw-files.json')))
if rel not in r: r.append(rel); save('raw-files.json',r)
print('package',rel,size,'bytes')
PY
units=()
for s in ${enable//,/ }; do
  case "$s" in
    pl1|pl2) sed -i 's/^AAC_GAME_UI=.*/AAC_GAME_UI=1/' /opt/aac/servers/$s.env; units+=(aac-game@$s);;
    dm) sed -i 's/AAC_GAME_UI=0/AAC_GAME_UI=1/' /etc/systemd/system/aac-dm-preview.service.d/score.conf; systemctl daemon-reload; units+=(aac-dm-preview);;
  esac
done
echo "backup: $bk"
[ ${#units[@]} -gt 0 ] && /opt/aac/bin/aac-safe-restart "${units[@]}" --wait
echo done
