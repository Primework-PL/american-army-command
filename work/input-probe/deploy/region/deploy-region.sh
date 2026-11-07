#!/bin/bash
# Sets up or updates an AAO285 regional node from the MAC (docs/REGIONS.md).
#   deploy-region.sh <node ip> [region=us] [web=us.play.aao285.gg] [native host=game-us.aao285.gg]
# First run: creates the tunnel key pair (kept in ~/Documents/AAC-dev-scratch/region-<id>/, never in git), registers
# it on the VDS as the restricted user aacnode, copies the server key, the repo, the game root (from the VDS, 4.5 GB)
# and the three server env files, then runs install-node.sh on the node. Later runs only refresh the repo and units
# and restart the relay (which restarts the game servers: do it when the node is empty).
set -euo pipefail
# SERVERS="us1" limits the game servers put on the node (a 4 GB node runs one server); MM="mm1,mm2" reserves ranked
# match servers on the node (each needs ~2.7 GB too; the env files come from the central's match requests).
NODE="${1:?node ip}"; REGION="${2:-us}"; SERVERS="${SERVERS:-}"; WEB="${3:-$REGION.play.aao285.gg}"; NATIVE="${4:-game-$REGION.aao285.gg}"
VDS=83.168.68.126; VKEY=~/.ssh/aac_server_ed25519; NKEY=~/.ssh/aac_server_ed25519
REPO="$(cd "$(dirname "$0")/../../../.." && pwd)"; SCRATCH=~/Documents/AAC-dev-scratch/region-$REGION
vds(){ ssh -i "$VKEY" root@$VDS "$@"; }
node(){ ssh -i "$NKEY" root@$NODE "$@"; }
mkdir -p "$SCRATCH"

echo "== tunnel key (node -> VDS, port forwarding only)"
if [ ! -f "$SCRATCH/tunnel_ed25519" ]; then ssh-keygen -q -t ed25519 -N '' -C "aac-node-$REGION" -f "$SCRATCH/tunnel_ed25519"; fi
PUB="$(cat "$SCRATCH/tunnel_ed25519.pub")"
vds "id aacnode >/dev/null 2>&1 || useradd --system --create-home --home-dir /var/lib/aacnode --shell /usr/sbin/nologin aacnode
mkdir -p /var/lib/aacnode/.ssh; chmod 700 /var/lib/aacnode/.ssh
grep -qF '$PUB' /var/lib/aacnode/.ssh/authorized_keys 2>/dev/null || echo 'restrict,port-forwarding,permitopen=\"127.0.0.1:8767\" $PUB' >> /var/lib/aacnode/.ssh/authorized_keys
chmod 600 /var/lib/aacnode/.ssh/authorized_keys; chown -R aacnode:aacnode /var/lib/aacnode/.ssh
grep -q '^Match User aacnode' /etc/ssh/sshd_config || printf '\nMatch User aacnode\n    AllowTcpForwarding local\n    PermitOpen 127.0.0.1:8767\n    X11Forwarding no\n    AllowAgentForwarding no\n    PermitTTY no\n' >> /etc/ssh/sshd_config
sshd -t && systemctl reload ssh"

echo "== keys and region config on the node"
node "mkdir -p /etc/aac /opt/aac/repo /opt/aac/servers"
scp -q -i "$NKEY" "$SCRATCH/tunnel_ed25519" root@$NODE:/etc/aac/tunnel_ed25519
vds "cat /etc/aac/tracker.env" | node "cat > /etc/aac/tracker.env"
[ -n "${MM:-}" ] || MM="$(node "grep -s ^AAC_REGION_MM= /etc/aac/region.env | cut -d= -f2" || true)"
node "cat > /etc/aac/region.env" <<EOF
AAC_REGION=$REGION
AAC_REGION_COUNTRY=$REGION
AAC_REGION_HOST=$NATIVE
AAC_REGION_RELAY=wss://$WEB/net
AAC_CENTRAL=http://127.0.0.1:8768
AAC_CENTRAL_SSH=$VDS
AAC_LAUNCHER_HOST=play.aao285.gg
AAC_VIRTUAL_PREFIX=10.89
AAC_REGION_MM=${MM:-}
EOF

echo "== repo (git-tracked files) -> node"
( cd "$REPO" && git ls-files > /tmp/aac-files.txt && rsync -az --files-from=/tmp/aac-files.txt -e "ssh -i $NKEY" ./ root@$NODE:/opt/aac/repo/ )
for f in "$REPO"/work/input-probe/deploy/region/servers/${REGION}*.env; do
  if [ -n "$SERVERS" ] && ! echo " $SERVERS " | grep -q " $(basename "$f" .env) "; then continue; fi
  id=$(basename "$f" .env); node "[ -f /opt/aac/servers/$id.env ] || cat > /opt/aac/servers/$id.env" < "$f"
done

echo "== game root (VDS -> node, 4.5 GB; skipped when already there)"
if ! node "[ -d /opt/aac/game-root/raw-files ]"; then
  vds "ls -d /opt/aac/game-root >/dev/null"
  ssh -A -i "$VKEY" root@$VDS "rsync -az -e 'ssh -o StrictHostKeyChecking=accept-new' /opt/aac/game-root/ root@$NODE:/opt/aac/game-root/" \
    || { echo "rsync VDS -> node needs your Mac key forwarded (ssh-add $NKEY) and the node to accept it; or copy the game root by hand"; exit 1; }
fi

echo "== install / refresh on the node"
node "bash /opt/aac/repo/work/input-probe/deploy/region/install-node.sh $REGION $WEB"
echo "== central: is the node reporting?"
sleep 4; vds "curl -s http://127.0.0.1:8767/api/region/status"; echo
