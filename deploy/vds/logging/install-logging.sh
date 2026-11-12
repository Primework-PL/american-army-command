#!/bin/sh
# AAO285 logging, VDS side (docs/LOGGING.md). Run as root from this directory after the code is on the VDS.
# It restarts NOTHING: it makes the log directory, installs logrotate and the systemd drop-ins, and the aac-logwatch
# unit (not started). The services start writing their logs at their next start, which is done separately and only at
# 0 players:   /opt/aac/bin/aac-safe-restart aac-launcher --wait      (the game servers restart with it)
# then:        systemctl enable --now aac-logwatch
# Safe to run again.
set -eu
cd "$(dirname "$0")"
LOG_DIR=/var/log/aao285

install -d -o aac -g aac -m 0750 "$LOG_DIR"
install -m 0644 aao285.logrotate /etc/logrotate.d/aao285
for unit in aac-launcher.service aac-game@.service aac-dm-preview.service; do
  install -d "/etc/systemd/system/$unit.d"
  install -m 0644 10-logging.conf "/etc/systemd/system/$unit.d/10-logging.conf"
done
install -m 0644 aac-logwatch.service /etc/systemd/system/aac-logwatch.service
systemctl daemon-reload

# checks: the configuration parses, the aac user can write, the watcher can read the Discord configuration
logrotate -d /etc/logrotate.d/aao285 >/dev/null 2>&1 && echo "logrotate: configuration ok" || { echo "logrotate: configuration NOT ok" >&2; exit 1; }
su -s /bin/sh aac -c "touch $LOG_DIR/.write-test && rm $LOG_DIR/.write-test" && echo "log directory: writable by aac"
su -s /bin/sh aac -c "test -r /opt/aac/repo/outputs/discord.json" && echo "discord.json: readable by aac" || echo "discord.json: NOT readable by aac (alerts would only be printed)" >&2
echo "installed; nothing was restarted. Next: aac-safe-restart aac-launcher --wait, then systemctl enable --now aac-logwatch"
