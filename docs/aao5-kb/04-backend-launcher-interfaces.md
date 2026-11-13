# 04. Backend, tracker, launcher and server interfaces

Written 13 Nov 2026 on the MAC from the code in `work/input-probe/` and `desktop/`. For the person who writes the
AAO5 (Unreal Engine 5.8) client and dedicated-server integration (docs/AAO5-PLAN.md, milestone M3).

How to read the marks:

- **[CODE]** read in the code on 13 Nov 2026 (file and function named). Nothing here was run against production.
- **[DOC]** stated in a doc, not checked in code or on the VDS.
- **[PROPOSAL]** does not exist; a suggestion for AAO5.

No keys, passwords or player data are in this file. Secrets are named by their environment variable only.

## 1. System map

| Component | Where | Listens on | Unit / process | Source |
|---|---|---|---|---|
| Launcher backend: accounts, HTTP API, static launcher, game files, UDP relay | VDS, code `/opt/aac/repo/work/input-probe`, data `/opt/aac/repo/outputs` (`aac.db`) | 127.0.0.1:8767 behind nginx (play.aao285.gg, 443) | `aac-launcher` (`serve-isolated.py --port 8767 --udp-host 0.0.0.0`) | [CODE] `deploy/systemd/aac-launcher.service` |
| UDP relay (inside the backend) | same process | WebSocket `/net`; public UDP 1716-1730 and 8777-8790 opened per published server | part of `aac-launcher` | [CODE] `udp_relay.py` `ALLOWED_PORTS` |
| 2.8.5 game servers | VDS, same code dir, game root `/opt/aac/game-root` | no public port of their own (traffic goes through the relay); control channel 127.0.0.1:`AAC_CONTROL_PORT` | `aac-game@<id>` (`node aa-server.mjs`), `PartOf=aac-launcher`; ids `pl1`, `pl2`, ranked `mm1..mm4` | [CODE] `deploy/systemd/aac-game@.service` |
| Root helper for start / stop / match servers | VDS | request files in `/opt/aac/control/*.json` | `aac-control.path` + `aac-control.service` | [CODE] `deploy/aac-control.py`, `admin.py` `_control` |
| Admin console | admin.aao285.gg | same backend, `/api/admin/*` (host check) | `aac-launcher` | [CODE] `serve-isolated.py` `_admin` |
| Voice (LiveKit SFU) | VDS | 127.0.0.1:7880 behind `wss://play.aao285.gg/voice`; RTC TCP 7881, UDP 7882; TURN UDP 3478 | `aac-voice` | [CODE] `deploy/voice/` |
| Regional node (USA) | separate VPS | 443 (`/net`, `/ping`), game UDP ports | `aac-relay` (`relay_node.py`), `aac-game@us1..3`, `aac-tunnel` | [CODE] `deploy/region/`, [DOC] REGIONS.md |
| Log watcher | VDS | none | `aac-logwatch` | [DOC] LOGGING.md |
| Website and downloads | VDS `/var/www/aao285` | aao285.gg; `downloads/latest.json`, `downloads/server/` | nginx (static) | [DOC] PROJECT-CONTEXT section 2 |

Per-server settings: `/opt/aac/servers/<id>.env` (unit environment: `AAC_MAP`, `AAC_NAME`, `AAC_CONTROL_PORT`,
`AAC_PUBLIC_PORT_BASE`, `AAC_MAP_VOTE`, `AAC_GAME_UI`, `AAC_LIST_ORDER`, ...) and `/opt/aac/servers/<id>.json`
(saved from the admin console: `name`, `map`, `mapRotation`, `timeLimit`, `roundsPerMatch`, `bans`, `kind`, `order`,
`trackerKeyFile`). [CODE] `server-control.mjs` `settingsPathOf` / `readServerSettings`, `aa-server.mjs` lines 33-46.
The shared server key lives in `/etc/aac/tracker.env` (`AAC_TRACKER_KEY`), voice keys in `/etc/aac/voice.env`.

## 2. Identity and sessions

- **Account** [CODE] `accounts.py`: stored under the lower-cased name (`data['users'][name.lower()]`), with a stable
  `id` (16 hex chars, `secrets.token_hex(8)`) and a `serviceNo`. **Stats, ratings, clans and PAC records are keyed by
  the account `id`**, so they survive a name change. Lookups from the game side are by **name** (`ACCOUNTS.find`).
- **Name rules**: 4-19 characters from `A-Z a-z 0-9 _ . - = [ ] { } ( ) | ^ ~ ! * +`, no spaces (`USERNAME`). A player
  may rename once per 24 h (`RENAME_COOLDOWN=86400`, `rename` -> 429 with `code: rename_cooldown`, `nextRenameAt`);
  old names go to `nameHistory`.
- **Session**: cookie `aa_session` (HttpOnly, SameSite=Strict, Secure behind HTTPS, 30 days; a session cookie without
  Max-Age when `remember` is false). Only the SHA-256 of the token is stored (`_tk`). There is **no bearer-token or
  API-key sign-in for clients**: every client call is the cookie.
- **Header `X-AAO-Session`**: a per-launcher-start id used only for logs (`LAST_SESSION`, returned to game servers as
  `session` by `/api/game/identity`). Header `X-AAO285-Client` names the app in PAC records (`/api/me`).
- **Roles**: `player < chat_mod < moderator < game_admin < head_admin < owner` (`Accounts.ROLES`).
- **Account state that blocks play**: an active ban (`_check_ban`, 403), and review status `pending` / `rejected`
  (`check_review`). New accounts are activated automatically (owner decision, PROJECT-CONTEXT section 5), but the gate
  is still in the code.
- **Server keys** [CODE] `server_classes.py`: header `X-Tracker-Key`. Two kinds: the **official** key
  (`AAC_TRACKER_KEY`) and **authorized** keys made by players in play > Downloads > Host a server (`POST
  /api/host/keys`, at most 3 per account, stored only as SHA-256 in `outputs/authorized-servers.json`). A game server
  reads its key from `AAC_TRACKER_KEY`, else `AAC_SERVER_KEY`, else the file named by `trackerKeyFile`.
- **CSRF** [CODE] `cross_site`: every `/api/` POST must be `Content-Type: application/json` and must not carry a
  foreign `Origin` or `Sec-Fetch-Site: cross-site`. Exempt prefixes: `/api/tracker`, `/api/admin/`, `/api/mm/server/`,
  `/api/mail/unsubscribe`, `/api/mail/lock`. A UE5 client or server that posts JSON without an `Origin` header passes.
- **Rate limits** [CODE] `ratelimit.py` via `_limited_auth`: `/api/login`, `/api/register`, `/api/login-code/redeem`
  answer 429 with `retryAfter` and a `Retry-After` header. nginx adds per-address limits [DOC] SECURITY.md.

## 3. API reference by area

All paths are on the backend origin (production `https://play.aao285.gg`, local `http://127.0.0.1:8767`). Bodies and
answers are JSON. Errors are `{"error": "..."}` with the HTTP status; some messages are Polish. Auth column: **cookie**
= `aa_session`; **official key** = `X-Tracker-Key` equal to `AAC_TRACKER_KEY`; **any key** = official or authorized;
**none** = public. Caller column: **C** client / launcher, **S** game server.

### 3.1 Accounts and session (C)

| Path | Method | Auth | Request | Response |
|---|---|---|---|---|
| `/api/register` | POST | none | `username, password, email, country, terms` (+ optional `hwid, macs, source, remember`) | `{ok}` + cookie |
| `/api/login` | POST | none | `username, password` (+ `hwid, macs, source, remember`) | `{ok}` + cookie; 401 wrong, 403 banned, 429 limited |
| `/api/login-code/new` | POST | cookie | none | `{code, expiresAt, ttl}` (one use, 10 min) |
| `/api/login-code/redeem` | POST | none | `code` (+ `source, hwid, macs`) | `{ok}` + cookie |
| `/api/oauth/<provider>/start`, `/callback` | GET | none | browser redirect flow (Google, Discord) | page that returns to the launcher |
| `/api/logout` | POST | cookie | none | `{ok}` |
| `/api/me` | GET | cookie | none | `username, country, created, avatar, banner, friends, stats, badge, vip, email, settings, terms, staff, mute, nextRenameAt, review, ...` |
| `/api/rename` | POST | cookie | `username` | `{ok, nextRenameAt}` |
| `/api/settings` | POST | cookie | settings object (`ini` files are checked against the settings policy) | `{settings}` |
| `/api/presence` | POST | cookie | `where`: `launcher` or `game` | `{online}`; a player counts as online for 60 s |
| `/api/profile/<name>` | GET | none | | public profile + `clan` |
| `/api/terms` | GET | none | | `{version}` |

Password reset, email, friends, avatar, block, chat, DMs, reports, bugs, ideas, clans, comments and staff routes
exist in the same handler (`serve-isolated.py` `_api`, `_clans`, `_bugs`, `_ideas`); a game integration does not need
them.

### 3.2 Server list and joining

| Path | Method | Auth | Caller | Request | Response |
|---|---|---|---|---|---|
| `/api/servers` | GET | none (official key also shows ranked match servers) | C, S | | `{servers:[...], online, maintenance}` |
| `/api/kills` | GET | none | C | `server=<address>&since=<n>&wait=<s up to 25>` | `{kills:[...], last}` |
| `/api/game-ticket` | POST | cookie | C | optional `hwid, macs, source` | `{ticket}`: 32 hex chars, one use, 600 s |
| `/api/net-ticket` | GET | cookie | C | | `{ticket, ttl: 90}` for a regional relay socket |
| `/api/net-ticket/verify` | GET | official key | S (regional node) | `ticket` | `{username}` or `{username: null}`; the ticket is consumed |
| `/api/game/identity` | GET | official key | S | `address=<relay virtual address>&name=<in-game name>` | see section 4.4 |
| `/api/server-favorites` | GET / POST | cookie | C | `endpoint` (`host:port`), `enabled` | `{favorites}` |
| `/api/host`, `/api/host/keys`, `/api/host/keys/revoke` | GET / POST | cookie for keys | C | `name` / `id` | server package info, the account's keys (key text shown once) |

One `/api/servers` row [CODE]: `id` (`srv:<address>` or `srv:<region>:<address>`), `name`, `map` (readable),
`mapPackage`, `gameClass`, `address` (relay virtual address `10.88.x.y`), `country`, `region`, `relay`, `password`
(bool), `players`, `maxPlayers`, `playerNames`, `playerList` (`name, country, team, honor, kills, kia, score`),
`tickRate`, `kind` (`standard`, `mapvote`, `coop`, `ffa`, ...), `order`, `publicPorts`, `publicPort`,
`nativeAddress` (`host:port` for the original PC client), `official`, `class`, `classLabel`, `tracked`,
`classReasons`, `botMap`. There is **no field that says which game or engine a server runs**.

### 3.3 Tracker (read side, public) and tracker feed (S)

| Path | Method | Auth | Response |
|---|---|---|---|
| `/api/stats/player/<name>` | GET | none | personnel jacket; `stats.honor.level` and `stats.rank` are what a game server reads; `ranked` added by the handler |
| `/api/stats/player/<name>/timeline` | GET | none | stats over time (`stats_timeline.py`) |
| `/api/stats/tracker` (old name `/ranking`) | GET | none | query `tab, period, country, map, q, page, per, me` |
| `/api/stats/clans`, `/api/stats/clan/<tag>` | GET | none | clan tracker |
| `/api/stats/match/<id>` | GET | none | one finished round with its roster |
| `/api/stats/ranked` | GET | none | matchmaking leaderboard, query `mode, season, page` |
| `/api/pac/search`, `/api/pac/player/<name>` | GET | none | public PAC status and ban history |
| `/api/tracker` | POST | any key | the stats report of section 4.3 |

### 3.4 Matchmaking

| Path | Method | Auth | Caller | Request | Response |
|---|---|---|---|---|---|
| `/api/mm/state` | GET | cookie | C | | queue / ready / match state, `modes`, `levels`, `penalty`, party |
| `/api/mm/queue` | POST | cookie | C | `mode` (`1v1`, `4v4`, `5v5`), `platform` | state |
| `/api/mm/leave`, `/accept`, `/decline` | POST | cookie | C | `id` for accept / decline | state |
| `/api/mm/ban` | POST | cookie | C | `match, map` (map veto) | state |
| `/api/mm/chat` | POST | cookie | C | `match, text` | state |
| `/api/mm/party/invite`, `/accept`, `/decline`, `/leave`, `/kick` | POST | cookie | C | `player` or `leader` | state |
| `/api/mm/match/<id>`, `/api/mm/history/<name>` | GET | none | C | | public match page, history |
| `/api/mm/server/<id>` | GET | official key + `X-Match-Key` | S | | `{match, mode, map, teamSize, rounds, timeLimit, status, players:[{name, team}]}` |
| `/api/mm/server/<id>` | POST | official key + `X-Match-Key` | S | `{event, ...}` (section 7) | `{ok, status}` |

### 3.5 Voice, PAC, regions

| Path | Method | Auth | Caller | Request | Response |
|---|---|---|---|---|---|
| `/api/voice/token` | POST | cookie | C | `server` (address, `srv:` prefix allowed) | `{url, token, room, team, canTalk, expires}` |
| `/api/voice/talking` | POST | cookie | C | `server, on` | `{ok}` |
| `/api/voice/talking` | GET | official key | S | `server=<address>` | `{names:[...]}` (at most 16) |
| `/api/pac/status` | POST | cookie | C (apps) | `hwid, macs, source` | `{banned, code, reason, until}` or `{banned: false, watch}` |
| `/api/pac/report` | POST | cookie | C (apps) | `layer, findings, hwid, stage, source` | `{action, code}`; action `ok`, `fixed`, `block`, `review`, `ban` |
| `/api/pac/heartbeat` | POST | cookie | C (apps) | `hwid, macs, source` | `{banned, every}` |
| `/api/settings/check` | POST | cookie | C (apps) | `files, stage, source, hwid` | `{violations, fixed}` |
| `/api/region/report` | POST | official key | S (node) | `region, country, host, relay, servers, mm` | `{ok, region, control}` |
| `/api/region/status` | GET | official key or localhost | S | | `{regions}` |
| `/api/discord/joined` | POST | official key | Discord bot | `id` | `{linked}` |

Static, no auth: `/files.json`, `/files-extra.json` (2.8.5 game files with sizes), `/pac-manifest.json`,
`/raw-files/...` (from `AAC_GAME_ROOT`). `/api/net/status` is local only [DOC] SECURITY.md.

## 4. Game-server contract today

This is everything `aa-server.mjs` exchanges with the backend. A UE5 dedicated server has to do the same or a named
replacement. Base URL: `AAC_TRACKER_URL` (default `http://127.0.0.1:8767/api/tracker`; the other paths are derived by
cutting `/api/tracker` off). On a regional node the same paths are answered or forwarded by `relay_node.py`.

### 4.1 Registration on the server list [CODE] `virtual-network.mjs` `udpRelayLink`, `udp_relay.py` `publish`

There is **no HTTP registration and no heartbeat endpoint**. A server is listed for as long as it holds a WebSocket to
`/net`:

1. Open `ws://<backend>/net`. The relay answers with a text frame `{"address":[10,88,x,y]}`: the server's virtual
   address, which is also its id in `/api/servers` and in every other call.
2. Send a text frame `{"publish": {...}}`. Fields: `name` (60), `map` (40), `game` (80), `maxPlayers`, `password`
   (bool), `ports` (up to 4 integers), `portMap` (`{serverPort: publicPort}`), `tickRate` (5-128), `kind`
   (`[a-z]{2,12}`), `order` (0-99), `match` (ranked match id), `key` (the server key, never stored), `config`
   (`cheats, forceClass, forceGameplay, packages, mutators, tournament, timeLimit, roundsPerMatch, maxPlayers, minHonor,
   maxHonor`). Answer: `{"published": {"<port>": <public port or "unavailable: ...">}}`.
3. Publish again on every map change or password change (`publishFor`).
4. Every 2 s send `{"names":[...], "players":[{name, team, honor, kills, deaths, score}]}` (the roster, at most 64
   rows). Voice tokens, the server list count and the double-join check all read this roster.
5. Closing the socket removes the server from the list (`unpublish`).

Binary frames on the same socket carry the UE2 game datagrams (`dst ip 4 | dst port 2 | src port 2 | payload`). The
relay opens the published ports as real UDP sockets for native 2.8.5 clients. A UE5 server has its own UDP netcode and
does not need this part. Limits: 3 published servers per public address for connections that arrive through nginx.

### 4.2 Server class [CODE] `server_classes.py`, [DOC] SERVER-CLASSES.md

The class is decided at publish time from `key` and `config`: `official` (our key), `authorized` (a registered key),
`unauthorized` (no key), `modded` (any non-standard config: a `game` outside `STANDARD_GAMES`, cheats, forced classes,
packages outside `STANDARD_PACKAGES`, mutators). **Only official and authorized are tracked.** A server learns its
class by reading its own row from `GET /api/servers` (`fetchClass`). Note for AAO5: a UE5 game class name is not in
`STANDARD_GAMES`, so today a UE5 server would be classed `modded` and its stats refused.

### 4.3 Stats report [CODE] `aa-server.mjs` `trackerRead`, `tracker.py` `Tracker.ingest`

`POST /api/tracker` every 15 s, header `X-Tracker-Key`, only when players are on the server:

```
{ "server": "<server name>", "address": "<relay address>", "map": "<map title>",
  "mode": "ffa",                      // only on deathmatch servers
  "config": { ... same as publish ... },
  "players": [ { "name": "...", "spectator": false, "bot": false, "team": 0,
                 "cum":   { "total", "kills", "deaths", "objectives", "leadership", "wins", "roe", "rounds",
                            "hs", "gren", "k3", "k5", "k10", "fk", "fd", "kl", "dt" },
                 "round": { "total", "objectives", "leadership", "roe" },
                 "best":  <most kills in one round> } ] }
```

- All `cum` values are **running counters for this connection, not deltas**. The tracker stores the difference
  between two reports per `(server name, account id)`. A counter that goes down, or a new map, starts a new baseline.
- `round` values restart at 0 every round; they are used only when the matching `cum` field does not move.
- `rounds` going up marks a finished round: the tracker writes a match entry for each player and one shared match
  record (`_log_match`, mode `pub` or `ffa`).
- Players are matched to accounts **by name**; unknown names are ignored. Spectators and bots are not counted.
- Counters count only with at least `AAC_STATS_MIN_PLAYERS` (default 2) active humans; below that only play time.
- At most 60 s of play time is credited per report (`MAX_GAP`).
- Answer: `{counting, active, minPlayers, written}`, or `{counting: false, ignored: <class>, reasons, written: 0}` for
  an untracked class, or 403 without a valid key.

### 4.4 Who is this player [CODE] `serve-isolated.py` `/api/game/identity`, `server-control.mjs` `onJoin`

`GET /api/game/identity?address=<player's relay address>&name=<in-game name>` at join and again every 60 s. Answer:
`account, accountId, session, tier` (`staff`, `vip`, `veteran` or empty), `tracker` (`kills, deaths, kd`), `ranked`,
`country`, `role, admin, banned, reason, native, viaApp, beatAge, heartbeat`.

How the account is found today: a browser player's relay socket carries the session cookie (`RELAY.identify`); a
native 2.8.5 client is matched to the account whose launcher checked in **from the same public IP**
(`PAC.recent_account`). The server kicks when `banned`, when a tracked server sees no account, or when the in-game
name differs from the account name. **No ticket or token is checked by the game server anywhere.**

### 4.5 Honor and rank sync [CODE] `aa-server.mjs` `lookupHonor`, `aac_stats.py`

The server reads `GET /api/stats/player/<name>` (public, cached 60 s) and shows `stats.honor.level` in game. Honor
points = score - leader - ROE; levels 10 to 110 by `HONOR_BANDS`; 13 ranks by honor level in `RANKS` (Recruit at 10 up
to General at 110). The server never computes honor itself.

### 4.6 Kill feed [CODE] `kill-feed.mjs`, `udp_relay.py` `_kill_row` / `add_kills`

Text frame on the `/net` socket: `{"kills":[{t, killer, killerTeam, victim, victimTeam, weapon, weaponName,
damageType, headshot, grenade, suicide, teamkill}]}` (at most 16 per frame; `weapon` is an icon id `[a-z0-9_]{1,16}`).
The relay numbers them (`n`), keeps the last 30 per server, and clients read `GET /api/kills`. Kill counts for the
tracker are separate: they travel in `cum.kl` / `cum.dt` / `cum.hs` of the stats report.

### 4.7 Voice talking and server info (optional)

`GET /api/voice/talking?server=<address>` (official key) several times a second to show who talks;
`GET /api/servers` every 30 s to show the server's own public address, class and tracking state in game.

### 4.8 Control channel [CODE] `server-control.mjs` `startHttp` / `command`

The game server listens on `127.0.0.1:AAC_CONTROL_PORT` (HTTP, header `X-Control-Key`, a key derived from the server
key or `AAC_CONTROL_KEY`). `GET` returns status; `POST {action, by, ...}` with action `status`, `say` (`text`),
`kick` / `ban` (`name, reason, hours`), `unban` (`name`), `map` (`map`), `restartmap`, `timelimit` / `rounds`
(`value`), `settings` (`name, map, mapRotation, timeLimit, roundsPerMatch`), `restart`. Status answer: `name, map,
title, game, address, class, config, settings, bans, maps, timeLimit, roundsPerMatch, maxPlayers, remainingTime,
elapsedTime, remainingRounds, players`. The admin console is the only caller (`admin.py`). Start, stop and match
set-up of units go through request files for `aac-control` (actions include `match` and `matchstop`).

## 5. Client start contract, and what AAO5 needs

### 5.1 How a player gets into a 2.8.5 game today

1. The launcher page (`launcher/launcher.js`, the same page in the browser and inside the Electron app) signs in and
   reads `GET /api/servers`.
2. Join checks that the account is not already in the server's `playerNames`.
3. **Desktop app, original game** (`playNative` -> IPC `desktop:play-native` in `desktop/src/main.js`): the main
   process checks the gate again (signed in, game files complete against `/files.json`, no required launcher update),
   calls `/api/pac/status`, scans the game files against `/pac-manifest.json` and reports findings, then
   `NativeGame.start({kind:'server', host, port, password, name, settings})`.
4. `native-game.js` writes `User.ini` with `sSavedUserName=<account name>` and an **empty** `sSavedUserPassword`,
   sends the ini files through `/api/settings/check`, and starts `aao285-run.exe <System dir> [flags] <host>:<port>
   [?password=...]`, which starts `ArmyOps.exe` in LAN mode. **The only thing the game process receives is the account
   name and the server address.** No cookie, ticket or token reaches it.
5. **Browser engine**: the worker opens `/net` with the session cookie; for a regional server it first gets
   `GET /api/net-ticket` and opens the node's relay with it.
6. While the game runs the app sends `/api/pac/heartbeat` and `/api/presence {where:'game'}`; the launcher window
   also holds the voice connection. The app follows `ArmyOps.log` to know joined / closed.
7. A web browser on Windows / macOS can hand the join to the installed app with `aao285://join/<server address>`
   (localStorage `aaJoinWith` remembers the choice).

Details of timing and of leaving: docs/JOIN-TIMELINE.md, docs/LEAVE-AND-SETTINGS.md (both about the browser engine).

### 5.2 Launcher self-update [CODE] `desktop/src/updates.js`, `mac-native.js`

Feed: `https://aao285.gg/downloads/latest.json` (not in git; written by hand at each release). Fields: `version`,
`notes`, `url`, `minVersion`, `required`, `win`, `winSha256`, `mac`, `macSha256`, `macIntel`, `macIntelSha256`,
`linux`, `linuxSha256`, `winVersion`, `macVersion`, `linuxVersion`, and for the Mac runtime `macRuntime`,
`macRuntimeVersion`, `macRuntimeSha256`, `macRuntimeSize`. The per-platform version wins over `version`. An update is
required when `minVersion` is newer than the app, or `required` is true and the feed is newer; a required update
blocks every game start. Downloads are checked against the SHA-256 before they are installed. Standing decision:
`required: true` on every release (PROJECT-CONTEXT section 5).

### 5.3 What exists and what is missing for AAO5

| Need (AAO5-PLAN M3) | State | Detail |
|---|---|---|
| Sign in with the AAO285 account | **EXISTS** | the launcher already holds the session; nothing to add |
| One-time ticket minted for a game start | **EXISTS** | `POST /api/game-ticket` -> `{ticket}`; bound to the account, one use, 600 s, refused for banned / waiting accounts |
| A server checks that ticket | **MISSING** | `Accounts.redeem_ticket(username, ticket)` exists and is tested (`test-accounts.py`) but **no HTTP route calls it**. To build: e.g. `POST /api/game-ticket/verify` (server key) `{username, ticket}` -> `{account, accountId, role, banned, reason, country, tier}` [PROPOSAL] |
| The ticket reaches the UE5 client | **MISSING** | the desktop app would start the UE5 exe with the server address, name and ticket (command line or a file readable only by the user); a new branch next to `NativeGame` [PROPOSAL] |
| UE5 server on the server list | **PARTLY** | a UE5 server can open `/net` and send `publish` / `names` / `kills` unchanged. Missing: its real `host:port` (today `nativeAddress` is built only from relay port `1716`), and a way to list it without a WebSocket if that is unwanted [PROPOSAL: `endpoint` field in `publish`] |
| `game=aao5` tag | **MISSING** | no `game` / product field in `publish`, `/api/servers`, the stats report or the stats store. `publish.game` is the UE2 game class and drives the class check |
| Tracked class for a UE5 server | **MISSING** | `STANDARD_GAMES` / `STANDARD_PACKAGES` are 2.8.5 lists; a UE5 config needs its own standard definition or the server is `modded` |
| Stats report | **EXISTS (reusable)** | `POST /api/tracker` accepts any server with a valid key; a UE5 server sends the same counters. Without a game tag they would land in the 2.8.5 totals (section 6) |
| Honor / rank lookup | **EXISTS** | `GET /api/stats/player/<name>` |
| Identity / ban check at join | **PARTLY** | `/api/game/identity` is built on relay addresses and same-IP matching. For UE5 the ticket verify above should return the same fields |
| AAO5 hidden from normal players, shown to chosen accounts | **MISSING** | no per-account feature flag for a list entry; `match` servers are the only hidden kind |
| AAO5 build download and update | **MISSING** | `latest.json` describes one product (the launcher). [PROPOSAL] an `aao5` object: `{version, win, winSha256, size, minVersion}`, read by a new downloader in the desktop app; the plan says one zip for now |
| AAO5 file integrity | **MISSING** | `/files.json` and `/pac-manifest.json` describe the 2.8.5 files only |

## 6. Tracker data model

Storage [CODE] `datastore.py`: one SQLite file `aac.db` with a single table `docs(store, coll, k, v)` (JSON values)
plus `migrations`. Each module keeps its in-memory dict and saves changed rows. Stores: `accounts` (`users`,
`sessions`, `tickets`, `pending`, `mailTokens`), `stats` (`players`, `matches`), `pac`, `matchmaking`, `clans`, and
others. Without `aac.db` in the data folder the same data is JSON files (`aa-<name>.json`); `AAC_DATA_DIR` points a
local run at a throwaway folder. There are **no relational tables** for accounts, stats or bans.

One player's stats record, `stats.players[<account id>]` [CODE] `tracker.py`:

| Key | Content |
|---|---|
| `totals` | all-time counters: `score, kills, deaths, objectives, leader, wins, roe, rounds, headshots, grenadeKills, multi3, multi5, multi10, seconds, bestRound` |
| `days[YYYY-MM-DD]` | the same counters per UTC day (periods in the Tracker are built from these) |
| `maps[<map title>]` | per map: counters, `bots` flag, `lastAt`, `lastServer`, `days` (seconds per day) |
| `mapDays[<map>][<day>]` | full counters per map and day |
| `bots` | totals from rounds with bots |
| `ffa` | deathmatch: own `totals`, `maps`, `matches` |
| `matches` | last 50 finished rounds: `at, server, map, with, score, kills, deaths, seconds, mid` |
| `lastTracked` | `at, server, map` |

`stats.matches[<mid>]`: `id, at, server, map, mode, n, players:[{name, team, country, account, score, kills, deaths,
seconds}]`, newest 4000 kept.

Rules: stats are **not keyed per server** (the server name appears only in `lastServer`, match entries and the delta
baseline). Bot maps (`AAC_BOT_MAPS`, default SFSnakePlain and Interdiction, or any report with a bot) count only into
`maps`, `mapDays` and `bots`, never into totals, days, matches, honor or K/D. Deathmatch goes only into `ffa`.
"Tracked" = the reporting server's class is official or authorized (section 4.2).

**Keeping AAO5 beside 2.8.5 without mixing** [PROPOSAL]: follow the pattern `ffa` already uses. Add `game` to the
stats report; when `game == 'aao5'`, `Tracker.ingest` writes into `rec['aao5']` (own `totals`, `days`, `maps`,
`matches`) and into the match log with `game: 'aao5'`, and skips the main totals and `on_progress`. `stats_api.py`
then needs a `game` query parameter for the hidden tracker view. Honor is derived from `totals`, so AAO5 play would
not move 2.8.5 honor until the owner decides to merge. Map titles alone are not a safe separator: both games have an
"Urban Assault".

## 7. Matchmaking flow [CODE] `matchmaking.py`, `match-mode.mjs`

1. `POST /api/mm/queue {mode}`; modes `1v1` (7 rounds, 3 min), `4v4` and `5v5` (25 rounds, 4 min). Parties allowed.
2. Enough players: a ready check; everyone calls `/api/mm/accept`. Clients poll `GET /api/mm/state`.
3. Lobby with map veto (`/api/mm/ban`), map pools in `POOLS`.
4. The allocator starts a reserved server (`PoolAllocator`: `aac-control` request `match` for `mm1..mm4`, also on a
   regional node; `LocalAllocator` for development; `StubAllocator` for tests). The server gets `AAC_MATCH_ID`,
   `AAC_MATCH_KEY`, `AAC_GAME_PASSWORD`, `AAC_TIME_LIMIT`, `AAC_ROUNDS`, `AAC_TEAM_SIZE`, `AAC_MAX_PLAYERS`.
5. The match server publishes with `match: <id>` (hidden from the public list; only a server with our own key is
   accepted), reads its roster from `GET /api/mm/server/<id>` and posts events to the same path:
   `{event:'live'}`, `{event:'noshow', present:[names]}`, `{event:'abandoned'}`,
   `{event:'result', score:[a,b], reason, players:[{name, kills, deaths, score, present}], rounds:[{w, alive:[a,b], t}]}`.
6. Result: Elo per mode and season (start 1000, floor 100, levels 1-10 by `LEVELS`, 10 placement matches), penalties
   for no-show and leaving. Ratings are keyed `ratings[season][mode][account id]`.

Matchmaking is not in AAO5 Alpha 1. When it is, AAO5 needs its own modes or a `game` field: today a mode name alone
decides the pool and the rating table.

## 8. Voice [CODE] `voice.py`, [DOC] VOICE-PLAN.md

- LiveKit SFU on the VDS; the backend only signs tokens (HS256 JWT, `AAC_VOICE_KEY` / `AAC_VOICE_SECRET`, client URL
  `AAC_VOICE_URL`, default `wss://play.aao285.gg/voice`).
- Rooms: `srv:<server address>:t0`, `:t1` per team; `srv:<address>:all` on `ffa` and `coop` servers.
- `POST /api/voice/token {server}`: the account must be in that server's roster (section 4.1 step 4) with team 0 or 1;
  muted accounts get `canPublish: false`. Token life 600 s. Identity in the token is the account id.
- Talking state: each client posts its own `on` / off; a report lives 6 s; the game server polls the names.
- Limitation seen in code: both voice routes look the server up in `RELAY.server_list()` only, so they answer 404 for
  a server that is listed through a regional node.
- For AAO5: voice can stay in the launcher window, as it does for `ArmyOps.exe` today, provided the UE5 server sends
  the roster. Voice inside the UE5 client is planned for M5 and needs a way to get a token without the cookie.

## 9. Anticheat interface (PAC), high level only [CODE] `pac.py`, `desktop/src/pac.js`; [DOC] PAC-1.0.md, PAC-PLAN.md

- **What the client app sends**: at sign-in and before play, a machine id (a hash; the raw id stays on the computer)
  and network-card addresses with `source`; before a server join, the result of comparing the installed game files
  with the server's manifest; while playing, matches against a server-supplied watch list and a periodic heartbeat;
  the ini files for the settings policy.
- **What the backend answers**: `/api/pac/status` -> banned or not, with a code; `/api/pac/report` -> an action
  (`ok`, `fixed`, `block`, `review`, `ban`) and a code (`PAC-C01`, `-F01`, `-F02`, `-P01`, `-S01`, `-B01`, `-M01`).
- **What the game server enforces**: at join and every minute it asks `/api/game/identity`; it kicks banned players,
  and on tracked servers players who did not come through our app or who play under another name.
- **Ban model**: account bans, plus network, card-address and machine bans checked by `PAC.gate` at sign-in, ticket
  minting and status. Two kinds of ban: PAC Anticheat (cheating) and PAC Ban (other rule breaks). Public status per
  player: `clean`, `linked`, `cheater`.
- For AAO5: reuse `status`, `heartbeat`, the gate and the ban model unchanged. The file manifest, the watch list
  content and any in-engine checks are 2.8.5-specific and have to be defined again for a UE5 build (plan M5: "a client
  integrity check"). Detection details are deliberately not written here.

## 10. Operations rules

- **Production is not touched by AAO5 work** without the owner's "wgraj" (AAO5-PLAN section 2). Build and test
  backend changes locally: `AAC_DATA_DIR=<temp dir> python3 serve-isolated.py --port 8767`, `AAC_MM_ALLOCATOR=stub`.
- **Never restart with players online.** Only `/opt/aac/bin/aac-safe-restart <units> [--wait]`. Restarting
  `aac-launcher` also restarts every `aac-game@` unit (`PartOf`) and the relay, and drops every player. An AAO5 test
  server should be its own unit that is **not** `PartOf=aac-launcher`, on its own ports, off the public list
  (AAO5-PLAN section 3).
- **Deploy only committed content from `main`**; compare the live file's md5 with the expected commit before
  replacing it; back up to `/root/backup-*`; static files need no restart (PROJECT-CONTEXT section 6).
- **Backups**: `/opt/aac/bin/aac-backup` daily to `/var/backups/aac`; `aac-snapshot.db` at most every 6 h [DOC]
  SECURITY.md, [CODE] `datastore.py`.
- **Firewall** [DOC] SECURITY.md: open 22, 80, 443/tcp and 1716-1730, 8777-8790/udp. A UE5 server's port needs a
  firewall change by the owner. Native clients never reach UDP 1718 / 1719 on many networks.
- **Logs** [DOC] LOGGING.md: JSON lines under `AAC_LOG_DIR` (`backend/app.log`, `request.log`, `security.log`,
  per-server logs). The game server's polls of `/api/tracker`, `/api/voice/talking` and `/api/region/report` are
  logged only at DEBUG.
- **Standing decisions that bind the integration** (PROJECT-CONTEXT section 5 and 7a): launcher updates are always
  forced; new accounts activate automatically; no app stores, own downloads only; "Tracker", never "ranking";
  "Hooah" is never translated. Cross-play is the rule inside 2.8.5, but AAO5 has **no shared rounds with 2.8.5
  players** and no browser or XP client.
- Tests: `npm test` must be green before a commit; backend tests are `work/input-probe/test-*.py`.

## 11. Unknown / not verified

- Nothing was run: every [CODE] statement is from reading the files, not from a request against a live backend.
- The real content of `latest.json`, `/opt/aac/servers/*.env` and the nginx configuration on the VDS was not read
  (no ssh). Port numbers and limits marked [DOC] come from SECURITY.md and SERVER-CLASSES.md.
- `/files.json` and `/pac-manifest.json` formats were seen only through their readers (`game-files.js`, `pac.js`).
- Whether nginx lets a `/net` WebSocket from outside the VDS publish a server with only an authorized key was not
  tested; the code path exists (the server package relies on it).
- `clan_tracker.py`, `discord_notify.py`, `discord_roles.py`, `admin.py` routes and `stats_timeline.py` were only
  skimmed; their request and response fields are not listed here.
- `/api/stats/player/<name>` full response shape is not listed: only `stats.honor`, `stats.rank`, `badge`, `name`,
  `ranked` were confirmed as read by callers.
- Whether a LiveKit client exists for Unreal Engine 5.8 was not researched.
- The same-IP account match for native clients (section 4.4) has known weak cases (shared addresses); how it behaves
  for two players behind one router was not checked.
- How the UE5 client should receive the ticket safely (command line is visible to other processes) is an open design
  point, not a decision.
