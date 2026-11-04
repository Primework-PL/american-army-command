#!/bin/bash
# Team voice chat (docs/VOICE-PLAN.md, phase P0): installs the LiveKit server (Apache-2.0) on the VDS.
# Run as root ON THE SERVER:  bash /opt/aac/repo/work/input-probe/deploy/voice/install-livekit.sh
# - downloads the latest official release from github.com/livekit/livekit and checks its SHA-256 (checksums.txt);
# - API key + secret generated here into /etc/aac/voice.env (0640 root:aac), never in git;
# - signalling on 127.0.0.1:7880 only (nginx: wss://play.aao285.gg/voice/), media on UDP 7882 (one port),
#   TCP 7881 fallback, TURN on UDP 3478 for networks that block UDP;
# - systemd unit aac-voice (lower CPU weight than the game servers), firewall ports opened with ufw.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TAG=${LIVEKIT_TAG:-$(curl -fsS https://api.github.com/repos/livekit/livekit/releases/latest | python3 -c "import sys,json;print(json.load(sys.stdin)['tag_name'])")}
V=${TAG#v}; T=$(mktemp -d); cd "$T"
echo "LiveKit $TAG"
curl -fsSLO "https://github.com/livekit/livekit/releases/download/$TAG/livekit_${V}_linux_amd64.tar.gz"
curl -fsSLO "https://github.com/livekit/livekit/releases/download/$TAG/checksums.txt"
grep " livekit_${V}_linux_amd64.tar.gz\$" checksums.txt | sha256sum -c -
tar xzf "livekit_${V}_linux_amd64.tar.gz" livekit-server
install -o root -g root -m 755 livekit-server /usr/local/bin/livekit-server
/usr/local/bin/livekit-server --version
# keys (kept when they exist)
if [ ! -f /etc/aac/voice.env ]; then
  K="AAO$(openssl rand -hex 6)"; S=$(openssl rand -base64 36 | tr -d '\n/+=')
  printf 'LIVEKIT_KEYS="%s: %s"\nAAC_VOICE_KEY=%s\nAAC_VOICE_SECRET=%s\nAAC_VOICE_URL=wss://play.aao285.gg/voice\n' "$K" "$S" "$K" "$S" > /etc/aac/voice.env
  chown root:aac /etc/aac/voice.env; chmod 640 /etc/aac/voice.env
fi
install -o root -g root -m 644 "$HERE/livekit.yaml" /etc/aac/livekit.yaml
install -o root -g root -m 644 "$HERE/aac-voice.service" /etc/systemd/system/aac-voice.service
ufw allow 7881/tcp comment 'voice tcp' >/dev/null; ufw allow 7882/udp comment 'voice media' >/dev/null; ufw allow 3478/udp comment 'voice turn' >/dev/null
systemctl daemon-reload; systemctl enable --now aac-voice; sleep 2; systemctl is-active aac-voice
# the launcher backend signs the tokens with the same key
mkdir -p /etc/systemd/system/aac-launcher.service.d
printf "[Service]
EnvironmentFile=-/etc/aac/voice.env
" > /etc/systemd/system/aac-launcher.service.d/voice.conf; systemctl daemon-reload
curl -fsS http://127.0.0.1:7880/ && echo " <- LiveKit answers on 127.0.0.1:7880"
echo "Next: nginx location /voice/ (deploy/voice/nginx-voice.conf) and EnvironmentFile=/etc/aac/voice.env for aac-launcher."
