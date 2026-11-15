# Backups (audit point 2, 15 Nov 2026)

- VDS `/opt/aac/bin/aac-backup` (cron 04:17, `/etc/cron.d/aac-backup`): data + config tar into `/var/backups/aac`
  (14 days), then the same file to the US node (`aacbackup@178.156.249.172`, 30 days in `/var/backups/aao285-offsite`),
  then `/root/backup-*` deploy folders older than 7 days are removed.
- US node: user `aacbackup` (no shell), `~aacbackup/.ssh/authorized_keys` =
  `restrict,command="/usr/local/bin/aac-backup-recv" <VDS key /root/.ssh/aac_offsite_ed25519.pub>`; the key can only
  drop a file named `aac-YYYYMMDD-HHMM.tar.gz` (max 50 MB).
- Restore: copy the newest tar back to the VDS and `tar -xzf` the needed paths (outputs/aac.db first, launcher stopped).
