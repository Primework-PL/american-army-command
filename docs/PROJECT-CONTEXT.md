# AAO285 — project context (read this first, every session)

Last full update: 4 Nov 2026 (MAC). Keep it current: when a decision or a big piece of work changes what is written
here, update this file in the same commit. Day-to-day details stay in `docs/DEVICE-LOG.md` (newest on top).

## 1. What we are building

**AAO285 = America's Army 2.8.5 (2009, Unreal Engine 2) brought back as a living community game**, playable:
- **in any browser** (play.aao285.gg) — the original x86 game translated to WebAssembly, D3D9 emulated on WebGPU/WebGL2;
- **in our own desktop launcher** (Windows / macOS / Linux, like Epic's or Steam's launcher) — on Windows (and XP) it
  starts the **original ArmyOps.exe**; on Apple-silicon Macs the original exe through our bundled Wine runtime (beta);
  elsewhere the built-in browser engine;
- **on phones** — Android app (APK, our own download, no store), iPhone "Add to Home Screen" web app.

**Everyone plays together** on the same servers, same accounts, same tracker, same matchmaking queue (cross-play).

Owner: **zibi** (account `zibi`, role owner, writes Polish). Brand: AAO285, aao285.gg. Battle cry is always **"Hooah"**
(never translated). The game look/feel: dark glass, gold accent, military; logos: wide metal "AAO★285" badge
(`aao285-logo.png`) for signed-out pages, square star emblem (`aao285-emblem.png`) once signed in.

## 2. Where things live

| Thing | Where |
|---|---|
| Website | **aao285.gg** — static, repo `site/` → VDS `/var/www/aao285` (home, /servers, /tracker, /privacy /terms /rules, /host, /downloads) |
| Launcher / game | **play.aao285.gg** — repo `work/input-probe/launcher.html` + `launcher/*`, backend `work/input-probe/serve-isolated.py` (systemd `aac-launcher`, 127.0.0.1:8767) |
| Admin console | **admin.aao285.gg** — `work/input-probe/admin.py` + `admin/` |
| Game servers | `aa-server.mjs` under node, systemd `aac-game@pl1` (Official #1, Urban_Assault, UDP 1716) and `aac-game@pl2` (Coop #2, SF Snake Plain, UDP 1728: 1718/1719 are filtered on players' networks); match servers `mm1..` on demand; env `/opt/aac/servers/<id>.env` |
| VDS | 83.168.68.126 (SkillHost), `ssh -i ~/.ssh/aac_server_ed25519 root@…` (MAC) / the PC key `aao285-PC-Konrad` / PC2 key `aao285-laptop` (`ssh aao285`, added 8 Nov, waits for the VDS); code `/opt/aac/repo/work/input-probe`, data `/opt/aac/repo/outputs` (all player data in the SQLite database `aac.db` since 5 Nov, datastore.py; only admin / mail / oauth configuration still JSON), game root `/opt/aac/game-root` (startup.wasm, raw-files, files.json, raw-files.json, pac-manifest.json) |
| Desktop app | repo `desktop/` (Electron); `desktop/native/` (ArmyOps.exe runner), `desktop/mac-runtime/` (Wine bundle), `desktop/xp/` (XP launcher, native Win32 + mbedTLS), `desktop/android/` (TWA) |
| Downloads | `https://aao285.gg/downloads/` + update feed `latest.json` (per-platform versions + SHA-256; not in git) |
| Engine translation | **MAC only**: Codex game root `/Users/pracaai/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2/work/input-probe` (not git): seed untranslated addresses in `engine-extra/build.py` `pending=[`, `launch/build.py`, `d3d9drv/seeds.json`…, rebuild `startup.wasm` (`build-wasm.py`); tools in `~/Documents/AAC-dev-scratch` (advance-joins.sh, imm-fnptrs.py, join-timeline.mjs, duel.mjs, uscript/) |
| Original files archive | MAC `~/Documents/AA285-Archiwum` (MediaFire downloads: client, server, patches, ~400 community maps in .rar, AA 2.5 install) |

## 3. Architecture in one breath

Browser: `launcher.js` → worker `gpu-init-worker.mjs` → `test-core.mjs` (Windows/CRT/engine emulation) runs
`startup.wasm`; D3D9 → `d3d-device.mjs`/`d3d-webgpu.mjs` (WebGL2 fallback `d3d-geometry.mjs`); game files paged from
`/raw-files` into OPFS (`page-store.mjs`, preload lists `preload/*.json`); networking = WebSocket `/net` relay
(`udp_relay.py`) that also bridges native UDP clients. Dedicated servers run the same wasm in node (`aa-server.mjs`):
INI overrides, auto-team, honor sync (`_iTrust` from the profile), scoreboard badge (`_Group`), staff auto-admin,
live map change (`AAC_LIVE_MAP_CHANGE=1`), kill feed events + chat lines from the game's own match / chat logs
(`kill-feed.mjs`, `GET /api/kills`, docs/KILL-FEED.md), control channel (`server-control.mjs`) for the admin console, stats to the
tracker, server classes (Official / Authorized / Unauthorized / Modded; only the first two are tracked).

## 4. What is done and live (state 4 Nov 2026)

- **Game in the browser**: joins in ~45 s with picture and sound together; all 69 free-roam maps load; grenades, radar/
  compass, live map change, co-op SF Snake Plain with bots; in-game Disconnect/Exit/Quit = leave like the red Exit;
  in-game Settings > Video switches resolution and Full Screen live (since 8 Nov: the engine stays full screen on its
  virtual display, the box drives the app / browser full screen, kept choices become the launcher settings; Render
  Device shows "Direct 3D" = D3D9Drv); WebGPU default.
- **Accounts**: one account for everything; sign-in name/password, Google/Discord; staff approval of new accounts;
  name change once per 24 h; country picker with flags; same password game/admin for zibi.
- **Tracker** (play + aao285.gg/tracker, one shared code `launcher/tracker-ui.mjs` synced to the site): profiles
  ("personnel jacket"), honor, ranks (aac_stats.RANKS, start from zero — old AATracker data hidden), stats over time,
  per-map ranking, clans (create/invite/roles/clan tracker), bot maps excluded from main stats, PAC status.
- **Matchmaking ("MATCHMAKING" gold button)**: 1v1 / 4v4 / 5v5 queues, 20 s accept with countdown music, map veto,
  locked match servers, Elo levels 1–10, seasons; 1v1 pool = 8 small maps incl. Pool Day ([mAAp], ruption & avalanche).
- **PAC Anticheat** (PC): file/process checks, settings policy (no muted ambience, FOV 90, no DecoLayers/Weather off…),
  bans on account + IP + MAC + machine, red/orange/blue status.
- **Admin console** in the play look: dashboard, players, servers control (map, round time, kick/ban, say, restart),
  bug reports, chat moderation, clans, staff & roles, audit, mail, suggestions.
- **Community**: chat (GIFs, emoji, reactions, replies, DMs), Report a bug, Suggest a change, mail (no-reply@/admin@).
- **Desktop launcher 0.2.2** on all platforms; Mac runtime 11.21-1 (Wine + KosmicKrisp + DXVK) for the original game on
  Apple silicon (beta); XP launcher "AAO285 Classic" (PC, sign-in code flow for Google/Discord accounts).
- **Phones**: touch controls (mobile-shooter layout, HUD editor, sprint lock, gyro), phone performance presets, trimmed
  settings, game files downloaded once, Android APK 1.0.0, iPhone home-screen app (Join fixed).
- **Website**: hero, servers, tracker, legal pages, footer with Discord QR, OG images with the AAO285 logo, 8 languages
  (EN-US/EN-UK, PL, DE, NL, CS, HR, ES, FR) everywhere on play and the site (admin EN/PL).
- **Discord** (docs/DISCORD.md): server layout built by `discord_setup.py` (HQ, live board, barracks, support forums, languages, staff),
  backend posts through webhooks (`discord_notify.py`), live since 7 Nov 2026; linked accounts get Discord roles from
  rank / VIP / Veteran / clan / staff (`discord_roles.py`). Terms of Service acceptance at registration (docs/TERMS.md).
- **Self-service servers** (7 Nov): `server_package.py` publishes the complete server package + game-file manifest under
  aao285.gg/downloads/server/, server keys in play > Downloads > Host a server, guide aao285.gg/host.
- **Announcements** (7 Nov): admin > Mail > Announcements = campaigns to every confirmed address (news opt-out,
  policy notices to all) + the same post on Discord; PAC page aao285.gg/anticheat.
- **Security**: CSRF check on all POSTs, sign-in backoff, relay limits, CSP/headers, nightly backups, fail2ban.

## 5. Owner's standing decisions (follow them)

- "Tracker", never "ranking", in UI text. "Hooah" never translated. Donate hidden (`DONATE_ENABLED=false`) until he asks.
- Ranks start from zero; old AATracker data not shown.
- No Google Play / App Store: own downloads like Epic. iPhone = home-screen web app.
- On the scoreboard: rank as an ICON for every player (not a tag in the name); owner/dev get the rank icon AND the
  DEV icon; no ADMIN/MOD icons (final, 4 Nov 21:2x) — work in progress on the MAC.
- Windows XP must play "the same": AAO285 Classic (desktop/xp) is the XP-8 launcher, on aao285.gg/download.
- Map vote on public servers (asked 4 Nov): `maplist` (numbered), `votemap <number|name>`, `yes`; passes with more
  than half of the players (22 -> 12); server name "Multiplayer" -> "MapVote".
- Fast grenade draw like 2.5 (no "You are still busy initiating the last action" block).
- Cross-play always: one server pool, no separate servers per platform ("mobile only" maybe later).
- Ranked 1v1 only on small maps.
- Launcher updates are always forced (owner, 5 Nov): latest.json keeps `required: true` on every release (the app's own
  check then has no "Later" and blocks play for an older version of its platform); the page restarts a downloaded
  update after a 10 s countdown (never in a game / the queue) and blocks Join while an update waits; Classic installs
  without asking.
- New accounts are activated automatically (owner, 5 Nov 00:1x, changed from manual approval): Mail > Settings
  "Review new accounts" is off (aa-mail.json review=false). Staff can still reject / ban afterwards.
- Players never install Wine: the Mac launcher bundles its runtime.
- No start page in the launcher (owner, 6 Nov): signed out = full-screen sign-in screen (like the original game's login
  window), signed in = Servers; every AAO285 logo opens aao285.gg.

## 6. Working rules (all machines: MAC, PC, PC2)

Third device since 8 Nov 2026: **PC2** (owner's home computer; the PC = PC1 is in the office; Windows 11, user `User`, see CLAUDE.md "Devices"); same rules as the PC.


- Session start: `git pull --rebase --autostash`, read this file and the top of `docs/DEVICE-LOG.md`.
- `docs/NOW.md` = what each machine is doing right now (written before work starts, committed at once);
  `.claude/session-brief.mjs` prints it with git state and the previous session's last owner messages.
- Commits end with `Device: MAC` / `Device: PC` / `Device: PC2` then `Co-Authored-By: …`; log decisions/results/open tasks in DEVICE-LOG.
- **Deploy only committed content from main**; before replacing a live file compare its md5 with the commit you expect
  (the other machine may have deployed something newer); back up to `/root/backup-*`; static files need no restart.
- **Never restart with players online**: only `/opt/aac/bin/aac-safe-restart <units> [--wait]`. Restarting
  aac-launcher also restarts the game servers (PartOf) and drops every player.
- Never bulk-delete accounts by a flag alone (zibi's own account was once an imported+claimed one); list candidates and
  ask the owner first.
- Never type real passwords on production; test with throwaway accounts on a local launcher (`AAC_DATA_DIR`).
- Every UI text in all 8 languages (`test-tracker-ui.mjs` enforces); `npm test` must be green before committing.
- Engine translation (startup.wasm) is built only on the MAC; the PC asks for it in DEVICE-LOG.
- Downloads: Windows builds on the PC (icon, NSIS); macOS/Linux/Android on the MAC; Linux AppImage shipped zipped
  (mode 0755); every release updates `latest.json` (per-platform version + SHA-256) and the Downloads links in
  `launcher.js` (`PROJECT_LINKS`).

## 7. Where we are going (next)

1. Real-device testing: iPhone/Android join + FPS, Mac original game (one freeze seen in 1 of 4 sessions), XP launcher
   on the owner's XP PC, native client "Failure: BG" check with the DEV badge.
2. Scoreboard rank icons for all + DEV icon for owner/dev (MAC, in progress).
2a. Map vote + server name MapVote (PC); fast grenade draw (the busy block is native: Engine.dll
    UInput::ExecInputCommands, so it needs a client-side fix).
3. Matchmaking end-to-end with real players (1v1 PC vs MAC), then 4v4/5v5.
4. More maps: test the small 2.8.5 community maps from the archive (Residence26P, BigRoom, Bunker, Pball, GlassKillhouse,
   fx_cqb_*, Breakdown, Insanity…); port mAAp 2.5 maps (Aztec, Berg, Breakout, Rooftop, Shipment) if the owner wants.
5. Voice chat (VOICE-PLAN.md, PC started the backend), PAC next steps (PAC-1.0.md), updates/self-update polish.
6. Open technical items: phones on the big maps (heap raised 7 Nov, owner's iPhone test open), KosmicKrisp driver build
   in CI, Developer ID / Windows code signing (owner decision, OWNER-TASKS 28/38), admin 2FA back on (owner decision),
   task 36 verification on a busy round (tracker stall removed, client rate 32768).

## 7a. AAO5: the new game on Unreal Engine 5 (owner, 13 Nov 2026)

When the owner says **"AAO5"** on any machine, he means this. Read `docs/AAO5-PLAN.md` first (working plan,
milestones, rules, who does what, the step-by-step start), then `docs/aao5-kb/README.md` (the knowledge base: what we
know about 2.8.5 for the rebuild, four chapters, how ready we are), then
`reports/AAO5 na Unreal Engine 5 - audyt i plan.md` (audit and the reasons, Polish) and the newest AAO5 entries in
`docs/DEVICE-LOG.md`.

- **What it is:** a rebuild of America's Army 2.8.5 as a new game on **Unreal Engine 5.8**: gameplay, layout and
  physics 1:1 with 2.8.5, modern graphics (the owner's reference picture: sunlit Urban Assault rooftops). It runs
  beside 2.8.5 ("Classic"), on the same accounts, tracker, matchmaking, launcher and Discord. No browser, no XP, no
  shared rounds with 2.8.5 players.
- **First release ("Alpha 1"):** one map, Urban Assault, 13 v 13, six weapons: M4A1 (+ M16A2), M24, M249, AK47,
  Mosin-Nagant, RPK, with the original rule that each team sees itself as U.S. and the enemy with OPFOR weapons.
- **Order:** M0 export pipeline + graybox map in UE5, M1 movement 1:1, M2 weapons 1:1, M3 online round on our
  backend, M4 the look, M5 closed alpha. Graybox before art; every gameplay number has a source in the original.
- **Machines:** PC2 = Unreal workstation (starts M0 with the prompt in the plan's section 5); MAC = the original as
  the measuring instrument (reference runs, BSP dump) + backend; PC = art / lighting later.
- **How we get the original's data:** the game's own editor exports the packages:
  `aao285-ucc.exe Editor.BatchExportCommandlet <package> <Class> <ext> <dir>` (level T3D, static meshes, textures,
  sounds, class defaults = all weapon and movement numbers); function logic from the bytecode disassembler.
- **Rules:** production and 2.8.5 are never touched by AAO5 work; own PRIVATE repo `aao5` (created only after the
  owner's yes); original exports never in git or public places.
- **State 13 Nov 2026:** plan and knowledge base written, exports proven on the MAC, archive files for PC2 on the
  VDS, nothing built, Unreal Engine installed nowhere.
  Open with the owner: rights and brand, grenades and medic in Alpha 1, target hardware, time split / 3D artist.
  Keep this "State" line current when a milestone moves.

## 8. Key docs

AAO5-PLAN.md (the UE5 game), ARCHITECTURE.md, ROADMAP.md, SERVER-CLASSES.md, COMPETITIVE-PLAN.md, PAC-1.0.md, SECURITY.md, MAPS-STATUS.md,
LEAVE-AND-SETTINGS.md, JOIN-TIMELINE.md, MAC-WINE-TEST.md, XP-LAUNCHER-PLAN.md, VOICE-PLAN.md, UPDATES-PLAN.md,
BUG-REPORTS.md, MAIL.md, desktop/README.md, desktop/mac-runtime/README.md, desktop/android/README.md.
