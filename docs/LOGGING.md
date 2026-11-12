# Logging (AAO285)

Plan and discovery: `docs/LOGGING-PLAN.md`. This file describes what exists. State: **part 1 (server side) LIVE on the
VDS since 12 Nov 2026 13:30** (PC, main 580ad0d + c34ff41). Parts 2 (players' side) and 3 (admin viewer, anti-cheat
suspicion log) are not started.

## Format

One event = one JSON line (JSON Lines), the same everywhere:

| Field | Meaning |
|---|---|
| `timestamp` | UTC, ISO 8601 with milliseconds (`2026-11-12T12:00:00.123Z`) |
| `level` | `DEBUG` `INFO` `WARN` `ERROR` `FATAL` |
| `platform` | `server`, later `browser`, `windows`, `xp`, `mac`, `linux`, `android`, `ios` |
| `service` | `backend`, `game-pl1`, `game-pl2`, `game-dmtest`, `game-mm1`, `logwatch` ... |
| `client_version` | version of the client that wrote the line (clients only) |
| `session_id` | one launcher / browser start (see below) |
| `request_id` | one HTTP request on the backend (also returned to the client in a 500 answer as `requestId`) |
| `account_id` | the account's id |
| `event` | dotted name: `http.request`, `auth.login_failed`, `player.join`, `tick.drop` ... |
| `message` | one readable sentence |
| `data` | details of the event (object) |

Empty optional fields are left out. A line is never longer than 16 KB.

Code: `work/input-probe/aaolog.py` (Python backend), `aaolog.mjs` (JavaScript, no imports: browser, Node, Electron),
`aaolog-node.mjs` (file writer for Node services). Both languages pass the same masking cases in
`aaolog-vectors.json`.

## Privacy

- Every string and every `data` key passes the masking before it is written: passwords, tokens, cookies, keys, sign-in
  codes become `***`; e-mail addresses keep the first letter and the domain (`k***@example.com`); `Bearer ...`,
  `Cookie: ...` and `password=` / `token=` / `key=` / `code=` inside URLs and texts are blanked.
- IP addresses are logged (needed for the security log), as the privacy policy says.
- **Retention: 14 days** (owner, 12 Nov 2026: stay with the published "about two weeks"). logrotate: daily, compressed.
- The backend's log files are readable by the `aac` user only.

## Where the lines go

With `AAC_LOG_DIR` set (VDS: `/var/log/aao285`): `<dir>/<service>/<stream>.log`. `ERROR` and `FATAL` also go to
stderr, so `journalctl` still shows them. Without `AAC_LOG_DIR` (local runs, tests): stdout. `AAC_LOG_LEVEL` (default
`INFO`) sets the lowest level written.

| File | What |
|---|---|
| `backend/app.log` | start, stop, errors nobody handled (with stack trace), background thread crashes, notes |
| `backend/request.log` | every API call and game socket: method, route, status, duration, IP, account, session, request id. Files only when they fail. Our own servers' polls (`/api/voice/talking`, `/api/region/report`, `/api/tracker`) only at `DEBUG` |
| `backend/security.log` | sign-in ok / failed / held back by the limit / refused (ban), sign-ups, every 403, every admin console and staff action (copy of `aa-audit.jsonl`) |
| `game-<id>/app.log` | start, stop, crash, player join / leave / identified (account + session), map change, rounds, auto team, tick statistics every minute, `tick.drop` (under 85 % of the tick rate with players on), `tick.slow` (slow frames), engine critical errors |
| `game-<id>/chat.log` | what players say |
| `game-<id>/security.log` | kicks (PAC, bans), staff admin login / logout in game, commands from the admin console |
| `logwatch/app.log` | every alert that was sent |

The game servers' text lines in the journal are unchanged; `server-events.mjs` only names the ones worth searching
for (`classify()`), and `aa-server.mjs` writes joins, leaves, start, stop and crashes itself.

## session_id end to end

1. `launcher/aao-session.mjs` (loaded before `launcher.js`) makes a random ID once per launcher / browser start
   (sessionStorage) and adds `X-AAO-Session` to every call to our own `/api/`. The desktop app shows the same page, so
   it is covered too.
2. The backend validates it (letters, digits, `-`, `_`, 8 to 64 characters), writes it on every line of that request,
   and remembers the newest session of each signed-in account.
3. The game protocol is the original UDP and cannot carry an ID. When a player joins, the game server asks the backend
   who it is (`/api/game/identity`, as before) and now also gets `session` and `accountId`; it writes them into its
   `player.identified` line.

So one `session_id` finds the player's API calls, sign-in and the join on the game server. Native Windows / XP
launchers will send the same header in part 2.

## Discord alerts (`logwatch.py`, unit `aac-logwatch`)

Posts to 🚨│staff-alerts (webhook `staff` of `outputs/discord.json`; `AAC_ALERTS_WEBHOOK` overrides):

- `FATAL` line: at once, pings the role `AAC_ALERTS_PING_ROLE` (key of `discord.json` roles, default `dev`);
- game server crashed or ended with an error (`server.crash`, `server.exit`, `server.start_failed`, `thread.crash`);
- error burst: more than 20 `ERROR` lines of one service in a minute;
- new crash report from a player (`client.crash_report`, part 2);
- a unit of `AAC_WATCH_UNITS` down for two checks in a row (30 s), running again, or restarted by systemd.

Limits: the same alert once in 10 minutes, 6 messages in 10 minutes in total; held-back alerts are counted in the next
message. `python3 logwatch.py --test` posts one test message; `--dry-run` prints instead of posting.

## Deploy (VDS), only on the owner's "wgraj"

Files in `deploy/vds/logging/`. Order:

1. Code from the commit to `/opt/aac/repo/work/input-probe` (md5 check and backup as always). `launcher.html` and
   `launcher/aao-session.mjs` are static: live at once, no restart.
2. `sh install-logging.sh` as root: log directory, logrotate, drop-ins `10-logging.conf` (aac-launcher, aac-game@,
   aac-dm-preview), unit `aac-logwatch`. It restarts nothing.
3. At 0 players: `/opt/aac/bin/aac-safe-restart aac-launcher --wait` (the game servers restart with it).
4. `python3 logwatch.py --test` (as aac), then `systemctl enable --now aac-logwatch`.

Not covered yet: the US node (MAC / PC2 deploy there), Dev Bots (its own code copy), the Discord bot's own lines (its
unit is watched), LiveKit (unit watched).

## Tests

`test-aaolog.py`, `test-aaolog.mjs` (format, masking, files, rotation), `test-logging-backend.py` (real backend with
`AAC_LOG_DIR`: request / security / app lines, nothing secret in any file), `test-server-events.mjs`,
`test-aao-session.mjs`, `test-logwatch.py`, `test-game-identity.py` (session handed to the game server). All in
`npm test`. The game server part of `aa-server.mjs` cannot run on the PC (no game root): first run on the VDS = the
Dev / preview server, before pl1 / pl2.
