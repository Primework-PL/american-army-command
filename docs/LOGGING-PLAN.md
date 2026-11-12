# Logging system: STEP 0 report and plan (PC, 10 Nov 2026)

Task: owner's message.txt (NOW.md, PC section). Taken over from COLLEAGUE on the owner's word. **No code until the
owner's OK.** Work will go to branch `feature/logging`; deploys only on "wgraj".

## 1. What things are built with

| Component | Built with | Where |
|---|---|---|
| Backend: accounts/auth, API, server list ("master server"), tracker/stats, matchmaking, PAC, chat, mail, admin API, UDP/WebSocket relay | ONE Python 3.12 process, standard library `http.server` (ThreadingHTTPServer), SQLite `aac.db` | `work/input-probe/serve-isolated.py` + modules (accounts.py, tracker.py, pac.py, admin.py, udp_relay.py...), systemd `aac-launcher`, behind nginx |
| Game servers | Node 24 running the translated engine (`startup.wasm`) | `aa-server.mjs`, systemd `aac-game@pl1/pl2`, `aac-dm-preview`, `aac-devbots`; match servers mm1..; US node (separate host) |
| Voice | LiveKit server (Go binary, config) | `aac-voice` |
| Discord bot | Node | `aac-discord-bot`; webhooks posted by the backend (`discord_notify.py`, URLs in `outputs/discord.json`) |
| Website | static HTML | `site/` -> `/var/www/aao285` (nginx) |
| Admin console | vanilla JS SPA, EN + PL (`admin/strings-pl.json`) | `work/input-probe/admin/` |
| Browser client (play.aao285.gg) | vanilla JS modules + Web Worker running `startup.wasm`; WebGPU default, WebGL2 fallback | `launcher.html`, `launcher/*`, `gpu-init-worker.mjs`, `test-core.mjs` |
| Desktop launcher (Win 10/11, macOS, Linux) | Electron 45 | `desktop/src/*` |
| "Native Windows client" | the ORIGINAL closed ArmyOps.exe (2009, UE2) + our C# helper `aao285-run.exe` that starts and patches it | `desktop/native/aao285-run.cs` |
| XP launcher "AAO285 Classic" | native Win32 C + mbedTLS (Electron cannot run on XP) | `desktop/xp/src/*` |
| Mac original game | Wine runtime bundle | `desktop/mac-runtime/` |
| Phones | Android TWA (= browser client), iPhone home-screen web app | `desktop/android/` |

## 2. Logging that exists today

- Backend: `http.server` access lines to stdout -> journald (IP, method, path, status; no duration, account, session).
  Ad-hoc `print()` lines. `/api/client-error` (launcher start failures, prints to the journal). Admin actions in
  `outputs/aa-audit.jsonl`; mail log `aa-mail-log.jsonl`. journald holds 752 MB. nginx access/error logs rotated
  (~2 weeks). fail2ban.
- Browser engine: `browser-init-<run>.json` reports saved on the server when an engine run stops (browser, error, last
  log lines; 284 kept, max 300). In-memory capped diagnostic lists (`capped-log.mjs`). Bug reports carry diagnostics
  (browser, OS, GPU, FPS, server, map, last 80 log lines). No persistent client log, no global `onerror` /
  `unhandledrejection` hook.
- Game servers: `console.log("[time] ...")` -> journald; kill feed / chat parsed from the game's own match and chat logs.
- Electron launcher: plain-text `main.log` in `%APPDATA%\AAO285\logs` (5 MB, one old file). Watches the game's own
  `ArmyOps.log` and detects crashes ("Critical: ...", General protection fault).
- Helper `aao285-run.exe`: lines on stdout, read by the launcher.
- XP Classic: `launcher.log` next to the exe, local time, no rotation.
- PAC reports and bans: in the database, shown in admin; PAC verdicts and staff bans posted to Discord #anti-cheat.

## 3. What in the task does not fit the real codebase

1. There are no separate auth / API / master-server / stats services: it is one Python backend. One server logger
   covers them all (plus Node for game servers and the Discord bot).
2. The native Windows client is the original closed ArmyOps.exe: we cannot put a logger inside it. We log around it
   (launcher + helper + reading `ArmyOps.log`). FPS drops, ping and packet loss from inside the native game are not
   available directly; ping can come from the launcher's server pings, map loads / connect / disconnect / crashes from
   `ArmyOps.log`. XP compatibility of the game is therefore not at risk; the XP part is the Classic launcher (C).
3. The game's network protocol is the original UDP: no header can carry session_id. Correlation instead through what
   already links a player to an account on join (`/api/game/identity`, relay address + name): the server writes the
   account's current session_id into its join line.
4. Browser client = WebGPU first, WebGL2 fallback: log both (WebGPU device lost + WebGL context lost).
5. Retention 30 / 180 days contradicts our published privacy policy ("access logs kept about two weeks"). Needs the
   owner's decision; if longer, /privacy must change first (8 languages).
6. Discord: `#aao285-alerts` does not exist; `🚨│staff-alerts` does (backend already posts there). Webhooks are stored
   in `outputs/discord.json`, not env variables. Proposal: new env var `AAC_ALERTS_WEBHOOK`, channel = staff-alerts or a
   new one (owner decides).
7. Electron logs live in `%APPDATA%` (Roaming), not `%LOCALAPPDATA%`: move them. On XP `%LOCALAPPDATA%` is not an env
   variable: use the shell folder (CSIDL_LOCAL_APPDATA, "Local Settings\Application Data"). macOS/Linux launchers need
   their own paths (~/Library/Logs/AAO285, ~/.local/state/aao285/logs).
8. Launcher UI rule: every text in 8 languages (the "Send logs" button, consent dialog). The admin viewer is EN + PL
   (fits the task).
9. Deploying the server logger means restarting `aac-launcher` = every player drops: only at 0 players with
   `aac-safe-restart`. The US node: PC has no key (MAC / PC2 deploy there). Mac / Linux desktop builds are made on the MAC.
10. "Speed / position jumps" for anti-cheat need position sampling on the server (aa-server already reads pawns for the
    bots): feasible, but its own step. Log only, no bans (as asked).

## 4. Plan (each step = small commits on feature/logging, `npm test` green, deploy only on "wgraj")

1. **Format + shared loggers + masking**: `aaolog.py` (backend), `aaolog.mjs` (Node servers + browser + Electron),
   JSON Lines writers for the C# helper and XP C; masking (passwords, tokens, cookies, keys, emails k***@x) with tests.
2. **Server side**: `/var/log/aao285/<service>/`, request log (method, route, status, duration, account, session,
   request_id, IP) replacing the http.server lines, errors with stack traces, security log (failed sign-ins, rate limits,
   banned-IP attempts, admin actions), game-server events (start/stop, map change, join/leave + session_id, chat,
   kicks/bans, admin commands, tick drops, crashes), logrotate (daily, compressed, retention per the owner's decision).
3. **session_id end to end**: created by the launcher / browser at start, header `X-AAO-Session` on every API call,
   linked to the account on game join (point 3.3).
4. **Browser client**: IndexedDB ring buffer (5,000 events / 5 MB), system + GPU + WASM load + memory, global error
   hooks, device / context lost, gameplay and network events from the worker.
5. **Windows launcher (Electron) + helper**: `%LOCALAPPDATA%\AAO285\logs\` launcher / game / network / crash .log,
   rotation 10 MB x 5, 14 days; system info; ArmyOps.log converted into game/network events; crash.log with the last 200
   lines + Electron crashReporter; minidump of ArmyOps.exe by the helper while the Critical Error box is still open.
6. **XP Classic**: same files and format, CSIDL_LOCAL_APPDATA, SetUnhandledExceptionFilter + MiniDumpWriteDump
   (dbghelp, loaded at run time; works on XP). Release on the PC after an XP check.
7. **Send logs + crash consent**: buttons (launcher Settings, browser settings, error screens), ask after a crash on the
   next start, never without consent; upload endpoint with size + rate limits, server-side secret stripping, stored in
   `/var/log/aao285/client-reports/<date>/<account>_<session>.zip`.
8. **Admin log viewer** (admin console tab "Logs", EN/PL): search, client reports, live ERROR/FATAL feed, daily
   summary, one click report -> server logs of the same session. WARN+ events indexed in SQLite for fast search.
9. **Discord alerts**: small watcher service (`aac-logwatch`: tails the logs + systemd states, so it also sees a service
   going down), FATAL with staff ping, error bursts > 20/min, game server crash, new crash report; rate-limited.
10. **Anti-cheat suspicion log**: impossible stats, speed / position jumps, headshot ratio; log only.
11. **LOGGING.md**, test checklist.

Steps 1-3 + 9 give server-side visibility first; 4-7 the players' side; 8 and 10 after that.

## 5. Owner decisions needed before code

- A. Retention: keep our 2-week policy, or 30 / 180 days as in the task (then /privacy changes first)?
  **DECIDED 12 Nov (owner): 2 weeks, /privacy unchanged.**
- B. Alerts channel: existing 🚨│staff-alerts, or a new #aao285-alerts?
  **DECIDED 12 Nov (owner): the existing 🚨│staff-alerts.**
- C. Order: server side first (proposal above), or all at once?
