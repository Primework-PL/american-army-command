#!/bin/bash
# Saves the AAO285 Discord bot token and builds / re-aligns the Discord server (docs/DISCORD.md).
# Copy of /opt/aac/bin/set-discord.sh on the VDS (deploy/vds in the repo). Run as root:
#   /opt/aac/bin/set-discord.sh            # asks for the token (typed hidden) when none is saved, then builds
#   /opt/aac/bin/set-discord.sh --dry-run  # prints what it would create, changes nothing
#   /opt/aac/bin/set-discord.sh --token    # replace the saved token
# The token lives only in /etc/aac/discord.env (root, 600). The result (channel ids, webhook URLs, the permanent
# invite) is written to /opt/aac/repo/outputs/discord.json (aac, 600); the launcher backend picks it up within
# 30 seconds, no restart. Safe to run again at any time: nothing is deleted, missing pieces are created.
set -e
ENV=/etc/aac/discord.env
GUILD=${AAC_DISCORD_GUILD:-1566948590142881822}   # the "AAO285.gg" server
OUT=/opt/aac/repo/outputs/discord.json
REPO=/opt/aac/repo/work/input-probe
mkdir -p /etc/aac
if [ "$1" = "--token" ] || ! grep -q '^DISCORD_BOT_TOKEN=.\+' "$ENV" 2>/dev/null; then
  echo "Bot token: Developer Portal > your application > Bot > Reset Token (shown once)."
  read -r -s -p "DISCORD_BOT_TOKEN (hidden): " T; echo
  [ -n "$T" ] || { echo "no token given"; exit 1; }
  printf 'DISCORD_BOT_TOKEN=%s\nAAC_DISCORD_GUILD=%s\n' "$T" "$GUILD" > "$ENV"; chmod 600 "$ENV"; echo "saved: $ENV"
  [ "$1" = "--token" ] && shift
fi
set -a; . "$ENV"; set +a
if [ "$1" = "--dry-run" ]; then
  sudo -u aac env DISCORD_BOT_TOKEN="$DISCORD_BOT_TOKEN" python3 "$REPO/discord_setup.py" --guild "$GUILD"
else
  sudo -u aac env DISCORD_BOT_TOKEN="$DISCORD_BOT_TOKEN" python3 "$REPO/discord_setup.py" --guild "$GUILD" --apply --out "$OUT"
  # The role sync (discord_roles.py) needs the token too: kept in the same aac-only file (600).
  sudo -u aac env DISCORD_BOT_TOKEN="$DISCORD_BOT_TOKEN" python3 - "$OUT" <<'PY'
import json,os,sys
p=sys.argv[1];c=json.load(open(p));c['bot']={'token':os.environ['DISCORD_BOT_TOKEN']};json.dump(c,open(p,'w'),indent=1);os.chmod(p,0o600)
PY
  echo "Invite (permanent): $(python3 -c "import json;print(json.load(open('$OUT')).get('invite'))")"
  echo "The backend reads $OUT within 30 s: #server-status gets its board at the next minute."
fi
