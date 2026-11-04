# Server classes, in-game admins and server control

Owner's request (2026-11-03): our servers must say they are official AAO285.gg servers in the HUD (it said
"Unauthorized Server"); servers run by others and listed by us are "Authorized"; servers with changed configs, mods or
cheats are classified as such and are not tracked. The owner's account (and staff) must be server admin on our servers
without typing passwords, and the admin console must control the game servers.

## 1. How America's Army 2.x did it (research, original 2.8.5 files)

Sources: the original install (`~/Desktop/AA285/AA285_non_installer`, `System/*.ini|*.int|*.dll`, `Help/*.pdf`) and the
running engine (object table queried through test-core.mjs).

- **Server types** (strings in `System/libdbauth.dll`, the client of the Army's auth database): "Official - Army
  Official Servers", "Leased - Servers that are leased", "Leased - Official - Servers that are leased and can update
  honor", "Authorized - Servers that have been registered in the SAS system", "3rd Party Official - Servers that are
  leased from a third party and can update honor", plus Development variants.
- **Server browser icons**: `AGP_Interface.int` `IconDescriptions=("Official","Honor (Leased)","Authorized","MILES",
  "PunkBuster","Password","Instant Action")`; `MBSFilters.ini` HONOR filter "Official Honor Servers" (`official=1`) vs
  "Non-Honor Servers" (`official=0`), plus `tournament`, `miles`, `leased`, `punkbuster` keys.
- **Manual** (`Help/AmericasArmyManual.pdf` p.77): "Official U.S. Army Servers are run by Supercomputers Inc. They are
  authorized servers that will register your honor points. Official leased servers and Authorized leased servers can
  be obtained from Supercomputer Inc." p.186: `server.exe global MAP.aao` servers "must be registered in order to have
  authorization working". `Help/Lease an America's Army Honor server.url` points to aahonor.com.
- **What the HUD shows**: `AGP.AGP_HUD.DetermineVersionLabel` builds the top-right text `_sVersionInfo` = label +
  version. Its string table (bytecode, found with session.findScript): "(Official Explorer Server - No HONOR Gained)",
  "(Unauthorized Explorer Server)", "(Dev Server)", "(Beta Server)", "(Europe Server)", "(Leased-Official Server)",
  "(Leased Server)", "(Official Server)", "(Authorized Server)", "(Unauthorized Server)", "(DEBUG)", "(FC Allowed)",
  "(Cheats)", "Tournament - ". The label comes from the client's `HumanController` flags (`bOfficialServer`,
  `bLeasedServer`, `bIsAuthorizedServer`, `bUnofficialServer`, `bCheatServer`, `bBetaServer`, `bDevMode`...), which the
  server sends to each joining player in `AGP_GameMultiPlayer.PostLogin` -> `HumanController.ClientSetServerFlags(bCheat,
  bDev, bBeta, bLeased, bOfficial, bNATO, bTournament, bUltimateArena, bIsAuthorized, bRequiresAuthorization,
  bPlayersOnly, bFirstPerson, bBodies, bAllowLocalScores, bIsExploreTheArmyServer, bAllowForceclassing)`.
- **Where the server's flags live**: natives `LevelInfo.IsOfficialServer/IsLeasedServer/IsAuthorizedServer/...`
  (Engine.dll) test bits of `Core.G_AGPFlags`: bit 0 official, 1 leased, 2 NATO, 3 tournament, 4 Ultimate Arena,
  5 authorized, 8 beta, 10 Explore the Army. `AGP_GameInfo.SetServerMode(int ServerMode, string ServerModeName)`
  (AGP.dll) sets them after the auth database answered the server's own login (`[DBAuth.AuthorizeServerRequestAdapter]
  ServerAuthUsername/ServerAuthPassword` in server.ini). With the auth servers gone every server stayed at 0 ->
  "(Unauthorized Server)".
- **"FC"** = Forced Class: `GameReplicationInfo.bAllowForceclassing`, admin `AdminForceClass` / Command Post "Weapon
  Selection ... can be forceclassed to"; the HUD adds "(FC Allowed)". **Cheats** = `bMPCheatsEnabled` ("MP Cheats are
  not allowed on official servers", Command Post: "honor updates will not be allowed until cheat mode is disabled").
- **Other config**: `ForceGameplay` (FORCE_None / FORCE_Normal live fire / FORCE_MILES), `MinHonor/MaxHonor`,
  `bTournamentMode` and tournament.ini, `ServerPackages` (mods), `bRequireAuthorization` ("Always on for GLOBAL
  servers"; must be False for password admins, manual p.187).
- **Admins**: `[Engine.AccessControl] AdminPassword`, `MaxAdmins`, `PlayerAdmin=<name>` (needs authorization;
  "Player Admins on US Army Official servers must be in the admin group"). Console `adminlogin <password>` ->
  `AccessControl.AdminLogin(PlayerController p, string Password)`, log line "Administrator logged in."; `admin
  <command>` (e.g. `admin a_switch <map>`, `admin SetTeamLeader <name> <team>`), `say` as admin shows "[Admin]".
  Command Post (`ShowAdminCommandPost`, F12, `Help/AmericasArmyCommandPostGuide.pdf`): change mission (10 s warning,
  "admin a_switch"), max players/admins, password, fire mode, autobalance, min/max honor, MOTD, rounds per match, time
  limit, MP cheats, spectating, ROE limit and action, idle kick, HUD hiding, ban list (name/MAC/IP with durations),
  player post (kick, private message, change team, force class), tournament post. Server settings admins may change
  are the `ServerSetting=` lines in Default.ini.

## 2. AAO285 classes

| Class | Who | HUD (top right) | Server list | Stats |
|---|---|---|---|---|
| **official** | our servers: they publish with the server key (`AAC_TRACKER_KEY`, /etc/aac/tracker.env) | (Official Server) | tag "official" | tracked |
| **authorized** | a third-party server we registered (admin console registry, `outputs/authorized-servers.json` keeps only the SHA-256 of its key) and standard config | (Authorized Server) | tag "authorized" | tracked |
| **unauthorized** | any other server with the standard config | (Unauthorized Server) | no tag | not tracked |
| **modded** | any server, ours included, whose config is not standard | (Unauthorized Server) plus the engine's own (Cheats) / (FC Allowed) | tag "modded" | not tracked |

Standard configuration (server_classes.py `config_problems`): game type AGP_GameTeamObjective / AGP_GameMultiPlayer /
AGP_GameTournament; MP cheats off; forced classes off; fire mode one of the Command Post choices (FORCE_None, Normal,
MILES); only the original 2.8.5 ServerPackages; no mutators. Anything else -> modded, with the reasons listed
(`classReasons`). Time limit, rounds, max players, honor limits, MILES and tournament mode are normal server options.

How it is decided: aa-server.mjs reads its live configuration from the engine (GameInfo bMPCheatsEnabled,
ForceGameplay, GRI bAllowForceclassing, `GET Engine.GameEngine ServerPackages`) and publishes it with its key on the
relay; the relay asks server_classes.py; `/api/servers` lists `class`, `classLabel`, `tracked`, `classReasons`
(and `official` = class official). The server reads its class back from `/api/servers` and sets the engine's own mode
bits (`session.serverModeFlags`: official bit 0, authorized bit 5), re-applied every 5 s (map changes), so PostLogin
tells every client the right label. Limits: a third-party server could lie about its configuration; registration is
trust in the operator and is revoked by setting `"revoked": true` on its registry entry.

Stats: `/api/tracker` needs the official key or a registered key, and only counts reports from a server whose class is
official or authorized (class from the relay entry of the reporting address, else from the report). Others get
`{"counting": false, "ignored": "<class>"}`.

## 3. In-game admin

- How 2.8.5 really logs admins in (AGP_GameInfo.Login bytecode): at connect time, URL options `?AdminName=..?Password=..`
  (AccessControl.AdminLogin, "Creating Admin SuperAdmin class": a spectator admin) or `?PAPassword=..` for player
  admins listed as `PlayerAdmin=Name,Password`. There is no `adminlogin` console command in this version (the
  launcher's "Log in as administrator" sends one; it does nothing). Every admin command afterwards
  (`admin <command>` -> HumanController.ServerAdminCommand: RestartMap, Kick, ToggleForceclass, ForceClass,
  CommandPost...) checks PlayerReplicationInfo.bAdmin.
- Every server has an AccessControl admin password (ini override): `AAC_ADMIN_PASSWORD` from its .env, else
  HMAC-SHA256(server key, "aac-admin:" + AAC_SERVER_ID), first 20 hex chars. Super-admins see it in the console
  (Servers -> Control -> Map & rules -> Show admin password, needs the admin password again). MaxAdmins is 4.
- Staff are logged in automatically: browser players' game traffic goes through the launcher relay WebSocket, which
  carries the launcher session cookie, so the relay knows which account holds each virtual address. When a player
  joins, aa-server.mjs asks `GET /api/game/identity?address=<ip>` (official key only) and, if that account is Game
  Admin, Head Admin or Owner and has the same name as the player, makes him a player admin between ticks: PRI
  bPlayerAdmin + bAdmin and the engine's private copy of both (PRI byte +0x700; without it the native
  APlayerReplicationInfo::Tick kicks the player with "Connection lost..."). Log: `admin: <name> (<role>) logged in as
  server admin`; the server says "<name> is server admin". He plays normally and can use `admin <command>` in the
  console (verified: `admin RestartMap`), and appears with the Admin tag in the console's player list. Native PC clients
  (no launcher session) are never auto-admins. The owner account zibi has role owner -> admin on our servers.
- Server bans (from the console) are kept in the server's settings file and checked on every join (account name and
  player name); account bans from the Players page already block the launcher.

## 4. Server control (admin.aao285.gg -> Servers -> Control)

- Channel: aa-server.mjs listens on `127.0.0.1:AAC_CONTROL_PORT` (pl1 18801, pl2 18802) only; header `X-Control-Key`
  = HMAC-SHA256(server key, "aac-control") (or `AAC_CONTROL_KEY`). Commands are queued and run right after an engine
  tick. admin.py forwards only whitelisted actions and writes each to the audit log (`server.<action>`).
- Actions: `status` (players with team, score, ping, admin; map, time left, class, config, maps, bans), `say`
  (GameInfo.AdminSay), `kick` (GameInfo.KickByController with reason), `ban` / `unban` (server ban list + kick),
  `map` / `restartmap` (10 s warning, map saved as start map; with `AAC_LIVE_MAP_CHANGE=1` the original server travel
  runs - `SERVERTRAVEL <map>` / `?restart` - and players stay connected and load the next map; without it, the fallback,
  the process restarts and players rejoin), `timelimit` / `rounds` (written into the live game and GRI, from the next
  round; saved), `settings` (name, start map, map rotation, round time, rounds per match), `restart`.
- Live map change (4 Nov): browser clients follow a server travel since startup.wasm 2e03687a… (AGP_Interface seeds) and
  launcher.js `serverTravelLog` (AA's Browse goes to Entry with `?closed` when the server drops the old connection but
  keeps the pending connection to the next map; the launcher used to take that for a lost connection and reload). The
  listing follows the map (aa-server republishes on each new level).
- Map rotation: with `AAC_LIVE_MAP_CHANGE=1` server-control counts finished rounds ("Recording round ended stat", only
  with players on) and after `roundsPerMatch` (default 8) travels to the next map of `mapRotation`. The original
  AGP_MapList/bCycleMaps is not written then: on this engine GRI.RemainingRounds never counts down, so the original
  match end (and its cycle) never comes. Without the switch the old ini rotation is written as before.
- Saved settings: `/opt/aac/servers/<id>.json` (AAC_SETTINGS_FILE, default from AAC_SERVER_ID=%i in aac-game@.service);
  they win over the .env map/name at the next start. When the server is down the console writes the file itself.
- Third-party registration: `POST /api/admin/registry {name, operator}` (step-up) returns a new key once.
