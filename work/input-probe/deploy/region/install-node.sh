#!/bin/bash
# Prepares a fresh Ubuntu 24.04 VPS as an AAO285 regional node (docs/REGIONS.md). Run as root ON THE NODE, after
# deploy-region.sh copied the repo, the game root, the keys and the units into place:
#   bash /opt/aac/repo/work/input-probe/deploy/region/install-node.sh us us.play.aao285.gg
# Arguments: region id (us), the node's web name for the relay (us.play.aao285.gg). Idempotent.
set -euo pipefail
REGION="${1:?region id, e.g. us}"; WEB="${2:?web name, e.g. us.play.aao285.gg}"
D=/opt/aac/repo/work/input-probe/deploy/region

echo "== packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx python3 rsync ufw curl ca-certificates >/dev/null
nodeok(){ command -v node >/dev/null && [ "$(node -v | cut -d. -f1 | tr -d v)" -ge 22 ]; }
# Ubuntu 26.04 ships a recent Node; older releases get NodeSource 24.
nodeok || apt-get install -y -qq nodejs >/dev/null 2>&1 || true
if ! nodeok; then curl -fsSL https://deb.nodesource.com/setup_24.x | bash - >/dev/null; apt-get install -y -qq nodejs >/dev/null; fi
nodeok || { echo "Node 22+ missing"; exit 1; }
node -v; python3 --version

echo "== user and folders"
id aac >/dev/null 2>&1 || useradd --system --home /opt/aac --shell /usr/sbin/nologin aac
mkdir -p /opt/aac/servers /opt/aac/logs /etc/aac
chown -R aac:aac /opt/aac/repo /opt/aac/servers /opt/aac/logs
chown -R aac:aac /opt/aac/game-root 2>/dev/null || true
chmod 600 /etc/aac/tracker.env /etc/aac/tunnel_ed25519; chown aac:aac /etc/aac/tracker.env /etc/aac/tunnel_ed25519
chmod 644 /etc/aac/region.env

echo "== swap (a game server takes ~2.7 GB; a 4 GB node gets 2 GB of swap as a safety margin)"
if [ ! -f /swapfile ] && [ "$(free -m | awk '/Mem:/{print $2}')" -lt 6000 ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -q vm.swappiness=10; grep -q vm.swappiness /etc/sysctl.conf || echo 'vm.swappiness=10' >> /etc/sysctl.conf
fi

echo "== aac-control (match servers of a regional ranked pool: the node runs the same root helper as the VDS)"
install -m 755 /opt/aac/repo/work/input-probe/deploy/aac-control.py /opt/aac/bin/aac-control 2>/dev/null || { mkdir -p /opt/aac/bin; install -m 755 /opt/aac/repo/work/input-probe/deploy/aac-control.py /opt/aac/bin/aac-control; }
mkdir -p /opt/aac/control/done; chown -R aac:aac /opt/aac/control
install -m 644 /opt/aac/repo/work/input-probe/deploy/aac-control.path /opt/aac/repo/work/input-probe/deploy/aac-control.service /etc/systemd/system/
systemctl daemon-reload; systemctl enable --now aac-control.path

echo "== systemd"
install -m 644 "$D/aac-tunnel.service" "$D/aac-relay.service" "$D/aac-game@.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now aac-tunnel.service aac-relay.service
for f in /opt/aac/servers/*.env; do id=$(basename "$f" .env); systemctl enable --now "aac-game@$id.service"; done

echo "== nginx + HTTPS"
sed "s/__WEB__/$WEB/g" "$D/nginx-node.conf" > /etc/nginx/sites-available/aac-node.conf
ln -sf /etc/nginx/sites-available/aac-node.conf /etc/nginx/sites-enabled/aac-node.conf
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
if [ ! -e "/etc/letsencrypt/live/$WEB/fullchain.pem" ]; then
  certbot --nginx -d "$WEB" --non-interactive --agree-tos --register-unsafely-without-email --redirect || echo "certbot failed: is the DNS A record for $WEB pointing here yet? Re-run this script when it is."
fi

echo "== firewall"
ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
ufw allow 1716:1730/udp comment 'AAO285 game' >/dev/null; ufw allow 8777:8790/udp comment 'AAO285 query' >/dev/null
ufw --force enable >/dev/null; ufw status | head -12

echo "== status"
sleep 3
systemctl --no-pager --quiet is-active aac-tunnel aac-relay && echo "tunnel + relay: active" || systemctl --no-pager status aac-tunnel aac-relay | head -30
curl -s http://127.0.0.1:8767/api/net/status | head -c 300; echo
echo "done: node $REGION at $WEB"
