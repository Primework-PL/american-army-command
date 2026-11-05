#!/bin/bash
# Cloudflare in front of aao285.gg / play / admin (docs/CLOUDFLARE.md).
#   aac-cf-ips.sh            write the real-IP config for nginx (safe at any time: only requests coming FROM Cloudflare's
#                            addresses may name the client with CF-Connecting-IP, so a direct visitor cannot fake it)
#   aac-cf-ips.sh --lock     also allow ports 80/443 only from Cloudflare (origin lock). Run this ONLY after every web
#                            name is proxied (orange cloud) in Cloudflare, or the sites stop answering.
#   aac-cf-ips.sh --unlock   back to 80/443 open to everyone.
# Weekly refresh: /etc/cron.d/aac-cf-ips (installed by this script).
set -euo pipefail
CONF=/etc/nginx/conf.d/aac-cloudflare-realip.conf
v4=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4) ; v6=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6)
ok(){ grep -Eq '^[0-9a-fA-F:.]+/[0-9]+$' <<<"$1"; }
for r in $v4 $v6; do ok "$r" || { echo "unexpected range '$r', nothing changed"; exit 1; }; done
[ "$(wc -w <<<"$v4")" -ge 10 ] || { echo "too few IPv4 ranges, nothing changed"; exit 1; }
tmp=$(mktemp)
{ echo "# Written by aac-cf-ips.sh $(date -u +%F): the real client address behind Cloudflare (backend rate limits, bans and PAC use it)"
  for r in $v4 $v6; do echo "set_real_ip_from $r;"; done
  echo "real_ip_header CF-Connecting-IP;"; } >"$tmp"
install -m 644 "$tmp" "$CONF"; rm -f "$tmp"
nginx -t && systemctl reload nginx && echo "real-ip config: $(grep -c set_real_ip_from "$CONF") ranges"
echo "17 4 * * 1 root /opt/aac/bin/aac-cf-ips.sh $([ -f /etc/aac/cf-locked ] && echo --lock) >/var/log/aac-cf-ips.log 2>&1" >/etc/cron.d/aac-cf-ips
case "${1:-}" in
 --lock)
  for p in 80 443; do
   for r in $v4 $v6; do ufw allow proto tcp from "$r" to any port "$p" comment cloudflare >/dev/null; done
   ufw delete allow "$p/tcp" >/dev/null 2>&1 || true
  done
  touch /etc/aac/cf-locked; sed -i 's#aac-cf-ips.sh  *>#aac-cf-ips.sh --lock >#' /etc/cron.d/aac-cf-ips
  echo "origin locked: 80/443 only from Cloudflare";;
 --unlock)
  ufw allow 80/tcp comment http >/dev/null; ufw allow 443/tcp comment https >/dev/null
  while ufw status numbered | grep -q cloudflare; do n=$(ufw status numbered | grep cloudflare | head -1 | sed -E 's/^\[ *([0-9]+)\].*/\1/'); yes | ufw delete "$n" >/dev/null; done
  rm -f /etc/aac/cf-locked; echo "origin open again";;
esac
