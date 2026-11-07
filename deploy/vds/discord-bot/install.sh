#!/bin/bash
# Installs or updates the AAO285 Discord bot on the VDS (run as root after rsync of deploy/vds/discord-bot to /opt/aac/discord-bot).
#   rsync -a deploy/vds/discord-bot/ aao285:/opt/aac/discord-bot/ && ssh aao285 /opt/aac/discord-bot/install.sh
set -e
cd /opt/aac/discord-bot
chown -R aac:aac /opt/aac/discord-bot
[ -s /etc/aac/discord.env ] || { echo "no /etc/aac/discord.env (set-discord.sh first)"; exit 1; }
grep -q '^DISCORD_BOT_TOKEN=.\+' /etc/aac/discord.env || { echo "no token in /etc/aac/discord.env"; exit 1; }
# the bot reads /etc/aac/discord.env and tracker.env as user aac: the aac group may read them
chgrp aac /etc/aac/discord.env /etc/aac/tracker.env 2>/dev/null || true; chmod 640 /etc/aac/discord.env /etc/aac/tracker.env 2>/dev/null || true
sudo -u aac npm install --omit=dev --no-audit --no-fund --silent
cp aac-discord-bot.service /etc/systemd/system/aac-discord-bot.service
systemctl daemon-reload
systemctl enable --now aac-discord-bot
systemctl restart aac-discord-bot
sleep 4; systemctl --no-pager --lines=6 status aac-discord-bot | tail -8
