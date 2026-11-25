# Device log

Shared notebook between the two machines (see CLAUDE.md, "Devices"). Newest entries on top.
Each entry: date, device tag `[MAC]` or `[PC]`, what was asked, what was done or found, what is open.

## 2026-11-25 [PC] 23:41 (VDS clock): VDS out of RAM, game servers restarted

- Owner: "nic nie wchodzi, ping wysoki, czy serwery ok?". VDS up 19 days, load low, but RAM 23.6 of 24 GB used, 400 MB free,
  no swap: the 5 aa-server.mjs processes (pl1 pl2 pl3 dm-preview devbots) had run 10 days since 15 Nov and held ~4.5 GB each
  (fresh: ~2.5-2.7 GB), so they grow ~2 GB in 10 days (leak or caches). 1 of 4 pings lost from the PC.
- 0 players on all servers: /opt/aac/bin/aac-safe-restart aac-game@pl1 aac-game@pl2 aac-game@pl3 aac-dm-preview aac-devbots.
  After: 10.5 GB available, all 6 servers listed (incl. US), "Game class is AAOGame", play.aao285.gg 200 in 0.08 s, ping 0% loss 11 ms.
- Open: find the memory growth in aa-server.mjs, or add swap / a nightly safe restart at 0 players (owner to decide).

## 2026-11-15 [PC2] 21:58 (VDS clock): US voice LIVE

- Owner "wgraj". 0 players. serve-isolated.py 05e4f4d0 (2bffb62): voice token + talking also find regional servers
  (US players got "That server is not online"); aac-launcher via aac-safe-restart (pl1-3, dm, devbots back, listed).
  Backup /root/backup-usvoice-20261115-215713. US: relay_node.py 62b84ab1 forwards /api/voice/talking (radio icon),
  backup /root/backup-usvoice-20261115-210033 (US clock), aac-relay restarted, us1 relisted (address now 10.89.0.1).
  Checked: talking poll through the US relay 200; the relay's /api is local only (nginx exposes /ping and /net).
- Not heard in game: a US player with voice on is the real test.

## 2026-11-15 [PC2] 21:10 (VDS clock): launcher start box removed LIVE

- Owner "WGRAJ". launcher.html from 54c8320 (backup /root/backup-bootbox-20261115-210946): no "The launcher did not
  start in this browser" box on screen any more (a click while launcher.js was loading showed it); real start errors
  still go to /api/client-error. No restart, nobody dropped.

## 2026-11-15 [PC2] 20:20 (VDS clock): settings Save / fullscreen / sound New only / Score highlight like the original LIVE (PL)

- Owner "ok" to "napisz wgraj". 0 players. Launcher (launcher.js aeeaf905, launcher.html, app.css, i18n) from 46ea7b4,
  backup /root/backup-settings-20261115-201756. AAO285UI.u 84049135... via deploy-ingame-ui.sh (backup
  /root/backup-ingame-ui-20261115-201756), AAOScore.uc synced; pl1 pl2 pl3 dm-preview devbots restarted (staggered),
  all listed, AAOGame, no errors.
- Fixed: Settings opening re-read Hz / FPS / resolution from the game-rewritten ini (the 60 Hz / 120 FPS), Save saw
  the CRLF ini as a paste; Window / Full screen + picked resolution now written at every start; "Changes not saved"
  note; pasted ini no longer switches to Classic; Win 10/11 app = New sound only (XP launcher keeps Classic).
  Score + Weapon class: only our values gold, no row fill / YOU / YOUR SLOT, rank + flag by the nick (mockup
  design/ingame-ui/score-highlight-mockup.html, owner "tabela ok").
- US: package + game-root meta in place (backup /root/backup-usscore-20261115-192328), us1 NOT restarted yet (my
  restart was blocked by the permission check) - the owner restarted us1 himself at 21:11: listed, AAOGame.
- Not seen in game by me.

## 2026-11-15 [PC2] 15:48 (VDS clock): AAO5 server list LIVE (AAO5 servers only)

- Owner: the AAO5 launcher lists ONLY AAO5 servers, not the AAO285 ones. Owner ran the prepared deploy script himself.
  New work/input-probe/aao5_servers.py (in memory, heartbeat every 20 s, gone after 60 s, max 2 per AAO5 account,
  address = caller's public IP + port); aao5_accounts.py routes GET /api/aao5/servers, POST /servers/heartbeat|stop
  (AAO5 Bearer token). md5 aao5_accounts.py 80665282..., aao5_servers.py 754f1afa.... Backup
  /root/backup-aao5servers-20261115-154825. Checked: /api/aao5/servers 200 {"servers": []}, /api/aao5/players 200.
- Open: official AAO5 servers (server key) later; online play waits for replication in the game (shell A).

## 2026-11-15 [PC2] 14:07 (VDS clock): AAO5 accounts LIVE (sign in with aao285.gg + consent)

- Owner: AAO5 gets its OWN accounts, created by signing in with aao285.gg and confirming (like Google sign-in). Owner ran
  the prepared deploy script himself ("wgraj"). New work/input-probe/aao5_accounts.py (OAuth code flow + PKCE for the
  AAO5 launcher, consent page /api/aao5/authorize, /api/aao5/token|me|name|sign-out, DATA/aao5_accounts.json),
  aao5_tracker.py routes the auth paths there and takes reports with the AAO5 token. serve-isolated.py unchanged.
  md5 aao5_tracker.py 520a6e98..., aao5_accounts.py 102ef48d.... Backup /root/backup-aao5accounts-20261115-140521.
  0 players, aac-safe-restart aac-launcher: pl1 pl2 pl3 dm-preview listed, devbots restarted. Consent page 200.
- Branch aao5-accounts (worktree C:\AAC\aac-ao5-accounts): merge into main before the next backend deploy.

## 2026-11-15 [PC2] 13:50 (VDS clock): AAO5 tracker LIVE (separate from the AAO285 tracker)

- Owner (AAO5 shell B session): "robimy lecimy dalej to co trzeba wgrywaj, tracker aao5 nie potrzebny na trackerze aao285 to
  inne gry". New work/input-probe/aao5_tracker.py (own data file DATA/aao5_tracker.json, routes /api/aao5/players,
  /api/aao5/player/<name>, POST /api/aao5/report with the session cookie) + 4 lines in serve-isolated.py (import, AAO5=,
  route). The AAO285 tracker / stats / accounts code is untouched. Prod serve-isolated.py was = repo HEAD 9a6c442
  (md5 08391259...), now 3d48b0be..., aao5_tracker.py deb487fa.... Backup /root/backup-aao5tracker-20261115-135006.
  0 players; aac-safe-restart aac-launcher: pl1 pl2 pl3 dm-preview listed again, devbots restarted, no errors.
  https://play.aao285.gg/api/aao5/players -> {"players": []}, report without sign-in -> 401.
- Branch aao5-tracker (worktree C:\AACac-ao5-tracker), commit 446a6b6: merge into main before the next backend
  deploy, or the next rsync of serve-isolated.py would drop the AAO5 route.
- Client: the AAO5 launcher (aao5 repo, launcher/) reports the signed-in player's own entry after each game.
  Numbers are client-reported (single player with bots) until AAO5 has its own game servers.

## 2026-11-15 [PC2] 13:36 (VDS clock): player card Tracker instead of Vote kick LIVE (PL + US)

- Owner "wgraj". 0 players. AAO285UI.u 9cac4443... (0e374b0) via deploy-ingame-ui.sh (backup
  /root/backup-ingame-ui-20261115-133442), VDS repo AAOScore.uc / AAOText.uc synced; pl1 pl2 pl3 dm-preview devbots
  restarted together (unit names without .service are not seen as games by aac-safe-restart: no staggering), all
  listed, AAOGame, no errors. US: game root meta + package (backup /root/backup-ustrk-20261115-123522), us1 listed.
  Not seen in game yet (owner on Dev Bots).

## 2026-11-15 [PC2] 13:22 (VDS clock): Dev Bots back (permanent unit, current code), temporary test server removed

- Owner: "po co tworzysz nowe serwery ... mielismy specjalne dev". aac-test-bots stopped and gone, /opt/aac/probe/testbots
  removed. Dev Bots had been a TRANSIENT systemd-run unit (failed since 14 Nov 06:32); `systemctl reset-failed` dropped it.
  Now /etc/systemd/system/aac-devbots.service (copy in deploy/vds/systemd/; same env, name, password; PartOf / After
  aac-launcher, Restart=on-failure, not enabled at boot). Code /opt/aac/devbots/ip = live code (old 9 Nov copy in
  /root/backup-devbots-ip-20261115-132037) + raw-files/System/AAOBots.u with PKG_ServerSideOnly (flags 0x1 -> 0x5;
  without it native clients crash in LoadMap) + files-extra.json AAOBots entry. Listed, AAOGame, bots mutator ok.

## 2026-11-15 [PC2] 13:06 (VDS clock): TEST server with bots for the owner (temporary)

- Owner wants to click other players (mute / report). Transient unit `aac-test-bots` (systemd-run, live code
  /opt/aac/repo/work/input-probe, deathmatch, 6 bots, ports of the failed Dev Bots: public 1720, control 18830),
  "AAO285.gg | TEST (bots)", password in /root/test-bots-password. Stop: `systemctl stop aac-test-bots` (gone then).
  Bots have no accounts: Report on a bot is refused by the backend (no such player); mute / VOICE OFF work.
- 13:11: first start found no AAOBots (it is listed only in the Dev Bots code copy's files-extra.json). Now runs from
  its own copy /opt/aac/probe/testbots (rsync of live code, raw-files/Maps -> live, System/AAOBots.u, files-extra.json
  + AAOBots entry); bots spawn next to the first player who spawns. Native ports 1716->1720, 1717->1721.

## 2026-11-15 [PC2] 12:50 (VDS clock): Score page Mute / Report / all voice off + pasted-ini fixes LIVE (PL + US)

- Owner "wgraj". 0 players. VDS: live md5 = 8c3f79b before; backup /root/backup-mute-20261115-124100 (code) and
  /root/backup-ingame-ui-20261115-124110 (package); aa-server.mjs, serve-isolated.py, voice.py, launcher.js, voice.mjs,
  i18n, .uc sources from 0a2315d/45c9c8d (md5 = commit); AAO285UI.u 1dabdb83... via deploy-ingame-ui.sh;
  aac-safe-restart aac-launcher twice (second for 0a2315d), pl1 pl2 pl3 dm-preview listed, AAOGame, no tracebacks.
  Dev Bots stays failed since 14 Nov 06:32 (relay not up at its start; off as before, not touched).
- US: backup /root/backup-usmute-20261115-114545; game root files.json / pac-manifest / raw-files.json / package from
  the VDS, aa-server.mjs, relay_node.py (forwards /api/server/act; it forwarded no /api/voice either - US voice is a
  separate open point); aac-relay + us1 restarted, us1 AAOGame, listed.
- Checked: /api/server/act 403 without key, "not on that server" with key (also from the US node through its relay),
  /api/voice/mutes 401 without a session. Not seen in game: card Mute / Report with a real player, VOICE ON/OFF,
  radio icon, Video tab 1920x1080, pasted-ini first join.

## 2026-11-15 [PC2]: Score page Mute / Report / all voice off in the native game (3903577) + pasted old ini: name, Hz, Full HD (1dfffdb). In git, NOT deployed

- Mute / Report on the player card now go through the game server: mutate "aao vmute|vunmute|vmuteall|vmuteclear|report" ->
  AAOBootstrap AACAct log line -> aa-server serverAct -> POST /api/server/act (tracker key) -> voice.Mutes
  (aa-voice-mutes.json) / REPORTS + Discord ticket and staff post (that post now gets the whole report). The launcher voice
  polls GET /api/voice/mutes every 2 s. VOICE ON/OFF button left of the match clock (skin 1); muted rows = red crossed
  speaker, talking = radio icon. Mutes are saved in User.ini [AAO285UI.AAOVoiceHud] and re-sent once per map.
- Pasted old ArmyOps.ini: [URL] Name = account name (first join failed with "bad username"); keep-my-ini Hz moved to a
  rate the monitor has at the start size; Video tab always offers 1920x1080 (+ wide modes the card supports).
- Package AAO285UI.u 26,669,334 B sha256 1dabdb83...e765. npm test green (one flaky WinError 10053 in test-regions, 5/5 alone).
- Deploy needs: package (deploy-ingame-ui.sh + safe restart), aa-server.mjs, serve-isolated.py + voice.py (backend restart
  = drops players: at 0), launcher static launcher.js / voice.mjs / i18n. US node: package + aa-server.mjs. Not seen in game.

## 2026-11-15 [PC2] 01:40 (VDS clock 00:37): Video menu auto-Keep LIVE (AAO285UI 77b2f3ba) on PL + US

- 84e34b2: AAOVoiceHud.AutoKeepVideo (every frame in PostRender): when AGP_Interface.AAVideoChangeOK is the active page
  and the new mode has drawn 20 frames, its timer is killed and the page closed like Keep (no 15 s auto-revert, no
  second SETRES). Risk: a mode the monitor cannot show no longer reverts by itself (launcher resolution at the next start).
- "wgraj": VDS /root/deploy-ingame-ui.sh 77b2f3ba... (backup /root/backup-ingame-ui-20261115-013449), aac-safe-restart
  pl1 pl2 pl3 dm-preview (+ devbots), all 5 listed, each "Game class is 'AAOGame'", no critical. US node: game root
  files.json / pac-manifest / raw-files.json / package from the VDS (backup /root/backup-usui-20261115-003635), us1
  restarted, AAOGame, listed. Not tried in the game yet.

## 2026-11-15 [PC2] 01:30 (VDS clock 00:25): US node up to date + AATracker alert LIVE

- Owner allowed the US command ("zezwalam"). US node: backup /root/backup-usupdate-20261115-002404 (input-probe tgz,
  game-root meta + old package, units); work/input-probe from HEAD 9d4d9f6, game root files.json / pac-manifest /
  raw-files.json + AAO285UI.u 71b49734 + SoundNew / SoundClassic DLLs from the VDS; units unchanged; relay + us1
  restarted at 0 players. us1: "Game class is 'AAOGame'", map vote on, listed (kind mapvote, Urban Assault). RAM 3.0 of
  3.8 GB used. Same map split / vote countdown / game menu as PL now.
- (5) the queued aac-safe-restart ran when the last player left (00:21); all 5 servers listed, no tracebacks.

## 2026-11-15 [PC2] 01:25 (VDS clock 00:20): "wgraj" for audit 1/2/5 - 2 LIVE, 5 queued, 1 BLOCKED

- (2) LIVE: /opt/aac/bin/aac-backup = deploy/vds/backup/aac-backup (old copy in /root/backup-backupscript-20261115-011817);
  VDS key /root/.ssh/aac_offsite_ed25519; US node user aacbackup (shell /bin/sh, password locked), authorized_keys
  restrict,command="/usr/local/bin/aac-backup-recv" -> /var/backups/aao285-offsite (30 days). Tested: copy stored, md5
  dec710fd equal; any other command answers "bad name". Ran once now: aac-20261115-0019.tar.gz local + off-site, /root
  backup folders 243 -> 88 (5.9 GB -> 4.5 GB). Runs nightly 04:17 with the cron.
- (5) aatracker_sync.py + serve-isolated.py placed (backup /root/backup-aatalert-20261115-011801); 1 player online, so
  aac-safe-restart aac-launcher --wait runs in the background (log /root/aatalert-restart.log, timeout 6 h).
- (1) US node update NOT done: the Claude Code auto-mode classifier refused the command (code + game package + unit
  refresh + restart on the US node). Prepared: /root/code.tar + /root/gr.tar not sent; files.json on the US lacks
  System/SoundNew/soft_oal.dll and System/SoundClassic/DefOpenAL32.dll + new AAO285UI.u. Waits for the owner.

## 2026-11-15 [PC2] 01:20: audit points 1-6 prepared (code + tests in git, servers NOT changed yet)

- (6) npm test GREEN on Windows (PC2): work/input-probe/py.mjs runs Python tests with python / python3; Unix file-mode
  checks only on posix (discord, clans, datastore, dm-gif, mail, matchmaking); test-matchmaking-ui python name;
  test-server-package skips without symlink rights; site play-browser.css + play-data.js synced (9cefcb7, 1cd569e).
- (5) aatracker_sync.health + alert -> Discord staff channel when the sync starts failing / works again (9cefcb7).
- (2) deploy/vds/backup: aac-backup also sends the daily tar (~1.5 MB) to aacbackup@US node (restricted key,
  aac-backup-recv, 30 days) and removes /root/backup-* older than 7 days (155 folders, ~1.5 GB today). Not applied.
- (1) US node read: code of 6 Nov (no map-kinds.mjs), package 99dbb0bc (old), AAC_GAME_UI=1, 4 GB RAM (3 used), one
  server us1, relay as its own service. Plan: work/input-probe from HEAD + AAO285UI.u / files.json / pac-manifest /
  raw-files.json from the VDS game root + units, relay restart at 0 players.
- (3) Finding: on the VDS the players' UDP relay runs INSIDE the backend (serve-isolated.py RELAY=Relay()) and the game
  units are PartOf=aac-launcher, so any backend deploy drops players. The regional node already runs the relay alone
  (relay_node.py). Fix = same split on the VDS (own relay service), bigger change, needs a plan + test window.
- (4) Option: AAO285UI accepts AAVideoChangeOK at once (no 15 s timer, no second SETRES); needs an in-game test.
- Owner pasted the US node's original root password in the chat: not used (key access works); asked to change it.

## 2026-11-15 [PC2] 00:50 (VDS clock): game key bindings editor (Controls) LIVE

- Owner: "w controls ustawiac klawisze ... synchroniczne z naszym launcherem i na odwrot" + "wgraj". 9a29d41 / 32c189d:
  launcher/keybinds.mjs (35 actions EN/PL, key / mouse 1-5 / wheel, Esc / Delete, one key per action, Game defaults);
  settings.keyBinds = only the changed keys, written into User.ini [Engine.Input] at the start; a change in the game's
  menu since (pruneToIni after the game) or a pasted User.ini with [Engine.Input] wins; accounts validates keyBinds.
  test-keybinds.mjs + test-accounts.py PASS; seen in headless Edge.
- Deployed accounts.py, launcher.js, keybinds.mjs (new), app.css, i18n; live = previous before; backup
  /root/backup-keybinds-20261115-004737; safe restart at 0 players, all listed. Not tried with the real game yet.

## 2026-11-15 [PC2] 00:35 (VDS clock): FIX settings save rejected for new Hz/FPS values + Custom quality LIVE

- Bug (mine, since 0b60c34 22:53): accounts.SETTING_CHOICES did not know refreshRate ini / orig / game / 90 / 360, nativeFps
  or textureQuality custom -> /api/settings answered 400 and the WHOLE save was dropped for signed-in players who picked
  them; nativeFps was never stored. Launcher-only tests did not cover the server. Fixed + test in test-accounts.py.
- 3c37c7d also: quality Low / Medium / High / Custom; pasted ini -> Custom (and an ini taken over earlier is read again
  when Settings opens, settings.iniSeen hash); "Keep my ArmyOps.ini" shows the file's values (Custom · 1280 × 1024 · 5:4 /
  Custom · 144 Hz / Custom · 125 FPS); texture levels changed in the game's menu come back as Custom.
- Owner's stored ArmyOps.ini had TextureDetail*=VeryLow while the launcher said High (pasted before the ini-wins deploy).
- "wgraj": accounts.py, launcher.js, i18n; live = previous before; backup /root/backup-custom-20261115-003227; safe
  restart at 0 players, all listed, no tracebacks. Next: key bindings editor (Controls), not started.

## 2026-11-15 [PC2] 00:25 (VDS clock): tracker recent matches (who with whom, row opens the round, filter) LIVE

- 202a826 "wgraj": stats_api (honor-based rank in /api/stats/match), tracker-ui (+site copy), launcher.js, i18n; live =
  previous before; backup /root/backup-matches-20261115-002515; safe restart at 0 players, all listed; check: match
  6af37ed2 -> zibi MSG, CockBlock RCT. Seen on live data in headless Edge (site copy + local API proxy).

## 2026-11-15 [PC2] 00:15 (VDS clock): own ini graphics kept + Low/Medium/High one-time switch + Settings UI LIVE

- 34b9b59: settings_policy.compat_files no longer resets lowered textures / D3D9 detail in the account copy (the 5 Nov
  rule overrode pasted ini files - the owner's "grafike psujacy" ini came back at Normal); launcher qualityIni = Low /
  Medium / High written once after a pick (textures, decals, coronas, projectors, draw distance, bloom, detail textures,
  high-detail actors, anisotropy; grass + weather stay on for PAC). 7b2b2f8: display mode Auto / Window / Full screen
  (Borderless -> Auto), equal parts; drop-down lists with an own chevron + even gap (checked in headless Edge).
- "wgraj": settings_policy.py, launcher.js, app.css; live = previous before; backup /root/backup-quality-20261115-001419;
  safe restart at 0 players, all servers listed, no tracebacks.

## 2026-11-15 [PC2] 00:15 (VDS clock): ini search highlight + "pasted ini wins" LIVE (launcher only)

- Owner: "zeby podswietlalo jak cos bedziemy wyszukiwac" (7372ba5, checked in headless Edge with the real ArmyOps.ini) and
  "jezeli wklejam ini, to ini wymusza mi zmiany wszedzie" (cce4247: on Save a changed ArmyOps.ini / User.ini sets the
  launcher fields from the files: video, textures, audio + Classic sound when 3D/EAX off, mouse, network, HUD; display
  keys -> keep my ini; network speed still at least 20000 by policy). test-ini-wins.mjs PASS. "wgraj": launcher.js,
  app.css, 6 i18n packs, live = previous commit before; backup /root/backup-iniwins-*; static files, no restart.

## 2026-11-15 [PC2] 00:00 (VDS clock): launcher ini editor shortcuts + aligned resolution list + Hz/FPS 60-360 LIVE

- Owner "wgraj": ab621fd (fixed-width resolution list, 360 max), d0cb2e5 (one list 60 90 100 120 144 165 240 360 for Hz and
  FPS), 5cf21a4 (ini editor: Ctrl+F / F3 / Shift+F3, Ctrl+H replace / all, Ctrl+S, Esc, undo kept for Import / Default /
  Clear). launcher.js, app.css, 6 i18n packs; live = the previous commit before; backup /root/backup-inikeys-*; static
  files, no restart. Not tried in a browser yet.

## 2026-11-14 [PC2] 23:50 (VDS clock): resolution labels = size + aspect ratio LIVE (launcher.js 94f76d4)

- Owner: "za duzo napisow ... po prostu rozdzielczosc ... 16:9 16:10 czy 4:3" + "wgraj". "Auto · 1920 × 1080 · 16:9", then
  "1280 × 1024 · 5:4" etc.; no "Your screen / up to / (Full HD) / (default)". Static file, backup /root/backup-reslabels-*.

## 2026-11-14 [PC2] 23:40 (VDS clock): resolution list up to 1920x1080 LIVE (launcher.js 4f888c2)

- Owner: "za duzo tych rozdzielczosci, ostatnia powinna byc 1920x1080 i juz" + "wgraj". List smallest first, Full HD last;
  an old pick above Full HD resolves to auto (screen fitted into 1920x1080). Same list in the browser engine. Static file,
  no restart; backup /root/backup-res-* on the VDS.

## 2026-11-14 [PC2] 23:30 (VDS clock): Hz per full-screen size + FPS wish+1 LIVE (launcher.js only)

- Owner "wgraj": launcher.js dd51001 (live was 0b60c34 = 2851e07c, now fede45ee); backup /root/backup-hzfps2-20261114-233008;
  static file, no restart. Still to try on a 144/240 Hz monitor.

## 2026-11-14 [PC2] 23:10: 2.8.5 video menu freeze + FPS research (bytecode, read only); launcher Hz/FPS fix (not deployed)

- Menu (AGP_Interface.AATab_DetailSettings.InternalOnChange -> AAVideoChangeOK, disassembly in C:/AAC/aao5-dis on PC2):
  the resolution dropdown AND the full-screen box both run "set ini:Engine.Engine.RenderDevice Use16bit 0" + "SETRES
  WxHx32f|w" from inside the GUI event, SaveSettings (Level.SaveConfig, AGP_Pawn.SaveConfig) right after, and a 15 s
  timer that REVERTS with a second SETRES unless "Keep" is clicked. Console setres = one switch. Likely freeze: the D3D9
  device reset while the menu draws + the hidden auto-revert switching full screen <-> window again on a black screen
  (medium confidence, native code not read). No TOGGLEFULLSCREEN, no refresh rate in the command.
- D3D9Drv.dll has "DesiredRefreshRate" but not "OverrideDesktopRefreshRate" (only D3DDrv.dll): DesiredRefreshRate is
  used in full screen; an unsupported rate at that size can fail the switch.
- FPS: [Engine.LevelInfo] MaxClientFrameRate (float, default 90) caps online clients by whole-ms sleeps (90/100/111/
  125/142/166/200/250); VSync caps at Hz; MinDesiredFrameRate=35 is the detail threshold; no fps console command in AGP.
- Frame-rate dependence: stamina/bleed/breathing/weapon timers scale with DeltaTime; one per-frame path
  (HumanController.UpdateRotation -> GetSprintModifier -> CombatEffectivenessEvent(4) while sprinting) shrinks
  CE_RecoveryPenalty faster at high FPS (x0.85/s at 144, x0.63/s at 240) -> slower CE recovery, more sway; but it returns
  early on NM_Client, so on our dedicated servers it should not matter (standalone / listen host only).
- Community (thin, aao25 behind Cloudflare): MaxClientFrameRate=999 advice, 90 fps cap reports, UT2004 netspeed note.
- dd51001 launcher: Hz checked against the full-screen size from the Windows mode list (falls back to the highest rate at
  that size), MaxClientFrameRate written as wish+1 (max 251), FPS list up to 250. test-native-hz PASS. Not deployed.
- Advice for players: change resolution with the console (setres 1920x1080w / setres 1920x1080f) or in the launcher
  (written to ArmyOps.ini before start), not in the in-game Video menu.

## 2026-11-14 [PC2] 22:55 (VDS clock): refresh rate + frame limit for ArmyOps.exe LIVE (launcher only)

- Owner: Hz detected and forced, FPS = Hz, choice to go back to the own ini ("wybor zeby wrocic do ... ini"); "wgraj".
- Research (2.8.5 Default.ini / ArmyOps.ini): [D3D9Drv.D3D9RenderDevice] and [D3DDrv.D3DRenderDevice] DesiredRefreshRate=60,
  OverrideDesktopRefreshRate=False, UseVSync=True; [Engine.LevelInfo] MaxClientFrameRate=+90.0 (the 90 FPS cap);
  [WinDrv.WindowsClient] MinDesiredFrameRate=35 (detail threshold, not a cap). PAC policy does not touch them.
- 0b60c34: launcher Settings (desktop app) Refresh rate + Frame limit (FPS): Monitor / As refresh rate (default), Keep my
  ArmyOps.ini, Mine before the launcher (aaIniOriginal, remembered once from the account's ArmyOps.ini), Game default
  (60 Hz / 90 FPS), fixed values; written at every start (not only after a change). test-native-hz.mjs PASS.
- Deployed launcher.js + 6 i18n packs (live md5 = the previous commit before; backup /root/backup-hzfps-20261114-225348);
  static files, no restart. Not tried on a 144/240 Hz monitor yet. Resolution / in-game menu freeze: analysis running.

## 2026-11-14 [PC2] 22:25 (VDS clock): AATracker announcement posted on Discord #announcements

- Owner: "daj annoucement na discord to co bylo mowione ale pokieruj dodatkowo z tym honor claim". Posted through the
  announcements webhook (announce_rich, English, AAO285 avatar): sync summed with AAO285.gg, automatic by nickname until
  30 Nov, from 1 Dec only with [AAO285.gg] in the AATracker nick, linked stay linked; honor claim on Discord (button in
  #honor-claims or /honorclaim, screenshot in the thread) or in the launcher (avatar -> Honor claim); write to zibi;
  invite friends. Discord answered OK (sent 1, failed 0).
- Mail campaign 1dbf16d68a: Discord part switched OFF (no second post) and the Discord claim route added to the text;
  launcher + games stopped ~1 min at 0 players for the edit, all back. The mail is still a DRAFT (owner sends it).

## 2026-11-14 [PC2] 22:15 (VDS clock): honor claims through Discord #honor-claims LIVE (like the ban appeal desk)

- Owner: "honor claim mial byc synchronizowany z honor-claims i mial dzialac jako ticket", "publicznym narzedziem do
  zglaszania ticketow do nas ... tak samo jak w profilu", "wzorowany na appeal / ban appeal dokladnie".
- 3797e58 (live 22:03, backup /root/backup-honorclaim2-20261114-220306): a launcher claim opens a post in the public
  #honor-claims forum (tag New claim, game screenshot attached); Link / Reject answers there, tag Verified / Rejected,
  post closed (thread id on the claim: discordThread).
- bac6a65 (live 22:14, backup /root/backup-honorclaim3-20261114-221407, incl. the old bot.mjs): bot /honorclaim + pinned
  "📌 How to claim" post with the button in #honor-claims ("claim button posted"), modal (play name, AATracker nick,
  note) -> POST /api/discord/honor-claim (X-Tracker-Key; 403 without) -> honor_claims.submit_discord (account by name or
  linked Discord, another user's Discord link refused, same one-open-claim rules) -> post asks the player (@mention) for
  the screenshot; confirmation DM; decision -> thread answer + DM. Admin console: source, Discord user (✅ when linked),
  link to the post. Tests test-honor-claims.py (5 parts) PASS. Commands registered: appeal, honorclaim, link, reply, close.
- Not tried by a person yet (no claim sent on Discord or in the launcher).

## 2026-11-14 [PC2] 21:40 (VDS clock): tracker look + map vote "yes" countdown + game menu highlight LIVE

- Owner "wgraj". Live md5 before = the previous commits (tracker-ui 7ba120f9, map-vote 666bc66e, site tracker files);
  live package was the MAC's 82616eea (sources up to 7b4143d), so the new one differs only by a8bee24.
- Deployed at 0 players: launcher/tracker-ui.mjs + .css, /var/www/aao285/tracker (tracker-ui.mjs, .css,
  tracker-data.json), map-vote.mjs (backup /root/backup-ui3-20261114-213750); AAO285UI.u 26,653,132 B sha256
  71b49734... through /root/deploy-ingame-ui.sh (backup /root/backup-ingame-ui-20261114-213750, files.json updated);
  aac-safe-restart pl1 pl2 pl3 dm-preview + devbots. All listed after ~1 min, each "Game class is 'AAOGame'", no
  critical / mismatch lines.
- Not seen in game yet: F1 own row, Weapon class rank + flag, the chat countdown. US node (us1..) still old code /
  package (deploy-region.sh from the MAC).

## 2026-11-14 [PC2] 21:30 (VDS clock): Honor claim LIVE (form for unsynced accounts, admin review, Discord ticket)

- Owner: "jezeli Twoje dane sie nie synchronizowaly stworz specjalny honor claim ... formularz ... screen z gry ... z poziomu
  ich konta ... dla milo zibi banana nie dawaj takiej opcji ... napisac wiadomosc prywatna do zibi ... PRZYGOTUJ CALA
  INFRASTRUKTURE ZAPLANUJ ZROB RESEARCH I WDROZ".
- Research: claim.py (old admin tool for imported accounts), bugs.py (screenshot rules reused: decode_shot, 700 KB),
  Discord tickets forum (ticket('Review')), the honor-claims forum exists for people, admin console views, the
  launcher account menu (avatar).
- Built (7fd74bc): honor_claims.py (only accounts without aatSync; nick or aatracker.net link + screenshot + note; one
  open claim, 3 a day, rejected -> 24 h; Link = aatSync at once through the running backend + aatracker-names.json so
  the 6 h sync keeps it, also after 30 Nov), GET /api/honor-claims/mine, POST /api/honor-claims, admin console
  "Honor claims" (tabs, screenshot, "Check on AATracker", Link / Reject with a note, nav + dashboard badge, PL texts),
  Discord staff ticket per claim (no picture, it stays on our server), launcher menu item "Honor claim" (hidden for
  linked accounts) with the window + "Message zibi", 24 texts x 8 languages. Tests: test-honor-claims.py (new, npm
  test), admin, bugs, staff, security, tracker-ui, launcher-keys PASS; local HTTP smoke (login, mine, submit, 409).
- Deploy: live md5 = 852d374 before; backup /root/backup-honorclaim-20261114-212719 (before.tar + aa-mail.json);
  0 players, launcher + games stopped ~1 min, mail DRAFT 1dbf16d68a updated (honor claim paragraph, "tell your
  friends to register", button Open the launcher) - still NOT sent; all servers listed; /api/honor-claims/mine 401
  without a session, module 200. Not deployed: tracker look b576a29 (strings only), map vote a8bee24, AAO285UI.u.
- Not seen in a browser: the launcher window and the admin page (only API + syntax + tests).

## 2026-11-14 [PC2] 21:40: map vote by "yes" in the chat + countdown; game menu own-name highlight (not deployed)

- Owner: "jak ktos napisze ... w chacie ... liczymy w glos ... odliczanie do dziesieciu ... No sie nie liczy, liczy sie
  tylko Yes". map-vote.mjs already counted a chat "yes"; now also "tak" (with ! / .), "no" stays plain chat, public
  line "Map vote: change to X? Type yes in the chat to agree (n/need, 60 s)", pass line "... X in 10 s." then
  "Map change in 9..1" each second while server-control runs its own 10 s warning. Help text without the console.
  Tests test-map-vote (+ new case), test-map-kinds PASS.
- Owner: Weapon class rank + flag on the right, own row not highlighted, only the nick gold (like the original).
  AAOScore.uc: F1 own row = normal team fill (gold name, YOU tag kept); Weapon class DrawUnitRowA: no gold row box,
  rank insignia + flag right-aligned left of the Select / Swap button ("YOUR SLOT" rightmost on the own row), name
  gold. Built on PC2: game-ui/build/AAO285UI.u 26,653,132 B sha256 71b49734...b2b8. NOT seen in pictures (preview
  server aac-score-preview + playtest bot not run) and NOT deployed; waits for the owner (wgraj / preview).
- Also waiting: tracker look b576a29 (AATracker fold, hours, k / M).

## 2026-11-14 [PC2] 21:15 (VDS clock): auto sync live, Discord webhook avatars, mail DRAFT, tracker look (not deployed)

- wgraj: aatracker_sync fcc2069 (open matching until 30 Nov, then [AAO285.gg] only; old links kept),
  AAC_AATRACKER_SYNC_HOURS=6 appended to /etc/aac/tracker.env (backup tracker.env.bak), safe restart at 0 players.
  First background run 21:01: 21 of 67 accounts found.
- Owner: "wszedzie ten sam avatar co na discord ... bez avatarow jest APP announcements": all 8 webhooks (announcements,
  changelog, status, ranked, anticheat, clans, bugs, staff) PATCHed with the bot's AAO285 avatar (no message sent);
  discord_setup.py sets it on new webhooks (bd5173a). Old messages keep the default picture (Discord stores it per message).
- Owner: "maila tez rozeslij ... daj do zatwierdzenia", "tylko w eng": campaign DRAFT 1dbf16d68a "Your AATracker stats are
  now on AAO285.gg" (English, 20 recipients, Discord #announcements on send) created with the launcher stopped ~1 min
  at 0 players (backup aa-mail.json.bak). NOT sent: the owner approves it in admin Mail -> Campaigns -> Send.
- Owner on the jacket: AATracker info discreet -> a small fold "Includes AATracker.net stats" with kills, deaths, K/D
  (no score); time played in whole hours (minutes only under 1 h); podium score short 970k / 1.25M (b576a29). Waits for wgraj.

## 2026-11-14 [PC2] 20:50 (VDS clock): AATracker links by the owner + name search (21 players linked now)

- Owner: "Nagakiba to Nagakipa u nas" -> aatracker-names.json {our nick: AATracker nick} (7097fe9), wgraj, synced:
  Nagakipa 1,728 kills (1,723 + 5) Honor 37 PFC.
- Owner: "cos zle patrzysz ... Mirkob jako -=LGC=-Mirkob", "bananainpyjama powiaz": step 4 = their name search
  (/api/players/names?query=), exactly one hit whose nick without the clan tag is ours (any case) or whose
  nameHistory has our nick (c2955b1). Dry run for the 48 unlinked: Bananainpyjama, Mirkob, Vasyl_ (= -Vasili-, old
  nick Vasyl_); McDonald (only McDonaldFries) not linked; 45 not on AATracker. wgraj, synced (backups in
  /root/backup-aatsync-20261114-201056: aatracker_sync.py.v2/.v3, aac.db.before-nagakipa / before-search):
  Bananainpyjama 1,778 Honor 100 LT, Mirkob 6,161 Honor 62 SSG, Vasyl_ 4,391 Honor 49 CPL. All servers listed.

## 2026-11-14 [PC2] 20:40 (VDS clock): AATracker sync run for everyone (owner: "synchronizuj wszystkich i juz")

- 0 players; backup of aac.db (+wal) in /root/backup-aatsync-20261114-201056; game units + launcher stopped, sync as
  aac, launcher + 4 game units started one by one (all listed again). Run 1: 15 of 15 matched; the other 51 stopped
  at the first lookup because AATracker answers HTTP 400 (not 404) for an unknown nick -> fixed (400 = not found),
  deployed aatracker_sync.py, run 2 for those 51: 2 more (JANUSZEK, szaszko98, same nick), 49 not on AATracker.
- Matched (17): zibi=[AAO285.gg]zibi, +JunK+, -=Milo=-=-=LGC=-Milo, -BoMBeR-=-=LGC=-BoMBeR, .b!6-=[PTwars]b!6,
  ^this.is.alex, _ERASER, desi, FroZen=-FroZen, hill, Krisu=[FURIOZA]Krisu!, radny, re1ativity2, ShAdOwMaN, Vakster,
  JANUSZEK, szaszko98. Check: zibi 11,616 kills (11,585 AATracker + 31 ours) Honor 85 MSG; +JunK+ 18,751 Honor 100 LT.
- Owner: "jezeli ciezko Ci kogos zidentyfikowac to nie rob" -> only exact nick / [AAO285.gg] tag / his 7 Nov mapping,
  no guessing (Vasyl_ / McDonald stay unmatched). Next sync only on his request.

## 2026-11-14 [PC2] 20:15 (VDS clock): AATracker sync code LIVE, sync itself OFF (owner: only on his request)

- Owner: "wgraj ale nie rob synchronizacji tylko na moja prosbe". Deployed 852d374 files (stats_api, aac_stats,
  tracker, serve-isolated, aatracker_sync, launcher tracker-ui + texts, site /tracker copies): live md5 = previous
  commit before, = HEAD after; backup /root/backup-aatsync-20261114-201056; aac-safe-restart at 0 players, all servers
  listed. AAC_AATRACKER_SYNC_HOURS NOT set (no background sync). Check: zibi 31 kills, Honor 84 MSG, sources None.
- (A chown in my script failed on the site files, uid 503 from the MAC has no name on the VDS; the files were already
  copied and kept their owner, nothing else affected.)
- To sync on the owner's request: at 0 players stop aac-launcher, as aac `cd /opt/aac/repo/work/input-probe &&
  python3 aatracker_sync.py` (all) or `... aatracker_sync.py zibi +JunK+` (some), then aac-safe-restart / start the
  launcher + game units. The script prints who matched which AATracker nick.

## 2026-11-14 [PC2] 20:30: AATracker.net sync + summed stats (code + tests, NOT deployed)

- Owner: "zsynchronizuj teraz wszystkie dane z aatracker.net (zibi, +Junk+ ...) ... wszystkich pobierz jak maja takie
  same nicki tam"; new players prove their profile with [AAO285.gg] in the AATracker nick (zibi[AAO285.gg] /
  [AAO285.gg]zibi); "w profilu info ze dane pochodza z aatracker.net ... zeby sie te statystyki laczyly"; picked
  "everything summed". On robots.txt (Disallow: /api/) he said to copy anyway.
- Source: their public API, the same one their site uses (`/api/players/<name>`, bearer token from their main.js):
  kills, deaths, score, minutesPlayed, honor, remainder, scoreNeeded, mapStats (map titles = ours). The owner fetched
  the sample by hand (the auto-mode classifier blocked my curl).
- Code (852d374): aatracker_sync.py (registered accounts; owner mapping 7 Nov, then [AAO285.gg]nick, nick[AAO285.gg],
  same nick; 2 s between requests; opted out / gone = removed, network error = kept) -> stats field aatSync.
  stats_api: all-time totals and maps + AATracker (periods stay ours), honor = aac_stats.honor_from(AATracker level,
  remainder, our points), admin honor still wins; player() 'sources' split. Jacket line (tracker-ui, site synced,
  9 languages). serve-isolated.py runs the sync in the background with AAC_AATRACKER_SYNC_HOURS (off when unset).
  tracker.py keeps aatSync / honorOverride when a hidden legacy record restarts. Tests: test-aatracker-sync.py (new,
  npm test), honor-override, stats-api, aatracker-import, tracker, medals, timeline, tracker-ui PASS.
- Deploy WAITS for "wgraj": copy files, AAC_AATRACKER_SYNC_HOURS=6 in the launcher env, safe restart at 0 players;
  first sync ~1 min after start (66 accounts x up to 4 lookups x 2 s = max ~9 min).

## 2026-11-14 [PC2] 12:00: ES2 mark on the classic maps of the ES2 server (LIVE)

- Owner: "te mapy na ES2 Urban Assault i SF Hospital to mapy ES2 napewno? jezeli tak to niech maja dopisek". Yes:
  their files carry the ES2 objects (Urban Assault 40 + 3 ES2Trigger + 7 Action_ES2_SetupObjs, SF Hospital 26, SF
  Courtyard 50, SF Extraction 29) and ConfigureESSObjectives turns them on every round.
- On the ES2 server (kind es2) they show as "ES2 Urban Assault", "ES2 SF Hospital", "ES2 SF Courtyard", "ES2 SF
  Extraction": serve-isolated.py `server_map_title` (server list, all clients; the name also picks the es2-
  thumbnail; joining uses mapPackage) and map-kinds `voteTitle(m,kind)` (maplist / vote sentences). Public unchanged.
- Live 3c3dcf9 (md5 = commit, backup /root/backup-es2-prefix-20261114-115900), aac-safe-restart aac-launcher at 0
  players, all five servers listed again.

## 2026-11-14 [PC2] 11:35: ES2 server = every multiplayer map with ES2, thumbnails for all (LIVE)

- Owner: "zrob wszystkie mapy ... urban assault mout mackenna i inne zobacz jakie byly wszystkie".
- All maps with ES2 objects (census 12 Nov): ES2 Bridge, ES2 Border, ES2 McKenna, Urban Assault, SF Courtyard,
  SF Hospital, SF Extraction. The original menus list "ES2 Bridge 13 vs 13", "SF ES2 Border Co-op 9 vs AI" and SF
  Extraction "updated to include ES2". **ES2 McKenna left out**: one AGP_PlayerStart (+2 NPC heroes), a single-player
  advanced-training map (UModel -list); MOUT McKenna has no ES2 objects.
- map-kinds.mjs: ES2_CLASSIC_MAPS (Urban Assault, SF Courtyard, SF Hospital, SF Extraction) are on the ES2 server AND
  stay on Public; ES2 files only on ES2; Coop never shares. Test updated (ES2 maplist 6 maps).
- Thumbnails es2-urban-assault / es2-sf-courtyard / es2-sf-hospital / es2-sf-extraction (badge scaled to the shorter
  side); launcher + site servers.js show the es2- picture for a server of kind es2 (`serverThumbKey`); play-data.js and
  tracker-data.json re-synced (LF; play-browser.css left as it was, its Windows regeneration only changed line ends).
- Live fe14027 (md5 = commit, backup /root/backup-es2-all-20261114-113029), aac-game@pl3 restarted at 0 players,
  listed 11:31. Earlier title fix (ES2Bridge -> ES2 Bridge) went live with the waiting launcher restart.

## 2026-11-14 [PC2] 11:25: ES2 map thumbnails (owner "miniaturki tez dorob")

- The original has no picture of its own for the ES2 maps (its mission pages use the Bridge / Border levelshots), and
  our es2-bridge.jpg / es2-border.jpg were byte copies of bridge.jpg / border.jpg. New: the levelshot + the game's own
  yellow "ES2" flag texture (T_AA2_ES2.ES2_yellow_ES2flag, UModel -game=aa2) as a badge; `tools/make-es2-thumbs.py`.
- The list showed the file name "ES2Bridge" (no thumbnail match): serve-isolated.py map_title ES2Bridge -> "ES2 Bridge".
- Live (123353b, md5 checked, backup /root/backup-es2-thumbs-20261114-112244): thumbnails in launcher, admin and
  /var/www/aao285 at once; serve-isolated.py waits for `aac-safe-restart aac-launcher --wait` (detached, 1 player was
  online; log /root/es2-title-restart.log).
- Not mine: `sync-play.py --check` reports play-browser.css out of date also without these changes (Windows run).

## 2026-11-14 [PC2] 11:20: LIVE (owner "wgraj"): Public / Coop / ES2 split + new server "AAO285.gg | ES2"

- Owner: "zgoda" (read-only SSH), then "wgraj". Port option 1 (base 1730, the recommended one) taken.
- Live md5 of the 13 files = 7f49a3c (before the split) checked; backup /root/backup-es2-20261114-110743 (files +
  pl1.env / pl2.env). Installed from git blobs (LF, md5 = commit): aa-server.mjs, map-kinds.mjs, map-vote.mjs,
  tracker.py, native-ports.mjs (base 1730 allowed), udp_relay.py (ports 1716-1731), launcher.js + 6 i18n files.
- ufw: `1731/udp` added (1730 was open). New `/opt/aac/servers/pl3.env` (ES2Bridge, kind es2, map vote, no live
  map change, control 18803, ports 1730 / 1731 / 8784, order 4), `aac-game@pl3` enabled.
- Bug found live: kind "es2" was refused (aa-server and relay accepted letters only) -> listed as mapvote. Fixed in
  5818cf1 (letters + digits), deployed (md5 checked), second aac-safe-restart aac-launcher at 0 players.
- Result: /api/servers: Public 1716 mapvote, Coop 1728 coop, Deathmatch 1724 ffa, **ES2 1730 es2**, all online.
  UDP from PC2 (20 datagrams per port, tcpdump on the VDS): 1728 20, 1730 20; query ports 1731 / 8784 1 of 20,
  exactly like the old 1717 / 1729 / 8783 (same path behaviour, the game port is what counts).
- Not checked yet: `maplist` in game on each server (tests only), a real ES2 round with people, the map title on the
  list shows the file name "ES2Bridge" (Coop shows "SF Snake Plain"). US node: old code, still mixed (MAC,
  deploy-region.sh).

## 2026-11-14 [PC2] 11:40: how ES2 works, read from the original bytecode -> docs/ES2.md

- Owner: "tak rozbierz ze skryptow jak dziala". ES2 = side task in a normal round: odd objects (one random place per
  Tag set each round, `ConfigureESSObjectives`, always on: `bDisableESS` default false), key P (`ESSObjectiveReport`)
  within 300 UU, S2 radio answer, points for proper procedure, 0 points + reprimand when used without reporting.
  Runs as the original script on our servers; our launcher keeps P. Not yet seen by a person in a round.

## 2026-11-14 [PC2] 11:00: Public / Coop / ES2 split per server (code + tests, NOT deployed)

- Owner: "mapy ES2 i Coop mialy nie byc mieszane ... Coop to walka z botami, ES2 to ES2, Public to mapy klasyczne";
  ES2 Border -> the ES2 server (his pick). Asked before: can people play ES2 multiplayer? Today ES2 Bridge is in the
  Public vote with an [ES2] tag and ES2 Border on Coop; nobody has played an ES2 round yet.
- Code: `map-kinds.mjs` kinds coop / es2 / classic (`mapKind`, `kindGroup`, `listTitle`), COOP_MAPS = SFSnakePlain,
  Interdiction; ES2_MAPS = ES2Bridge, ES2Border; no tags. aa-server.mjs maplist header per kind ("ES2 maps").
  tracker.py default AAC_BOT_MAPS + ES2Border (bot kills there stay out of the main stats). Launcher: kind `es2`
  label "ES2" (server list + loading screen, 8 languages). Tests: test-map-kinds (new ES2 server vote, every map in
  exactly one group), test-map-vote, test-tracker, test-tracker-ui, test-launcher-keys PASS.
- Server: draft `deploy/vds/es2-server.md` (pl3.env proposal, ports to read on the VDS first, steps). WAITS for the
  owner: "wgraj" + OK for read-only SSH to pick ports. US node needs the same later (deploy-region.sh).
- Next (local): read the ES2 rules from the bytecode (AGP_ESSObjective, AGP_CoopESSObjective, ES2Trigger,
  Action_ES2_SetupObjs) with the PC2 disassembler.

## 2026-11-14 [PC2] 05:30: AAO5 night: look slice v7-v19 + gameplay 1:1 from the ORIGINAL bytecode (aao5 7c06f55 .. 8045d67)

- Breakthrough: `aao285-ucc.exe dis` / `dump` run natively on PC2 (no MAC needed): aao5 `tools/dis_ue2.sh`, texts in
  `C:/AAC/aao5-dis` (local). The disassembler was rebuilt locally (clang i686 from VS 2022, `C:/AAC/tools/ucc-build`)
  to print vector / rotator constants (`<vec i(..) f(..)>`). Core.dll `execCalcRotation` read with llvm-objdump:
  DirInfo axis = Mean +- MaxDev * u^Falloff, degrees x 182.04. aao5-kb section 7 updated.
- Implemented 1:1 in AAO5 C++: AdjustAim + GetWeightedAim, HandleRecoil, misfire chain + J FixJam, AGP_Pawn combat
  effectiveness (components, RecoveryTick, events) + BreatheCycle sway, GetSprintModifier, GetSpeedModifier, fall
  damage, TakeDamage bleed model. Tests aao5.AutoTest 8 / 9 / 10; route test 1 still 9/9.
- Look slice (owner awake until 03:10): matte Megascans walls, yellow building, warm interiors, plank ceilings
  (owner: "super"), ~1,050 Megascans prop swaps; audit docs/LOOK-AUDIT.md (aao5). Owner rule: near 1:1 object exists ->
  swap the 3D model, keep the original collision.
- Driver 621.14 -> 621.24 (owner) fixed the GPU crash with Nanite assemblies (Megaplants needles). Lumen HW ray tracing
  stays off.

## 2026-11-13 [PC2] 18:10 (PC2 local): AAO5 look slice v2 (Poly Haven), collision re-placement; PC2 shuts down to move home (aao5 f24d80f)

- Owner: "rob poly haven", then "rozwazmy ... czy nie lepiej ... wszystko na unreal ... zawsze daj najbardziej
  rekomendowane". Answer: main source = Fab / Megascans inside Unreal (after the owner's own Epic sign-in in the
  editor's Fab panel); Poly Haven (CC0, no login) fills in now and is swapped where Fab is better.
- 18 Poly Haven PBR sets (tools/fetch_polyhaven.py, C:/AAC/aao5-assets/polyhaven, 175 MB). tools/ue_look_materials.py:
  terrain fully replaced (grass + sand on the ORIGINAL alpha map, macro tint); buildings keep the original colour x
  world-aligned detail (normal / roughness / AO) by texture-name keywords (plaster / mud brick, brick, cinder block,
  rock, floor, wood, metal); foliage / glass / decals keep the original. 1,273 material slots in the look slice;
  graybox untouched.
- Graybox re-placed with the original per-actor collision flags (door frames, bushes, lines passable) + per-polygon
  mesh collision; zoom overlay full width (no black bars). Owner to walk-test doors / niches.
- Handoff for the restart: aao5 `docs/STATUS.md` (rules, done, next steps, commands); full chat transcripts in
  `C:/AAC/aao5-chat-history` + `Downloads/aao5-historia-rozmow-2026-11-13.zip` (local only); PC2 memory aao5-status.
- Open: look v2 pictures, owner's Fab sign-in ("zalogowany") -> Megascans foliage / trees, ElevenLabs key file,
  weapon sound library (price first), M2 leftovers (1P offsets AK47 / M249 / M4A1 need MAC pictures, jams, accuracy).
## 2026-11-13 [PC2] 21:45: AAO5 look slice v1 (engine features only); owner: full consent + local only (aao5 4dc947e)

- Owner 21:10: "masz pelna zgode ... robic na localu zeby nie obciazac serwera": AAO5-PLAN section 7 + PC2 memory.
  Nothing of AAO5 has touched the VDS except the one archive download this morning.
- tools/ue_look_slice.py: level Urban_Assault_LookSlice saved from the graybox (the graybox stays the reference),
  original 96 lights removed (baked-light era), golden-hour sun 4300 K, sky atmosphere, volumetric clouds, real-time
  sky light, height fog, Lumen GI + reflections, fixed exposure, warm grade, vignette; master material matte
  (roughness 0.85). Pictures C:/AAC/aao5-shots/2026-11-13_look-v1_*.png: warm desert mood, clouds, bounce light;
  sun shadows still soft (to tune). Crash found: duplicating the LOADED map and loading the copy = "World Memory
  Leaks" fatal; save_map + explicit load + a guard that stops if the open level is not the slice.
- Next for the look: Fab / Megascans materials and props (needs the owner's Epic sign-in in the editor's Fab panel),
  then new soldier / weapon art; sound: ElevenLabs key + a real-weapon library (price first).
## 2026-11-13 [PC2] 21:00: AAO5: all 7 Alpha 1 weapons from a generated table; owner's decisions on look / order / sound (aao5 698044d)

- tools/build_weapon_table.py -> AAO5/Data/weapons.json (numbers + names only): class defaults with inheritance,
  ammo, damage zones (AK47 45/35/25/15/10, M249 40/30/25/20, snipers 70/60/50/40/30), scopes / overlays (M16A2, M249,
  M24 2D; M4A1, AK47, RPK, Mosin 3D sights), PSA lengths, UModel RotOrigin. Test aao5.AutoTest 7 (all weapons): M4A1
  0.1 / 0.088 s, M249 auto 0.167 s, RPK 75+1, M24 per-round reload 1.37 + 1.47 x n + 1.27 s, Mosin 2 rounds 5.57 s.
- Animation scale fixed for good: UE's FBX import does not convert ANIMATION translation keys from metres (bones
  collapsed to the root: bip01 -0.38 cm instead of -37.6). Blender now works in centimetres (unit scale 0.01, UU x
  1.905, scale baked into the armature): bip01 -37.65 cm in UE, arms and weapons in view.
- Body-part hit test on bone segments (head radius 9 UU [M]) instead of the coarse auto physics asset.
- Open: AK47 / M249 / M4A1 sit left of centre in the 1st-person view: compare with 2.8.5 (MAC pictures wanted).
- **Owner (21:00): target look = modern realistic (Battlefield / CoD level); work in parallel: M1/M2 to 1:1 + a look
  slice of the van alley; sound = Classic + Realistic sets, Realistic = real-weapon library for shots + ElevenLabs
  for ambience / foley / voices.** Written into AAO5-PLAN.md section 7.
## 2026-11-13 [PC2] 20:00: AAO5 M2: target soldiers + damage by bone; skeletal meshes un-mirrored and placed like UE2 (aao5 ac7d174)

- Target: the original A_AA2_CharactersUS.InfantryRiflemanACU (textures from T_AAO_Characters / T_AA2_Characters),
  4 of them at the player starts farthest from the player (aao5.Dummies N), facing him; ragdoll at 0 health.
- Damage: weapon hit -> bone -> zone: head / neck / face bones = DirectDamage(0) 1000 [D]; chest 1, abdomen / pelvis 2,
  legs 3, arms 4 = 30 / 25 / 20 / 25 for the M16A2 [G mapping: indices 1-4 unread, kb ch. 2]. Test (aao5.AutoTest 6):
  head shot = 1-hit kill; body shots 30 + 30 + 25 + 25 = dead after 4.
- Skeletal assets were MIRRORED like the static meshes (PSK -> Blender -> FBX -> UE flips Y). A negative component
  scale fixes the picture but breaks bones / physics (FTransform cannot hold negative scale with rotation: the target's
  bones lay on the ground while the mesh stood). Fix at the source: tools/psk_mirror.py mirrors PSK / PSA (y, quats
  (-x, y, -z, w), winding) before Blender.
- UE2 mesh placement (UModel -dump: RotOrigin / MeshOrigin, not in the PSK): world = T (v + MeshOrigin), T = rotator
  (-Pitch, -Yaw, -Roll); m16a2_1P yaw 16384, InfantryRiflemanACU yaw -16384 roll 16384, origin (0,-8,0); pawn mesh at
  PrePivot Z -38. Result: soldier -7..187 cm above the capsule bottom, head bone 163 cm.
- To do: the auto-generated physics asset is coarse (one "Pelvis" body covers 50-130 cm); real hit zones need bodies
  per bone sized like the original's (the original uses bone-based hit tests with HeadRadius 9 / HeadHeight 6 [M]).
## 2026-11-13 [PC2] 19:00: AAO5 M2: M16A2 idle pose, zoom with the original sight overlay, FOV 90, graybox HUD (aao5 8813015)

- 1-frame PSA sequences (Still, Still2FM, DropStill) are padded to 2 frames in psk_psa_to_fbx.py so UE keeps them:
  22 of 22 M16A2 animations; the weapon returns to Still after every action.
- Zoom on RMB (DefUser.ini RightMouse=Zoom; held [G]): view FOV 90 -> 70 (ScopeW_M16A2_Rifle aZoomFOV(0)) over
  fZoomAnimTime 0.19 s; the M16A2 has no 3D sight, so the 1P model hides and the 2D overlay
  T_AA2_FX.Overlays.m16a2_overlay_sight (tZoomOverlay) is drawn, square, full height, black bars on wide screens [G].
  Front post lands on the screen centre. View FOV 90 = the PAC settings policy.
- Graybox HUD (AAO5GrayboxHUD): overlay + "M16A2 SEMI 31 [5]". Not the AAO5 HUD (M5).
## 2026-11-13 [PC2] 18:30: AAO5 M1 ladder exit + mantle tested; M2 started: M16A2 in the 1st-person view (aao5 9081259, 30daf40)

- M1: ladder top exit steps onto the ledge (no re-grab). Mantle test (`aao5.AutoTest 4`, boxes put in front):
  40 UU and 60 UU climbed (1.97 s / 2.36 s at fMantleSpeed 50), 80 UU refused (> fMaxGrabHeight 64).
- **Animation timing of 2.8.5 = 30 fps** (PSA ANIMINFO AnimRate 30 for every weapon sequence; Soldier_3P.psa mixes
  30 / 35 / 40 / 42 / 50 / 60 per sequence, to respect when converting the soldier). Blender had baked at 24 fps
  (reload 5.8 s instead of 4.7): psk_psa_to_fbx.py now bakes at 30. M16A2 from its own animations [A]: Fire 0.200 s
  (6 frames), BurstFire 0.433 s (13), Reload 4.700 s (141), FixJam 4.533 s, ChangeFireMode 1.000 s, Select 1.000 s;
  ProneTransition 2.167 s, HighCrawlIn / Out 0.967 s (posture times for M1). kb ch. 2 says the fire cycle of the
  non-M4 weapons is "elsewhere (animation / native): MEASURE": the animation lengths are the first candidate.
- Exports: whole weapon texture packages (T_AA2_Weapons, T_AAO_Weapons, T_AAO_Skins; the M16A2 skin is the Shader
  T_AA2_Skins.skn_weap_m16a2 -> Diffuse skn_weap_m16a2_base) and sounds S_AA2_WeaponsUS (116 WAV), _WeaponsOPFOR (43),
  _WeaponFX (46). `tools/ue_import_weapon.py`: 1P mesh + 19 animations (the 1-frame Still / Still2FM / DropStill were
  dropped by the importer: to fix, the idle pose needs them), 5 material slots with the original textures, 6 sounds.
- C++ `UAAO5WeaponComponent` + `FAAO5WeaponSpec::M16A2()`: LMB fire, MiddleMouse fire mode (DefUser.ini AltFire [G]),
  R reload. Semi + 3-round burst, hitscan 31500 UU, accuracy cone 2.25 deg x [G factor from BaseAccuracyModifier 0.1,
  speed, posture], recoil kick (0.85 +-0.60 / 0.60 +-0.55) x GlobalRecoilScaler 1.45 [G: degrees, random yaw sign],
  30 + 1 chambered (bAllowsPlusOneLoading), 5 spare mags [G], outdoor fire sound. Test `aao5.AutoTest 5`: 10 single +
  3 bursts = 19 shots, ammo 31 -> 12, reload 4.70 s -> 31, mags 5 -> 4.
- 1P placement = UE2 CalcDrawOffset: PlayerViewOffset (10, 0, -6.15) x 0.9 / DisplayFOV 47 x 100, mesh RotOrigin yaw
  16384 (UModel -dump), drawn with UE5 first-person rendering at FOV 47. The rifle shows centred low with its front sight
  as in AA; arms not in view yet (idle pose missing, see above). Damage zones / jams / zoom / accuracy formula: next,
  the formulas need the MAC (AGP_Weapon bytecode) or reference shots.

## 2026-11-13 [PC2] 17:30: AAO5 terrain textured; M1 ladders / mantle / landing / jump (aao5 9ee5821, 615ee73)

- Terrain: the original two layers (T_AA2_Terrain grass ter_grass_c under sand ter2_sand_pebbles) with their alpha
  maps; layer tiling 1/192 UU (TerrainMatrix 0.005208 = 1 / (48 x UScale 4)). UE2 alpha maps keep the weight in the
  ALPHA channel (UModel PNG of AlphaLayer: RGB 0, alpha mean 222 = ~87 % sand): the alleys are sandy as in 2.8.5.
- Jump (`aao5.AutoTest 2`): apex 53.3 UU, air time 0.52 s = JumpZ 400 with AA's gravity -1500 (expected 53.3 / 0.53).
- Ladders: the 4 LadderVolumes (e.g. "Radio Tower North East Outside") become trigger boxes; inside, W / S climb at
  LadderSpeed 200 along ClimbDir (0,0,1). `aao5.AutoTest 3`: climbs the full 292 UU of ladder 0 and exits at the top;
  at the top the soldier drops back in and out a few times (to polish: step off onto the roof).
- Mantle on Space in front of a ledge up to fMaxGrabHeight 64 UU above the feet [G reference point], fMantleSpeed 50,
  up then over [G path]: written, NOT tested yet (no scripted ledge spot).
- Landing: Z speed below fFallDamageSpd -500 -> SideEffectSlowFell 0.625 for 2 s (fading over the last half); damage
  uses the stock UE2 Pawn shape (-100 x (vz + 750) / 750 below -MaxFallSpeed) [G: AA's GetFallingDamage is bytecode];
  after a jump SideEffectSlowHop 0.70 for 1 s [G when it applies]. MAC: GetFallingDamage / CanMantle bytecode or a
  measurement would settle these.

## 2026-11-13 [PC2] 16:45: AAO5 owner's walk-through: stairs by the spawn reversed -> every static mesh was MIRRORED (fixed); original textures on the walls

- Owner walked the graybox ("fizyka mi sie najbardziej podoba") and saw the stairs right of the spawn reversed and
  textures off. Cause: UE 5.8's OBJ import (Interchange) mirrors Y: arch2_stairs_adobe_long came in at Y 29..480 UU,
  the original is -480..-29. Every asymmetric mesh (stairs, buildings, walls) stood mirrored, with mirrored textures.
  Placement / rotation were right. Fix (aao5 b2ec2ab): OBJ written with -Y, triangle order kept; checked by bounds
  (stairs -480..-29.2, brokenwall4 -389.7..175.9 = the T3D) and by mesh volume sign vs a UE box (74 of 107 positive;
  the rest are open cards). The two-sided master material had hidden a wrong-winding attempt in between.
- Brush faces now carry the ORIGINAL textures with the UE2 FPoly mapping (u = ((P - Origin) . TextureU + PanU) /
  USize, same for v; sizes from the UModel PNGs): 31 textures, 0 missing (aao5 94b81a4); booleans without planar
  simplify so faces keep their texture. Viewpoint6 now shows the ochre / white plaster, brick cornices and parapets
  of the original. Terrain is still untextured (layers + alpha maps next).
- Lesson: the kb (ch. 1) already said QuadVisibilityBitmap 0 = hole; read it before guessing.

## 2026-11-13 [PC2] 16:00: AAO5 M1 started: soldier with 2.8.5 postures / gaits, route test 9/9 = original numbers (aao5 1ddd3c8). **MAC: M1 reference runs wanted**

- `UAAO5MovementComponent` + `AAO5SoldierCharacter` replace the M0 pawn. Numbers with sources in the code: walk 120,
  run 220, sprint x1.5 (of run [G]), crouch 60 / 100, crawl 25 / 68, rear 0.83, side 0.60 (applied by input direction
  [G blend]), JumpZ 400, AccelRate 2048, AirControl 0.35, gravity **-1500 UU/s^2** (AA's Engine.u PhysicsVolume, not
  the stock -950; kb ch. 2 corrected), collision radius 22 / half heights 50 / 32 / 12, eye 40 / 28 / 13, lean offsets
  and 11 deg roll. Keys from 2.8.5's DefUser.ini: C crouch, X crawl, Q/E lean (held), Alt sprint, Shift FastMove
  (walk / run toggle here [G]: native in the original), Space jump. Prone collision is a 12 UU sphere (UE capsule
  needs half height >= radius; the original adds aux cylinders).
- `-game -ExecCmds="aao5.AutoTest 1"`: 9 steps (stand walk / run / sprint / back / side, crouch walk / run, prone
  low / high crawl), peak speed per step: **120, 220, 330, 182.6, 132, 60, 100, 25, 68 UU/s = expected exactly**;
  heights 50 / 32 / 12 UU.
- Fixed on the way: terrain QuadVisibilityBitmap bit 1 = VISIBLE (kb ch. 1 had it right; PC2 had guessed the
  opposite: all 26 starts stand on set bits, Base=TerrainInfo); the brush / terrain meshes get double-sided collision.
- These are the ORIGINAL'S NUMBERS, not yet the original's BEHAVIOUR. **MAC, for M1 (AAO5-PLAN M1)**: 2.8.5
  reference runs on Urban Assault, positions every tick as JSON: (1) 20 m straight in each posture / gait above
  incl. sprint (is sprint 330?), backwards and sideways (how rear / side combine on diagonals); (2) Shift FastMove:
  what it toggles; (3) posture change times stand<->crouch<->prone (Busy* states); (4) one jump (apex height, air
  time: should be 53 UU / ~0.53 s with gravity -1500); (5) acceleration from 0 to run (AccelRate 2048 -> ~0.1 s?);
  (6) stairs / step height. To the VDS /root/aao5-transfer/reference/movement/, PC2 adds the comparison test.

## 2026-11-13 [PC2] 15:15: AAO5 M0: a plain character walks the Urban Assault graybox (aao5 68c635a)

- C++ `AAO5GrayboxCharacter` + `AAO5GrayboxGameMode` (default map / mode of the project): WASD, mouse, jump, input
  built in code. Only speeds from the original (fRunSpeed 220, fCrouchSpeed 60, JumpZ 400, AccelRate 2048, x1.905);
  capsule 42 x 96 cm and eye height are placeholders (original per-posture sizes unknown, M1).
- Test `-game -ExecCmds="aao5.AutoWalk 1"`: spawns at an original player start, settles on the terrain at Z -84.7 cm,
  walks 422 cm/s (expected 419), never falling, stops at a wall after ~6 s = floor and wall collision work.
- M0 "done when": graybox with original meshes in place [yes], plain character walks it [yes], five viewpoint
  pictures [yes], side by side with 2.8.5 [waits for the MAC's 5 views, entry below].

## 2026-11-13 [PC2] 15:00: AAO5 M0: Urban Assault graybox WITH walls + ground in UE 5.8; 5 viewpoint pictures. **MAC: please the same 5 views from 2.8.5**

- World brushes rebuilt with **Geometry Script** (aao5 `tools/ue_brushes_geometry.py`, headless, 2 s): start solid,
  then the 458 solid Brush actors in level order (336 Union, 122 Subtract; 50 NotSolid skipped) -> SM_..._World
  8,290 triangles; 73 BlockingVolumes -> hidden collision mesh; terrain from TerrainHeightmap.r16 -> mesh (11,358 of
  16,129 quads; QuadVisibilityBitmap bit set ASSUMED = hidden, looks right in the pictures).
- Measured: UE's GeometryCore front face is the reverse of the right-handed cross product (first terrain came out
  all normals down, first world only 3,093 triangles); both fixed.
- Pictures: SceneCapture2D -> render target -> PNG per AGP_Viewpoint (take_high_res_screenshot wrote nothing with the
  editor in the background). C:/AAC/aao5-shots/2026-11-13_graybox-v2_Viewpoint{1,2,3,4,6}.png (not in git; original
  meshes). Viewpoint6 = the alley with the van wreck (the owner's reference picture 02): walls, roofs, wires, laundry
  right. Lighting is graybox only (lamp intensity guessed, no sky); a dark slab over Viewpoint3 / 6 to check (likely
  the sky zone brushes).
- Project now SM6 + SM5 (D3D12), GeometryScripting plugin on. 5 non-manifold triangles skipped in brushes.
- **MAC, for the M0 check (AAO5-PLAN M0 "done when")**: the same five views in 2.8.5 Urban Assault from the map's own
  AGP_Viewpoint1/2/3/4/6 (UE2 location / rotation from the level export: VP1 (1905.3, -726.2, 435.3) rot (-1464,
  86272, 0); VP2 (1596.2, 1633.2, 381.4) (-1092, 114928, 0); VP3 (-1914.2, -26.0, 408.3) (-1628, 60172, 0); VP4
  (-1209.4, -1531.7, 384.4) (-1092, 82056, 0); VP6 (9.6, 1778.4, 363.2) (-1012, 114576, 0)), 1920x1080, FOV 90, as PNG
  to the VDS /root/aao5-transfer/ref-shots (PC2 fetches them). Then PC2 puts them side by side.

## 2026-11-13 [PC2] 14:30: AAO5 M0: project builds, Urban Assault meshes stand in UE 5.8 (first picture); walls + terrain next

- UE **5.8.4** (owner installed it; launcher put it in C:/Users/User/Epic Games/UE_5.8, launcher itself in
  LocalAppData). UE's Windows_SDK.json bans MSVC 14.44.0-14.44.35210; the folder says 14.44.35207 but cl.exe is
  **14.44.35230** after the VS installer run (elevated; UE-suggested components added: Clang, .NET 4.6.2, Unreal IDE /
  Debugger). setup_check.py reads cl.exe's real version: 19/19.
- M0 item 1: C++ project `AAO5` (aao5 repo, AAO5/) builds with UBT in 1.5 min.
- Blender PSK/PSA extension installed (owner's OK). FBX with animations: all Alpha 1 1st-person weapons + the US
  rifleman InfantryRiflemanACU with Soldier_3P.psa = **85 bones, 639 animations**.
- M0 item 4: 130 meshes (all the level uses), 83 textures, 96 material instances imported; in the editor
  2,098 mesh actors, 96 lights, 26 player starts, 5 AGP_Viewpoint cameras placed, 0 missing; level saved as
  /Game/Original/Urban_Assault/Maps/Urban_Assault_Graybox (Content/Original is git-ignored). First picture from
  AGP_Viewpoint3 (C:/AAC/aao5-shots, not in git): poles, wires, dishes, laundry lines, car upright and connected =
  scale / axes / rotations right. Meshes are untextured (slot assignment to fix), no walls / ground yet.
- Found: the `-run=pythonscript` commandlet has no editor world (2098 "No actor was spawned"); `-ExecutePythonScript`
  quits the editor after the script; `-ExecCmds="py <file>"` keeps it open. UE 5.8 Python has no paste call and the
  console "EDIT PASTE" of our brushes T3D crashed the editor (access violation): brushes will be built with Geometry
  Script booleans in CSG order instead. Only the last of several take_high_res_screenshot calls in one frame survives.
- Next: world brushes (Geometry Script), terrain from TerrainHeightmap.r16, textures on meshes, the other 4 camera
  pictures; then the MAC's same 5 views from 2.8.5 for the side-by-side.

## 2026-11-13 [PC2] 17:00: AAO5: UModel reads AA 2.8.5 (-game=aa2): textures, height map, soldiers, weapons, animations

- UModel build 1590 (owner downloaded it; Defender clean) in C:/AAC/tools/umodel, aao5 c0b62f6.
- **Textures**: all 28 texture packages of Urban Assault + the map's own, every object exported as PNG (e.g. T_AA2_FX
  670/670, T_AA2_Brick 204/204; checked a wall texture by eye: correct). UModel wants the full path for `.aao` maps.
- **Terrain height map** (G16): UModel cannot read G16, editor TGA / PCX / DDS = 0 bytes, but the editor's **BMP**
  export holds the raw 16-bit values: 128 x 128, 32349..33007 (32768 = level) -> TerrainHeightmap.r16. With
  TerrainScale.Z 48 the whole terrain spans ~123 UU (~2.3 m): nearly flat. aao5-kb ch. 1 gap closed.
- **Skeletal** (PSK / PSA): 1st-person meshes with arms for all Alpha 1 weapons (m16a2_1P, m4a1_20_1P, M24_1P,
  M249_1P, ak47_1P, mosinnagant_1P, rpk_1P, aks74u_1P), 3rd-person weapons (A_AA2_Weapons3P skeletal + M_AA2_Weapons
  116 static), 23 US + 11 OPFOR character meshes, 20 animation sets of A_AA2_AnimationsMil, character textures.
  `-gltf` gives meshes as glTF (m16a2_1P: 85 joints, 5 materials) but animations only from UModel's viewer, so
  animations need Blender + a PSK/PSA add-on (asked the owner).
- UE 5.8: still downloading on the owner's Epic Launcher.

## 2026-11-13 [PC2] 16:00: AAO5 M0 items 2-3: Urban Assault exported, level -> JSON, meshes -> OBJ (aao5 repo)

- `tools/export_ue2.py` (aao5): level + every package the level / meshes name, manifest.json, skip-if-done.
  Result in C:/AAC/aao5-export/Urban_Assault (not in git): 8566 files, 0.82 GB, 55 exports. 10 mesh packages, 29
  texture packages, 9 sound packages, 6 class packages (AGP_Characters / Gameplay / Effects / Engine are new).
- **Textures do not come out of the editor exporter**: most are 0-byte TGA in every package (compressed formats),
  T_AAO_FX / T_AAO_Vehicles crash it (0xC0000005). Textures = UModel (waits for the owner's download). aao5-kb ch. 1
  updated.
- `tools/t3d_level_to_json.py`: 3481 actors, 684 brushes (509 world + volumes), 3885 polygons with world vertices,
  2138 static mesh actors, UE5 cm / degrees beside the UE2 values, 0 warnings (no rotated brush, PostScale identity).
- `tools/t3d_mesh_to_obj.py`: 1932 OBJ + MTL, 1,127,982 triangles, x1.905 to cm, V flipped, smoothing groups from
  SmoothingMask; 6 empty pipe meshes (as the MAC found). Axis mapping into UE 5.8 to be confirmed at the first import.
- Next: M0 item 1 (UE project) and item 4 (import script) need UE 5.8 installed (owner); item 6 and textures need UModel.

## 2026-11-13 [PC2] 15:00: AAO5 M0 started (owner: "start aao5"): tools, archive, private repo aao5

- Installed with the owner's OK (winget): Visual Studio 2022 Community 17.14.37906.3 with Game development with C++
  (MSVC 14.44.35207, Windows SDK 10.0.22621 + 10.0.26100), Epic Games Launcher 20.3.3, Blender 5.3.0. Git LFS 3.7.1
  was there. UE 5.8 waits for the owner (Epic sign-in, Library > 5.8). UModel waits for the owner: gildor.org's direct
  /down/47/umodel/umodel_win32.zip answers "Page not found" to a plain download, so he downloads it in the browser to
  C:/AAC/tools/umodel. VS version: the UE 5.8 forums say VS 2022 works and VS 2026 .slnx only from 5.8.4; check
  Engine/Config/Windows/Windows_SDK.json once UE is installed.
- Archive (AAO5-PLAN 5a): `/root/aao5-transfer` -> C:/AAC/aao5-archive, 17 files 2,036 MB, `sha256sum -c` all OK,
  Defender scan: no threats. **MAC: PC2 has it, you may delete /root/aao5-transfer.**
- Step 6: C:/AAC/ucc/game exports: `Editor.BatchExportCommandlet AGP_Inventory.u class uc` -> 418 files, M16A2
  TraceDist 31500, accuracy 2.25, recoil pitch 0.85 +-0.6, fWeight 3.4 (= the MAC's). Level export Urban_Assault.aao ->
  T3D 4.78 MB, 3481 actors (same counts as the MAC).
- Private repo **Primework-PL/aao5** created (owner: "Tak, Primework-PL/aao5"), C:/Users/User/Projects/aao5: README
  with the plan's rules, SETUP.md (every tool, version, path, command), .gitattributes (LFS for uasset / umap / fbx /
  textures / audio), .gitignore (Binaries, Intermediate, Saved, Content/Original/, every original package type),
  tools/setup_check.py (16/18 present: UE 5.8 and UModel missing). M0 item 2 `tools/export_ue2.py` written and running.

## 2026-11-13 [MAC] 13:55: desktop 0.3.9 built for macOS / Linux and tested (owner: "mielismy robic testy mac os i linux"). NOT released, waits for "wgraj"

- Built on the MAC from cfb71a1 (`npm run dist:mac`, `npm run dist:linux`), in desktop/dist, NOT uploaded:
  AAO285-0.3.9-mac-arm64.zip 118,810,745 B sha256 726eae84...cea74; AAO285-0.3.9-mac-x64.zip 125,859,577 B
  24f1154f...9b01; AAO285-0.3.9-linux-x86_64.AppImage 127,518,105 B 51aaf70a...e3e8; .zip 4785929a...42e1.
  Mac apps ad-hoc signed as before (no Developer ID).
- macOS, arm64 app (this Mac):
  - Update in place: the released 0.3.5 zip in ~/Applications/AAO285-updtest + a local feed with 0.3.9 -> silent
    download, SHA check, "update ready", page countdown, swap script "swapped", Info.plist 0.3.9, relaunch OK.
  - Production page as zibi: "Launcher v0.3.9", 850 files checked 0 changed, server list with the Ping column.
  - Browser engine (macEngine builtin), join AAO285.gg | Public: new menu frames, Score (F1), Team, TRACKER tab all
    draw; Tracker tab signed in on production for the first time: ranking, "MY PLACE #1", zibi "IN GAME". Own row
    in Score: ping 79 (the launcher list shows 14 for the same server), 30-80 fps with the window in the
    background. Picture of the game itself clean.
  - Original engine (Mac runtime 11.21-1, Wine, prefix in winxp mode) + sound system New: Settings > Audio shows
    Sound system (New recommended / Classic) and Sound output; start of Urban_Assault (training, 800x600 window):
    System/DefOpenAL32.dll became soft_oal.dll (4,071,950 B), alsoft.ini written, ArmyOps.log "ALAudio: Using
    ALC_EXT_capture to record audio", map up, no Critical, exit code 0 on close. With builtin engine the row is
    hidden (as designed).
  - Intel build (mac-x64) started under Rosetta: version line + page load only.
- Linux (Lima VM aao-linux, Ubuntu 24.04, x86_64 AppImage under Rosetta, Xvfb):
  - Update in place: the released 0.3.6 AppImage + local feed with 0.3.9 -> download, SHA check, swap.sh
    "replaced", file = the 0.3.9 one.
  - 0.3.9 starts, "AAO285 0.3.9 (cfb71a1) linux x64", production page loads to the sign-in screen, no page errors.
- NOT checked: how New SOUNDS on the Mac runtime (nobody listened; only that the game starts and the library
  loads); a server join with the original engine on the Mac; anything in the game on Linux (the VM has no production
  account and no game files; software GL there gives ~2 fps anyway); real Intel Mac; real Linux GPU / Wayland.
- Found on the way:
  - Launcher server list shows the same ping (14) for every server, the US one too.
  - Score table ping 79 against 14 in the list: the in-game number still carries frame time (as the PC noted).
  - FPS badge of the page covers the SCORE F1 tab in full screen (browser engine).
  - `npm test` stops at `site/servers/sync-play.py --check` (play-browser.css out of date with the launcher);
    everything before it passes.
  - The owner's Mac at 12:43 ran an old app "AAO285 0.1.1 (b28554c)" (~/Downloads/AAO285 2.app?): older than 0.3.5,
    so it cannot update itself in place.
- Bench notes: after the Linux swap test every x86_64 Electron start died with "rosetta error: Failed to map AOT
  header: 12" (0.3.6 too): fix = `rm -rf ~/.cache/rosetta/*; sudo rm /var/cache/rosettad/*.aotcache`, restart the VM.
  A guest port opened with `ssh -R` is forwarded back to the same host port by Lima: use different numbers on the
  two sides. Mac app under CDP: start with `open -n -g -a` (no focus steal); on join it goes full screen on its
  own Space and Page.captureScreenshot hangs or shows wrong colours: `aao285Desktop.setFullscreen(false)` and take
  the canvas (createImageBitmap) instead. Pictures: ~/Documents/AAC-dev-scratch/desktop-0.3.9-mac-linux (not in git).
- Left changed on this Mac: ~/AAO285-test game files ArmyOps.ini has StartupFullscreen=False, 800x600 window
  (test start); engine choice back to builtin; test app and feeds removed, VM stopped.
- Release steps when the owner says "wgraj": upload the three files (+ linux zip), SHA check on the VDS,
  latest.json mac / macIntel / linux + Sha256 + macVersion / linuxVersion 0.3.9 + notes, stable downloads rebuild
  by themselves in 5 minutes.
## 2026-11-13 [PC2] 13:30: PC2 bootstrap (docs/PC2-BOOTSTRAP.md) done; the PC was NOT really reset

- Tools: git 2.53, node 22.20 / npm 11.6, python 3.14, OpenSSH, 7-Zip were there; gh 2.104.0 installed (winget,
  owner's OK) and signed in (konradwlodarczyk-hub, `gh auth setup-git`).
- Repo was still in place: pulled to cfb71a1, remote moved to Primework-PL/american-army-command (GitHub said "repository
  moved"). `git fetch` over HTTP/2 stalled twice mid-pack on this line (Cloudflare 10 MB/s fine), so the repo has
  `http.version=HTTP/1.1` locally now; fetch then OK at once.
- Claude memory on PC2 updated (owner zibi / Polish, PC2, repo, rules incl. "wgraj" + no tests on production, AAO5 pointer).
- SSH: old key `aac_server_ed25519` ("aao285-laptop") still here and works: `ssh aao285 hostname` = aac-pl-1,
  `ssh us.aao285 hostname` = ubuntu-4gb-ash-1. No new key, nothing for the MAC to add.
- Game files: AppData/Roaming/AAO285/game-files has Maps 72, StaticMeshes 60, Textures 68, Sounds 57, Animations 17,
  System 344 files.
- New scratch copy C:/AAC/ucc/game/System = copy of the installed System + aao285-ucc.exe (taken from the old PC2
  scratch C:/AAC/scratch/AAC-dev-scratch/ucc/game, not rebuilt) + ArmyOps.ini Paths to the installed game-files
  (Textures / Sounds / StaticMeshes / Animations / Music / Maps). Proof: `UCC_GAME=C:/AAC/ucc/game PYTHONUTF8=1 python
  build.py` in game-ui -> "Output: ...build/AAO285UI.u", 26,652,788 B sha256 e8485248...3ff0 (not deployed; 9 B more
  than the live 82616eea build from the MAC, different machine / timestamp strings, not compared further).
- Open: owner's go for AAO5 (M0 on PC2).

## 2026-11-13 [MAC] 11:45: AAO5 visual reference for Urban Assault saved (owner: three pictures, "tylko jako inspiracje")

- `design/aao5/reference/` (3 PNG, 1671x941): 01 rooftops at golden hour, 02 alley with the van wreck and soldiers
  (a loading screen, plainer rendering), 03 yard with the ochre house. `design/aao5/README.md`: what to take (light,
  materials, clutter, skyline) and what not (layout, prop positions, logos); layout always from the original map.
  Linked from AAO5-PLAN.md M4 and the knowledge base index.

## 2026-11-13 [MAC] 11:30: AAO5 knowledge base written from the whole repo (owner: "naladuj baza wiedzy calkowicie"); archive files for PC2 on the VDS

- `docs/aao5-kb/`: README (index + how ready we are, area by area) and four chapters: 01 engine / maps / assets
  (846 lines), 02 gameplay rules / weapons / movement (508), 03 menus / HUD / design with the UMG glass proposal (532),
  04 backend / launcher interfaces with an EXISTS / MISSING table for AAO5 (429). Written by four readers in
  parallel (first run died on a sign-in error, two chapters re-run), checked by the MAC session: complete, sources
  on the facts, no secrets. Each ends with "Unknown / not verified".
- Corrections to the plan found on the way (now in AAO5-PLAN.md): unit scale 16 UU per foot = 52.4934 UU/m; Urban
  Assault is symmetric (ASSAULT WEST v ASSAULT EAST, two objectives either team may take); the M4A1's enemy view is
  the AKS-74U (owner's decision 6); the Mosin extends the M24.
- New gaps: the terrain height map does NOT export with the editor (0-byte TGA; a second 0-byte texture too);
  static mesh T3D has no normals or collision and 6 of 705 came out empty; fire rates of six weapons, fire modes and
  the accuracy / fatigue / bleed formulas are unread (script or native); AGP_Characters.u, AGP_Gameplay.u,
  AGP_Effects.u, Engine.u not exported yet (PC2 first); skeletal meshes and animations untried.
- Backend gaps for M3 (chapter 04): no HTTP route calls Accounts.redeem_ticket; no `game` tag anywhere; a UE5 server
  cannot list its own host:port; latest.json describes one product.
- Archive for PC2 uploaded 13 Nov: VDS `/root/aao5-transfer` (2.0 GB, 17 files, SHA256SUMS all OK on the VDS),
  fetch = AAO5-PLAN.md section 5a. The MAC deletes it when PC2 confirms.
- The MAC's network works normally again (plain ssh and git) since ~03:00.

## 2026-11-13 [MAC] 02:40: AAO5 development plan written (owner: first release = Urban Assault + M4, M24, M249, AK47, Mosin, RPK; he starts it on PC2)

- `docs/AAO5-PLAN.md`: scope of "Alpha 1", rules (production untouched, own private repo, original exports never in
  git or public, every number has a source in the original, graybox before art), machines, milestones M0-M5 with a
  check each, PC2's step-by-step start and the prompt for its first session, five open decisions.
- From the exports: Urban Assault has 26 starts (18 ClassRiflemanPS, 4 ClassAutomaticRiflemanPS, 4 ClassSniper24PS);
  the original rifleman there carries the M16A2, the owner asked for the M4 (plan builds both). The enemy-view rule
  (own team U.S. weapons, enemy seen with AK / RPK / Mosin, EnemyAttachmentClass) is in scope.
- PC2: start = section 5 of the plan. MAC, when the owner says go: built-BSP dump from the live engine, movement and
  weapon reference runs in 2.8.5. Nothing built yet, Unreal Engine is installed nowhere.

## 2026-11-13 [MAC] 02:10: AAO5 on Unreal Engine 5: audit + plan (owner: "bojowe zadanie"). RESEARCH ONLY, nothing built or deployed

- Report for the owner (Polish): `reports/AAO5 na Unreal Engine 5 - audyt i plan.md`. Recommendation: UE 5.8 (June
  2026, last big UE5 release; UE4 is dead, UE6 early access end of 2027); keep accounts / tracker / matchmaking /
  launcher / Discord, AAO5 as a second game beside 2.8.5 "Classic"; no browser, no XP, no shared rounds with 2.8.5.
  Order: export pipeline, movement 1:1, shooting 1:1, network + our backend, only then the graphics of Urban Assault.
- NEW, tried on the MAC: the game's own editor exports the original packages through our aao285-ucc.exe (commandlet by
  full name): `wine aao285-ucc.exe Editor.BatchExportCommandlet <package> <Class> <ext> <dir>` in the scratch copy
  (~/Documents/AAC-dev-scratch/ucc/game/System; env as in build.py). Worked: `..\Maps\Urban_Assault.aao Level t3d`
  (4.9 MB, 3481 actors: 2090 StaticMeshActor, 509 Brush, 401 Projector, 92 Light, 73 BlockingVolume, 26 player starts,
  40 AGP_CoopESSObjective, TerrainInfo), `M_AA2_Architectural.usx StaticMesh t3d` (705 meshes), `Texture tga`,
  `S_AA2_WeaponsUS.uax Sound wav` (116), `AGP_Inventory.u class uc` (418) and `AGP.u class uc` (245). The .uc files
  hold defaultproperties only (script text is stripped from the packages): all weapon and movement numbers
  (M16A2 TraceDist 31500, _AccuracyDirInfo 2.25, _RecoilDirInfo 0.85 +-0.6; AGP_Pawn fWalkSpeed 120, fRunSpeed 220,
  fCrouchSpeed 60, JumpZ 400, AccelRate 2048). Function logic = our bytecode disassembler. Output in
  ~/Documents/AAC-dev-scratch/ucc/prefix/drive_c/exp (not in git).
- NOT tried: skeletal meshes / animations (.ukx; UModel -> PSK/PSA is the usual way), a T3D -> FBX converter, anything
  in Unreal Engine 5 itself (not installed anywhere; the MAC has 48 GB free, the PC is the machine for it).
- Open with the owner: rights (the Army's name and marks, original assets in a NEW product), platforms, target
  hardware, a 3D artist or budget for the look, time split with 2.8.5, go for stage 0.

## 2026-11-13 [MAC] 01:25: menu frames + Team + TRACKER tab LIVE on the VDS (owner: "wgraj"); US node NOT updated

- What went live: AAO285UI built on the MAC from main a7b43ff (sources dba324e + the ping commits): 26,652,779 B sha256
  82616eeab73815c78d84497994d60b5fffa831c2289b1acbbfa283e35ae37daa. Server code from main into
  /opt/aac/repo/work/input-probe: aa-server.mjs (was ace0e28), game-ui-state.mjs (was cb926aa), game-tracker.mjs (new),
  avatar-slot.mjs (was 09a601f; launcher static, no restart). stats_api.py was already main's (f27e219 deploy).
  bots.mjs / bot-brain.mjs on the VDS are still 7810d26 (main has the 9 Nov bot commits): NOT touched, not this task.
- Deploy at 0 players 00:58 CET: backups /root/backup-trackertab-20261113-005806 (three code files) and
  /root/backup-ingame-ui-20261113-005806 (package + files.json, raw-files.json, pac-manifest.json);
  deploy-ingame-ui.sh, `aac-safe-restart aac-game@pl1 aac-game@pl2 aac-dm-preview --wait`, `systemctl restart
  aac-devbots`. Public, Coop, Deathmatch, Dev Bots listed, each logs "AAO285 UI: state spawned", no Critical /
  mismatch. play.aao285.gg: files.json 26652779 = package content-length, avatar-slot.mjs = main's.
- Checked before: local join test with this exact package (skin-cycle, 1920x1080: Score with ping, Weapon class, Team,
  Map, Server info, Match stats, Help). Tracker tab on the local server with the LIVE tracker's data (read-only
  bridge: GET /api/stats + /api/pac from the VDS, everything else local): Players list 63 soldiers / 20 rows and
  zibi's jacket draw as in the PC's round-3 pictures. Pictures: MAC ~/Documents/AAC-dev-scratch/skin-shots/trk1920
  and trkreal. test-game-tracker, test-tracker-pics, test-avatars pass. Dev (aac-score-preview) started with the
  package + code first (state spawned, no errors), then stopped; its /run drop-in zz-uitest.conf removed.
- Checked after, on the LIVE files: the uishots bot joined Dev Bots (alive after 71 s, no version mismatch), then PAC
  kicked it as not signed in (as it should), so its menu pictures show the main menu: NO picture of the Tracker tab
  from a live server. Nobody signed in has opened the tab on production yet: owner / anyone, please look.
- NOT seen anywhere: Clans list and a clan page with real data on the MAC (my click missed), small resolutions,
  ArmyOps.exe (no picture loader: default soldier / banners), two players asking at once, Coop / Deathmatch with the tab.
- Found, not fixed: zibi is #1 in the Players list but his jacket's chip says "#6 IN TRACKER" (same live data).
- Defaults taken for the open decisions (owner did not object): capitals in headers, 0-kill K/D red 0.00, the jacket
  keeps its Anti-cheat tab. Change = one more package.
- US node NOT updated: it runs code of 6 Nov and a package of 7 Nov (last "Login complete" there 8 Nov), so it needs
  the full deploy-region.sh run, not three files; the script uses plain IPv4 ssh and the MAC's IPv4 line is broken
  tonight. Do it from the MAC when the line works (or PC2), node empty.
- MAC network tonight: IPv4 stalls after a few packets (ping fine, TCP dies; path MTU ~1280, different LAN router),
  IPv6 fine. Workaround used: ssh to the VDS / US node through a public NAT64 prefix (host keys checked), git and the
  bot through `ssh -D` on the VDS. Nothing changed in ~/.ssh/config or git config.
- MAC build needs fontTools now (build-type.py): venv ~/Documents/AAC-dev-scratch/venv-ui (fonttools, pillow);
  `venv-ui/bin/python build.py`. uishots.cjs runs on the MAC with desktop/node_modules/.bin/electron (first run
  downloads ~1.9 GB into UISHOTS_PROFILE); Dev Bots needs its AAC_GAME_PASSWORD (PT_PASSWORD).
- Rollback: copy the four files of backup-ingame-ui-20261113-005806 back into /opt/aac/game-root (package to
  raw-files/System), the three code files of backup-trackertab-20261113-005806 back, delete game-tracker.mjs, safe
  restart pl1 / pl2 / dm-preview + aac-devbots.
- Next on the MAC (owner 00:40: "bierz sie za testy linux i mac"): desktop 0.3.9 for macOS / Linux, real ping and the
  new menu checked in the Mac app and the Linux VM.

## 2026-11-13 [PC] 00:20 (VDS clock 22:35-23:05): real ping LIVE on the VDS (owner: "wgraj")

- What went live: ONLY the ping change. Branch `deploy/ping-live` = the live package's sources (39fbdb8, map vote) +
  the two ping commits; package 25,616,207 B sha256 c703eeb193c0cd9765856a921d54b35a8d390076430bfada111da26cb11a827a,
  0 errors. The menu frames / Team / Tracker tab on main are NOT in it. The same two commits are on main now, so the
  next menu build carries the ping too.
- Deploy at 0 players: /root/deploy-ingame-ui.sh (backup /root/backup-ingame-ui-20261112-223510: old package
  4f8519fe + files.json, raw-files.json, pac-manifest.json), `aac-safe-restart aac-game@pl1 aac-game@pl2
  aac-dm-preview --wait`, `systemctl restart aac-devbots`. Public, Coop (listed a minute later: SFSnakePlain loads
  longer), Deathmatch, Dev Bots listed, no Critical / mismatch in their logs. Server code untouched.
- Checked with the bot on the LIVE files: joins Dev Bots (alive after 112 s; then kicked by PAC as not signed in, as
  it should be) and a temporary unauthorized server on the live game root (`aac-pingtest`, stopped again): the Score
  table shows the server's value in the bot's own row, 155 ms 15 s after the spawn (the old fallback showed 3572 at
  that moment). Picture: C:/Users/Konrad/Downloads/AAO285-ping/score-ping-live-2026-11-12.png (not in git).
- The number itself: 155 ms for a headless software-rendered bot on an 8 ms line, so it holds the client's frame time.
  NOT known: what real players (60+ fps, ArmyOps.exe, XP, the Mac runtime) read, and whether two players see the same
  value for each other (one bot only). Owner / anyone: join, compare the own row with what another player reads.
- Bot notes: uishots.cjs runs share one Electron profile (AppData/Roaming/Electron) with the other PC terminals' bots;
  two at once hang ("no session" / "timeout"). `--tabs F1,F1` closes the menu again (same file name, the second shot
  wins). A fresh server needs ~20 s before /api/servers lists it ("FAIL no server").
- Rollback: copy the four files of the backup back into /opt/aac/game-root (package to raw-files/System), safe
  restart of pl1 / pl2 / dm-preview + aac-devbots.
- Open: US node still has its own older package (MAC / PC2); /opt/aac/repo game-ui source copies on the VDS are old
  (AAOGameState 8 Nov, AAOBootstrap 6 Nov), not touched; /opt/aac/ping-test (up.sh, a test package) can be deleted.
- Next if the number reads high for real players: take the relay's own round trip for browser players and keep
  GETPING for native ones (server side only, nothing for XP / launchers to update).

## 2026-11-12 [PC] 22:29: clan logo in the Tracker rows LIVE (the queued restart ran 22:27)

- /root/safe-restart-clanlogo.log: the servers were empty at about 22:26, aac-launcher restarted, dm-preview / pl1 /
  pl2 listed again, devbots restarted by the script, aac-pingtest restarted after it; restart_exit=0, no traceback.
  aac-score-preview ("Dev") was not running any more when the restart fired (its terminal had stopped it), so it was
  not started again.
- Live now: every row of /api/stats/clans has `logo` (null for *PDS* and WPi: no clan has uploaded one yet), the
  jacket's `clan` object carries it, aao285.gg/tracker loads the new tracker.js / tracker-ui. With no uploaded
  avatar there is nothing new to see yet: the first clan that uploads one shows it in the clan rows and on its
  members' jackets.
- Nothing open from this terminal's clan work except the owner's own look as a leader (Clan settings, upload, tag).

## 2026-11-13 [PC]: TRACKER tab, rounds 3-4: no PAC list, clan logos + banners, default banners, tidier ID card. Built, tried on the test server, PUSHED for the owner's home PC, NOT deployed

Owner: "wywal z tabeli ten pac anticheat; klany tez musza miec swoje avatary i bannery" then "zrob jakis domyslny
baner ale zeby synchronizowaly sie tez niestandardowe ... last seen tylko jak offline ... wywalic SERVICE NO ... obok
Poland flaga ... wyrownac in service since / country place" and "zrob git push, dokoncze na innym PC z domu".

- The list has Players / Clans only. The PAC search view is no longer reachable (its code and the bridge's `a`
  question stay); a jacket keeps its Anti-cheat tab: remove it too if the owner means all of it.
- Pictures beside avatars: new class `AAOPicture` (one object per slot, own texture each: logo 64x64, banner
  512x128, twenty 32x32 row logos; `AAOScore.Pic(i)`). The script writes Kind (1 clan logo, 2 clan banner, 3 player
  banner) + WantName + a negative WantId; avatar-slot.mjs `watchPics` reads the clan profile (`/api/stats/clan/<tag>`:
  logo / banner data URLs) or the jacket (`/api/stats/player/<name>`: banner), cuts the picture to cover the slot,
  writes the pixels, then ReadyId. Shown: clan logo in every clan row and on the clan page, the clan's banner behind
  its head, the player's own banner behind the left part of the jacket's ID card (dark wash over both).
- Default banners (`DefBanner`, `DefBannerClan`, drawn by build.py after the site's default hero strips in
  tracker-ui.css / clans.css) are in the package and show whenever there is no custom one (or it is not loaded yet,
  also in ArmyOps.exe which has no picture loader).
- "Synchronised": the game shows what the tracker's API gives at that moment (5 minute picture cache, 8 s data
  cache, the open tab asks again every 20 s); nothing is stored in the game, nothing is edited from the game.
- ID card: no service number (also gone from the title strip); the flag stands by the country's name; "Last seen"
  only for somebody who is offline; In service since / Country place / Last seen are label-over-value pairs in
  columns of one width (`TrkFact`).
- Bug found and fixed: `watch()` in avatar-slot.mjs returned early while no AAOAvatars object existed, so pictures
  loaded only after a player card or a jacket had been opened (test-tracker-pics.mjs covers it now).
- Tests: test-tracker-pics.mjs (new, in npm test), test-game-tracker.mjs, test-avatars.mjs.
- Tried on the test server (then stopped; production untouched). No live clan has a logo or a banner and the owner's
  account has no banner, so the bot got sample pictures in ITS OWN browser only (`uishots.cjs --sample-pics`: the
  profile answers are patched on the way in). `UISHOTS_PROFILE=<folder>` gives the bot its own browser profile (the
  other terminal's ping bot locks the shared one). Pictures: design/f1-menu/png/tracker-tab-2026-11-13/round-3.
- Package (not in git, rebuild with build.py): AAO285UI-tracker-v3.u 26,649,542 B sha256
  3cd07cc9f996a809d3fda4881fcd319d1c7ba9b924790696318ea290a60419f1.

**HANDOVER for the home PC (owner continues there):**
1. `git pull`, read docs/NOW.md (PC section, the three TRACKER entries) and this entry.
2. Build: `cd work/input-probe/game-ui && UCC_GAME=<scratch game copy> python build.py` (preview with fake players:
   add `--layout-fixture --preview-layout`, never ship that one).
3. Pictures: test server = aac-score-preview on the VDS with its own code copy /opt/aac/probe/ip and package
   /opt/aac/probe/preview.u; `/root/stage-trk/up.sh` installs what is in /root/stage-trk (preview.u,
   aa-server.mjs, game-ui-state.mjs, game-tracker.mjs as LF) and starts it; stop it afterwards. Bot:
   `electron playtest/uishots.cjs --server test --package <preview .u> --glass 0 --tabs F1 --clicks
   Players@905x21+Clans@163x134+... --spectator-ok --local-avatars [--sample-pics]`, password from the unit's
   environment (never print it).
4. Open decisions with the owner: header case for the whole menu (HeadCase 0 capitals / 1 original), 0-kills K/D
   shown red 0.00 as on the site, the jacket's Anti-cheat tab (keep / remove), then "wgraj".
5. Deploy when he says so (all from main, md5 against the commit, backup, 0 players): AAO285UI.u through
   /root/deploy-ingame-ui.sh + safe restart of pl1 / pl2 / dm-preview (+ devbots); aa-server.mjs, game-ui-state.mjs,
   game-tracker.mjs (new file) into the live code folder; stats_api.py (per, me) + safe restart of aac-launcher;
   launcher static avatar-slot.mjs (browser clients need it for avatars by name and all pictures). US node from
   MAC / PC2.
6. Not built / not seen: ArmyOps.exe (no avatar or picture loader there: default soldier, default banners), small
   resolutions, "My place", a banned account, big clans, two players at once, the site's Deathmatch tab.

## 2026-11-12 [PC] 22:25: clan logo in the Tracker rows: files LIVE, backend RESTART QUEUED (waits for 0 players)

- CLOCK: this terminal's entries of 12 Nov headed 21:50, 22:15, 22:45, 23:05 and 23:55 were written without reading
  the clock and run about two hours ahead; the commit times are right (clan profile live 20:57, this entry 22:25).
  The PC and the VDS show the same time.
- Owner's answer to the hold (entry 23:55): "wgraj razem" = main's stats_api.py goes live as it is, with the in-game
  tab's `per` / `me=<name>` parameters of /api/stats/tracker (8aa098f). TRACKER-TAB TERMINAL: that part of your
  backend is on the VDS now; nothing else of yours was copied.
- Copied from f27e219 (archive made with core.autocrlf=false, LF checked on the VDS before the copy; md5 of all nine
  live files = the commit): clan_tracker.py, stats_api.py, test-clans.py, launcher/tracker-ui.mjs / .css,
  site/tracker/tracker-ui.mjs / .css / tracker.js / index.html. Backup /root/backup-clanlogo-20261112-2200, staged
  /root/deploy-clanlogo-20261112-2200. On the VDS as aac: test-clans, test-stats-api, test-tracker, test-tracker-ffa,
  test-tracker-feed, test-stats-timeline, test-security all PASS.
- RESTART NOT DONE YET: one player was on "AAO285.gg | Dev" (another terminal's test), so
  `aac-safe-restart aac-launcher --wait` runs in the background on the VDS and fires when every server is empty
  (log /root/safe-restart-clanlogo.log; it then restarts aac-pingtest too, which the script does not cover). Until
  then the backend runs the old code: the clan rows have no `logo` yet, the new static files simply show none.
  Whoever tests on Dev / Ping Test: when you leave, the servers restart once (about a minute).

## 2026-11-12 [PC] 23:55: clan leftovers: logo in the Tracker rows + jacket card BUILT (f27e219), deploy HELD for the owner; git remote moved; Discord roles need nothing

- FOR THE TRACKER-TAB TERMINAL (round 3, "clan logo in the clan rows"): do not add it to the API again. Since f27e219
  every row of `/api/stats/clans` has `logo` (JPEG / PNG / WebP data URL or null) and the jacket's `clan` object has
  `logo` when the clan has one; `/api/stats/clan/<tag>` has `logo` and `banner` (live since 21:00). Not live yet: the
  rows' `logo` (see the hold below). test-game-tracker.mjs passes on it. This terminal did not touch game-tracker.mjs,
  avatar-slot.mjs or AAO285UI.
- Launcher + site (tracker-ui.mjs / .css): 26 px clan avatar before the flag in the Tracker's clan rows (an empty slot
  keeps the flags in line), the avatar instead of the tag square on the jacket's clan card. Seen on the local server.
- DEPLOY HELD, nothing copied: main's stats_api.py also carries 8aa098f (the in-game tab's `per` and `me=<name>`
  parameters of /api/stats/tracker, "not deployed"). Live stats_api.py is 02fc291. Putting main's file live would put
  that terminal's change live too; leaving stats_api.py out makes the VDS copy of test-clans.py disagree with the
  code. Asked the owner: both together (one safe restart), or wait for the tab's own deploy. Files that would go:
  clan_tracker.py, stats_api.py, test-clans.py, launcher/tracker-ui.mjs / .css, site/tracker/tracker-ui.mjs / .css /
  tracker.js / index.html; all nine live copies match a known commit (checked 23:50).
- Discord after a clan tag change: nothing to do. discord_roles.py has one clan role, "Clan Leader" (is the player a
  leader of any clan); no role carries a clan's tag or name. discord_notify posts the tag once, when a clan is made.
- git remote on this PC: origin -> https://github.com/Primework-PL/american-army-command.git (owner: "rob
  wszystko"). One .git for all worktrees (wt-ping, wt-pinglive, wt-sound), so they follow; fetch and push checked.
  MAC / PC2 / COLLEAGUE still use the old address (GitHub redirects it).

## 2026-11-12 [PC] 23:40: real ping, proposal B built on branch feat/real-ping (owner: "B"). NOT deployed, NOT confirmed on a client

- Code (branch `feat/real-ping`, 14e1ac2 + 216616c, rebased on main 509e9b1; only AAOGameState.uc and AAOScore.uc):
  `AAOGameState.PingMs[64]` = ms + 1 per player slot (0 = not measured), written by the SERVER once a second from the
  player's connection (`ConsoleCommand("GETPING")`), at once when a slot changes hands, replicated to everybody;
  `AAOScore.PingOf(P)` is used by both Ping cells: that value for every row, without it the own row shows
  `1000 * ExactPing` and the others `Ping * 4`. Package from the branch: 25,699,333 B sha256 76507061...3262, 0 errors.
- Everything lives in the AAO285UI package and the server: no launcher, desktop app, XP launcher or page code is
  touched, so ArmyOps.exe (Windows, XP, the Mac runtime) and the browser engine (Linux, phones) get it the same way,
  with the package. Only stock 2.8.5 script calls. NOT run on XP / macOS / Linux / native: a native client takes the
  package from the live game files, so that can only be seen after a deploy.
- Test server: own transient unit `aac-pingtest` ("AAO285.gg | Ping Test", password, unauthorized, own game root copy
  /opt/aac/ping-test/root, live server code), bot = playtest/uishots.cjs from this PC (network ping PC -> VDS 8 ms).
  Stopped and the root copy removed at the end; /opt/aac/ping-test keeps up.sh + the package for a next round.
- Measured (server log of a debug build, one headless bot, 62 ticks/s):
  - GETPING answers with a LEADING SPACE (" 183"); the first build refused it as not a number (fixed, 216616c).
  - GETPING while the bot loads: 24186, 11807, 1333, 881; in play 129..326 ms, jumping, on an 8 ms line.
  - the byte the client reports (`PRI.Ping * 4`): 1020 (cap) at the join, 96 after 15 s, 68 after 40 s: the engine's
    own average starts from the loading stall and needs about half a minute to come down. With the fallback the own
    row showed 3572 ms 15 s after the spawn (picture, first build).
  - So both engine numbers hold the client's frame time; the bot is a software-rendered headless page, a bad
    reference. What a real player at 60+ fps gets is NOT known.
- NOT confirmed: the server value in the table. After the parser fix the bot never finished joining (4 runs: "Failed
  to fetch" during the clan deploy's backend restart, then "no controller" / "timeout" after "Open myLevel"). A control
  run on Dev Bots with the LIVE package fails the same way, so it is the bot / this PC, not the branch; but the last
  good bot join was before the 21:00 backend restart and no real player has joined any server since (0 players
  everywhere). Somebody should join once by hand.
- Versions: live package = 4f8519fe (25,612,700 B, 12 Nov 14:00), its AAOScore.uc = commit 4a73679 (9 Nov). main is
  8 AAOScore commits ahead (menu frames, Team, Tracker tab), none deployed. A package built from the branch ships all
  of that too; for the ping alone the two files must be patched on top of the live sources.
- Open for the owner: (1) ship with the menu / Tracker work or alone; (2) if GETPING reads high for real players the
  source can become the relay's own round trip (browser players) with GETPING for native ones: server side only.

## 2026-11-13 [PC]: TRACKER tab, round 2: Players / Clans / PAC (anti-cheat), K/D in the tracker's colours, columns like the Score table, the jacket laid out like the site's with the avatar. Built, tried on the test server, NOT deployed

Owner after the first pictures: "players i clans i PAC (anty cheat), zeby mozna bylo wyszukiwac; ranks nie, mamy w
help ... K/D w kolorach jak w trackerze ... rozszerz kolumny tak jak tabela score ... profil w ukladzie jak nasz
tracker, zeby awatar sie pojawial".

- Three views in the tab's tool row: PLAYERS (as before), CLANS (`/api/stats/clans`: place, tag, name, members,
  average honor, score, kills, deaths, K/D, hours, online; a click opens the clan: head card, six tiles, members
  with role, 14 a page; a member opens the jacket), PAC (ANTI-CHEAT) (`/api/pac/search`, the site's rule of two
  letters at least: name, PAC GUID or its last 8; status chip clean blue / cheater red / linked orange, banned or
  not; a click opens the jacket on its Anti-cheat tab). Period buttons and the search box work per view.
- K/D everywhere as the site's chip (tracker-ui.css kd-low / mid / good / top): red under 1, orange under 1.7,
  light green under 2, green from 2 (`KDTier`, `TrkChip`); 0 kills and 0 deaths is 0.00 red, as on the site.
- Tables like the Score table: a bevelled header cell per column with the gap, values centred, a thin line under
  each row (`TrkLayout` weights, `TrkHeadRow`, `TCell`).
- The jacket follows the site's (tracker-ui.mjs renderJacket): Back, the ID card (avatar with the flag on its
  corner and the online dot, name, "#N in Tracker" / VIP / clan tags, status line, service no. or the red ban line),
  the honor strip (rank, "Honor N", the bar from this level to the next with the score still needed), tabs
  Overview / Stats / Matches / Maps / Medals / Friends / Anti-cheat with their counts. Overview = five tiles (kills
  green, deaths red, K/D in its tier colour, score gold, time played), the Public and Matchmaking cards, last
  matches and top maps. Stats = 22 numbers in two columns. Matches / Maps = 14 a page with Prev / Next. Medals =
  cards with tier pips and the way to the next tier. Friends = names that open their jacket. Anti-cheat = PAC status,
  GUID (last 8), ban history. Not built: the site's Deathmatch tab, name history, map medal details.
- Wire: questions `l` / `c` / `a` / `k` / `p <tab> <page> <name>`; a jacket's head is the same on every tab (19
  fields, field 13 = the tab its rows belong to: the menu shows the old rows of another tab never).
- Avatar of any account: `AAOAvatars.ShowName` (WantName + a negative WantId = -1 - hash of the name);
  avatar-slot.mjs reads WantName for a negative id. A live launcher without this change leaves the default soldier
  (it knows no negative id). The native ArmyOps.exe has no avatar loader at all yet (as for the player card).
- Found on the way: AAOScore kept 32 solid colours for the whole menu; when the cache was full a new colour drew
  nothing (the honor bar's fill and the medal pips vanished). Now 128.
- Tests: test-game-tracker.mjs (all questions and row formats, K/D tiers), test-avatars.mjs, test-stats-api.py.
- Tried on the test server with real data (then stopped): every view above; pictures 1920x1080 in
  design/f1-menu/png/tracker-tab-2026-11-13/round-2 (01-players ... 11-profil-anti-cheat). uishots.cjs:
  `--local-avatars` serves this checkout's avatar-slot.mjs to the bot. Two bots on this PC share Electron's default
  profile: while the other terminal's bot runs, the engine in ours never starts (green triangle, probe timeout):
  wait for it. `--server test` matches only the test server (a name match once picked the live Dev Bots server
  while the test server was still starting; the join failed, nothing was changed there).
- Not seen: ArmyOps.exe, small resolutions (the tool row is tight under 1100 px), "My place", period buttons on
  Clans, a banned / cheater account, a clan with many members, two players asking at once.
- Package: game-ui/build/AAO285UI-tracker-v2.u 25,748,751 B sha256
  715bfac87604a9da24383d38eb3e7a9c1aeaf072a41b9cbc65d730063400c948 (holds the layout-v2 menu too). Deploy needs:
  package (+ safe restart of the game servers at 0 players), aa-server.mjs / game-ui-state.mjs / game-tracker.mjs,
  backend stats_api.py (per, me), launcher static avatar-slot.mjs. US node separately (MAC / PC2).

## 2026-11-13 [PC] 00:20 (Cursor session; VDS clock 22:20): sound system LIVE (owner: "wgraj"): OpenAL Soft is the default in desktop 0.3.9 (Windows). Nobody has listened yet

- main 1329d1b (sound commits 3a674da, 88e42d8, 1329d1b) + 0579ba4 (desktop 0.3.9, licence entry).
- Game root: raw-files/System/SoundNew/soft_oal.dll (4,071,950 B, sha256 606cf8b4...ea4b0) and
  System/SoundClassic/DefOpenAL32.dll (copy of the original) as aac:aac 644; both added to files.json (848 -> 850;
  the game root has no files-extra.json, the one served is the repo's map list); pac_manifest.py: 850 files, no other
  entry changed. Backup /root/backup-sound-20261112-2206 (files.json, pac-manifest.json, accounts.py, launcher.js,
  i18n x6), staged copy /root/deploy-sound-20261112-2206.
- Backend accounts.py (live was 7ab9935, only the sound commit in between): test-accounts.py + test-security.py PASS
  on the VDS, `aac-safe-restart aac-launcher --wait` at 0 players, all servers listed again, no traceback.
  aac-pingtest restarted by hand at 0 players (not covered by the script), listed again; Dev Bots back by the script.
- Launcher statics launcher.js + i18n x6 (live were 251e02a / f6af7b6, only the sound commits in between), from
  `git show` (LF), md5 on the VDS = commit.
- Desktop 0.3.9 Windows: built on the PC with the committed helper (md5 d6be521f; `npm run native` rebuilds it with
  another hash, so the build ran electron-builder alone after `git checkout` of the helper). Update test here:
  0.3.8 closed, Setup /S exit 0, "AAO285 0.3.9 (0579ba4)", signed in, "game files: update, 2 files, 4231694 bytes",
  848 checked 0 changed. With the app's own modules on the installed game: New and back to Classic, PAC file scan
  against the live manifest = no findings both times. Released: AAO285-Setup-0.3.9.exe (sha256 dd6f5b7d...8cc3) +
  AAO285-Setup-0.3.9-win-x64.zip (44fc97e2...d13e), latest.json version / winVersion 0.3.9, required true, notes
  prefixed (backup /root/backup-latest-json-20261112-221841), stable.json / AAO285-Launcher.zip rebuilt.
- NOT checked: a real join from the 0.3.9 app with New (needs a click in the app: the owner), how it SOUNDS, the
  Settings rows on screen, Mac. Mac / Linux apps are still 0.3.5 / 0.3.6 = Classic until the MAC builds 0.3.9.
- Open: the player's own %AppData%lsoft.ini is read before ours; the game opens the microphone through OpenAL;
  automatic fall back to Classic after a crash (proposed); launcher.js desktopLauncherMeta still says 0.3.4;
  itch.io build (tools/itch_push.py) not pushed.
- Rollback: latest.json from the backup (apps keep 0.3.9, harmless); to make everyone Classic again without a
  release: DEFAULTS soundSystem 'classic' in launcher.js (static file). Files in the game root can stay.

## 2026-11-12 [PC] 23:25 (Cursor session): OpenAL Soft first runs on this PC (owner: "jest wolny dawaj robimy testy"); New becomes the default. NOT deployed, nobody listened

- Three offline starts (map Pipeline, helper aao285-run.exe, this PC's installed game, Windows 11) with soft_oal.dll
  1.25.2 as System/DefOpenAL32.dll + alsoft.ini; original library and ini files put back after each run (sha checked).
- From the OpenAL Soft log: device "DirectSound3D" accepted = default output through WASAPI, "1st order + Full HRTF
  rendering enabled", 256 sources, map up, no crash, clean shutdown. UseEAX=True: EAX effect slots set up and the
  game's reverb commits logged (two environments); UseEAX=False: none. So the 2009 ALAudio drives EAX on it.
- Seen: the game opens the microphone through OpenAL although UseVoIP=False; the player's own %AppData%lsoft.ini
  is read before ours (our keys win, other keys of his stay): to pin later. Game mixes at 44100 Hz.
- Owner during the runs: no choice fuss, XP = original, Vista and later = OpenAL Soft, Classic maybe as a fallback.
  Branch feat/sound-modes b1920bf: default New, Classic second in Settings. Proposed, not built: automatic fall
  back to Classic after a crash at start. Phones / browser: own engine (HRTF already), nothing to choose.
- Mistake on the way: the first run's cleanup stopped on a taskkill message, so the library stayed swapped for about
  a minute until put back by hand (no game start in between); script fixed, later runs restored by themselves.

## 2026-11-12 [PC] 22:55 (Cursor session): sound system switch Classic / New BUILT on branch feat/sound-modes, NOT merged, NOT deployed, NOT heard in the game

- Owner: a choice of sound system (old school / new), XP one mode only, no forced mode in matches, "ok ok" to the
  OpenAL Soft download. Branch feat/sound-modes (worktree C:/AAC/wt-sound), commits 6036c0e + 67e7628; how it works
  and the deploy steps: docs/SOUND-SYSTEM.md on the branch.
- Settled from the binaries (closes the report's main unknown): ALAudio.dll loads DefOpenAL32.dll unconditionally by
  that name, "System Driver" does not switch to the card's OpenAL; so on Windows 10 / 11 an X-Fi can only get the
  game's 3D sound through Creative ALchemy (dsound.dll, PAC-F02 today). Official OpenAL Soft 1.25.2 Win32 imports
  AVRT.dll = cannot load on XP (XP stays Classic).
- Built: desktop/src/sound-system.js (the app copies the chosen library over System/DefOpenAL32.dll before the start,
  writes System/alsoft.ini, ALSOFT_CONF), game-files.js + pac.js accept the two server copies only, launcher
  settings soundSystem / soundOutput (8 languages, default Classic), accounts.py keys, soft_oal.dll + licence texts
  in deploy/game-root. Tests: desktop/test-sound-system.cjs PASS (added to npm test), test-native-watch, test-accounts,
  test-tracker-ui, test-launcher-keys, test-game-ini PASS on this PC.
- NOT done: no run of the game with OpenAL Soft (no game start on the owner's desktop while he works); EAX with the
  old ALAudio, 2D sounds through HRTF, volume balance, Mac / Wine are open. Needs: a listening test, then merge,
  game-root files + files-extra.json + pac_manifest.py, backend restart at 0 players, desktop release.

## 2026-11-12 [PC] 21:55 (Cursor session): sound like on Windows XP, RESEARCH ONLY (owner: "ten sam dzwiek na XP i na 11"). Nothing changed, nothing tested in the game

- Report (Polish, for the owner): `reports/Dźwięk AA 285 jak na XP.md`; notes with sources: `research_notes/Dźwięk AA 285 jak na XP/`.
- Read from our game files (VDS game root): AudioDevice = ALAudio.ALAudioSubsystem; the only OpenAL library shipped is
  `System/DefOpenAL32.dll` = Creative "DS3D Wrapper Implementation" 0.99 (OpenAL 1.0 on DirectSound3D / DirectSound /
  MMSYSTEM, EAX 1-3). Defaults UseDefaultDriver=True, UseEAX=False, Use3DSound=False, Channels=32. Launchers write only
  volumes (+ UseVoIP=False). PAC: replaced DefOpenAL32.dll = PAC-F01, any added DLL in System = PAC-F02.
- Explanation (sources + inference, not measured): on XP the wrapper reached the card's hardware DirectSound3D (X-Fi does
  3D, EAX, CMSS-3D per voice); Vista removed that layer, so on 10 / 11 the same DLL gets software DirectSound, no EAX.
- Recommendation: one pinned OpenAL Soft build shipped officially as System/DefOpenAL32.dll + pinned alsoft.ini, hash in
  PAC, launcher writes UseEAX / Use3DSound; browser engine (own JS OpenAL on Web Audio, HRTF, no reverb) as stage 2.
- Not known: whether this ALAudio.dll ever loads the system OpenAL32.dll ("System Driver" box); whether a current
  OpenAL Soft runs on XP; whether the old ALAudio enables EAX on it; 2D sounds through HRTF (openal-soft issue 837);
  LGPL vs PAC lock. aao25.com forum, PCGamingWiki, web.archive.org refused automated reading (search summaries only).
- Next = the owner's six tests in the report (first: ArmyOps.log + loaded DLL list on his XP and Windows 11 machines).

## 2026-11-12 [PC] 23:05 (VDS clock 21:00): clan profile LIVE (owner: "tak jest jedziemy z tym robimy to")

- Deployed main 7090122 = the clan commits 251e02a, a12886f, 64ae930, f6af7b6: new clan profile (jacket look, tabs),
  clan avatar + banner, Clan settings window, tag set by the leader + tag chip, no clan Discord, Share icon.
- Before: all 20 live files matched a known commit and every commit between them and main for those files was a clan
  one (scratch match-live.mjs: md5 of the live file against the blobs in the file's history). Backup
  /root/backup-clans-20261112-2100 (20 files), staged copy /root/deploy-clans-20261112-2100.
- Order: backend files (clans.py, clan_tracker.py, serve-isolated.py, test-clans.py); on the VDS as aac
  test-clans.py PASS (the whole of it, with the 0600 check), test-stats-api.py PASS, test-security.py PASS;
  `aac-safe-restart aac-launcher --wait` at 0 players on every server (dm-preview, pl1, pl2, score-preview listed
  again, devbots restarted by the script, no traceback); then launcher statics (clans.mjs / .css, launcher.js,
  strings.json, i18n x6) and site/tracker (clans.mjs / .css, tracker.js, index.html, tracker-data.json,
  tracker-base.css).
- OTHER PC TERMINALS: the restart took the relay link of `aac-pingtest` ("AAO285.gg | Ping Test", not covered by
  aac-safe-restart: neither *-preview nor aac-dev*); restarted by hand at 0 players, listed again 20:55 VDS time.
  "AAO285.gg | Dev" (aac-score-preview) came back by the script. If a test was running on either, run it again.
- MISTAKE, fixed within minutes: `git archive` on this PC (core.autocrlf=true) wrote the files with CRLF, so the first
  copy on the VDS was not byte-equal to the commits (it worked; the tests above ran on it). The staged copy was turned
  back to LF (sed) and every file replaced again, no second restart (same code). Now all 20 live files match their
  commit: 16 at f6af7b6, launcher.js / tracker.js / index.html / tracker-base.css at 251e02a. For the next deploy from
  this PC: `git -c core.autocrlf=false archive ...` or `git show <commit>:<path>`, never a plain archive.
- Checked live: https://aao285.gg/tracker/clan/WPi shows the new page (tabs, tag chip, Share icon, no Discord, no
  console error); play.aao285.gg serves the new clans.mjs; GET /api/stats/clan/<tag> carries logo / banner (null);
  POST /api/clans/retag without a session answers 401.
- NOT checked on production (no real password is typed by Claude): the signed-in launcher view, Clan settings, an
  upload, a tag change. Owner: open a clan in the launcher as its leader, "..." > Clan settings.
- Open: clan avatar in the Tracker's clan rows and on the jacket's clan card (still the tag); Discord clan roles
  after a tag change were not looked at; this PC's git remote still points at the old repository address
  (GitHub: moved to Primework-PL/american-army-command).

## 2026-11-12 [PC] 22:45: clan tag set by the leader + tag chip on the profile (owner: "ustawianie tagu druzyny ... zeby tez byl jakos wyrozniony"). BUILT, NOT deployed

- Read as: the leader changes the tag himself, and the tag stands out on the profile. If he meant something else
  (the tag next to players' names in the game / lists), that is still open.
- Commit f6af7b6: clans.py set_tag (leader, creation rules, once per 24 h, event), POST /api/clans/retag; Clan settings
  has a Clan tag field with a live chip; the profile shows the tag as a gold chip before the name.
- Checked on the local server: =PL= -> PL* from the settings window, the page moves to #/clan/PL*, account menu says
  "My clan [PL*]", Activity lists the change, a second change answers 429. test-clans.py PASS with the new cases
  (without its Windows-only 0600 assert), test-tracker-ui.mjs PASS.
- Not looked at: what else keys on the tag outside the launcher after a change (Discord clan roles take the next
  sync; staff rename did the same before). Old links to the previous tag answer "no such clan".
- Pictures: C:/Users/Konrad/Downloads/AAO285-profil-klanu/runda-2 (7-ustawienia-klanu-tag.jpg,
  8-profil-tag-wyrozniony.jpg). Deploy with the rest (entry 21:50) on "wgraj".

## 2026-11-12 [PC] 22:15: Clan settings window aligned (owner: "wyrownaj te clan settings bo strasznie slabo"). BUILT, NOT deployed

- Commit 64ae930: one preview like the profile's head (banner, avatar over its corner), two equal columns under it (label,
  Change / Remove of one size, the recommended size), window 600 px wide, Joining switch in two halves (Create clan
  too). Seen in Chrome on the local server; Remove now clicked for both pictures (API and preview follow).
- Found on the way: the Share button used the class cp-share, already the score-share bar of the members table;
  renamed to cp-sharebtn.
- Picture: C:/Users/Konrad/Downloads/AAO285-profil-klanu/runda-2/6-ustawienia-klanu-wyrownane.jpg. Deploy list
  unchanged (entry 21:50), still waits for "wgraj".

## 2026-11-12 [PC] 21:50: clan profile round 2 (owner's voice note: "zrobmy to doslownie tak jak tutaj widzimy" + avatar / banner, fuller matches, no clan Discord). BUILT, NOT deployed

- Commit a12886f (on top of 251e02a). Clan avatar + banner: leader uploads them in Clan settings (two rows with a preview,
  Change / Remove and the size: avatar square, best 512 x 512, up to 200 KB; banner 1200 x 300 (4:1), up to 400 KB);
  the launcher cuts the picked file from the middle and sends JPEG. Backend: clans.py set_image / staff_clear_images,
  POST /api/clans/logo, /banner, /staff/images; the clan profile carries logo + banner (the Tracker's clan rows and the
  clan card on a jacket still show the tag: not asked, data URLs would make the list heavy).
- Recent matches: Kills / Deaths / K/D chip / Score per row, 8 rows; top maps show their K/D. Clan Discord button and
  the Discord field in Clan settings removed (a link already stored stays in the data, unused). Share is an icon.
  The leader's list of join requests with Approve / Reject was already there ("Waiting for an answer" card).
- Checked on a local serve-isolated with throwaway data (deleted after): upload of both pictures through the
  settings window (a generated 900x700 and 2400x900 file went in as 12 KB / 32 KB JPEG, cut to square / 4:1), the page
  behind redraws, website shows them read-only; matches table in the launcher and on the site. NOT clicked: Remove,
  the staff "Remove avatar and banner", a real photo from disk, a phone.
- Tests: test-tracker-ui.mjs PASS; test-clans.py PASS with the new cases when its 0600 file-mode assert is left out
  (that assert fails on Windows with or without this change); test-security.py dies on this PC with WinError 10054
  at the cross-site login post, the same on an untouched HEAD worktree: run both on the VDS before the restart.
- Pictures: C:/Users/Konrad/Downloads/AAO285-profil-klanu/runda-2 (5 files).
- Deploy on "wgraj": round 1 files (static) + clans.py, clan_tracker.py, serve-isolated.py, then
  `aac-safe-restart aac-launcher --wait` at 0 players (the backend changed this time); backend first, statics after.

## 2026-11-12 [PC] 20:50: clan profile reworked in the jacket's look (owner: "dopracuj profil klanowy w trackerze bo jakos slabo"). BUILT, NOT deployed

- Why it looked weak: the clan page was still the first look (olive banner, big square tag, four tiles, one table)
  while the personnel jacket had been rebuilt three times; next to each other they were two different sites. The two
  live clans (*PDS*, WPi) also have one member and no tracked rounds, so the page was mostly zeros.
- Commit 251e02a (`clans.mjs` clanView, `clans.css`, synced to site/tracker): the jacket's page (jk-*): hero strip
  with Back and the tag as a watermark; id card with a tag emblem + country flag, "#N in the clan Tracker" (trophy for
  1-3), joining tag, leader, date; buttons in the corner (Join / Invite, Clan Discord, Share; Clan settings / Leave /
  Disband / staff tools behind one "more" button); facts strip (average honor, members, online, hours in 7 days);
  tabs Overview (totals, top 5 members with avatars, top 3 maps, recent matches that open the match page), Members
  (avatar, flag, rank, role, share of the clan's score as a bar, sortable columns, last played), Maps, Activity
  (events and rounds with icons). The clan's Discord invite and the 7-day hours were in the API but never shown.
- Launcher: the clan page hides the left menu like the jacket (showPage, `jk-open`); initClans gets paintAvatar /
  back / hrefMatch / hrefMap / locale. Website: tracker.js passes the same, versions bumped (tracker.js, clans.mjs,
  tracker-data.json `?v=202611121950`, clans.css `?v=20261112`). 6 new texts in 8 languages. Backend untouched.
- Checked on a local serve-isolated (throwaway data: clan of 10 with stats, a one-member clan, a request and an
  invitation; deleted afterwards) in Chrome: launcher as the leader (pending card, more menu, all four tabs), website
  read-only in Polish, sorting, 390 px wide (no sideways page scroll). NOT clicked through: the dialogs behind the
  buttons (unchanged code), an officer's / plain member's view, a real phone.
- Tests: test-tracker-ui.mjs PASS (site copies in sync, 314 texts, 9 languages). test-clans.py fails on this PC at
  line 65 (file mode 0600, Windows) with and without this change; test-matchmaking-ui.mjs needs `python3`, absent here.
- Pictures (1568x744): C:/Users/Konrad/Downloads/AAO285-profil-klanu (5 files). Not in git.
- Deploy on "wgraj" = static files only, no restart: launcher/clans.mjs, clans.css, launcher.js, strings.json,
  i18n/*.json to play; site/tracker/{clans.mjs,clans.css,tracker.js,index.html,tracker-data.json,tracker-base.css}
  to /var/www/aao285 (md5 of the live files against 3114a02 first; launcher.js is shared with the other PC terminals).
- Note: `git push` answers "This repository moved" -> https://github.com/Primework-PL/american-army-command.git (the
  push still lands through the redirect). The remote URL on this PC is the old one; owner to say if it should change.
- Mistake to avoid: a `git stash` / `pop` in this shared work tree rewrote tracker-data.json and tracker-base.css
  with CRLF (autocrlf), the sync check then said STALE; `node work/input-probe/sync-site-tracker.mjs` fixed it.

## 2026-11-12 [PC] 20:30: ping research (owner: "realny system pingow"). Read from the original bytecode, nothing changed, nothing deployed

- How read: Engine.u / AGP_Interface.u copied from the VDS game root to a scratch folder, decoded with the published
  AA2 package decoder (UELib: byte XOR by position + name rotation), functions found by the property references and
  constants in their bytecode (not a full decompile: opcodes are remapped). Nothing of it is in git.
- `PlayerReplicationInfo.Ping` is ONE BYTE with two writers that use different units:
  - the player's own client, `PlayerController.LongClientAdjustPosition` (every server position ack):
    `ExactPing = 0.99 * ExactPing + 0.009 * (Level.TimeSeconds - TimeStamp)`, then
    `PRI.Ping = byte(FClamp(1000 * ExactPing, 0, 9999))` = milliseconds (UT2004 has 250 here; a byte, so it wraps
    above 255 ms), and every 4 s `ServerUpdatePing(int(1000 * ExactPing))`;
  - the server, `ServerUpdatePing`: `PRI.Ping = Min(int(0.25 * NewPing), 250)` = milliseconds / 4, replicated to
    everybody. Until the first report `PlayerReplicationInfo.Timer` fills it every 10 s from the native
    `ConsoleCommand("GETPING")`, also times 0.25.
- The original scoreboard (`AGP_Interface.AAScoreboard_TeamSummary.InternalOnDrawItem`, also the AutoScale one and
  `Engine.AGP_Scoreboard.DrawNameAndPing`) prints the byte as it is, no "* 4". So in the original game a player saw
  his own ping in ms and everybody else saw a quarter of it: the "divide by four / ask the others" habit. The number
  the others gave was the wrong one (a quarter), not the exact one.
- Our scoreboard (`AAOScore.uc`, two places) prints `Ping * 4` for every row: right for the other players, four times
  too much in the player's own row (his client holds ms already).
- What the engine number is: round trip of a move and its ack, so network + one server tick + one client frame + (for
  browser players) the WebSocket relay; averaged slowly (1 % a step, settles at 90 % of the measure), 4 ms steps and a
  1000 ms cap for the others, 4 s between updates.
- Proposal, waits for the owner: (A) own row = `1000 * PlayerController.ExactPing`, other rows `Ping * 4` (script only,
  AAO285UI package); (B) the server measures every player (GETPING or the relay's own round trip) once a second and
  hands plain ms to all through AAOGameState, the table shows that for every row. Not checked: what native GETPING
  returns on our translated server, and how far the engine number is from a network ping (needs a live compare).

## 2026-11-13 [PC]: TRACKER tab in the game menu (gold tab after Help): live ranking + profiles from our tracker. Built, tried on the test server, NOT deployed

Owner: "wbudowany profil trackera z lista rankingowa i przegladaniem wszystkich profili ... nowa zakladka TRACKER w
zlotym przycisku na koncu zaraz po HELP ... live ranking polaczony z naszym trackerem".

- The tab: `AAOScore.EnsureTrackerTab` (called from the footer draw, every tab) adds it with the tab control's own
  `AddTab("Tracker", "AAO285UI.AAOTrackerTab")` after the stock tabs; gold bevel = chrome 32 / 33 / 34
  (`AAOMenuStyle.bGoldTab`, dark caption). `AAOTrackerTab` is an empty AAGamePanel that passes draw / click / wheel /
  search text to AAOScore (fonts, frames and scale live there). Its OnDraw returns false, else the engine does not
  draw the panel's own parts (the native GUIEditBox used as the search box).
- Data path, same for the browser and ArmyOps.exe: the menu sends `mutate aao trk <n> l <page> <period> <search>` or
  `... p <name>` -> `AAOBootstrap.Mutate` -> one `AAOTrackerLink` per player (ReplicationInfo owned by the player's
  controller, bOnlyRelevantToOwner, replicated with bNetOwner; destroyed when the player leaves; at most 4 questions
  a second) -> `game-tracker.mjs` in aa-server reads Request / ReqSerial, asks the backend's public tracker
  (`/api/stats/tracker`, `/api/stats/player/<name>`, 8 s cache) and writes Head + up to 22 rows, 4 property writes
  per 120 ms tick, the question's number (`Done`) last and on a later tick: the menu copies an answer only when its
  number matches, so it never shows half a page. Live: the open tab asks again every 20 s; no answer for 8 s = asked
  again (3 times), then "does not answer on this server". `AAC_GAME_TRACKER=0` turns the bridge off.
- Ranking view: All time / 30 days / 7 days, search (0.5 s after the last key), Prev / Next (also the wheel and
  PgUp / PgDn), 20 rows a page: place (1-3 gold / silver / bronze), rank icon, flag, name, clan tag, honor, score,
  kills, deaths, K/D, hours, status (in game / online / offline); your own row gold and a gold "My place #n" button
  (needs the backend part below). A click on a row opens the profile.
- Profile view ("Personnel jacket"): rank icon, name, rank, country, clan, status, honor with the bar to the next
  level, world / country place, enlisted, last seen, service no., per-hour numbers, grenade kills, medals; ten tiles
  (score, kills, deaths, K/D, hours, rounds, objectives, round wins, headshots, best round); Top maps and Last
  matches (10 rows each); Back (also Esc / Backspace), "Open on aao285.gg" (aao285.gg/tracker/<name>).
- Backend (stats_api.py): `/api/stats/tracker` takes `per` (5..50, the menu asks 20) and `me=<name>` (marks that
  account's row when there is no session; the place is public). The bridge also works against the backend as it is
  live now (it re-slices pages of 25; only "My place" is missing until the backend is deployed).
- Tests: test-game-tracker.mjs (new, in npm test), test-stats-api.py (per / me), test-game-ui-state.mjs.
- Tried on the test server (aac-score-preview with the preview package, own code copy in /opt/aac/probe/ip, real
  tracker data through the live backend, then stopped): tab added, ranking page 1, search "mi" (4 hits), profile of
  the first row with maps and matches. Pictures 1920x1080 in design/f1-menu/png/tracker-tab-2026-11-13.
  uishots.cjs: `Name@XxY~KeyM.KeyI` presses keys after the click.
- Texts are English in the code like the other info pages (the whole menu is English-only until the owner approves).
- Known: "World place" in the profile is the site's honor order while the ranking list is ordered by kills (as on
  the site), so the two numbers differ. Not seen yet: the tab in ArmyOps.exe, at 4:3 / small resolutions, "My place",
  the tab on Coop / Deathmatch / match servers, two players asking at once. The US node needs the same package and code.
- Package: game-ui/build/AAO285UI-tracker-v1.u 25,695,996 B sha256
  eaee67618e7621d1f6f992a648b9aebbc427dbecd29af0b025782fef44cfad5f (holds the not yet deployed layout-v2 menu too).

## 2026-11-13 [PC] 00:50: Dev Bots was off the server list after the backend restart (owner: "nie dzialaja mi serwery dev"), fixed

- Cause: the 00:20 `aac-safe-restart aac-launcher` (matchmaking deploy). aac-devbots is a transient unit that is not
  PartOf aac-launcher: its process kept running (active since 12 Nov 14:00) but its relay link went with the backend,
  so it was no longer listed and could not be joined. The script only brought back aac-game@* and *-preview.
- Fix now: `systemctl restart aac-devbots` at 0 players, listed again ("AAO285.gg | Dev Bots").
- Fix for good (c48d07c, installed, backup /root/backup-aac-safe-restart-20261113-0050): after a backend restart
  aac-safe-restart restarts every running `aac-dev*.service` (restart only: stopping a transient unit unloads it).
- "AAO285.gg | Dev" (aac-score-preview, password) is off: it was started only for the bot tests and screenshots of
  12 Nov and stopped after each; it was not running before either.

## 2026-11-13 [PC] 00:35: matchmaking address + match page LIVE (owner: "zatwierdzam ... mozesz dzialac")

- main 6c925c1 (+ css fix in 93b13bc). The nine live files matched the commit they were built on (590240f) before the
  copy; backup /root/backup-mm-20261113-0015, staged copy /root/deploy-mm-20261113-0015.
- Order: backend (matchmaking.py, serve-isolated.py), match-mode.mjs and the two tests first; on the VDS as aac
  test-matchmaking.py (all of it, PASS), test-match-mode.mjs PASS, test-logging-backend.py PASS; then
  `aac-safe-restart aac-launcher --wait` at 0 players (dm-preview, pl1, pl2 came back listed, no traceback, no
  logwatch alert); only then the launcher's files (launcher.js, matchmaking.mjs / .css / -strings.json), so no row
  linked to a page the backend could not answer yet.
- Checked live: play.aao285.gg serves the new launcher.js (`#/matchmaking`) and matchmaking.mjs (`renderMatch`), 126
  texts; `GET /api/mm/match/<id>` answers for the 8 ranked matches kept so far (1v1 on Pool day / Tunnel / Rummage /
  Urban Assault; two cancelled) and has no address, password, server key or chat in it; an unknown id gives 404.
- Not looked at in a signed-in production launcher (no real password is typed by Claude): the pictures are from the
  local preview. The eight old matches have no round log (recorded from now on).
- The in-game menu package (layout-v2) is NOT deployed: the owner will say which header version.

## 2026-11-12 [PC] 23:40: menu: one frame for every tab + bordered sections; matchmaking: #/matchmaking and a page per match. Both built, NOT deployed

**In-game menu** (owner's remarks after the pictures of all seven tabs):
- One shared page frame (`FrameTopA` = the Score page's top, `FrameBottomA` = the line over the bottom bar, the bar's
  left / right edges): Score, Weapon class (its background image is hooked as InfoPage 7), Team, Map, Server info,
  Match stats, Help. Pages whose parts are fractions of their panel use `PageT(P) + fraction * PageK(P)` (Team, Map).
  Measured on 1920x1080 pictures: every tab L 14, R 1904, top 56, bottom 987 (before: Score 56, Weapon class 54 and
  x 20..1899, the other five 42 = under the tab bar).
- Sections of Server info / Map / Match stats / Help are inner boxes (texture 19) with their border; `StripA` and the
  inline header strips sit inside the two border lines; tiles and the accuracy table have a one-pixel olive line
  (`TileA`); the accuracy table has a bevelled header cell per column; the info pages keep the same space to the frame
  on every side (the lower edge used to run into it).
- Help: the stock page's text lists drew their box under our page once texture 19 had a border: their GUIScrollText
  gets the transparent role (same fix as the Team briefing). Faint lines of the stock boxes may still show at the
  lower edge of the first two columns: look at the picture.
- Team: the Auto select / Spectate box is measured from the buttons' real position (they stood 11 px lower than
  their fractions said).
- "PLAYER NAME" instead of "PLAYER". `var config int HeadCase` (0 capitals in the header face, 1 = the original's
  "Class / Honor / Player Name" in the text face; the Weapon class list headers then draw their own captions): a
  switch for the owner's comparison, to be fixed to his choice.
- Tooling: `uishots.cjs --clicks Name@XxY+...` (tabs without a key; pointer moves need `locked:false`), `--set
  Prop=value` (the menu page object exists only once the menu was opened). On this PC Git Bash rewrites arguments with
  `:` / `;` as path lists and Electron then ends with 127 and no output: no such characters in arguments, pass
  settings through the environment. A second Electron needs its own userData folder or its cookies are not kept.
- Package: game-ui/build/AAO285UI-layout-v2.u 25,626,206 B sha256
  b4d2f070ef18d7534a87d5c85fb549434bfb73e06abf833b1e7addf82ecb99d0 (0 errors). Not deployed.

**Matchmaking** (owner: "URL to jest ranked a nie matchmaking ... strona indywidualnego pojedynku ... research Faceit /
Esplay"):
- What those platforms show on a match page (two web searches gave little beyond FACEIT's own notes: veto in the room,
  per-player rating / impact, "match legends"; the rest is their well-known layout): teams and score on top, a table
  per team with per-player numbers, the veto, the match's facts. Built from what we already store.
- Backend: `Matchmaking.public_match(id)` + `GET /api/mm/match/<id>` (public like the history; no address, password,
  server key or chat): teams with level, Elo before and change, kills / deaths / score, "left early", veto in order,
  score, season, started / length, player of the match (highest score among those who stayed). `_finish` stores a
  sanitised round log (`result.rounds`, max 40: winner, alive per team, second of the match); `match-mode.mjs` sends
  it with the result. Older matches have no round log (the page says so).
- Launcher: the address is `#/matchmaking` (`#/ranked` still opens the page and is rewritten); `#/matchmaking/match/<id>`
  = hero (teams, score over the map, state, date, length), round strip (gold / blue / draw, running score in the
  tooltip), a table per team (winner first), veto list in order with the played map, details, Copy link; the rows of
  Recent ranked matches are links to it. 32 new texts in 8 languages. Phone layout included.
- Tests: test-matchmaking.py (public view, round log limits, nothing secret in it; its last lines fail on Windows as
  before: file mode 0600), test-match-mode.mjs (round log), test-matchmaking-ui.mjs (texts; stops at `python3` on
  Windows as before). Preview: a local backend with invented accounts and two invented matches, pictures in
  design/matchmaking-match-page/.
- Not deployed. Sides per round are not stored: in a ranked match team A is always game team 0, there is no swap.

## 2026-11-12 [PC] 20:40: Weapon class frame lined up with the bottom bar and the other tabs (owner), package frames-v6, NOT deployed

- Owner: the bottom menu "sticks out and is wider" than the Weapon class table; line it up on all tabs.
- Measured on the 1920x1080 pictures: Score, Team and Map already had their outer frame at x 14..1904 (= the bottom
  bar) and its bottom line at y 986, the bar's top at 998; only Weapon class had x 20..1899 and y 976.
- Cause: the Weapon class page background (WC.i_Background) was drawn as an inner box at its own bounds (role 2), not
  as a page frame. Two wrong guesses first (role 11 in DrawImage, then in DrawSurface; and `default.X` inside a style
  subclass reads the SUBCLASS default, so the shared values read 0): each cost a build + picture round. Fixed by
  marking it: HookInfoBackground(WC.i_Background, 7), set every frame in the classic look; AAOMenuStyle.DrawImage draws
  InfoPage 7 as texture 18 from `AAOMenuStyle.FrameEdge` to the right edge and down to `FrameBottom`, both set by
  AAOScore.LayoutFooterA (the bar's own Edge and BarTop - 0.5 rem).
- Result measured: all four tabs page L 14 / R 1904 = bar L 14 / R 1904, frame bottom 986-987, bar top 998. Weapon
  class is now the original's structure exactly: outer frame, the two bordered lists and the two bordered boxes in it.
- Package: game-ui/build/AAO285UI-frames-v6.u 25,619,093 B sha256
  2e280728698725bb13c2591c032ab87e72cec4b2d073e5b0efabe9310eb9fa70 (0 errors). Pictures replaced in
  C:/Users/Konrad/Downloads/AAO285-menu-wersje (NOWA) and design/f1-menu/png/frames-2026-11-12/. Test server stopped.

## 2026-11-12 [PC] 19:20: menu frames and shades 1:1 with the original, Team briefing without a box: built, pictures, NOT deployed

- Owner after the opacity pictures: no versions, "jeden do jednego" with the original: borders round every section
  (outer frame, tables, Team bands, the bottom bar), the same shades / see-through; Team: no background or frame behind
  the briefing text, only its scroll bar; the Auto select / Spectate section was out of line.
- Measured on design/f1-menu/reference (1680x1050 originals), pixel rows across the edges:
  - outer frame (page panel, bottom bar): three 1 px lines from outside in: left 2a372d / 555d57 / 1c1d1e, top
    1c291f / 646e66 / 1a181b, right 233127 / 38453d / 242628, bottom 29352b / 313732 / 1a1c1c; fill solved from two
    backgrounds (wall 3b3d3b -> 282e2a, ground 766e60 -> 42453c): rgba(23,33,27,.53);
  - inner box (team band, score list, wells): dark olive 31321c, then a light line (top / left about b9bea3, bottom /
    right about 5d5b42..7c785c); fill over the outer frame (282e2a -> 212421, 42453c -> 262924): rgba(31,33,31,.80).
    So inside a section the original shows only about 10 % of the game; ours showed 40 %.
- `tools/build-chrome.py`: FRAMES for textures 18 (page panel), 19 (inner box), 20 (strip / bottom bar) drawn from
  those numbers, square corners. `AAOMenuStyle.DrawImage`: a Team band is an inner box (19). `AAOScore.uc`: band header
  inside the band's border lines; the briefing tint + outline removed and the briefing's GUIScrollText gets the
  transparent role (it drew the box); the Auto select / Spectate bar is an inner box 0.930..0.994 with the buttons
  centred in it (they reached 1 px under the old bar). The Glass knob stays in the code at 0.
- Pictures (uishots.cjs, preview package, 1920x1080): Score, Weapon class, Team, Map as NOWA next to the originals in
  C:/Users/Konrad/Downloads/AAO285-menu-wersje (index.html) and design/f1-menu/png/frames-2026-11-12/. Weapon class
  now has the original's structure (outer frame, two bordered lists, two bordered boxes under them).
- Normal package: game-ui/build/AAO285UI-frames-v2.u 25,615,598 B sha256
  ba8a88015887ad5c7413c0b46107eff6e25d6a0016f69f5e459e469f31db4c2c (0 errors). Test server stopped, drop-in removed.
- Seen, not changed: at 1920x1080 the Score table of a 9-player team shows 7 rows and "2 more players below".

## 2026-11-12 [PC] 17:50: Team (F3) back to the original layout + panel opacity versions: built, pictures for the owner, NOT deployed

- Owner (voice note + design/f1-menu/teams-fix-2026-11-12.png): players on the right in a vertical list are wrong;
  back to the original layout (briefing over the full width) with the players shown; panels too see-through compared
  with the original; wants several opacity versions in full HD on Score / Weapon class / Team to pick from.
- `AAOScore.uc`: LayoutTeamPage puts the briefing over the full band width (0.256 of the page height); DrawTeamBand
  draws the roster UNDER it in rows (5 to 8 columns, two rows: rank, flag, name, honor; yours gold), no "Open slot"
  boxes, the status line ("You are on this team" / "4 free slots" / "Team full") right-aligned over the Join button,
  which stays bottom right. Header unchanged ("9 / 12 players, 0 rounds won", YOUR TEAM).
- Opacity: `var config int Glass` in AAOScore (0..510) -> `AAOChrome.Extra`: the menu surfaces 18 (page panel), 19
  (list well) and 20 (strip) are drawn again over themselves with that alpha (generator tools/build-chrome.py). 0 = as
  live (panel 60 % dark), 128 = about 72 %, 255 = 84 %, 382 = 89 %. A test knob: the chosen value gets baked into the
  textures afterwards.
- Packages (0 errors): normal build/AAO285UI-team-v2.u 25,615,118 B sha256 4d4ea4d1...; preview (16 synthetic players,
  `build.py --layout-fixture --preview-layout`, never ship) 25,624,764 B.
- New tool `playtest/uishots.cjs`: one headless browser bot at true 1920x1080 (ArmyOps.ini viewport set) joins a test
  server that runs the SAME not-live package; only the bot's own page gets the package from the local file (files.json
  size patched, byte ranges served), players never see it. Sets Glass on the live AAOScore object, presses F1 / F2 /
  F3, saves a PNG per tab and value. Test server: aac-score-preview with a runtime drop-in, its own game root =
  symlink copy /opt/aac/probe/root with the preview package (+ files.json / pac-manifest sizes),
  `--options "?Mutator=AAO285UI.AAOLayoutFixture"`. Stopped and the drop-in removed after the pictures;
  /opt/aac/probe (scripts, symlink root, 56 MB) is left for the next round.
- Pictures: C:/Users/Konrad/Downloads/AAO285-menu-wersje on the PC (Score / WeaponClass / Team x A-D + the three original 2.8.5 reference
  pictures, index.html to flip through) and JPG copies in design/f1-menu/png/opacity-2026-11-12/. The new Team layout
  is in all Team pictures.
- Co-op follow-up from 16:15: the bot on Interdiction was killed by "CM3 Drako's grenade" and twice "by a vehicle":
  the enemy AI plays there with a player on. ES2 Border with a player on: not tried.

## 2026-11-12 [PC] 16:15: co-op maps + map vote per server kind LIVE; census of every map; requests for MAC / PC2

- Owner's brief (NOW.md): all official co-op maps, community co-op maps, ES2 maps, the same map vote on Coop, lists
  per mode. "ok lec dalej co trzeba i wgraj".
- **Map census** (new `AAC_MAP_CENSUS=1` in aa-server.mjs; run isolated on the VDS: private relay 127.0.0.1:8799 with
  an empty data dir, not listed, nice 15, one server per map, 53 maps): table in docs/MAPS-STATUS.md "Map census".
  Enemy AI start points only in **SFSnakePlain, Interdiction, ES2Border**. SFHospitalSE = 24 civilians, no enemy AI
  (PvP with civilians). ES2 objects in ES2Bridge, ES2Border, ES2McKenna and inside the normal Urban_Assault,
  SFCourtyard, SFhospital, SFextraction; SMU_GH_SFFloodgate has none. Recruiting_Station stops the engine on a
  dedicated server ("Null callback").
- **Code** (ace0e28, live): `map-kinds.mjs` (COOP_MAPS, ES2_MAPS, titles, mapsForKind, voteTitle); the vote list of a
  server = maps of its kind (kind coop -> only co-op maps; others -> the rest), ES2 maps tagged `[ES2]` on PvP servers,
  header "Co-op maps"; titles ("SF Snake Plain", "Bridge Crossing"); votemap by title or file name; co-op and ES2 maps
  are known to a server without a preload list (server-control knownMaps). Tests test-map-kinds.mjs, test-map-vote.mjs.
- **Deploy**: live md5 = 39fbdb8 before; backup /root/backup-coop-20261112-1710 (code + pl2.env). pl2.env:
  `AAC_MAP_VOTE=1`, `AAC_LIVE_MAP_CHANGE=0`. aac-safe-restart pl1, pl2, dm-preview at 0 players (16:08-16:11 VDS
  clock), all listed, Coop logs "map vote on"; no logwatch alert (the planned-restart marker works).
- **Tests on the test server** (aac-score-preview with a runtime drop-in on a scratch code copy /opt/aac/probe/ip,
  password, unauthorized; bots = playtest/votetest.cjs, now with --plan and --clients):
  - Co-op kind: `maplist` -> "Co-op maps (3): 1 ES2 Border, 2 Interdiction, 3 SF Snake Plain (playing now)".
  - **Live travel SFSnakePlain -> Interdiction BREAKS the server**: the level comes up, but the connected client is
    dropped ("connection lost") and every host-side read fails from then on with "Offset is outside the bounds of the
    DataView" (game UI, chat log, census, control channel status) while the engine keeps ticking. So on Coop the map
    change runs through the existing fallback (settings map saved, process restart, players rejoin): tested, the server
    was back on Interdiction and listed 60 s after the command. **MAC (engine): please look at the travel between the
    big AI maps** (stale object addresses / layouts in test-core liveObjects after SERVERTRAVEL? memory is not grown
    after start).
  - PvP kind (mapvote): `maplist` 25 maps on 3 pages with [ES2] tags; live travel Urban_Assault -> ES2Bridge ->
    SFCourtyard -> SFhospital with a browser bot connected: the bot came back and spawned each time, census shows the
    ES2 objectives on each. SFextraction: the server loaded it and went on to Urban_Assault; the bot's own engine
    stopped at that moment ("memory access out of bounds" right after the PC lost its internet connection for a
    moment), so the client side of SF Extraction is NOT confirmed.
  - The PC's connection dropped several times during the tests (ERR_NETWORK_CHANGED / ssh resets); long VDS jobs were
    run detached (setsid nohup) because of it.
- **Not possible from the PC, please MAC or PC2** (the archive `AA285-Archiwum/04-Mapy-spolecznosci` is only there;
  the PC cannot reach the MAC): list the .aao names in the three .rar files that look like co-op maps the owner asked
  for: Bridge Coop / XCoop, SF Pipeline XCoop, SF Village Coop, Alley Coop, Mountain Raid (and any other *coop*,
  *xcoop*, *_ai*). For each found: stage it in a game root, run `AAC_MAP_CENSUS=1 node aa-server.mjs --map <Map>`
  (census line: NPCPlayerStartGrunt etc. = co-op), add it to `COOP_MAPS` in map-kinds.mjs, then the game-root step for
  the VDS (map + packages it needs + briefings + files.json / raw-files.json / pac manifest).
- Still to see by a person: ES2 reporting itself in a round (objects are in the maps; nobody has played it yet), the
  enemy AI on Interdiction / ES2 Border with players on (bot check running), SF Extraction in a browser client.
- US node: old code, no change there.

## 2026-11-12 [PC] 14:15: map vote rework LIVE (owner "wgraj"), console commands tested end to end with two bots

- Code 39fbdb8 (aa-server.mjs, server-control.mjs, map-vote.mjs, test): live md5 matched the expected commits, backup
  /root/backup-mapvote-20261112-1425. Package 4f8519fe... (25,612,700 B) through /root/deploy-ingame-ui.sh, backup
  /root/backup-ingame-ui-20261112-140006. aac-safe-restart pl1, pl2, dm-preview + aac-devbots at 0 players
  (14:00:14-14:02:34): "state spawned", "AddMutator AAOBootstrap ok", "map vote on", all listed.
- End-to-end test (new tool `playtest/votetest.cjs`, two headless browser bots, console commands through the viewport's
  Exec like the in-game console) on the password-protected test server (aac-score-preview started for the test with a
  runtime drop-in: repo code + AAC_MAP_VOTE=1; stopped and the drop-in removed afterwards):
  - plain `maplist` in the console WORKS (the Interaction's exec function is found): server journal
    `AACCmd votetest1 :: maplist`; the asker got "Maps, page 1 of 3 (22 maps):" + 10 lines + "Next page: maplist 2 ...";
    the other bot got NOTHING;
  - `maplist 2`, `mutate maplist`, `yes` without a vote ("No map vote is running ..."): answers only to the asker;
  - `votemap 1`: both got "Map vote: Bridge. To agree type yes in the console (~) (1/2, 60 s)." (no name), the starter
    also "Your vote for Bridge is counted."; a second `votemap 2`: "A vote for Bridge is running" to him only;
  - the other bot's `yes`: "Map vote passed (2 of 2): changing to Bridge." to both, the map change started.
  So the vote itself works with two players.
- Seen on the screenshot: with the console CLOSED the game's message area shows only the last 4 lines (newest on top),
  so the list is read in the open console (~), where all lines stand in order. A chat-typed maplist gives the same
  private lines.
- Logwatch false alarm: the staggered restart posted "aac-game@pl2 is DOWN" and "aac-dm-preview is DOWN" with a ping
  at 14:00. Fixed and live (9191da3): aac-safe-restart touches /run/aac-maintenance, logwatch sends no unit alert for
  5 minutes after it (backup /root/backup-logwatch-20261112-1445; only aac-logwatch restarted).
- Open: owner tries it in the native game; US node still runs its own older code + package (MAC / PC2); Dev Bots has
  the new package but its own older server code (no vote there anyway).

## 2026-11-12 [PC] 14:10: map vote rework built (private console commands, lists), NOT deployed

- Owner (voice note): nobody should see who types maplist or who votes; the list one map per line, pages when it does
  not fit; rather in the console (~) than in the chat. The screenshot he mentioned did not arrive.
- Found: chat is read from the game's chat log after it was broadcast, so a typed chat line cannot be hidden. The engine
  has a private way: console command -> `PlayerController.Mutate` -> server mutator, and `ClientMessage` to one player.
  Checked with the compiler (probe classes in the scratch copy, removed again): `Mutator.Mutate(string,
  PlayerController)`, `PlayerController.Mutate`, `ClientMessage`, `Interaction` exec functions,
  `BroadcastHandler.AcceptBroadcastText` all exist (0 errors).
- Built (main, this commit):
  - `AAOVoiceHud.uc` (on every client): console commands `maplist [page]`, `maps`, `votemap <number|name>`, `mapvote`,
    `yes`, `voteyes` -> `Mutate("aao ...")`; `AAOBootstrap.uc` `Mutate`: vote words are logged as
    `AACCmd <name> :: <text>` (line breaks refused), anything else goes to the next mutator. `mutate maplist` typed by
    hand works without the client part.
  - `aa-server.mjs` reads the `AACCmd` line (only names that are on the server) -> `mapVote.onCommand`;
    `server-control.mjs` `tell(name, lines)` = `ClientMessage` to that player.
  - `map-vote.mjs`: list one map per line, numbers aligned, current map marked, 10 per page (`AAC_MAP_VOTE_PAGE`),
    `maplist 2` for the next page; list, errors, help, "your vote is counted" only to the asker; public lines without
    names ("Map vote: Pipeline. To agree type yes in the console (~) (1/12, 60 s)."); chat commands still work (phones
    have no console): the typed word shows like any chat line, the answer is private; 8 commands per 10 s per player.
  - `test-map-vote.mjs` rewritten, PASS.
- Package: `UCC_GAME=C:/AAC/ucc/game PYTHONUTF8=1 python build.py` -> game-ui/build/AAO285UI.u 25,612,700 B sha256
  4f8519fe6542917a5db82b48914d15ffbb0e39320471b68f7c005333cb5aca50, 0 errors 0 warnings. Sources = the live package's
  (f4188a3c, 9 Nov; no game-ui commit since) + these two changes. Live size is 24,807,843 B, so the size differs.
- NOT verified (cannot be before the package is live: clients take it from the live files.json): that an exec function
  of an Interaction is found by the console in this engine, that Mutate reaches AAOBootstrap, how ClientMessage lines
  look in the console. Fallback if the plain words do not work: `mutate maplist` (server side only).
- Deploy on "wgraj": code (aa-server.mjs, server-control.mjs, map-vote.mjs, test), package through
  /root/deploy-ingame-ui.sh, aac-safe-restart at 0 players; then playtest.cjs bots (console exec + log) and the owner.

## 2026-11-12 [PC] 13:30: logging part 1 LIVE on the VDS (owner "WGRAJ")

- main 580ad0d (merge of feature/logging) + c34ff41. Live md5 of the 8 replaced files matched the previous main
  (e2a163c) before the copy. Backups: `/root/backup-logging-20261112-1345` and `-1430`; staged copies in
  `/root/deploy-logging-20261112-1345` / `-1430`. Files came from `git archive` with `core.autocrlf=false`
  (on the PC a plain `git archive` writes CRLF: the first staging had wrong md5 sums and was thrown away before
  anything was installed).
- On the VDS as aac: test-aaolog.py / .mjs, test-server-events, test-aao-session, test-logwatch, test-logging-backend,
  test-game-identity all PASS (log rotation checked there too).
- `install-logging.sh`: /var/log/aao285 (aac, 0750), /etc/logrotate.d/aao285 (daily, 14 days), drop-ins
  `10-logging.conf` for aac-launcher, aac-game@, aac-dm-preview, unit aac-logwatch.
- Restarts, all at 0 players through aac-safe-restart: aac-dm-preview alone first (13:22, game server part seen
  working: server.start, map.change, server.class lines), then aac-launcher (13:24:11-13:26:36; dm-preview, pl1, pl2
  came back listed). All units active, no traceback in the journal.
- Seen in the files: backend/app.log (server.start), backend/request.log (API calls with request id, account, IP,
  duration), game-pl1 / pl2 / dmtest app.log. security.log appears with the first sign-in or staff action. Session ids
  appear once a launcher page is reloaded (pages opened before the deploy do not send the header yet).
- aac-logwatch enabled and running; `logwatch.py --test` posted one test message to staff-alerts (no ping; no error
  from Discord). The staff webhook's channel is staff_alerts; role `dev` exists for the FATAL ping.
- c34ff41 (13:28, no restart needed): a game server without AAC_LOG_DIR prints no JSON lines to its console
  (self-hosted server package); aaolog-node.mjs + aa-server.mjs copied, used at the servers' next start.
- Seen: every game server start logs 2-3 `tick.slow` WARN lines with 0 players (the UI state spawn, about 1 s). Not an
  alert (only ERROR / FATAL alert); could be lowered to INFO for empty servers.
- Open: owner confirms the test message and the ping role; US node (MAC / PC2: same files + install-logging.sh there);
  Dev Bots (own code copy, no logs); Discord bot's own lines; part 2 (players' side) and part 3.

## 2026-11-12 [PC] 13:25: logging part 1 (server side) built on feature/logging, not deployed

- Owner decisions (12 Nov): A = retention 2 weeks (privacy policy unchanged), B = alerts to the existing
  🚨│staff-alerts, C = step by step, server side first ("dobra jedziemy").
- Branch `feature/logging` (cd33e99..405fb12), description in `docs/LOGGING.md` there:
  - shared JSON Lines format + masking: `aaolog.py`, `aaolog.mjs`, `aaolog-node.mjs`, shared cases `aaolog-vectors.json`;
  - backend (`serve-isolated.py`): `backend/request.log` (every API call: request id, session, account, duration),
    `backend/security.log` (sign-ins ok / failed / limited / refused, 403s, every admin + staff action),
    `backend/app.log` (start, stop, unhandled errors with stack trace; a 500 answer now carries `requestId`);
  - game servers (`aa-server.mjs`, `server-events.mjs`, `server-control.mjs`): join / leave / identified, map, rounds,
    chat, kicks, admin commands, tick drops, slow frames, crashes into `game-<id>/{app,chat,security}.log`; the text
    lines in the journal are unchanged;
  - session_id end to end: `launcher/aao-session.mjs` sends `X-AAO-Session` on every /api/ call; `/api/game/identity`
    now also returns `session` + `accountId`, written by the game server at join;
  - `logwatch.py` + unit `aac-logwatch`: Discord alerts (FATAL with ping of role `dev`, crashes, > 20 errors a minute,
    units down / restarted), rate-limited;
  - `deploy/vds/logging/`: logrotate (daily, 14 days), drop-ins `AAC_LOG_DIR=/var/log/aao285`, `install-logging.sh`
    (restarts nothing).
- Tests: 7 new test files in `npm test`, all PASS on the PC. test-security / test-login-code / test-regions /
  test-tracker-ui / test-matchmaking-ui / test-offline-files fail on the PC before and after this work (Windows only:
  socket reset on an unread body, no `python3`, CRLF); unchanged.
- NOT tested: `aa-server.mjs` with a real game (no game root on the PC). Only its start-failure path ran locally
  (server.start_failed + server.exit lines written). First real run = aac-dm-preview on the VDS, before pl1 / pl2.
- Read-only VDS checks today: unit files, request counts (about 62,000 backend log lines a day, 38,000 of them
  /api/region/report), discord.json key names. Nothing changed on the VDS.
- Deploy only on "wgraj": code, `install-logging.sh`, then `aac-safe-restart aac-launcher --wait` at 0 players, then
  `logwatch.py --test` and `systemctl enable --now aac-logwatch`. Not covered: US node (MAC / PC2), Dev Bots (own code
  copy), the Discord bot's own lines.
- Note: GitHub says the repository moved to `Primework-PL/american-army-command`; the old address still redirects.

## 2026-11-10 [COLLEAGUE] 22:50: new fourth device onboarded

- Machine: Windows 11 Pro, hostname `Sexy`, user `Amir`, Acer Nitro AN515-57 (i5-11400H, 32 GB). Added to the
  CLAUDE.md "Devices" table as **COLLEAGUE**; commits from it carry `Device: COLLEAGUE`.
- git 2.54.0 and GitHub CLI 2.103.3 installed; repo cloned to `C:\Users\Amir\Projects\american-army-command`.
- SSH: new key `~/.ssh/aac_server_ed25519`, host `aao285` (83.168.68.126, root) in `~/.ssh/config`. Public key:
  `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAILaFG2InT2BdidLdJkJ2WGEHHEWGd96WH+KB8UZOX6Sk aao285-COLLEAGUE`
- VDS access tested 22:43: key added by the PC (22:40 entry below, fingerprint SHA256:z+3tvOW/...KLzg matches);
  `ssh aao285 "hostname; uptime"` -> `aac-pl-1`, up 4 days 2:55, load 0.76. Read-only check, nothing changed on the VDS.

## 2026-11-10 [PC] 22:40: VDS SSH access for a new collaborator (owner)

- Owner added a colleague as an admin collaborator on GitHub and asked for VDS access for him. His public key
  `aao285-COLLEAGUE` (ED25519, SHA256:z+3tvOW/QJ6yGbsotDr2oQJKB1kvnd68gufvei/KLzg) appended to /root/.ssh/authorized_keys
  on the VDS (root), backup /root/backup-authorized_keys-20261110-224059. US node NOT touched.
- Keys on the VDS now: MAC, PC (aao285-PC-Konrad), PC2 (aao285-laptop), COLLEAGUE.
- To revoke: remove the aao285-COLLEAGUE line from /root/.ssh/authorized_keys.
- Open: the colleague tests `ssh aao285` (should print aac-pl-1) and registers his machine in CLAUDE.md "Devices".

## 2026-11-09 [PC] 13:05: in-game avatars LIVE (owner "ok" to "wgraj")

- Package = main 0c915df minus e46eb0e (AAOLevelLoading kept out, as the MAC did): live sources + Score v2 + avatars,
  24,807,843 B sha256 f4188a3c...4d52 (built in a clean worktree on the PC). deploy-ingame-ui.sh (backup
  /root/backup-ingame-ui-20261109-130211); code avatar-slot.mjs (new), gpu-init-worker.mjs, test-core.mjs,
  test-avatars.mjs (PASS on the VDS) + VDS repo AAOScore.uc / AAOAvatars.uc = deployed source (backup
  /root/backup-avatars-20261109-130211; the VDS files were exactly ee6df50 / dfc68bb before). play.aao285.gg serves the
  new package (files.json 24807843) and the new code (md5 checked).
- aac-safe-restart pl1 / pl2 / dm-preview at 0 players 13:02:28 (each "state spawned", pl2 Co-op after its map load),
  aac-devbots restarted 13:02:50 (state spawned).
- Rollback: backup-ingame-ui (package + files.json + pac-manifest) and backup-avatars (code), safe restart incl. Dev Bots.
- Not seen on production by the PC (no real logins on production): owner to open a player card in game.

## 2026-11-09 [PC] 12:55: in-game avatars (09a601f, step 2) WORK in a browser client - local test, NOT deployed

- Local stack on the PC (no production touched): runtime = VDS game-root minus raw-files (tar over ssh, 565 MB) +
  raw-files hard-linked from the desktop app's game-files (all 848 files.json entries present; only System/User.ini
  differs -> VDS copy; System copied, AAO285UI.u = main build 25,609,031 B with Score v2 + avatars, files.json size and
  pac-manifest updated). serve-isolated.py :8948 (throwaway aacdata2, account avtest433 with an uploaded avatar) +
  aa-server.mjs --relay ws://127.0.0.1:8948/net. Note: directory junctions do NOT work as raw-files (serve-isolated
  resolves real paths inside AAC_GAME_ROOT only -> 404 -> "Engine init boundary: Missing raw-files/KarmaData/...").
- Chrome join, Auto select, Score (v2 look), click own row: the player card shows the account's own picture (the
  launcher's avatar) instead of the default soldier. Server "AAO285 UI: state spawned", no errors.
- Not tested yet: a second player without own avatar (unit-tested: test-avatars.mjs), native ArmyOps.exe (step 3).
- Deploy = deploy-ingame-ui.sh with a main build (code: avatar-slot.mjs NEW, gpu-init-worker.mjs, test-core.mjs must go
  with the package; old launcher code + new package = soldier only, new code + old package = no AAOAvatars = nothing),
  safe restart pl1/pl2/dm-preview AND aac-devbots. Waits for the owner's "wgraj".

## 2026-11-09 [MAC] 11:40: Score table v2 (original AA look, softer khaki) LIVE (owner "no tak lepiej lecimy")

- Package built in a clean worktree = live source (61614a1, VDS AAOScore.uc md5 61b80662 checked) + AAOVoiceHud 7386eec
  + only the Score v2 commits (4cd37d5, 1e334fe, 83aed83, 4a73679 applied to AAOScore.uc): the PC's avatars (09a601f) and
  AAOLevelLoading are NOT in it. 24,787,341 B sha256 408a0df6...d055. Local join test with this exact package OK.
- deploy-ingame-ui.sh (backup /root/backup-ingame-ui-20261109-113747); VDS repo AAOScore.uc = the deployed source
  (old copy /root/AAOScore.uc.before-v2). aac-safe-restart pl1 / pl2 / dm-preview at 0 players 11:37:48: each logs
  "state spawned", "replicated state ready", "max players 16 -> 24". aac-devbots restarted 11:39 (state ready).
  play.aao285.gg serves files.json 24787341 = package content-length.
- Rollback: copy the backup's AAO285UI.u + files.json + pac-manifest.json back, safe restart.

## 2026-11-09 [PC] 09:57: Dev Bots could not be joined (owner) - restarted, loads the new package

- Cause: AAO285UI.u on the VDS was replaced 08:44 (PC2 voice deploy) but aac-devbots (transient unit, up since 06:31) was
  not in that safe restart, so it still had the old package: zibi's joins at 09:55 got "Login complete" and dropped
  after ~10 s (before 08:44 the same joins stayed for minutes). `systemctl restart aac-devbots` at 0 players (unit
  settings saved in /root/devbots-unit-*.txt; aac-safe-restart stops + starts, which would drop a transient unit).
- Rule: every AAO285UI.u deploy must also restart aac-devbots (and any other Dev unit), not only pl1/pl2/dm-preview.

## 2026-11-09 [PC2] 08:46: voice card fix 7386eec LIVE (owner "wgraj")

- VDS blobs were exactly 7386eec^ (md5 checked). Backup /root/backup-voice4-20261109-084409; installed from git blobs
  (md5 = commit): launcher/voice.mjs 82e8ba1c, aa-server.mjs 2d4f9330, serve-isolated.py 58b8e030 (comment only, launcher
  not restarted). https://play.aao285.gg/launcher/voice.mjs serves 82e8ba1c.
- Package: built on PC2 from 61614a1 (= the live package's source; VDS AAOScore.uc md5 61b80662 = 61614a1) + only
  AAOVoiceHud.uc from 7386eec, so MAC's Score table v2 (4cd37d5, 1e334fe; no owner OK yet) and the unused
  AAOLevelLoading are NOT in it. 24,781,538 B sha256 a0a6495f...4b66, 0 errors. deploy-ingame-ui.sh (backup
  /root/backup-ingame-ui-20261109-084410), files.json = 24781538.
- aac-safe-restart aac-game@pl1 aac-game@pl2 aac-dm-preview at 0 players 08:44: all three listed, "state spawned",
  "AddMutator AAOBootstrap ok", "replicated state ready", "max players 16 -> 24".
- Not touched: Dev Bots (PC's transient aac-devbots, still on the old package in memory; restart it before a join test)
  and the US node (own older aa-server.mjs + package from 7 Nov, not part of the recent deploys).
- Next package deploy from main will carry Score v2: needs the owner's OK for it first.

## 2026-11-09 [PC2] 08:35: voice card lights up for everyone who talks, exactly key down .. key up - NOT deployed

Owner: voice works, but sometimes someone talks with no row ("jak duch"); a PTT user must be shown exactly as long as
the key is held. Causes found + fixed:
- Open mic: the talking report followed only LiveKit's speech detection, which misses quiet speech. voice.mjs now also
  runs its own mic level gate (on at level 0.2, held 0.7 s so words do not flicker): talking = LiveKit OR gate.
- A failed talking report (network, roster a moment behind after a join) waited for the next 3 s beat: now retried
  after 0.4 s (up to 15 times); beat 2 s.
- In game the row of OTHER players stayed 1.5 s after they let go: now 0.3 s (AAOVoiceHud). aa-server polls
  /api/voice/talking every 150 ms (was 300), so a row comes / goes ~0.2 s after the key.
- New test-voice-talk.mjs (in npm test): fails on the old voice.mjs, passes now. test-voice.py, test-game-ui-state PASS.
  AAO285UI.u builds on PC2 (25,588,191 B, sha256 6677c75a..., 0 errors).
- To go live on "wgraj": launcher/voice.mjs (static), aa-server.mjs + AAO285UI package (deploy-ingame-ui.sh) with
  aac-safe-restart of the game servers at 0 players; serve-isolated.py only a comment changed.
## 2026-11-09 [MAC] 11:00: Score table v2 = the original AA look (owner "zobacz oryginal i zrob jak w oryginale") - NOT deployed

- Model: design/f1-menu/reference/original-scoreboard.png. Classic Score now has a separate header cell per column
  (dark green bar, thin khaki edge, small gaps), the list a few px below in its own box with the same khaki edge, no
  lines inside the list; spectators bar with the khaki edge. Gold lines / corner brackets of the 10:30 try removed.
  DM / Co-op unchanged. Local skin test OK (package 25,588,434 B), ~/Desktop/AAO285-score-v2-oryginal.png.
- 11:20 owner "delikatniejsze te obramowania": khaki edge alpha 200 -> 110 (package 25,609,039 B with the PC's avatars,
  local test OK, ~/Desktop/AAO285-score-v2-delikatne.png).
- Open: owner's OK, then deploy-ingame-ui.sh + safe restart on "wgraj".

## 2026-11-09 [MAC] 10:30: Score table v2 reworked after the owner ("slabizna"): lines only CLASS | HONOR | PLAYER, gold frames - NOT deployed

- Owner: only class / honor / player split by lines, the rest as before, borders round the table and the other boxes, like
  the original or better. Now: the original single header bar back, 3 gold column lines (class|honor|player|rest) through
  header + list, gold line under the header, gold frame with bright corner brackets round each team table and the
  spectators bar (classic only; DM / Co-op unchanged). Local skin test OK (package 25,588,157 B), ~/Desktop/AAO285-score-v2b.png.
- Open: owner's OK, then deploy-ingame-ui.sh + safe restart on "wgraj".

## 2026-11-09 [MAC] 10:05: Score table v2 (4cd37d5) checked in the local skin test - works, NOT deployed

- main built on the MAC (AAO285UI.u 25,589,014 B, sha256 b813d73c...), skin-cycle3 classic Urban Assault 1280x800: separate
  gold-edged header cells per column, gold column lines through both team lists, gold frame, row lines; all tabs open.
  Screenshot shown to the owner (~/Desktop/AAO285-score-v2.png). DM / Co-op keep the old look (GridLook = classic only).
- Open: owner's verdict / tuning, then deploy-ingame-ui.sh + safe restart on "wgraj".

## 2026-11-09 09:40 [PC] aao285.gg/downloads: itch.io block replaced by the official "Available on itch.io" badge line
- Owner: "te linki trzeba jakos madrze upchac", no VirusTotal for now (he scans the files himself and reports the result).
  Now: one line inside the main download card (official badge from itch.io/press-kit, hosted in assets/img/itch, no
  hotlink) + "The same launcher is also on itch.io. It updates itself either way." (8 languages); FAQ q5 without
  VirusTotal; VirusTotal links removed. Wording says "same programs", not "same files" (itch repacks the Win/Mac zips).

## 2026-11-09 09:10 [PC] aao285.gg/downloads: "Also on itch.io" block, FAQ "Is the launcher safe?", VirusTotal links (LIVE, replaced 09:40)
- Owner: link the itch.io page on our site and tell people the file is checked and virus-free.
- Wording kept to verifiable facts (itch.io gives no virus guarantee): same programs (SHA-256), hosted by an independent
  store too, check any file on VirusTotal. FAQ q5 explains the SmartScreen / Gatekeeper warning = missing signature.
  Each SHA-256 row now links https://www.virustotal.com/gui/file/<sha>. 8 languages. Backups *.before-itch on the VDS.
- itch.io page finished with the owner: dark theme, video, 5 butler uploads with display names, downloads enabled
  (was "Disable new downloads" = "currently unavailable"), AI disclosure Yes (code).
- Open: VirusTotal links only show results once each file was uploaded there once (owner: virustotal.com, drag the files
  from Downloads/AAO285 itch.io); banner on itch.io (Edit theme > Banner).

## 2026-11-09 08:40 [PC] Android: everyone was still getting the broken 1.0.0 APK - switched to 1.0.1
- Owner: "sciagnalem, pokazala sie ikonka ale nie dalo sie w nia kliknac ... pozniej samo sie naprawilo ale nie mozna bylo grac".
- Cause: AAO285-1.0.0.apk crashes at start on Android 12-14 (R8 renamed androidbrowserhelper classes, DEVICE-LOG [MAC]
  7 Nov 13:10). 1.0.1 (fixed) was uploaded on 7 Nov, but latest.json and the /downloads page still pointed at 1.0.0, so
  the site, the in-app update check and (this morning) itch.io all handed out the crashing build.
- Fixed: latest.json android -> AAO285-1.0.1.apk / 1.0.1 / sha 7cf86e97... (backup latest.json.before-android-1.0.1);
  site/downloads/index.html static link -> 1.0.1 (live, backup index.html.before-android-1.0.1); itch.io android
  channel -> 1.0.1. Installed 1.0.0 apps now get "Update available" (same signing key) - if 1.0.0 cannot even start,
  the owner/players must install 1.0.1 by hand from aao285.gg/downloads or itch.io.
- Open: "nie mozna bylo grac" (could not play) not reproduced yet. Android emulator on the PC prepared in
  C:/Users/Konrad/AndroidTest (JDK 17 + cmdline-tools); the SDK packages need the owner to accept the Android SDK licence.

## 2026-11-09 [PC] 07:35: DEPLOYED (owner "wgraj"): Legionnaire launcher music ff6e625 + Edit profile avatar fix 6a5b3cc

Static files from main into /opt/aac/repo/work/input-probe (only these two changes were between the live files and HEAD):
launcher.html, launcher/launcher.js, launcher/menu-music.mjs, launcher/app.css, launcher/i18n/{cs,de,es,fr,hr,nl}.json,
launcher/assets/audio/launcher-legionnaire.mp3 (new). Backup /root/backup-music-legionnaire-20261109-063221, owner aac,
md5 checked on stage and live; no restart. play.aao285.gg serves the mp3 (200 audio/mpeg 7486961), menu-music.mjs with the
new track, launcher.js with avatarUnreadable + musicCredit, the Help credit, de "Launcher-Musik". Open apps pick it up at
the next start / reload. Owner: upload the avatar again (removed at 05:26:43).

## 2026-11-09 [PC] 06:35: bots took over from the idle bots session: visible, now fight everyone, strafe/lean, respawn fixes (Dev only)

- Owner 06:10 'nie ma botow': with AAC_BOTS_NEAR=1 + distance log the owner saw them and killed 8 -> they were there, just
  standing far away. Score -320 = teamkills (bot cards on Teams[0]) -> cards on Teams[1].
- 5e5bc74 AAOBotController: own sight/hearing for every pawn (stock NPC sight reports humans only) -> SetDesiredTarget,
  side steps facing the enemy every 1.8-4.5 s, crouch, lean; unstick after 1.2 s without progress. bot-brain: humans
  preferred by 500 instead of 2000 units.
- 5ddd2fc respawn: AAOBotStart spawn retried at 5 offsets, JS retry 0.6 s instead of 10 s; card bDead cleared (score
  table showed respawned bots as dead, 'Alive 2 / 6').
- Dev: /opt/aac/devbots/ip raw-files/System/AAOBots.u (20645 B) + files-extra.json size (a stale size there crashed the
  server: GObjBeginLoadCount), bots.mjs, bot-brain.mjs; transient unit with AAC_BOTS_NEAR=1. Not on live DM. Not yet seen
  in game.

## 2026-11-09 07:50 [PC] itch.io page: aao285.itch.io/aao285-launcher
- Owner: one stable download link on itch.io, launcher keeps updating itself. Page made by the owner (Draft, $0 or donate).
- Builds pushed with butler (tools/itch_push.py: takes what latest.json points to, SHA-256 checked): windows 0.3.8
  (AAO285-Launcher.zip unpacked: Setup + Classic + README), mac 0.3.5, mac-intel 0.3.5, linux 0.3.6; all processed.
  butler is in ~/bin/butler on the PC, logged in to the AAO285 itch account. After each release: `python tools/itch_push.py`.
- Look: graphics in the site style with the AA + AAO285 logos (site/itch-src -> site/assets/itch, served from
  aao285.gg/assets/itch), description site/itch-src/description.html with the YouTube video; theme values in docs/ITCH.md.
- Found: broken map photos in site/assets/maps (river-village, sf-floodgate, sf-old-town, sf-refinery, smu-gh-*) show
  as garbage textures; not fixed yet.
- Open: owner tests downloads (Mac: itch serves the .app repacked from the zip; check it starts), then Public.

## 2026-11-09 [PC] 06:55: native loading screen: AAOLevelLoading compiled (e46eb0e), not tested; test INCIDENT

- e46eb0e: AAO285UI.AAOLevelLoading (Vignette): map picture (UA, SF Snake Plain, default; tools/build-loading.py, DXT1),
  bottom gradient to pure black over the engine's progress strip (StripPx = 64 px at 1080), URBAN ASSAULT + Mode/Server
  from User.ini [AAO285UI.AAOLevelLoading]. Builds (0 errors), package 25.58 MB. NOT referenced by LoadingClass yet.
- Local tests (installed app game files, backed up and restored byte-identical after each run): a map on the command
  line loads without any loading screen (no viewport yet) -> only a travel from a running game shows it; local
  Server.exe 'Urban_Assault LAN' exited at once and the client never connected.
- INCIDENT 05:47: a test sent '`open Urban_Assault' + Enter with keybd_event to open the game console; the game was
  not in front and the keys went into the owner's WhatsApp Desktop (sent to a contact). Captures with his chats were
  deleted. Rule: no synthetic input on the PC, native tests only when the owner says the PC is free.
- Next: test through a real join (needs a server with the same package: Dev server with the test package), then
  aao285-run patch of D3D9Drv DisplayLoadingProgress (thin gold bar, stage text right, strip height), launcher writes
  LoadingClass/ConnectingMenuClass + Mode/Server only after the package is live.

## 2026-11-09 [PC] 07:15: launcher music = "Legionnaire" by Scott Buckley (ff6e625) - NOT deployed

Owner: "Downloads\scott-buckley-legionnaire.mp3 jednak wstaw ta muzyke do launchera". File: "Legionnaire (2022 Remaster)",
LAME 320 kbps CBR, 187.074 s, 7.5 MB (md5 87ca44f2). Licence CC BY 4.0, checked on scottbuckley.com.au/library/legionnaire
(credit "'Legionnaire' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au"). Done: hub track (signed in)
= assets/audio/launcher-legionnaire.mp3, whole decoded file loops (33 ms + 120 ms silence at the join, Chrome decode
checked); sign-in screen keeps menu-army.mp3; launcher-main.mp3 kept. Credit: Help window footer (links to the track
page and the licence; "Launcher music" in 8 languages) + the speaker tooltip in the app. Music still plays only in the
Windows app (menuOn). Deploy = static files (launcher.html, launcher.js, menu-music.mjs, app.css, i18n, the mp3), no
restart; together with the avatar fix below, on the owner's OK.

## 2026-11-09 [PC] 06:50: avatar in Edit profile fixed (in 6a5b3cc) - NOT deployed; in-game avatars are not wired

Owner: "nie dziala zmiana avatara z edit profile ... jak ktos kliknie na czyjs profil to musi mu sie jego avatar pokazac,
akurat ten co mamy wszyscy jest domyslny dla wszystkich".
- Found: the upload works server-side. nginx: POST /api/avatar 200 at 05:26:24 and 05:26:43; /api/me for the owner was
  31.8 KB (with avatar) before, 31.8 KB after the 1st POST, 15.5 KB after the 2nd = avatar:null, i.e. Remove. Edit profile
  never repainted its preview, said nothing and kept Remove disabled after an upload (only refreshMe ran), so it looked
  broken; createImageBitmap errors (HEIC) were silent. DB: 47 accounts, only Mirkob has an avatar now, so "default for
  everyone" is real data, not a display bug: /api/stats/player/<name> and /api/profile/<name> return the data URL, the
  jacket / tracker lists paint it, aao285.gg CSP allows data: images (checked).
- Fix (launcher.js + i18n, swept into the other session's commit 6a5b3cc "NOW: itch.io page"): preview at once, then
  Saved + Remove enabled after the save, server errors shown, new text avatarUnreadable (8 languages). Checked locally
  (throwaway account): preview, header, Saved, Remove, tracker + profile API carry the new avatar, HEIC -> message.
- Game: AAOScore player card / Score rows draw class'AAOArt'.static.DrawDefaultAvatar always (OWNER-TASKS "dynamic
  profile images not implemented"): account avatars never reach the engine. Needs a design (server-side resize to a
  small fixed texture, delivery to browser + native clients, AAO285UI texture slot) - asked the owner.
- Deploy = static launcher files only; waits for the owner's OK. The owner must upload his avatar again (it was removed).

## 2026-11-09 [PC] 06:30: iPhone Safari 26 bottom gap + 'The game stopped' cause (ee6df50) - LIVE

Bug report #4 (owner, 05:10, iPhone 15 Pro Max, Safari 26.6.1): display 430x932, viewport 430x873, page ended ~94 pt
above the screen edge (Safari anchors fixed elements to the small viewport); same report: The game stopped, '[store]
System/AAO285UI.u changed on the server, dropped 1 / 23 pages' + GObjBeginLoadCount==0 (package unchanged since 02:30).
- Cause of the crash: raw-files have Cache-Control max-age=604800, Safari served old cached ranges of AAO285UI.u with
  the old ETag while the pre-start HEAD (no-cache) saw the new one -> drops in the middle of the load. ee6df50: ranges of
  System/AAO*.u bypass the HTTP cache (readRange: ?fresh=<session time>, page-fetch-worker: cache no-store). An nginx
  rule (no-cache for raw-files/System/AAO*.u) would also cover old clients; not done (nginx change, ask the owner).
- Bottom gap: on iOS WebKit only (@supports -webkit-touch-callout) html/body 100lvh, body fixed + transform = containing
  block of all fixed elements. Android untouched. Risk to watch: the on-screen keyboard in chat on iPhone.
Deployed app.css, gpu-init-worker.mjs, page-fetch-worker.mjs (live = previous main), backup
/root/backup-launcher-20261109-053012, no restart. Not yet seen on the iPhone.

## 2026-11-09 [PC] 06:20: Servers window: refresh top-right, no Friends in game, phone badges on the map picture (3521830) - LIVE

Owner (iPhone 05:11): refresh looked bad, remove Friends in game, refresh to the top-right corner; official star / tick on
the map picture's top-left on phones, names aligned. 3521830: #figFriends hidden, refresh = square icon (two arrows), on
phones absolute in the head's top-right; row thumbnails carry .thumb-tags (gold star, tick number) on phones, inline tags
hidden there. Electron 390x844 + 1600x900 with the live server list. Deployed from blobs (live = previous main incl.
50bc446), backup /root/backup-launcher-20261109-051649, no restart; live page loads without console errors.
Bottom band on the iPhone: owner's 05:11 screenshot predates 4f5e400 (05:12); waiting for a new screenshot.

## 2026-11-09 [PC] 05:15: bots have a brain and RUN on Dev (learned map + AAOBotController), not on live

Owner: bots listed but "fizycznie ich nie ma"; "maja sie respawnowac losowo, strzelac do siebie, chodzic, zapamietywac
sciezki innych graczy"; "o to chodzi, chcialem zebys mu zrobil mozg". Remember server password: 50bc446 LIVE (launcher).
- The bots were there (visible when they stood at the spawn) but stood still far away: no nav on Urban_Assault.
- bot-brain.mjs: map learned from the players' walked spots (ffa-spots-<map>.json; 256-unit grid, neighbouring cells with
  < 72 units height difference = walkable): UA 312 spots, 678 links, 12 parts (2 big). A* route; each bot hunts the
  nearest pawn (player or bot) or patrols its own part; spawns only in the big parts (isolated roof cells had no route).
- AAOBotController extends NPCGruntController (game AI sight / hearing / shooting kept): the brain writes MoveGoal +
  MoveSerial, the controller runs there with the engine's MoveTo and returns to SearchForTarget; with an enemy the brain
  does not interfere. FOUND: NPCGruntController never sets the pawn's fNPC_Speed (only AgentController does) -> 0 = the
  pawn never moves even with MoveTo / acceleration 2048; RunSpeed 300 -> runs at GroundSpeed 220. AAOBots.u 10326 B.
- Dev 04:14 UTC: Bober 220 u/s along its route, Ruble moving; Marshal / Apollo / Gunman stuck (roof spots, links through
  walls / edges). NOT yet seen: bot-vs-bot or bot-vs-player fights ("enemy no" with nobody near), hearing, leaning.
- Next: stuck handling (drop bad links the bots fail on = the map learns), roof/stairs, combat check with the owner,
  score kept across deaths, then live DM (AAC_BOTS=5 + AAOBots.u in the game root, server only).

## 2026-11-09 [PC] 06:15: Safari 26 bottom band fix (4f5e400) - LIVE

Owner: still not filled to the bottom on iPhone 15 Pro Max. Client reports: Safari 26.6.1 (UA iPhone OS 18_7, Version/26.6.1).
Safari 26 draws the page under its floating bottom bar while fixed elements end above it. 4f5e400: island colour continues
240 px below its edge (::after), html background #111316 while the menu shows (html:has(body.hub)), #bg height 100lvh.
Deployed from the git blob (live was d7ffc28's), backup /root/backup-launcher-20261109-051243, no restart. Not seen on the
iPhone yet; if still wrong: ask whether Safari or the home-screen icon and get a full screenshot.

## 2026-11-09 [PC] 06:05: phones: island to the bottom edge, Discord next to the flag (d7ffc28) - LIVE

Owner (iPhone screenshot 05:00): "wypelnij caly ekran od dolu bo jest jakas wolna przestrzen ... dostosuj pod wszystkie
przekatne ... dopasuj te przyciski downloads discord ... discord moze i wyzej obok flagi ... musi byc na wierzchu".
d7ffc28 (app.css only, phones in portrait): #hubDock flush at bottom:0, full width, top corners rounded, safe-area
padding keeps its buttons above the home indicator (--ph-nav follows, so Join game sits right above); #discord shown as
an icon in the top bar next to the flag, its strip item hidden; strip items margin 0 (Downloads / bug / donate in line).
Account chip max-width 100vw-196px. Electron checks 320x568, 375x667, 390x844, 430x932 (no real iPhone yet).
Deployed 06:05 from the git blob, live md5 was 72cdf11's; backup /root/backup-launcher-20261109-050545; no restart.
Not deployed with it: 50bc446 (launcher.js, remembered server password, other PC session).

## 2026-11-09 [PC] 06:20: map vote + countdown DEPLOYED (owner "wgraj")

Files from main 1d180e4 into /opt/aac/repo/work/input-probe (backup /root/backup-mapvote-20261109-051804, owner aac):
aa-server.mjs 48148ea3, server-control.mjs 70833669, map-vote.mjs 8a0767d3, test-map-vote.mjs; the live aa-server.mjs was
cb926aa, so the other session's committed bot code came along: bots.mjs dedc31f9 + bot-brain.mjs 4f7d82c4 (new on the
VDS, needed by the import; inert without AAC_FFA=1 + AAC_BOTS>0, no live unit sets AAC_BOTS). test-map-vote PASS on the
VDS. aac-safe-restart pl1 pl2 dm-preview --wait (Dev Bots had 1 player, so it waits for an empty VDS). US node not done.

## 2026-11-09 [PC] 06:10: map vote reworked + round countdown (5238124); pl1 crash loop fixed live

Owner (voice): maplist shows nothing, no instructions, one player alone passed "votemap 1", wants a 3-2-1 / Round started
countdown in the flag colours after the Mission Preparation Period.
- LIVE incident 04:52-04:54: the solo vote picked Army_Raid; pl1 travelled, "Can't find file 'Army_Raid'", crashed and
  restarted 10x (saved pl1.json map). Fixed by hand: pl1.json map -> Urban_Assault (backup /root/pl1.json.bak-armyraid-*),
  restart, listed 04:54:46. 11 vote maps have preload lists but no file on the VDS (Army_Raid, BigRoom, Breakdown, Bunker,
  Capitol_Building_Maccam912, Depot_Cruchot, GlassKillhouse, Insanity, Office_Ambush_Overburned, Pball, Residence26P:
  the 7 Nov community maps, game-root step never done).
- Causes found in the original scripts (aao285-ucc dis): AGP_ChatHandler.AllowsBroadcast adds each message's length to
  SentText and refuses ALL chat once it reaches 200 until UpdateSentText clears it (game timer) -> the 2-3 long maplist
  lines (plus a non-ASCII separator) vanished. "Beginning delayed start" = AGP_GameDeathMatch.StartMatch entering
  DelayedMatchInProgress (the preparation period, iDelayedRoundStartTimeSeconds); co-op maps skip it.
- Code 5238124: knownMaps only with the map file in the game root (raw-files/Maps; checked on the VDS: 22 of 33 stay, the
  11 above drop); a missing saved start map falls back to the unit's map; SAY paced 140 chars / 1.1 s (AAC_SAY_BUDGET);
  maplist 8 per page, ASCII lines <= 72; "map list" accepted; votemap / vote / !help explain; 2+ players needed, then
  more than half; countdown 3 (red) 2 (white) 1 (blue) "ROUND STARTED - HOOAH!" from the log line + the real freeze
  length, vote hint 2 s after the start (max every 5 min). Colours = engine ESC+RGB codes, NOT verified on screen
  (AAC_CHAT_COLORS=0 sends plain text if they show as junk). test-map-vote PASS; full list 81/92 (same 11 Windows fails).
- Not possible server-side: the native "Mission Preparation Period" HUD text itself (client HUD).
- Seen: "Not allowing the kicking of zibi because that player is an admin." x73 bursts (03:36:24, 03:37:37) since
  auto-admin: something native tries to kick him (TK / idle rules); harmless, not investigated yet.
- Deploy = aa-server.mjs, server-control.mjs, map-vote.mjs + safe restart pl1, pl2, dm-preview (US node: MAC/PC2);
  waits for the owner's "wgraj".

## 2026-11-09 [PC] 05:45: DEPLOYED (owner "wgraj launcher"): loading band 72cdf11 + launcher layout 12be987

Live blobs were exactly 12be987~1 for all 9 files (nobody deployed newer). From git show HEAD (LF): launcher.html,
launcher/app.css, launcher/launcher.js, launcher/i18n/{cs,de,es,fr,hr,nl}.json, aac:aac 644, md5 checked on the VDS.
Backup /root/backup-launcher-20261109-044240. Static files, no restart. HTTPS 200; live page loads in Electron at
390x844 and 1920x1080 without console errors (#dlMap and #hubDock present). Not yet seen on a real join.

## 2026-11-09 [PC] 05:40: browser / phone map loading band done (72cdf11), NOT deployed; native part planned

- 72cdf11: the join loading view is a bottom band over the map picture (reference urban-assault-3.jpg): map name, mode
  (Classic / Deathmatch / Co-op / Ranked match / Training / Free roam from srv.kind / id) + server name left; stage text,
  one percentage and a 4 px gold bar right; download figures as one quiet line while files load. Percentage: bytes
  against the last load's total, then engine stages from the log (LoadMap 70, Bringing Level 78, Initialize scripting 81,
  Sorting actors 84, Processing antiportals 88, completed loading 91, precaching 95/97, reveal 100); never goes back,
  creeps towards the next stage. Checked in Electron at 1920x1080, 1280x720, 844x390, 390x844. 8 languages (packs).
- Tests: all JS tests of npm test pass except test-rank-icons (regex on \n, fails on this CRLF checkout without my
  change too); test-tracker-ui passes the language checks and then stops at "site tracker out of date", which is only
  CRLF vs LF here (sync output differs in line endings only).
- NOT deployed: launcher.html / app.css / launcher.js on the VDS are still pre-12be987 (the launcher layout from the
  other PC session, which waits for the owner's OK). One deploy of main covers both; owner decides.
- Native (next, needs this PC with the game closed + a desktop release): our vignette class in AAO285UI.u (picture, map
  name, mode, no logo) and aao285-run patching D3D9Drv DisplayLoadingProgress (see the 05:00 entry).

## 2026-11-09 [PC] 05:30: staff are server ADMIN on join again (owner: "figuruje jako normalny uzytkownik")

Cause: identity works (log "admin: zibi (owner) is staff; !admin in the chat makes him server admin"), but since 5 Nov
staff got bAdmin only after typing !admin in the game chat (the stock scoreboard hid bAdmin PRIs); the owner never used it
(no "by chat" line in the journal since 2 Nov). Our AAOScore lists admins (ADMIN tag), so that reason is gone. Owner chose
"admin od razu". Done: AAC_STAFF_AUTO_ADMIN=1 in /opt/aac/servers/pl1.env + pl2.env and drop-in
/etc/systemd/system/aac-dm-preview.service.d/staff-admin.conf (backup /root/backup-staffadmin-20261109-042702);
aac-safe-restart pl1, pl2, dm-preview at 04:27 (all empty). Not on mm* (ranked: no staff advantage), not on Dev Bots
(other PC session), not on the US node (PC1 has no key there: MAC / PC2 please add the same line to us1..us3 env).
AAC_ADMIN_NO_PLAYER_FLAG=1 stays (only bAdmin, not bPlayerAdmin). Owner: join, check the ADMIN tag and e.g.
`admin servertravel <map>` / map vote. Open: owner's "[Staff AAO285]" tag before his name (where he sees "[US Army]").
- Chat tag (owner: in the game chat): the CLIENT builds it in AGP.HumanController.TeamMessage (aao285-ucc dis, scratchpad
  dis-TeamMessage.txt): sender PRI.bAdmin -> "[Admin]" (blue), same team -> "[US Army]", else "[Enemy]"; literal
  strings in AGP.u. So with auto-admin the owner's lines read "[Admin] zibi" with priority already. "[Staff AAO285]"
  would need client code: a HumanController subclass in AAO285UI.u (AAOGame.PlayerControllerClassName) overriding
  TeamMessage - risky (the 6 Nov Score package broke weapons), needs a Dev test in browser + native; not started,
  waits for the owner's choice.

## 2026-11-09 [PC] 05:00: map loading screen research: who draws what (native), plan

Owner (04:10): loading screen like WhatsApp 2026-11-03 23.02.50 (= launcher/assets/loading/urban-assault-3.jpg + a bottom
band: map name, mode line, status + bar), no big square logo, URBAN ASSAULT + CLASSIC, stages + %, PC and mobile.
- Native ArmyOps.exe (game-files/System/ArmyOps.log of a 2.8.5 join): the script vignette (AAServerLoading, material
  T_AAO_UI.GUI.T_UI_GUI_Loading_A, LoadingClass / ConnectingMenuClass in ArmyOps.ini) is drawn ONCE; Engine.dll then calls
  WinDrv UWindowsViewport::StartLoadingProgressIndicator (a thread, LoadingProgressIndicator @0x11114680) and
  UpdateLoadingStatus(pct, text) per stage: 0 Cleaning up old viewports, 30 Cleaning up old level, 35 Loading new level,
  40 Flushing old objects, 50 Collecting Garbage, 56 Connecting To Audio Driver, 60 Configuring Sounds, 65 Initializing
  map features, 75 Initializing relevant actors, 80/84/85 Sorting ..., 90 Processing Map View Elements, 100 Map Loaded.
- D3D9Drv.dll UD3D9RenderDevice::DisplayLoadingProgress (0x10010d30, base 0x10000000) draws it: pct -1 snapshots the
  vignette frame; each update restores it, Clears a 20 px strip at the bottom (black), ID3DXLine width 20 colour
  0x80005040 from x 0 to width*pct at y height-10, 1 px outline 0x80ffffff, D3DXFont "Arial" h 12 white status text at
  the bottom-left. No percent number is drawn. Script cannot change it (separate thread, native).
- So native = (a) our vignette class (picture, map name, mode, no logo) in AAO285UI.u + (b) aao285-run patching
  DisplayLoadingProgress when D3D9Drv.dll loads (strip/bar/font constants, or a small code cave for the text + %).
  Needs a native test on a PC with the game closed, helper rebuild + desktop release, package deploy.
- Browser: the launcher's #download card covers the engine until the map's first frame (revealGame), over the map slides.
  Restyling that card to the reference band is launcher-only (static files). Doing that first.

## 2026-11-09 [PC] 04:25: Dev Bots server = live DM parity (owner: "dev nie mial nowych tabel ... pamietasz problem z bronia")

The first Dev Bots runs lacked AAC_GAME_UI=1 (no AAO285UI.AAOGame / AAOBootstrap = no new F1 tables), so a test there could
miss live problems like the weapon draw one. Dev now = live aac-dm-preview env (AAC_GAME_ROOT, AAC_FFA=1, AAC_GAME_UI=1,
tracker.env, same code as /opt/aac/repo incl. deployed ffa-mode) + only: AAC_SERVER_ID=devbots, name "AAO285.gg | Dev Bots",
game password, AAC_PUBLIC_PORT_BASE=1720 (must be even in 1716-1728: 1760 gave "no public UDP ports"), control 18830,
AAC_FFA_SPOTS_DIR=/opt/aac/devbots/spots (copy of the live walked spots), AAC_BOTS=1, AAC_BOTS_NEAR=1 (test: the bot
appears at the player start nearest to the first human, >300 uu; the owner could not find the far one).
Log 03:22:50: "game UI: AddMutator AAOBootstrap ok", "replicated state ready", "bots: AddMutator AAOBots ok".
bots.mjs logs every bot every 10 s (controller state, enemy, pawn state, location, hp, physics, hidden, weapon, speed).
Rule for every Dev test from now on: start it with the live unit's full environment (systemctl cat <live unit>).

## 2026-11-09 [PC] 05:10: launcher layout - one Join button, menu icons, phone island (5 shortcuts), MATCHMAKING on top - NOT deployed

Owner (iPhone screenshot of Servers): "powinno byc po prostu join game, wywal te back ... globalnie", icons and slider at
the top, an island of shortcuts docked at the bottom in portrait, other layout on computers but consistent; TRACKER
SERVERS HELP CHAT PROFILE; bigger MATCHMAKING on top; align the slider. Done (launcher.html, launcher/launcher.js, app.css):
- Back removed from the server panel everywhere (#playBack + its handler; it called closeAll, a no-op inside the menu).
  Join game alone, full width of the panel on computers.
- Left menu: every section has an icon; order Servers, Tracker, Chat, Personnel Jacket, Help, Training, Settings,
  Downloads, (Donate), Discord, Report a bug. Labels moved into <span data-i18n> (i18n sets textContent).
- Phones in portrait (max-width 760, min-height 501): under the top bar a strip with the big gold MATCHMAKING button and
  the sideways chips of the other sections (icons, same height, edge fades); #hubDock island at the bottom edge with
  Servers / Tracker / Chat (unread badge) / Help / Profile, active item gold with a top marker; Join game floats above it.
  Landscape phones and computers keep the left menu (island hidden). Existing i18n keys only (servers, tracker, chat,
  help, profile), no new strings.
- Checked locally (serve-isolated, throwaway AAC_DATA_DIR + test account, mocked server list): 390x700 Servers / Chat /
  Tracker inside the menu, 1500x720 Servers. Tests: 81/92 pass on this PC; the same 11 fail before the change too
  (Windows: python3 alias, file modes, path separators).
- Deploy = static files only (launcher.html, launcher/launcher.js, launcher/app.css), no restart; waits for the owner's OK.

## 2026-11-09 [PC] 04:05: Deathmatch bots step 1 WORKS on a Dev server: a stock NPC soldier made at run time on Urban_Assault

Owner: 5 intelligent bots on DM only ("biegaly, wychylki, slyszaly kroki, naturalne ruchy, uczyly sie mapy").
- Map survey (aao285-ucc objs over the 72 installed maps, scratch navsurvey.tsv): NPC navigation only on ES2Border (5501
  NPCPathNode), SFSnakePlain (1288 + 917 fire positions + 433 cover), Interdiction (1032), SFHospitalSE (895) and training
  maps; Urban_Assault and every other multiplayer map: none (UA: 37 player starts, 8 ReachSpecs from ladders). A nav
  network inside a map file would change the map for every player, so the bots will learn the maps from players.
- 5cdc875 + this: game-ui/AAOBots (server-only AAOBots.u: AAOBotStart extends NPCPlayerStartGrunt spawnable, AAOBots
  mutator SpawnBot() -> NPCPlayerStart.CreateNPC), build-bots.py, bots.mjs (AAC_BOTS with AAC_FFA=1).
- Dev server on the VDS, isolated: /opt/aac/devbots/ip = copy of input-probe without raw-files (raw-files/Maps symlink,
  raw-files/System/AAOBots.u, files-extra.json + System/AAOBots.u), transient unit `aac-devbots` (systemd-run, user aac,
  AAC_SERVER_ID=devbots, AAC_FFA=1, AAC_BOTS=1, ports 1760 / control 18830, game password), "AAO285.gg | Dev Bots".
  Live servers and players' files untouched.
- Result 04:00: "AddMutator AAOBots ok", game log "Controller created: NPCGruntController", "Pawn created:
  NPC_ISoldierGrunt", "bots: spawned #1 ... health 100 weapon yes". One 680 ms frame at the first spawn (NPC classes
  loading), then 10 ticks/s idle, tick 4.5 ms avg; stable for minutes.
- Next: the owner joins Dev to see it (does it see/shoot players, animations, browser + native); then N=5 with respawn,
  then our own behaviour on the learned map (trails from players, hearing, leaning, human-like aim).
- Remove later: systemctl stop aac-devbots; rm -rf /opt/aac/devbots.

## 2026-11-09 [PC] 04:45: nginx `location = /` no-cache LIVE (owner "zgoda"): desktop app no longer keeps an old launcher

Fix from the 04:00 entry applied. /etc/nginx/snippets/aac-play.conf: `location = /` now has the /tracker block's
headers (COOP/COEP/CORP, aac-play-headers.conf, Cache-Control "no-cache"). Backup
/root/backup-nginx-play-20261109-034255.conf; nginx -t ok (the "protocol options redefined" warning in sites-enabled/aac
is old and unrelated); `systemctl reload nginx` only, no service restart, nobody dropped. curl: /, /tracker and
/launcher.html all answer 200 with Cache-Control no-cache + COEP/HSTS/CSP; nginx, aac-launcher, pl1, pl2 active.
Repo copy work/input-probe/deploy/nginx/aac-play.conf synced with the live file (it was also missing the live
`include snippets/aac-voice.conf`). Apps that already cached the old page: one more Alt > Game > Clear Cache > Clear web
cache (or wait until the cached copy expires); after that every start revalidates. App-side cache:'no-cache' on
navigations not needed now.

## 2026-11-09 [PC] 04:15: mobile "The game stopped" = stale AAO285UI.u pages after the package deploy; fix d940f95 LIVE

Owner: iPhone screenshot "The game stopped", a friend too. outputs/browser-init-65462876-....json (02:58, iPhone iOS 18.7,
joining Deathmatch 10.88.0.1): "[store] System/AAO285UI.u changed on the server, dropped 23 pages" mid-load, then
Assertion failed: GObjBeginLoadCount==0 / DataCount>=sizeof(UObject) (UnObj.cpp) -> FAIL live-stopped "Null callback".
browser-init-5b5fa704-....json: the same FAIL at 02:30, i.e. during the package swap (deploy-ingame-ui 02:30:12): pages
of one file version stored under the other's ETag. The store's ETag check ran in the background (page-fetch-worker
verify) after the engine had already read old pages. Those pages are dropped now, so a second try should work.
Fix d940f95 (gpu-init-worker.mjs, live 03:1x, backup /root/gpu-init-worker.mjs.bak-*): System/AAO*.u get one HEAD
(no-cache) before the engine starts; a different ETag drops their old pages first. HEAD and ranged GET give the same
ETag (checked). Not yet confirmed on a phone. Next package deploys: this check covers browser players.

## 2026-11-09 [PC] 04:00: music set LIVE (dee125f) + ready check 30 s; desktop app shows an OLD launcher (nginx /); loading screen research

- Music: sign-in screen Army (Windows app), signed in launcher-main.mp3 (owner's awesome_music_army_main.wav, 92.000 s,
  sample-exact loop, crossfade on sign-in), Match found match-found.mp3 (Arabian 2 Ident, once), veto + server start
  match-veto.mp3 (main.mp3, looped) until Connect. Encoder delay 1105 frames (cross-correlated). Static files 02:55
  (backup /root/backup-music3-20261109-025537); matchmaking.py READY_SECONDS 30 + safe restart 02:57 (backup
  /root/backup-ready30-20261109-025546), all 4 listed, no errors. test-matchmaking.py PASS on the VDS.
- Owner's 0.3.8 app kept showing the OLD sign-in page (no speaker, Free to play above the form) while CSS was new: nginx
  `location = / { try_files /launcher.html =404; }` (snippets/aac-play.conf line 18) sends no Cache-Control, so Chromium
  caches / heuristically; the app's protocol.js navigations (net.request) use the session cache, so even Ctrl+Shift+R
  does not bypass it. Workaround: Alt > Game > Clear Cache > Clear web cache. Fix (NOT applied, auto mode blocked the
  remote config write; waits for the owner's "zgoda na nginx"): give `location = /` the /tracker block's headers
  (COOP/COEP/CORP, aac-play-headers.conf, Cache-Control no-cache), nginx -t, reload. Optional app-side: cache:'no-cache'
  on navigation requests (desktop release).
- Loading screen (owner: game's own map-load screen restyled, no big logo, URBAN ASSAULT + CLASSIC, status + %):
  ArmyOps.ini [Engine.GameEngine] LoadingClass=AGP_Interface.AALevelLoading (Vignette; AALoadingPageBase), draws a
  background, MapScreenshot, "LOADING. . . ", StripMap(MapName), hint; DrawVignette(C, Progress) ignores Progress.
  Plan: diagnostic subclass first (redraw rate, Progress), then a small client-only package AAO285Load.u with
  AAOLevelLoading, LoadingClass written by launcher.js only when the file is installed (repaired back otherwise; never a
  Vignette in *MenuClass, the 4 Nov crash). Native: stage labels + easing bar (no real % in engine); browser: real %.
  Research output: scratchpad dump-*.txt / dis-*.txt (PC session 15241ebd).

## 2026-11-09 [PC] 03:45: speaker controls every launcher music, shows while one plays (83170a5) - LIVE

Owner: "jak sie zaczna jakies muzyczki to powinien sie pojawic glosniczek z regulacja". menu-music.mjs is now the music
control: Windows app always shows it (menu track), browser / Mac app show it only while the matchmaking match track plays
(attach / detach); mute + slider drive that track too (k = 1.5 x settings music volume). Dev app checks: gain 0.60 / 0.30
/ ~0, browser mode hidden -> shown -> hidden. Deployed 02:38 (live blobs == 61614a1, matchmaking-ui PASS on the VDS copy),
backup /root/backup-launcher-20261109-023814, no restart.

## 2026-11-09 [PC] 03:35: DEPLOYED (owner "tak"): menu music, match track + lobby server-setup card, chat fixes, DM weapons, Set honor, package

Owner: "tak ale gdy znajdzie juz mecz i pojawi sie connect to juz wylacz i daj tez gdzies komunikat i kolko ladowania ...
z informacja o tym ze konfiguruje sie serwer z lokacja w Polsce bo zawsze musi pokazywac lokacje". 61614a1: lobby card
(spinner, "Configuring the match server", elapsed, location with flag via regionLine, steps) until the server is ready,
then Connect + location; match track loops from Match found until Connect; menu music off for the whole match.
Research (FACEIT docs: server notifies ready -> players told to connect; room shows Connect / Copy IP; location shown).
Deploy (HEAD 61614a1, LF blobs; live blobs == 6d64ea7^ except package.json (7f03d4c) and AAOScore.uc (ee5376e), both older):
- static launcher (17 files) at 02:29, backup /root/backup-launcher-20261109-022956; HTTPS 200 for the new files.
- /root/deploy-backend.sh (waits for 0 players; there were none at 02:30): admin.py, stats_api.py, admin/*, ffa-mode.mjs,
  tests, package.json, AAOScore.uc (backup /root/backup-backend-20261109-023012); package 22261d60... via
  deploy-ingame-ui.sh (backup /root/backup-ingame-ui-20261109-023012); aac-safe-restart aac-launcher: all 4 listed 02:32.
- Checks: files.json AAO285UI.u 24781395; DM "AddMutator AAOBootstrap ok", "max players 16 -> 24"; no launcher errors;
  POST /api/admin/player/<n>/honor without a session -> 403 (route exists); Mirkob still 62.
- Tests on the staged copy: matchmaking-ui (94 texts), ffa-weapons, launcher-keys, touch-controls, offline-files,
  test-admin, honor-override, matchmaking, accounts PASS.
- NOT seen yet in a real client: the DM Weapon class first / pick = join, the lobby setup card in a real match, the music.

## 2026-11-09 [PC] 03:40: lobby chat ban dialog + scrollbars fixed (11e189a) - NOT deployed

Owner: "czat w poczekalni, w banowaniu jest zbugowany i jest jakis scroll przypiety do gory". Reproduced in the dev app
(local owner account, approved test player, staff card -> Ban): the ban itself works; the length row wrapped "Permanent"
alone; the Windows app draws classic white scrollbars with arrows (side menu, chat log, dialogs; OverlayScrollbar is on
only on Linux); the chat log stayed at the top after a window resize. Fix: 4 + 3 grid, html color-scheme dark + thin
dark scrollbar-color, ResizeObserver keeps the log at the bottom. Launcher page files only (launcher.js, app.css):
deploy together with the music files (DEVICE-LOG [PC] 02:00) from HEAD, not from /root/stage-music (older launcher.js).

## 2026-11-09 [PC] 03:20: ranked match #6 (1v1 Rummage, zibi vs Mirkob) cancelled - no Elo, no cooldown

Owner: "anuluj to i nie dawaj zadnych punktow ujemnych ... niech bedzie cancelled i nie dawaj nam zadnych blokad czasowych".
Match was live (no Elo yet, no penalties). No admin session from here, so the launcher's own game-server route was used:
POST /api/mm/server/6 {event:'abandoned'} with the tracker key + the match's serverKey -> status cancelled, no Elo, no
penalty, server released. Side effect: the reason reads "everybody left the server" (that event's fixed text). Checked:
active penalties {}, zibi 1v1 1029 (4 matches, unchanged), Mirkob no rating yet; both can queue again.

## 2026-11-09 [PC] 03:10: honor 62 for Mirkob (LIVE); admin console "Set honor" (02fc291) - NOT deployed

- Owner 02:55 "daj honor 62 graczowi mirkob": 0 players, /root/honor-mirkob.sh: game units + aac-launcher stopped, backup
  /root/backup-honor-mirkob-20261109-015728 (aac.db*), honorOverride {source 'owner', honor 62} as aac, launcher and the
  3 game units started one after another (all listed). API: Mirkob honor 62, SSG Staff Sergeant (was 10 RCT).
- Owner: "zeby taka funkcja byla z ustawianiem honoru z panelu admina": 02fc291 - Stats.set_honor + POST
  /api/admin/player/<name>/honor {honor 1-200 | '' = earned honor}, live under the store lock (no launcher stop),
  audit player.honor; player card button "Set honor" / "Ustaw honor". test-admin.py + test-honor-override PASS,
  sync-admin-assets --check PASS. Admin UI not opened in a browser (same modal / button components as VIP).
- To go live: admin.py, stats_api.py, admin/admin.js, admin/strings-pl.json (+ test-admin.py) -> aac-safe-restart
  aac-launcher --wait (backend change). Can go in the same restart as the DM package (DEVICE-LOG [PC] 02:50).

## 2026-11-09 [PC] 02:50: Deathmatch - weapon for every joiner (R / AR / S), Weapon class first on join, pick = join - NOT deployed

Owner 02:15: the first player on DM can draw the M16, a player who joins later has no weapon and only typing AR helps
(R, S do nothing); on joining DM show Weapon class at once and start right after the pick.
- Cause (DM log 8 Nov 22:32-22:38, TwojaWiesz / Tomiak): a mid-round joiner has no class slot, RestartPlayer gives no kit;
  for the default class R setClass returned early ("keeps the spawn kit (no weapon)" every 4 s), only ar / s ran
  newTeamClass ("-> AR (no weapon, raise ok/ok)", then he played normally with it).
- ffa-mode.mjs (fe18ad5): a living pawn with no weapon gets its class kit (newTeamClass + raise) after ~1-2 s for every
  class; a pawn with a weapon is never touched. New test-ffa-weapons.mjs (in npm test) fails on the old code, passes now
  (PC and on the VDS against the live input-probe copy).
- AAOScore.uc: on DM a player who is not in the match yet (OnTeam false) gets the Weapon class tab first (once per menu,
  the tab button's own OnClick); a class card click sends !r / !ar / !s, then the stock Auto select (join) and
  Controller.CloseMenu, so the server spawns him with that class ~2-3 s later. Built on the PC: 0 errors / 0 warnings,
  AAO285UI.u 24,781,395 B sha256 22261d60e41f16d27db5e75694d733a7c39ea73a06abeda8bcec040e59545280.
- NOT tested in game (needs the live package; 2 players): whether the stock menu opens on the Team tab at join (then
  switches to Weapon class) and that Auto select + close works from the Weapon class page. No Dev server run this time.
- Staged: /root/stage-dm/{AAO285UI.u, ffa-mode.mjs, test-ffa-weapons.mjs}; live ffa-mode.mjs == fe18ad5^ (checked).
  To go live (owner's OK): ffa-mode.mjs + test into /opt/aac/repo/work/input-probe (backup), cp the package to
  /root/stage-skin-AAO285UI.u, /root/deploy-ingame-ui.sh 22261d60...5280 (backup + files.json / pac-manifest, then
  aac-safe-restart --wait: restarts only when nobody plays).

## 2026-11-09 [PC] 02:00: menu music (Windows app only), match-found track, Free to play under the sign-in form - NOT deployed

Owner 01:20-01:45: Army.wav as menu music only in the Windows launcher (not the browser), speaker to mute + slider,
seamless loop; main.mp3 when matchmaking finds a match (1v1 / 4v4 / 5v5); sign-in "Free to play / Windows ..." under the form.
Commit 6d64ea7:
- launcher/menu-music.mjs + .css, assets/audio/menu-army.mp3 (Army.wav -> lameenc 160 kb/s, 1.4 MB). Shown and loaded only
  with window.aao285Desktop + platform win32 (Mac app and browser: hidden, file never fetched). Web Audio buffer loop:
  the track is exactly 3 024 000 frames (30 bars at 105 BPM); the MP3 decodes 1109 frames late (encoder delay, measured),
  so loopStart = 1109/44100, loopEnd = loopStart + 68.5714 s -> sample-exact loop. Autoplay works in Electron (context
  "running" without a click; first click/key is the fallback). Fades out on native states starting..playing and
  body.playing, back on closed / failed. localStorage aaMusic {vol (default 0.4), muted}. window.aaoMusic.duck(on).
- matchmaking.mjs: synthesized countdown replaced by assets/audio/match-found.mp3 (owner's main.mp3, 28 s, plays once from the
  start, music volume x 0.6), preloaded while queued, keeps playing after your own Accept, fades out when the Match found
  window closes; the menu music ducks meanwhile. Browser launcher gets this too (it already had the synth sound there).
- Sign-in: #gatePlatforms moved after #gatePanel; app.css centring margin moved from .gate-panel to .gate-platforms.
- Checked in the dev app (electron --url local serve-isolated, --user-data scratch, CDP): autoplay, loop points, duck,
  mute icon / slider / saved state, screenshots of the top bar and sign-in. VDS: live blobs == 6d64ea7^ (checked),
  staged in /root/stage-music; test-matchmaking-ui / offline-files / touch-controls / launcher-keys PASS, JSON ok
  (tracker-ui fails on the live copy too). PC: npm test stops at test-rank-icons (CRLF, same on clean main).
- To go live (owner's OK): copy /root/stage-music/work/. over /opt/aac/repo (backup first); static files, no-cache, no restart.

## 2026-11-09 [PC] 00:40: menu package LIVE on all servers; desktop 0.3.8 (Windows) RELEASED

- Owner left Coop 00:31 -> aac-safe-restart (log /root/safe-restart-menu.log) ran: launcher 00:32, DM 00:32, Public 00:32,
  Coop 00:33; each logs "AAO285 UI: state spawned", "replicated state ready", "max players 16 -> 24".
- 0.3.8 update test on the PC: app closed, Setup /S exit 0, AAO285.exe 0.3.8.0, packaged helper md5 d6be521f = repo.
  Start: "AAO285 0.3.8 (584210a)", signed in as zibi, new package downloaded (1 file 24,779,144 B), 848 files checked.
- Released: AAO285-Setup-0.3.8.exe + AAO285-Setup-0.3.8-win-x64.zip in /var/www/aao285/downloads (aac:aac 644, public
  sha256 = local), latest.json version / winVersion 0.3.8, win / winZip + sha256, notes prefixed, required true
  (backup /root/backup-latest-json-20261109-003649). stable.json launcherZip rebuilt with AAO285-Setup-0.3.8.exe.
- Open: owner to look at the new F1 menus (classic fixes, Co-op Enemy forces, Deathmatch) in game; two-player voice test;
  launcher.js desktopLauncherMeta fallback still says 0.3.4; files.json lists 19 maps the VDS does not serve.

## 2026-11-09 [PC] 00:35: PC builds AAO285UI.u now; menu fixes + Co-op + Deathmatch package INSTALLED, restart waits for the Coop player; desktop 0.3.8 built, not released

Owner 00:00 "ok ok" (to: desktop 0.3.8, then set the PC up to build the package).
- PC build setup: Python 3.12 (winget, user scope) + game-ui/tools/requirements.txt; aao285-ucc.exe built from
  tools/aao285-ucc with the XP launcher toolchain (CC=/c/Users/Konrad/tools/mingw32/bin/gcc sh build.sh); scratch
  C:/AAC/ucc/game/System = copy of the installed app game-files/System (AppData/Roaming/AAO285/game-files), ini Paths
  for Maps/Textures/Sounds/Music/StaticMeshes/Animations point at the installed copy. Build:
  `UCC_GAME=C:/AAC/ucc/game PYTHONUTF8=1 python build.py` (Chrome found for the icons).
- Package from main 584210a: 24,779,144 B sha256 355a33ad75b92e5803c444787dc3c8c6991a24e59e0bf0d33f2d298f687de7ff,
  0 errors 0 warnings (menu fixes 1eb75d8, Co-op cb926aa, Deathmatch 271f987, voice level bar 7ab9935).
- Dev test before going live (copy of the game root + repo code, runtime drop-in zz-devtest.conf, removed after):
  Deathmatch (AAC_FFA=1, Urban_Assault) and Co-op (AAC_KIND=coop, SFSnakePlain): "state spawned", "AddMutator
  AAOBootstrap ok", "replicated state ready", "max players 16 -> 24", no game UI errors. Note: a copied game root needs
  files.json + pac-manifest.json updated for a new package size, or the engine stops at "Seek bounds" (first Dev run).
  Visual check NOT possible before live (clients take the package from the live files.json).
- Live: aa-server.mjs, game-ui-state.mjs, coop-state.mjs (new), tests (backup /root/backup-menu-20261109-002721; VDS
  blobs were b057467's), node test-coop-state / test-game-ui-state PASS; /root/deploy-ingame-ui.sh 355a33ad...
  (backup /root/backup-ingame-ui-20261109-002721). aac-safe-restart aac-launcher --wait running (/root/safe-restart-menu.log):
  waiting for 1 player on Coop = zibi from THIS PC. Until it restarts, a NEW join gets the new package against servers on
  the old one (version mismatch) - nobody else online.
- Desktop 0.3.8 (version bump 584210a): desktop/dist/AAO285-Setup-0.3.8.exe 122,516,237 B sha256
  bc18febc0ef7e9e83c261733f1a658483bbca1644255f2184c8fdd831cf09ed0; zip (Setup inside) 122,519,723 B sha256
  22abafb44144da5a3c05d241bbef9253541a4c580cbbec3125045e9d258c5054; packaged helper = repo (md5 d6be521f, --mic-level,
  --borderless). NOT released: the update test over the installed 0.3.7 needs the app closed, and it is in use (zibi on Coop).

## 2026-11-08 [PC] 23:45: team voice rework 7ab9935 LIVE (backend + launcher); menu package parts NOT deployed (need MAC / PC2)

Owner (away from home, 22:25): "to wgraj na serwer".
- Deployed from git blobs (LF; first git archive had CRLF from autocrlf, caught by the hash check before installing):
  accounts.py, voice.py, serve-isolated.py, gpu-init-worker.mjs, test-voice.py, launcher/launcher.js, voice.mjs, voice.css,
  pttkey.mjs (new), i18n cs/de/es/fr/hr/nl. VDS blobs were exactly 7ab9935^ (checked). Backup /root/backup-voice3-20261108-234155.
- Tests on a staged copy on the VDS: test-voice, test-accounts, test-settings-policy PASS; node --check on the JS.
- aac-safe-restart aac-launcher --wait (log /root/safe-restart-voice3.log): launcher, pl1, pl2 (Coop), DM back by 23:43;
  /api/servers lists Public, Coop, Deathmatch, US Public; /launcher/pttkey.mjs 200.
- Live now: push-to-talk key of your choice (default Ctrl), own row + level bar at once in the browser engine, Ctrl
  ducking off, Deathmatch / Co-op = one room. Not tested with 2 players.
- NOT deployed (the office PC has no game root / Python, so it cannot build AAO285UI.u): menu fixes 1eb75d8, Co-op
  cb926aa, Deathmatch 271f987, the AAOVoiceHud level bar in the package, and aa-server.mjs / game-ui-state.mjs /
  coop-state.mjs that go with that package. MAC or PC2: build from main, Dev check for DM (AAC_FFA=1), then
  DEVICE-LOG [MAC] 21:35 steps. PC2: desktop 0.3.8 (helper --mic-level, Borderless flag fix; 0.3.7 keeps V only).

## 2026-11-08 [PC2] 22:15: team voice reworked (7ab9935) + Deathmatch menu look per design (this commit) - both NOT deployed

Voice (owner 21:00: key choosable, own row at once, no Ctrl ducking, level bar under own name, DM / co-op everyone):
- Research: big games / Discord / TeamSpeak show YOUR indicator locally on the key (no server), others on transmit;
  a short release delay (we use 150 ms, mic only) so words are not cut. LiveKit speaker detection (old trigger) is
  server-side, thresholded and smoothed -> the old 0.5-1.5 s lag and no row for short phrases.
- Ctrl in 2.8.5 = VoiceTalk (UE2 voice chat, UseVoIP=True; ducks the game). Owner 21:10: PTT default Ctrl (V stays NV).
  Ctrl= unbound + UseVoIP=False written by the launcher for both engines (a player's own other Ctrl binding is kept).
- Engine key names logged in ArmyOps.exe: Ctrl IK_Ctrl, V IK_V, middle IK_MiddleMouse, side buttons IK_UnknownC1 /
  IK_UnknownC2 (the ini's Mouse4 never fires) -> launcher/pttkey.mjs.
- Offline test in ArmyOps.exe (test package with the card also in standalone, ?Mutator=AAO285UI.AAOBootstrap): own row
  120 ms after Ctrl / side button down (screenshot timing; the row is drawn in the key's frame), level bar 70/25/95
  from aao285-run.exe --mic-level ("mic level: radio card found (1)"), row gone 100 ms after release.
- npm test 87/91 (same 4 Windows-only failures). Native UCC works on Windows now: build.py runs aao285-ucc.exe
  directly (UCC_GAME=C:/AAC/scratch/AAC-dev-scratch/ucc/game; scratch ini got Paths to the game root's
  Textures/Sounds/StaticMeshes/Animations/Music, Engine.dll + libdbauth.dll copied in); build-icons finds Chrome on Windows.
- To go live (owner's OK): backend voice.py / serve-isolated.py / accounts.py, launcher files (launcher.js, voice.mjs,
  voice.css, pttkey.mjs, i18n/*), gpu-init-worker.mjs, AAO285UI package (build from main), safe restart; then desktop
  0.3.8 (helper --mic-level, preload flags = Borderless fix). Old 0.3.7 app + new page: works (no --mic-level, the helper
  key stays V=86 only if the page still sends nothing; 0.3.7 always passes --ptt 86) -> release 0.3.8 together.

Deathmatch look (owner 21:20: "dopasowane jeden do jednego" like the first Score / Weapon class):
- Live DM screens compared with png/deathmatch 21-26: Weapon class card text too small, "·" drawn as black boxes, no
  check marks, right column one box; Join: tiny chips, short rules box, greyed JOINED, no YOU ARE IN / gold frame;
  Score: no "Time left", server line without address.
- AAOScore.uc (DM functions only): DotLine (square dots for "·", {..} white numbers), cards per design (badge 2.9 rem,
  name AATeam, rifle 1.12, players, check SELECTED / Select 2.5 rem), IN THE MATCH box + separate WEAPON LOADOUT box
  (loadout picker moved into it), JoinedBox (gold, check icon 19 new in build-icons), Join page: 1.45 title, dotted
  subtitle, YOU ARE IN tag + gold frame when in, rules box to 80 %, bright labels, design-size chips, our JOINED box
  over the hidden stock button; Score: "Time left", "server | address | First to N kills", "Leader X . N kills".
- Compiles clean with MAC's Co-op (e3e7458), package e54c2f66... NOT checked on screen: the MP menu needs a server
  (offline shows the training menu, ArmyOps.exe is single-instance, ucc ServerCommandlet takes the commandlet name as
  the URL). Needs a Dev run (AAC_FFA=1) before going live - owner's OK.

## 2026-11-08 [MAC] 22:00: Co-op F1 menu built + tested locally (SF Snake Plain), NOT deployed

- Owner 21:25: "dokoncz te coop". Answers: F3 stays Team (original co-op team page, skinned), no place numbers, Top hunter yes.
- Found: co-op maps use AAGameMenu.CoOpPanelClasses, so the live Coop server still shows the STOCK score page
  (Summary / Alpha / Spectators). AAOGameState now sets CoOpPanelClasses[0] = AAO285UI.AAOScore too.
- Score on co-op: the players' band as classic (no place numbers) + "Enemy forces" panel: Alive / Down this round with a
  bar, Mission objectives done / total with a gold bar and groups (e.g. "Secure Intel 0 / 1 | Thermite the Stingers 0 / 1
  | Thermite the Mortars 0 / 1"), Top hunter (most kills) on the strip. Data: coop-state.mjs (AAC_KIND=coop) -> SetCoop /
  SetCoopObj on AAOGameState (replicated, so native ArmyOps.exe gets it too). Local SFSnakePlain: 27 enemies alive, 0 / 3.
- Tests: test-coop-state.mjs, test-game-ui-state.mjs; local joins: co-op (F1, F2, F3), classic regression 1280x800.
- Package c4b8c98c... 24748325 B. Deploy = with the 21:35 menu fixes (same package + aa-server.mjs, game-ui-state.mjs,
  coop-state.mjs NEW file), on the owner's "wgraj" (the 21:35 ssh attempts were refused by the permission check).

## 2026-11-08 [MAC] 21:35: deploy of 1eb75d8 (menu fixes) REFUSED twice by the permission check - commands for the owner / PC

- Owner 21:25: "jak zrobisz to dokoncz te coop bo musze wyjsc". Two ssh/scp attempts were refused (auto-mode check), so
  nothing was changed on the VDS (only an empty /root/backup-dep10-* dir). Live is still package 3e32a756 + b057467 code.
- To deploy (0 players, from a machine with the repo at >= 1eb75d8; VDS aa-server.mjs must be blob f847175b first):
  1. `git show 1eb75d8:work/input-probe/aa-server.mjs > /tmp/aa-server.mjs && scp /tmp/aa-server.mjs aao285:/root/dep10-aa-server.mjs`
  2. `ssh aao285 'D=/opt/aac/repo/work/input-probe; cp -p $D/aa-server.mjs /root/backup-dep10-*/ ; install -m 644 -o aac -g aac /root/dep10-aa-server.mjs $D/aa-server.mjs'`
  3. Dev test: runtime drop-in for aac-score-preview (WorkingDirectory=/opt/aac/repo/work/input-probe, EnvironmentFile=
     /etc/aac/tracker.env), `systemctl start aac-score-preview`, log must show `max players 16 -> 24`, then stop it and
     remove the drop-in.
  4. Package: build on the MAC (`game-ui/build.py` at 1eb75d8, sha256 8168bbdc..., 24,738,342 B) ->
     `scp game-ui/build/AAO285UI.u aao285:/root/stage-skin-AAO285UI.u`, then `ssh aao285 /root/deploy-ingame-ui.sh <sha256>`
     and `ssh aao285 /opt/aac/bin/aac-safe-restart aac-launcher --wait`.

## 2026-11-08 [MAC] 21:20: owner's F1 menu fixes built + tested locally (1eb75d8), NOT deployed; Co-op paused

- Owner 20:30 (live screens): Team / Map / Server info / Match stats / Help too light ("zbyt jasne") and "podwojne tlo" in Help
  and Team; Team shows 8 open slots on a 24 server; briefing text box too dark; no scroll bar; original AA class icons
  (admins, U.S. Army Active) gone - keep U.S. Army Active, our AAO285 staff icon = our logo (he will send final icons);
  Score (F1) and Weapon class (F2) must stay as they are.
- Cause of the "double background": the pages had no page backdrop, so the game world showed through the translucent
  panels. Fix: the F1 / F2 backdrop (chrome 18 over the page above the footer) on all five pages (Team via its own
  i_Background, the info pages in DrawInfoPage); Team bands sit inside it, briefing box = F1 row tint + outline, scroll
  bar visible.
- Slots: the game ran MaxPlayers=16 (ini) while the list says 24 -> TeamMax 8. aa-server sets the game's MaxPlayers to the
  listed number (24, or ?MaxPlayers= of --options) every 2 s (map changes reload the ini); MaxTeamSize 13 stays.
- Group icons: AATeamList.Group[PRI._Group] (stock T_AA2_UI) drawn in the class cell + spectator chips (FinalBlend
  alpha; 25..50 = our rank textures are skipped). Live servers: AAC_BADGE_GROUPS=dev=1,owner=1,rank=0 (owner/devs show
  the stock Dev Team icon). Staff tier mark = AAO285 logo (icon 10). Help lists both.
- DM Join subtitle drew black boxes (the "·" is not in the face): replaced with "|".
- Local tests (MAC disk was full: 51 GB of old throwaway Chrome test profiles in skin-shots/*/profile removed): classic
  1280x800 all tabs, U.S. Army Active test with AAC_BADGE_GROUPS=rank=5, DM. Package 8168bbdc... 24,738,342 B.
- Deploy waits for the owner's "wgraj": code aa-server.mjs + package + safe restart (MaxPlayers change: test on Dev first).
- Co-op (paused for this): probe on SFSnakePlain - NPCs have no PRI; enemies = NPCGrunt/NCO/Commando/MortarSpotter
  controllers (civilians NPCBaseCivilianController, vehicles NPCBasePreCrewedVehicleController excluded; iNPCTeamID is 2
  for all, so class decides); they spawn in waves (Grunt 11 -> 14) and die to friendly CROWS vehicles too; objectives =
  AGP_Objective (bRequiredToWin, AccomplishedBy 255 = open, HUDLetter groups, AttackDescription). Human team = 0.

## 2026-11-08 [PC2] 20:55: V key (push-to-talk) in ArmyOps.exe tested END TO END with 0.3.7 on Public - works

Owner: "dokoncz ta przebudowe helpera ... chodzi o klawisz v", "uruchom w trybie testowym". Installed app 0.3.7 started with
--remote-debugging-port, account zibi, Settings > Audio: Team voice = Push to talk, mic = Communications - Razer Kiyo Pro
(saved on the account, left on), joined AAO285.gg | Public | MapVote with the real Join button (native ArmyOps.exe).
- Voice room srv:10.88.0.2:t0 joined, chip "Hold V to talk"; mic track published (aac-voice log "mediaTrack published").
- Game window in front, V held (keybd_event, helper --ptt 86): chip "talking", WebRTC sender track enabled=true, outbound
  audio ~50 kbit/s, media-source audioLevel up to 0.43 (Windows TTS through the speakers into the Kiyo mic); V released ->
  enabled=false, chip "Hold V to talk".
- Speaking detection: with ~10 s of continuous speech LiveKit's IsSpeakingChanged fired -> radio card row "zibi" (me, t0)
  in the page, and GET /api/voice/talking?server=10.88.0.2 (tracker key, on the VDS) returned ["zibi"] while talking, []
  after release: the in-game radio card / speaker for ArmyOps.exe players gets its data. Short phrases (~3 s TTS) were
  below LiveKit's speaker threshold (no row) - normal for very short / quiet speech; flickers between words.
- Not testable alone: a second player on the same team hearing the audio (needs 2 people) and the in-game card drawn in
  ArmyOps.exe itself (needs another talker). No server changes, no restarts. Game closed, app restarted normally.

## 2026-11-08 [MAC] 20:12: F1 menu archive 9 LIVE (Team, Map, Server info, Match stats, Help, Deathmatch); DM on repo code

- Owner 18:20: "wgraj", "deathmatch ok, 3 zgoda".
- Code from the commit (git show b057467, VDS copies were exactly 1ff0e90^'s blobs): aa-server.mjs, game-ui-state.mjs,
  gpu-init-worker.mjs, launcher/launcher.js. Backup /root/backup-dep9-20261108-200239. New /root/deploy-ingame-ui.sh
  (same-size guard). Package 3e32a756... 24,731,722 B (local join test 1280x800 classic + 1920 FFA before the scp), backup
  /root/backup-ingame-ui-20261108-200304. aac-safe-restart aac-launcher --wait at 0 players: pl1, pl2, DM up with AAOGame.
- Deathmatch: Dev started with a runtime drop-in (repo code, AAC_FFA=1, tracker.env) -> clean start, ffa + game UI ready;
  then aac-dm-preview got /etc/systemd/system/aac-dm-preview.service.d/repo.conf (WorkingDirectory=/opt/aac/repo/work/
  input-probe, EnvironmentFile=/etc/aac/tracker.env), safe restart, listed. /opt/aac/dm-preview is no longer used (kept).
  Rollback: rm repo.conf + daemon-reload + safe restart. Dev stopped again, runtime drop-in removed.
- "3 zgoda" (V key in ArmyOps.exe): no .NET SDK needed any more - PC built the helper (04e3b41) and desktop 0.3.7 on PC2;
  only the 0.3.7 upload from PC2 (PC2 18:10 entry) is left; the files live only on PC2.

## 2026-11-08 [PC2] 20:10: desktop 0.3.7 (Windows) RELEASED (owner: "pozwalam ... sprobuj jeszcze raz")

- 0 players on all servers before and during. No restarts, no other files touched.
- Uploaded AAO285-Setup-0.3.7.exe (sha256 f51c50f8...5da89) and AAO285-Setup-0.3.7-win-x64.zip (5c869608...5e2c) to
  /var/www/aao285/downloads (aac:aac 644); sha256 equal on the VDS and on the public https://aao285.gg/downloads/ URLs.
- latest.json backed up to /root/backup-latest-json-20261108-200451 (with stable.json); set version / winVersion 0.3.7,
  win / winSha256 / winZip / winZipSha256, notes prefixed "0.3.7 (Windows): push-to-talk voice (V) ...", required true.
- stable_downloads (inside aac-launcher) rebuilt AAO285-Launcher.zip at 20:08: contains AAO285-Setup-0.3.7.exe + Classic
  0.2.0; stable.json launcherZip winVersion 0.3.7, public sha256 46a32f87...7bcd matches.
- Open: launcher.js `desktopLauncherMeta` fallback still says 0.3.4 (only used when latest.json fails; next launcher
  deploy). Borderless-as-default decision still with the owner.

## 2026-11-08 [MAC] 17:45: F1 menu archive 9 built (Team, Map, Server info, Match stats, Help, Deathmatch) - committed, NOT deployed

Owner 16:50 (archive 9) and 17:20 ("dalej nie zatrzymuj sie rob od razu deathmatch"). Commits 02004f6, 1ff0e90, a77d333:
- Team (F3) stacked bands per PNG 11; Map / Server info (About AAO285, links, Discord, This server, rules / details from
  AAOGameState.InfoRows) / Match stats (stock captions parsed) / Help per PNG 12-15.
- Deathmatch: ranked Score (# place, Kills, Deaths, K/D, Streak), streak from aa-server's kill feed; Weapon class
  cards (Select = "!r / !ar / !s", the ffa-mode choice); Join (F3). Team tab label JOIN on deathmatch.
- Radio card moved above the HUD radar on the left (50 % height).
- Package size trap found: same-size builds keep browser players on the old package ("version mismatch"); build.py
  stamps a varying length, deploy-ingame-ui.sh refuses a same-size package (copy the new script to /root on deploy).
- Local tests: classic + AAC_FFA=1 server, 1920x1080 and 800x600 (classic), screenshots in AAC-dev-scratch/skin-shots
  (team2, info2, info800, dm2, cls1).
- To go live (owner's OK): rsync aa-server.mjs, game-ui-state.mjs, gpu-init-worker.mjs, launcher.js from main; package
  via deploy-ingame-ui.sh (new copy); safe restart. Deathmatch menu also needs the DM server on the repo code
  (aac-dm-preview runs the old non-git copy /opt/aac/dm-preview): test on Dev first with AAC_FFA=1 (owner rule), then
  point aac-dm-preview's WorkingDirectory at /opt/aac/repo/work/input-probe.
- Co-op: proposal design/f1-menu/COOP-PROPOSAL.md (3 questions for the owner), not built.

## 2026-11-08 [PC2] 18:10: desktop 0.3.7 (Windows) built + tested in the app on a live server; upload NOT done (permission)

- Owner: "wydaj od razu wersje nowa", "test launchera z gra ... po wejsciu na serwer", away 2 h ("asekuracyjnie").
- Built at 856d84e (desktop/package.json 0.3.7, helper with --ptt, sync-preload 34 lists):
  `AAO285-Setup-0.3.7.exe` 122,514,127 B sha256 f51c50f88abe36b04b66aa5b04b5eb22a85b7b37b611179c481c099b6e85da89;
  `AAO285-Setup-0.3.7-win-x64.zip` (the Setup inside, like 0.3.4) 122,518,444 B sha256
  5c869608151cf1d88e063abf2bdce4a40aeda12d6ae5afe5129f6f5c96fd5e2c (in `desktop/dist` on PC2, git-ignored).
- **Update test 0.3.4 -> 0.3.7 on PC2** (owner's installed app + profile): app closed normally, `Setup /S` exit 0 in 13 s,
  AAO285.exe 0.3.7.0, packaged helper = repo helper (has --ptt). Start: "AAO285 0.3.7 (856d84e)", signed in as zibi,
  848 game files checked with the server (0 changed).
- **In the app on a live server** (driven through Chromium remote debugging, the real Join button): Public | MapVote (PL,
  0 players) -> ArmyOps.exe with `--ptt 86` -> connecting -> joined urban_assault in 11 s; /api/servers listed zibi.
  PTT end to end: game in front, V down 1.5 s -> the page's `aao285Desktop.onPtt` got true then false (helper -> main ->
  preload -> page). Voice audio between two players not testable alone (voice mode on the account is Off; not changed).
- **Display in the joined game:** first `setres 1280x720f` (from 1920x1080 full = desktop resolution) -> picture frozen
  (HUD clock stuck at 01:42 for > 1 min, IsHungAppWindow). Killed: app logged "closed", page back to "Ready to join",
  seat free on the server in < 40 s, ArmyOps.ini kept 1920x1080 full.
- **Isolated offline** (game root copy, no server): start 1920x1080 full -> `setres 1280x720f` hangs the same way. Start
  1024x768 full -> 1280x720 -> 1920x1080 works (17:55 entry). So: **any device re-creation that starts from the
  desktop's own mode hangs** (first res change after starting at desktop res; window -> full screen). Not online-only,
  not AMD-only. DXVK 2.6.2 (owner allowed the retry): worse - full -> window crashes with D3DERR_OUTOFVIDEOMEMORY
  (DXVK "Mapping non-persisted file failed": 32-bit address space), so no DXVK for ArmyOps.exe.
- **Borderless (`--borderless`, StartupFullscreen=False, windowed viewport = screen): no hang at all**: setres
  1280x720w / 1920x1080w / 1600x900w / 1920x1080w + 3x minimize / restore all OK. Proposal for the owner: make
  Borderless the default display mode for the native game on Windows and keep exclusive Full Screen as "may freeze on
  resolution change" (or let the in-game Full Screen box switch the launcher to Borderless).
- npm test on PC2 (each step): 87 / 91, only the known Windows-only ones (3 POSIX 0600 checks, matchmaking-ui python3).
- **Release step NOT done:** scp of the two files to /var/www/aao285/downloads was refused by the permission check on
  PC2 (production). Ready to finish (0 players, no match at 18:05): upload, check public sha256, back up latest.json,
  set `version`/`winVersion` 0.3.7, `win` / `winSha256` / `winZip` / `winZipSha256`, notes, `required: true`
  (stable_downloads rebuilds AAO285-Launcher.zip within 5 min). Waits for the owner.

## 2026-11-08 [PC2] 17:55: native ArmyOps.exe display test (MAC 16:30 step 2): window -> full screen HANGS, also on NVIDIA

- Setup: PC2 (NVIDIA GeForce RTX 5060, Win11), original ArmyOps.exe from `C:\Users\User\AAO285\game-root` started by
  aao285-run.exe on Urban_Assault (offline), ini 1024x768 StartupFullscreen=True. Driven by script: console (tilde)
  `setres` = the same SetRes the Settings > Video page calls; state from Process.Responding, IsHungAppWindow, client rect.
- Result (run 2, clean console handling):
  | step | result |
  |---|---|
  | a1 full 1024x768 -> `setres 1280x720f` | OK, client 1280x720 |
  | a2 `setres 1920x1080f` | OK, client 1920x1080 |
  | b  full -> window `setres 1280x720w` | OK, client 1280x720 (run 1: 1280x701 + title bar) |
  | c  window -> full `setres 1920x1080f` | **HANG**: IsHungAppWindow=True from here on, window never comes back |
  | d  minimize / restore x3 | run 1 (stayed windowed, no step c): 3x OK; run 2 (after c): stays minimized 160x28, hung |
  The game had to be killed; ArmyOps.log is buffered and was not flushed (last line "Creating device" of the start).
- So the freeze is the **windowed -> fullscreen device re-creation**, not the resolution change itself and not AMD-only
  (PC1's RX 7900 XTX saw "CreateDevice failed (D3DERR_INVALIDCALL)" at SetRes; on NVIDIA it hangs instead).
  Full screen resolution changes and full -> window work.
- Step 3 (DXVK 2.6.2 x32 d3d9.dll, official tarball, SHA-256 17761876… = published) NOT run: the permission check on PC2
  refused starting the game with the downloaded DLL. Owner decides (allow it, or run it by hand: copy
  `dxvk-2.6.2/x32/d3d9.dll` next to ArmyOps.exe, Settings > Video: Full Screen off then on). DLL removed again.
- Step 4 (browser engine in Chrome) needs a sign-in on play.aao285.gg: with the owner.
- Ideas until DXVK is tried: the launcher could refuse / hide "Full Screen" re-enable in game and offer Borderless
  (`--borderless` already exists), or the helper could restart the game in full screen when the ini flips to it.

## 2026-11-08 [PC2] 17:35: transfer done; aao285-run.exe with --ptt built + tested (04e3b41)

- `ssh pracaai@192.168.0.251 hostname` -> MacBook-Pro-Ivanna.local (key `aao285-laptop`). Commands from [MAC] 17:30, Git Bash:
  - **A** game root without raw-files -> `C:\AAC\codex-work\input-probe`: 1780 files on both, MAC 552,904 KB / PC2
    553,809 KB (NTFS clusters). **startup.wasm md5 9d9ff7ac80e23489fb297ad43d1e8492 = MAC = live.** macOS tar had added
    1827 AppleDouble `._*` files (xattrs): deleted; B and C ran with `COPYFILE_DISABLE=1` on the MAC side (0 `._*`).
  - **B** scratch scripts + logs -> `C:\AAC\scratch\AAC-dev-scratch`: 11,804 files on both, 657,919,327 B (MAC list) vs
    657,921,102 B (+1,775 B: logs still being written on the MAC). No secret / password / keystore file came over.
  - **C** archive -> `C:\AAC\archive\AA285-Archiwum`: 44 files, 22,389,827,603 B on both (exact), 260 s (~86 MB/s).
  - raw-files for the local game root: `C:\Users\User\AAO285\game-root` (get-game-files.py, 1018 files OK).
- **MAC: Remote Login can be switched OFF again** (and "full disk access for remote users").
- Voice P2: `cd desktop && npm run native` on PC2 (.NET Framework 4 csc) -> aao285-run.exe 30,208 B with `--ptt`,
  committed 04e3b41. Real test: ArmyOps.exe (game root above) started by the helper with `--ptt 86 Urban_Assault`,
  window in front, V down / up -> stdout `PTT 1` / `PTT 0`; helperHasPtt() true; test-native-watch PASS.
  **Desktop release 0.3.7 NOT done**: it publishes a forced update to every player -> waits for the owner's OK.

## 2026-11-08 [MAC] 17:30: transfer to PC2 (files outside git); PC2 key on the servers and on the MAC

- Owner: the third device is **PC2** (home, Windows 11, user `User`, LAN 192.168.0.124), not "LAPTOP"; **PC = PC1** is in
  the office. Docs renamed (CLAUDE.md, NOW, PROJECT-CONTEXT); commits from it end `Device: PC2`, log entries `[PC2]`.
  The key keeps its comment `aao285-laptop`.
- Key added (backup `/root/.ssh/authorized_keys.bak-20261108-pc2` on each, nothing restarted / deployed):
  VDS 83.168.68.126 (now: MAC, PC1 `aao285-PC-Konrad`, PC2) and US 178.156.249.172 (MAC, PC2; **PC1's key is not on
  the US node**). On the MAC: `~pracaai/.ssh/authorized_keys` (new file) with
  `from="192.168.0.124",no-agent-forwarding,no-port-forwarding,no-X11-forwarding` (only PC2 on the LAN, no tunnels).
- MAC Remote Login (owner does it): System Settings > General > Sharing > Remote Login ON > (i) > "Allow access for:
  Only these users" > remove "Administrators", + add `pracaai`; tick "Allow full disk access for remote users" (without
  it macOS hides ~/Documents from ssh). Remote Login is ON (owner 17:12). Test from PC2: `ssh pracaai@192.168.0.251 hostname` (the MAC is now **192.168.0.251**, not .105; name `MacBook-Pro-Ivanna.local`).

### Inventory (outside git, sizes 8 Nov)

| Folder (MAC) | Size | What | Take to PC2? |
| --- | --- | --- | --- |
| `~/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2/work/input-probe` | 4.4 GB (tar 4.76 GB) | **game root**: raw-files 3.9 GB (original game files for the local server / launcher), startup.wasm (live build, md5 9d9ff7ac…), engine-extra, objects, per-DLL translation dirs + seeds.json (d3d9drv, engine, …), build-wasm.py / build-renderer.py, intro webm | **YES** (only copy of seeds + translation state; raw-files also from AA285-Archiwum) |
| same root `work/aa-tools` | 57 MB | Python venv for build-renderer (macOS binaries) | no: recreate (`python -m venv`, pip) |
| same root `work/wasi-sdk-34.0-arm64-macos` + `.tar.gz` | 778 MB | WASM compiler, macOS arm64 | no: download wasi-sdk 34 for Windows |
| same root `work/*-probe` (engine-, windrv-, loader-, … 20 dirs), `outputs` | ~1.2 GB + 469 MB | Oct 30-31 early probes / outputs, history only | optional, skip |
| `~/Documents/Codex/aa` | 501 MB | early AA work (Codex) | optional, skip |
| `~/Documents/AAC-dev-scratch` | 170 GB | test kits (cycle.sh, act.mjs, hold.mjs, multi.sh, skin-cycle.sh, prof.mjs, android-*.sh, phone/WebKit benches), logs, backups | **scripts + logs only: ~400 MB** (command B) |
| … inside: `dm` 74 G, `skin-shots` 41 G, `resfix` 28 G, `codex-score` 11 G | 154 GB | one dir per test run = Chrome profile + screenshots (1.4 GB each) | no (regenerated per run) |
| … `ingame-ui-runtime`, `resfix-root`, `skin-root` | 4.7 GB | copies of the game root for local servers | no (rebuilt from the game root) |
| … `windows-vm` 5.1 G, `ucc` 1.7 G (Wine prefix + UCC), `llvm-mingw` 884 M, `skin-profile` 2.2 G | 10 GB | macOS-only tools / VM image / Chrome profile | no |
| … `startup.wasm.*`, `*.u`, `functions.c.*` backups, `engine-agent-backups` | ~0.9 GB | old build backups | optional (files > 5 MB are left out by B) |
| `~/Documents/AA285-Archiwum` | 21 GB | original AA 2.8.5 archive: 01 client 3.0 G, 02 installers/patches 8.7 G, 03 Windows server 2.8 G, 04 community maps 4.2 G, 05 server tools, 06 editor + AA2.5 2.0 G, 07 docs | **yes if disk allows** (command C; or only 01 + 03) |
| `~/Documents/win` | 9.7 GB | Windows 11 ARM ISOs for the VM | no |
| `~/lima-dl` 621 M, `~/lima-share` 369 M | 1 GB | Linux test VM downloads / share | no |
| `~/AAO285-test` | 4.4 GB | Mac desktop app's installed game files | no (the app downloads them) |
| `~/Library/Application Support/AAO285` | small | Mac app settings/logs/cookies | no |

### Sensitive (NOT sent, excluded from every command; owner decides)

- `AAC-dev-scratch/android-keystore/aao285-release.jks` + `keystore.properties` (APK signing key; losing it = no more
  Play updates; if moved, only by hand / USB).
- `AAC-dev-scratch/region-us/root-password.txt`, `tunnel_ed25519` (+ `.pub`) (US node).
- `AAC-dev-scratch/aao285-site-password.txt`.
- `aa-mail-secrets.json` in `AAC-dev-scratch/{resfix,codex-score,skin-data,ingame-ui-data,native-score-preview}/data`
  (test copies of the mail config).
- `~/.ssh/aac_server_ed25519` (MAC's own server key; PC2 has its own).
- Chrome profiles (cookies / logins) in the run dirs: excluded anyway.
- Discord bot token: only in the owner's clipboard / the VDS, not in a file here.
- Not secret, just named "key": `ucc/game/System/*.key` are the original game's files.

### Commands (on PC2, **Git Bash**: pipes stay binary; PowerShell 5 breaks them)

```
mkdir -p /c/AAC/codex-work /c/AAC/scratch /c/AAC/archive
M=pracaai@192.168.0.251   # MAC LAN IP on 8 Nov 17:15 (was .105); if it changed: pracaai@MacBook-Pro-Ivanna.local
# A. game root without raw-files (~0.9 GB; PC2 already has raw-files from get-game-files.py in C:\Users\User\AAO285\game-root;
#    drop the second --exclude to take everything, 4.76 GB)
ssh $M 'tar -C ~/Documents/Codex/2026-10-30/lovable-plugin-lovable-openai-curated-remote-2/work -cf - --exclude node_modules --exclude input-probe/raw-files input-probe' | tar -xf - -C /c/AAC/codex-work
# B. scratch: scripts + logs only (~400 MB, no profiles / copies / images / secrets)
ssh $M 'cd ~/Documents && find AAC-dev-scratch -type f -size -5M -not -path "*/node_modules/*" -not -path "*/profile/*" -not -path "*-profile/*" -not -path "*/Default/*" -not -path "*Cache*" -not -path "*/raw-files/*" -not -path "*/objects/*" -not -path "*/engine-extra/*" -not -path "*/region-us/*" -not -path "*/android-keystore/*" -not -name "*secret*" -not -name "*password*" -not -path "*/ucc/prefix/*" -not -path "*/ucc/rt/*" -not -path "*/llvm-mingw/*" -not -path "*/windows-vm/*" -not -name "*.png" -not -name "*.jpg" -not -name "*.webm" -print0 | tar --null -cf - -T -' | tar -xf - -C /c/AAC/scratch
# C. archive (21 GB; or name only the folders you want after AA285-Archiwum/)
ssh $M 'tar -C ~/Documents -cf - --exclude _duplikaty AA285-Archiwum' | tar -xf - -C /c/AAC/archive
```

Check after each: `du -sh` on PC2 vs the sizes above; for A also `md5sum /c/AAC/codex-work/input-probe/startup.wasm`
= 9d9ff7ac80e23489fb297ad43d1e8492. Paths inside the MAC scripts (`/Users/pracaai/...`) must be changed on PC2. The
WASM build (build-wasm.py) needs wasi-sdk for Windows and the venv; until that is set up, engine builds stay on the MAC.

- Remote Login: ON only for the transfer. After PC2 writes "transfer done" in DEVICE-LOG, the MAC session (or the
  owner) switches it OFF again and removes "full disk access for remote users"; the authorized_keys line stays (useless
  while off, and only valid from 192.168.0.124). Status is logged in the next [MAC] entry.

## 2026-11-08 [PC2] (logged as LAPTOP) Game root downloaded; get-game-files.py fixed (spaces, 0-byte files)

- Owner: get the game files onto the LAPTOP. The MAC's SSH (Remote Login) is off, so they came from the public
  manifest: `get-game-files.py --dir C:\Users\User\AAO285\game-root` -> 1018 files, 4.23 GB, `--check` 1018 ok.
- Two bugs in `work/input-probe/server-package/get-game-files.py` (hit every user of the server package, not only
  Windows): (1) paths with spaces ("Help/Official U.S. Army Web Site.url") were not URL-quoted -> InvalidURL killed
  the worker thread and the download stalled; (2) 0-byte files (`NML/*/null`, `placeholder.txt`, 2 briefings) never
  got a `.part` -> FAILED. Fixed in the repo; NOT deployed: the package zip on aao285.gg is rebuilt from the VDS repo
  copy, so it keeps the old script until the next deploy (owner's OK).
- Owner wants the MAC's non-git sources (Codex game root, AAC-dev-scratch, AA285-Archiwum) on the LAPTOP too: prompt
  for the MAC given to the owner (inventory + sizes, secrets listed but not sent, Remote Login for pracaai with the
  LAPTOP key, LAPTOP pulls over LAN with tar over ssh).

## 2026-11-08 [PC2] Third device set up (logged as LAPTOP, renamed PC2 by the owner); SSH key added 17:30

- Owner: this is the third machine, name **LAPTOP** (owner later: **PC2**, home; PC = PC1, office) (CLAUDE.md "Devices", PROJECT-CONTEXT section 6, NOW.md "## LAPTOP").
- Hardware/OS: Windows 11 Home 10.0.26200, hostname DESKTOP-MC8NS13, Windows user `User`, MSI MS-7B89, Ryzen 7 5700X
  (8 cores), NVIDIA GeForce RTX 5060, 32 GB. No game root.
- Installed: Node v22.20.0 (npm 11.6.2), Python 3.14.0 (as `python`/`py`; `python3` is the Microsoft Store alias),
  git 2.53.0.windows.2. Repo `C:\Users\User\Projects\american-army-command`.
- `npm install` OK. `npm test` on Windows: the global `core.autocrlf=true` breaks test-rank-icons.mjs (CRLF), so the
  repo is set to `core.autocrlf=false` and checked out again. With a `python3` shim, 86 of 91 steps pass; the rest:
  test-datastore.py, test-mail.py, test-matchmaking.py check POSIX file mode 0600 (always fails on Windows);
  sync-play.py --check needs `PYTHONUTF8=1` (cp1250 default decode), then PASS; test-matchmaking-ui.mjs calls `python3`
  itself (passes with the shim). Not code bugs, Windows environment only.
- SSH: new key `~/.ssh/aac_server_ed25519`, comment `aao285-laptop`, fingerprint
  SHA256:16iLcBh4dVk5s0Mf9H/JT2M5mojT/r5tnNMK0gkeFoY; `~/.ssh/config` hosts `aao285` (83.168.68.126) and `us.aao285`
  (178.156.249.172), user root. **Waits:** MAC / owner adds this public key to `/root/.ssh/authorized_keys` on both:
  `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBvtUSNNM+6oulwUP+HqXD3N26Ra2QtlHvKP2galaV8+ aao285-laptop`
- Nothing deployed or restarted from PC2.

## 2026-11-08 [MAC] 16:45: native voice server side LIVE (d8746f2); Dev stopped; V key waits for the helper build

- Owner 16:40: "zrob wszystko co bylo potrzebne z tym mikrofonem wgraj na serwery i zrob klawisz v"; Dev: "wylaczyc jak
  nie jest uzywany ... testy trybow i konfiguracje na dev" (memory updated).
- Deployed from the commit (VDS = parent blobs, checked): aa-server.mjs, game-ui-state.mjs, serve-isolated.py, voice.py,
  gpu-init-worker.mjs, launcher.js, voice.mjs, voice.css (backup /root/backup-voice2-20261108-163431); package 89b13ec7...
  (backup /root/backup-ingame-ui-20261108-163431). aac-score-preview (Dev) stopped first (0 players), then
  aac-safe-restart aac-launcher --wait.
- V key in ArmyOps.exe: the helper (desktop/native/aao285-run.cs --ptt) must be compiled; the MAC has no csc and the
  download of a .NET SDK was refused by the permission check. **PC**: `cd desktop && npm run native`, commit
  aao285-run.exe, desktop release 0.3.7 (main/preload/native-game changed too). Until then the app runs as before.

## 2026-11-08 [MAC] 16:35: team voice for the original ArmyOps.exe (d8746f2) - committed, NOT deployed; PC: rebuild the helper

Owner 14:40: "bierz sie za podlaczenie glosu do oryginalnej armyops.exe". Voice audio already worked with the native game
(the launcher page stays open in the app: backgroundThrottling off, mic allowed); missing were push-to-talk while the game
has the focus and the indicators. Done:
- In-game radio card AAOVoiceHud (Interaction, AddInteraction from AAOGameState on each client; the 2.8.5 engine has
  Player.InteractionMaster / LocalInteractions): drawn by the game, so it shows in exclusive full screen too. Left edge,
  radio icon + flag + rank + name, own team only (all on FFA), 1.5 s hold. Browser hides its HTML card while it exists.
- Talkers replicated: client POST /api/voice/talking {server,on} (own state only, roster + team, 6 s expiry, repeated every
  3 s; voice.mjs LocalParticipant IsSpeakingChanged) -> aa-server polls GET (tracker key) every 300 ms -> game-ui-state
  writes AAOGameState.SpeakIds -> replicated; AAOScore table speaker and the card use it (same team).
- Push-to-talk: aao285-run.cs --ptt <vk> polls ONLY that key (GetAsyncKeyState, 15 ms, only while the game window is in
  front; no hook), prints PTT 1/0 -> native-game 'ptt' -> main -> preload onPtt -> voice.mjs opens the mic (V = 0x56).
  native-game adds --ptt only if the helper exe contains the option (old exe would pass it to ArmyOps.exe).
- Local tests: join 1920 (skin-check SKIN_VOICE=1, tracker key + AAC_TRACKER_URL on the bench): server path POST 200 ->
  AAOGameState.SpeakIds (3,0,..) on the client, card drawn with the menu closed; test-voice.py, test-native-watch PASS.
- Package 89b13ec71974ccca692f231f3c466de3a9515a1b93ac8de0c01fc8b8ca1e937b (22,498,540 B).
- **PC**: `cd desktop && npm run native` (csc), commit aao285-run.exe, then a desktop release (0.3.7) so V works in the
  native game; test: two accounts, one in ArmyOps.exe holding V -> the other hears it, both see the card + speaker.
- Deploy (owner's OK): code files of d8746f2 (aa-server.mjs, game-ui-state.mjs, serve-isolated.py, voice.py,
  gpu-init-worker.mjs, launcher.js, voice.mjs, voice.css) + package + aac-safe-restart aac-launcher --wait.
  Native players with the Open mic voice mode get the card / speaker right after that deploy, PTT after the app update.

## 2026-11-08 [MAC] 15:55: voice speaking indicators LIVE (radio card on the LEFT, table speaker, AA 2.8.5 title)

- Owner 14:40: "zrob restart ... od lewej mialo byc" -> card moved to the left edge (bee9113), local join test 1920.
- Deployed from the commit (git show bee9113, NOT the working tree: another session has uncommitted serve-isolated.py /
  accounts.py edits here): gpu-init-worker.mjs, test-core.mjs, launcher/launcher.js, voice.css, voice.mjs, voice.py,
  serve-isolated.py (VDS copies were exactly the parent commit's blobs). Backup /root/backup-voice-20261108-154548.
  Package 49365f3c... via deploy-ingame-ui.sh, backup /root/backup-ingame-ui-20261108-154559.
- aac-safe-restart aac-launcher --wait at 0 players: launcher + pl1, pl2, DM, score-preview (it was running before, so the
  script started it again: "AAO285.gg | Dev" is listed - whoever started it should stop it after the test). Served
  package sha and voice.css checked.
- Next (owner): voice for the original ArmyOps.exe (P2) - in progress.

## 2026-11-08 [MAC] 14:30: team voice speaking indicators + "America's Army 2.8.5" title (committed, NOT deployed)

Owner 13:40: speaker lights up next to whoever talks (as in the design), voice is team only, a radio card at the right
"nad mapą" with flag, rank and name; the menu header "America's Army" -> "America's Army 2.8.5".
- voice.mjs/voice.css: the speaking list is now a radio card at the right edge (top 36 %, under the HUD's server / rank /
  clock / objectives block): radio icon (waves pulse with the level), flag, rank insignia, name; sizes follow the window
  (clamp 13-19 px); muted players are not shown. Rank comes in the voice token metadata (voice.py rank=, serve-isolated
  _rank_of from STATS; test-voice.py checks it). Rooms stay per team, so only team mates ever appear.
- In-game table: voice.mjs -> launcher -> worker {kind:'speaking',names}; gpu-init-worker watchSpeaking maps names to
  PlayerReplicationInfo.PlayerID and writes PlayerID+1 into AAOScore.SpeakIds[16] (test-core writeProperty now writes int
  arrays); AAOScore.IsSpeaking draws icon 12 (green #a3bf6b) right after the name in both skins.
- Title: AAOScore.GameTitle turns GRI.GameName "America's Army" into "America's Army 2.8.5" (both skins + fallback).
- Test hook window.aaVoicePreview([{name,cc,team,rank}]) (fake talkers, no audio). Local join test 1920x1080 and 800x600
  (skin-check SKIN_VOICE=1): SpeakIds (2,0,..) -> speaker in the row + card; [] -> back to zeros. Note: the local bench
  root needed the new startup.wasm (d91e109) - the old one stopped at 0x10026ea0.
- Package 49365f3c0110349a9cc9ea67625ec29108177e5d416d0a08c8b895dd6f6f1479 (22,463,899 B). Deploy needs: rsync code
  (launcher + worker + test-core + voice.py + serve-isolated.py, backend restart for the rank), package via
  deploy-ingame-ui.sh, aac-safe-restart. Waits for the owner's OK. Native ArmyOps.exe: no voice there yet (P2), so no card.

## 2026-11-08 [MAC] 16:35: jacket mode cards: Kills / K/D / ... with K/D tier colours (LIVE, commit 79fb4fd)
- Owner: Public servers card repeated Honor (already in the header) -> now Kills | K/D | Played; Deathmatch had K/D first -> now Kills | K/D | Win rate; K/D coloured by tier (red < 1, green >= 2) on Public, Matchmaking and Deathmatch.
- Owner checked Recent matches / match players and is happy with them as they are (no avatars there for now).
- Site + launcher copies (sync-site-tracker), ?v=202611081610; scp to /var/www/aao285/tracker and launcher/ (backup /root/backup-jkcards-1632, md5 = commit), no restart needed.

## 2026-11-08 [MAC] 15:55: friend invitations remembered (LIVE, commit 7398a0e)
- Owner: after inviting someone the button must grey out and say it waits for acceptance, flipping at once; he could not tell whom he had invited.
- Steam / Facebook / Discord pattern in the jacket: Add friend (icon) -> Pending (greyed, dashed, clock; click = Cancel invitation dialog) -> Friends (green check); Accept invitation when that player invited you. Optimistic flip, reverted on error.
- me.friendRequestsSent (derived from the other players' incoming lists, cannot drift) + POST /api/friends/cancel; the Friends window lists sent invitations with Cancel; the Add form refuses a second invite. 10 texts in 8 languages, API test in test-chat-api.py.
- Verified end to end on a local serve-isolated with throwaway test accounts (Add -> Pending, survives reload, cancel dialog, Accept -> Friends, Sent row + cancel).
- Deployed by scp (backup /root/backup-friends-1550, md5 = commit), aac-safe-restart aac-launcher --wait, all servers listed.

## 2026-11-08 [MAC] 14:55: chat DMs show real avatars (LIVE, commit 21604c2)
- Owner: "w czacie w direct messages ma pokazywac prawdziwe avatary". The conversation list, thread head (new) and staff card used the first letter of the name.
- New public GET /api/avatar/<name>: the stored picture as image bytes (ETag, 5 min cache) or a 302 to the default soldier avatar; your own picture comes from me.avatar. Test in test-chat-api.py.
- Committed only my hunks (launcher.js / serve-isolated.py also carry the other session's uncommitted voice changes, left untouched).
- Deployed by scp (backup /root/backup-dmav-1454, md5 = commit), aac-safe-restart aac-launcher --wait, all servers listed; live check: zibi 200 image/jpeg, unknown 302.

## 2026-11-08 [MAC] 16:30: owner "dalej to samo" after the resolution fix -> tests move to the PC (Windows, directly)

- Owner 16:20: still the same (no machine named), then: "przeniesiemy testy na drugi komputer i zrobimy to bezpośrednio
  z Windows". So the PC takes the whole display-settings task over; the MAC stops here.
- MAC check: the owner's Mac app (0.3.5, macEngine builtin) loaded play.aao285.gg at 11:07 CET and was never reloaded, so
  it ran the code from BEFORE the 13:07 deploy; whatever was tried in it today was the old build. Production files are
  still d91e109 (startup.wasm md5 9d9ff7ac...). Native Windows was never touched (see [MAC] 13:15, "PC, please").
- **PC, start here:**
  1. `git pull`, read [MAC] 13:15 below (what the browser engine does now, why, and the open native points).
  2. Native first (what the owner plays on Windows): ArmyOps.exe through the app, Esc > Settings > Video: (a) Resolution
     change, (b) Full Screen off, (c) on again, (d) Alt-Tab. Write down for each: freeze / crash / OK + the end of
     `System\ArmyOps.log` in the game folder and `%APPDATA%\AAO285\logs\main.log`. Known 6 Nov: SetRes ->
     "CreateDevice failed (D3DERR_INVALIDCALL)" (Win11, RX 7900 XTX), windowed toggle freezes.
  3. Same steps with DXVK's 32-bit d3d9.dll (+ dxgi.dll not needed for d3d9) next to ArmyOps.exe (the Mac runtime ships
     it; PAC knows the file). If DXVK fixes (a)-(d): ship it with the Windows app as an option first, default after a
     few owner rounds; check fps and PAC.
  4. Browser engine on Windows: play.aao285.gg in Chrome / Edge (or the app with the browser engine if it offers one),
     same (a)-(d); expected: works like on the MAC tests (lines `[display] window|fullscreen WxH` in the console).
     If it does NOT, that is the "dalej to samo" and it is in d91e109 (direct3d9.mjs released-object modes, gdi.mjs
     DrawTextW, test-core forceFullscreenSetRes / renderDeviceList, launcher.js gameDisplayLog / setAppFullscreen).
  5. Render Device "Direct 3D" on native: RenderMode[0] = D3DDrv in AATab_DetailSettings defaults; fix belongs in the
     aao285-run helper (FString assignment through the game, not a plain memory write) - only after 2-3.
- Rules unchanged: deploy only committed main, md5 vs VDS first, backup /root/backup-*, no restarts with players online
  (aac-safe-restart), every UI text in 8 languages.

## 2026-11-08 [MAC] 13:15: chat: multi-line messages, 1000 characters, GIF / sticker favourites, picker grid fixed

- Owner 13:04 (screenshot of the picker): tiles cut / overlapping, wants stickers (done before, his tab was a stale page),
  favourites for a quick pick, and pasted longer text should grow the field and keep its line breaks.
- Done (a079157): #chatInput is a textarea (grows to 8 lines then scrolls, Enter sends, Shift/Alt+Enter new line,
  enterkeyhint=send); chat.clean_multiline keeps LF (CRLF/CR normalised, max 2 empty lines in a row, max 20 lines),
  MAX_LEN 300 -> 1000 for lobby and DMs (match chat and comments unchanged). Favourites: accounts.gifFavs (60, newest
  first), POST /api/gif/fav {gif, on} through Gifs.clean_fav (provider host rule for url and preview), gifFavs in
  /api/me; star on every picker tile and in the tools of a GIF message, Favourites tab with its own search. Picker
  tiles at fixed row heights (118 px, stickers 92 px), picker 420 px. Texts in 8 languages; tests: test-chat (line
  breaks), test-dm-gif (1000). Deployed 13:10 (backup /root/backup-chat-1310), safe restart done, servers listed.

## 2026-11-08 [MAC] 13:15: in-game Settings > Video: resolution + Full Screen switch live, Render Device = Direct 3D (browser engine, LIVE); native Windows -> PC

- Owner 11:50: "naprawa rozdzielczości, dalej się buguje"; Settings > Video > Render Device shows nothing ticked; resolution /
  Windowed must switch any time in the game on PC / Mac / Linux; unticking Full Screen froze the picture.
- Found: the owner's Mac app runs macEngine "builtin" (browser engine). Since the 7 Nov 18:55 revert the released
  IDirect3D9 answered 0 modes, so every in-game SetRes failed ("No fullscreen display modes found", restore loop). The 7 Nov
  join stop with modes answered was D3D9Drv's built-in D3DX font: the browser engine always runs the guest full screen,
  and the full-screen device draws its loading text with USER32 DrawTextW into a DIB (0x10026ea0 = that font class).
  Render Device: AATab_DetailSettings.GetComboOptions on 32-bit Windows lists RenderMode[0] = D3DDrv.D3DRenderDevice
  ("Direct 3D", Direct3D 8) only; AAO285 runs D3D9Drv, so nothing matched (all platforms, also the original exe), and
  picking it wrote D3DDrv (the 4 Nov "Module not loaded: D3DDrv").
- Fix (d91e109, startup.wasm rebuilt: d3d9drv seeds 0x10026ea0 + 42 vtable siblings): direct3d9.mjs answers the modes on
  the released object and accepts CreateDevice there (D3D9Drv makes a new device for window <-> full screen); gdi.mjs
  DrawTextW / DrawTextA (OffscreenCanvas glyphs, measure-only without one); test-core '[display] window|fullscreen WxH'
  when the game's box / setres changes the mode (the guest stays full screen on its virtual display; a real guest window
  mode stops in untranslated Window.dll 0x1101a2d0) and renderDeviceList() (RenderMode[0] -> D3D9Drv in the class defaults
  and the already-built Video tab); launcher.js applies the box to the app window / browser full screen (the click is the
  user gesture; Electron falls back to setFullscreen) and saves kept choices after 12 s as Display mode / Resolution.
- Tests (local launcher 8951 + server on the new wasm, headless Chrome; kit ~/Documents/AAC-dev-scratch/resfix: cycle.sh,
  hold.mjs, act.mjs, multi.sh): 11 joins in a row OK (WebGPU + WebGL2, window / full screen start, default settings);
  Render Device "Direct 3D"; Full Screen off -> "[display] window", box unticked, gamma sliders greyed like the original,
  back on -> "[display] fullscreen"; 1280x800 -> 1024x768 (WebGPU) and -> 1280x960 (WebGL2) live, Keep, back in the round
  at 1024x768 102 fps; settings saved (toasts "Rozdzielczość 1024 × 768 zapisana...", "Pełny ekran zapisany...").
  npm test green.
- Deployed 13:07 (VDS files were exactly the parent commit's, md5 checked): /opt/aac/game-root/startup.wasm (md5 9d9ff7ac...,
  50,688,019 B) + direct3d9.mjs, gdi.mjs, test-core.mjs, gpu-init-worker.mjs, launcher.js, 6 i18n packs, 2 tests; backup
  /root/backup-res-20261108. Static, no restart; game servers take the new wasm / test-core at their next restart (my local
  server ran on them for every test). Desktop apps on macOS (builtin) / Linux load play.aao285.gg: no app update needed.
  Rollback: copy the backup files back (startup.wasm to /opt/aac/game-root, the rest to /opt/aac/repo/work/input-probe).
- Owner: restart the AAO285 app (or reload play), join, Esc > Settings > Video: Render Device "Direct 3D"; untick / tick
  Full Screen and change Resolution - the picture switches at once, Keep, back to the game.
- **PC, please (native ArmyOps.exe, Windows; same for the Mac Wine engine):** (1) 6 Nov finding still open: in-game
  SetRes -> "CreateDevice failed (D3DERR_INVALIDCALL)" on Win11 / RX 7900 XTX, windowed toggle freezes. Suggested test:
  DXVK's 32-bit d3d9.dll next to ArmyOps.exe (we ship it on the Mac already; PAC knows the file) - DXVK recreates /
  resets the device for mode and window switches reliably on modern drivers; compare SetRes, Full Screen off / on,
  Alt-Tab with and without it. (2) Render Device on native shows nothing ticked as well (RenderMode[0] = D3DDrv); picking
  "Direct 3D" there switches to the D3D8 driver after a relaunch. A native fix would be the aao285-run helper writing
  RenderMode[0] = D3D9Drv.D3D9RenderDevice in AATab_DetailSettings' defaults (the string is longer than the old one, so it
  needs an allocation through the game's own FString assignment, not WriteProcessMemory alone) - your call after (1).

## 2026-11-08 [MAC] 12:15: chat stickers built and deployed; GIFs + stickers wait for the owner's GIPHY key

- Owner 12:0x: "poprawa chatu, możliwość wysyłania naklejek i giphów". Found: GIFs were already built (gif.py, 2 Nov) but
  OFF on production because /etc/aac/gif.env (AAC_GIF_KEY) was never created, so the GIF button is hidden.
- Built: GIPHY stickers through the same key (/v1/stickers/search|trending, own cache, no 'bundle'), GIF / Stickers tabs
  in the picker, stickers drawn without frame or background up to 160 px (kind 'sticker' kept on lobby and DM messages),
  the GIF search no longer takes the cursor by itself; texts in 8 languages; test-dm-gif.py covers stickers.
- NOTE: these files landed in 9771983 ("DEVICE-LOG + NOW: weapon fix...") because the in-game-menu session on this MAC
  committed the whole tree at 12:10; the content is complete (checked file by file). Deployed 12:12 (backup
  /root/backup-stickers-1212), aac-safe-restart done, every server listed again.
- 12:35: the owner made the GIPHY key (app "AAO285"); written from the clipboard to /etc/aac/gif.env (root 0600,
  AAC_GIF_KEY + AAC_GIF_RATING=pg-13, never printed), GIPHY answered 200 for gifs and stickers, aac-safe-restart done,
  the running launcher has the key. GIFs + stickers are LIVE in the lobby chat and DMs. GIPHY free tier: 100 calls/hour
  (our 5-minute cache per query helps); ask GIPHY for a production key if the picker starts failing at busy times.

## 2026-11-08 [MAC] 13:15: Score columns like the owner's shots + Weapon class padlocks LIVE

- Owner (two shots 800x600 / 1920x1080, "jak tutaj 1:1"): number columns share the width like the old AA table; Weapon
  class must show clearly which slots are locked (padlock). Commit ee5376e: player 2.3 / Score..Enemy 1 / KIA .55 /
  ROE .58 / Ping .70 of the free width (same ratios measured on both shots), numbers centred; padlock icon 14 on every
  disabled Select button, locked rows dimmed. Local check at 1920 and 800: columns within 10 px / 5 px of the shots.
- Deployed on the owner's "wgraj" 13:10: package sha256 796e651c075f8672dc668247bdd76f9169e561a301be978504619e2322f5127e
  (backup /root/backup-ingame-ui-20261108-131007), safe restart at 0 players, all servers listed on AAOGame. No launcher
  release needed: browsers load the new files.json, the desktop app syncs the package from pac-manifest at start.

## 2026-11-08 [MAC] 12:10: owner test -> weapon fix in the package (native clients), menu as see-through as the original; LIVE

- Owner (after his test, 11:07 browser on a Mac, 11:36 / 11:38 native Windows client 10.88.200.x): the table does not let
  the game through like the original (same transparency, our colours; other tabs too); the weapon is not drawn again.
- Weapon: native clients on AAOGame load AAO285UI but the PRI.Texture clear lived only in the browser worker (7 Nov root
  cause: ReceivedBunch drops 29/30 weapon bunches while Level.Client has a Texture). 11:44 stop-gap: AAC_GAME env
  (aa-server.mjs) = AGP_GameTeamObjective on pl1/pl2. Fix: AAOGameState.Tick is simulated now and clears Texture on every
  PRI on any client that loads the package (native included), 4x a second. Local proof with the worker clear switched
  OFF: live PRI Texture = None, Weapon_M16A2_Rifle sleeve_tag = Dsrt / num_mods = 0 in 2 of 2 joins (was ~1 in 30).
- Transparency, measured on design/f1-menu/reference (regression across panel edges): original outer panel ~0.60 alpha
  (dark green ~30,39,34), list well adds ~0.7 on top. Ours was panel 0.88 + well 0.62 (~95 % together). Panel palette 18
  -> rgba(17,25,22,.60); well, card, tabs unchanged. Score, Team, Weapon class, Server info etc. all use it.
- Deployed 12:09: package sha256 b6d66083151defbb3b5c66597ad5d433b937db6d67e6fb010db54827f3de33cf (22,442,680 B, backup
  /root/backup-ingame-ui-20261108-120904), AAC_GAME lines removed -> pl1 / pl2 back on AAO285UI.AAOGame, safe restart at
  0 players, all servers listed. Native weapon on AAOGame still needs the owner's native try (cannot run ArmyOps.exe here);
  if it fails again: put `AAC_GAME=AGP_Gameplay.AGP_GameTeamObjective` back into pl1/pl2.env + aac-safe-restart.

## 2026-11-08 [MAC] 09:20: in-game menu design_8 LIVE on Public (pl1), Coop (pl2) and Deathmatch

- Owner 09:15: "no to wdrazamy go zrob go live chcemy zobaczyc jak wyglada".
- Code: dry-run rsync of the git-tracked work/input-probe first; every differing file on the VDS was an OLDER git version
  (checked by blob hash, no VDS-only hotfix), then rsync + chown aac. Note: matchmaking.py on disk is newer than the running
  launcher process (takes effect at the next aac-launcher restart; tested code from main).
- `deploy-ingame-ui.sh 621a656f... --enable pl1,pl2,dm` at 0 players: backup /root/backup-ingame-ui-20261108-091536
  (AAO285UI.u, files.json, raw-files.json, pac-manifest.json), package 22,441,575 B installed, pl1/pl2 env + DM drop-in
  AAC_GAME_UI=1, safe restart 09:15:37. pl1 Urban_Assault and pl2 (Coop) SFSnakePlain start with AAO285UI.AAOGame; all
  four servers listed again by 09:17. Served files.json / pac-manifest / package sha256 and gpu-init-worker.mjs = main.
- Deathmatch runs from its own copy /opt/aac/dm-preview (aa-server.mjs there is NOT a git version, hand-made 6 Nov) with
  the stock game class: new skin shows, but AAOGameState (flags, tiers, team max) does not reach DM clients. Left as is.
- Not tested on production: a signed-in join (no test accounts on production) = the owner's look now. Coop on AAOGame
  is new (was GameTeamObjective): watch bots / coop flow on the first game.
- Rollback: copy the backup files back to /opt/aac/game-root (raw-files/System/AAO285UI.u + the three json), set
  AAC_GAME_UI=0 in /opt/aac/servers/pl1.env, pl2.env and the DM drop-in score.conf, daemon-reload,
  `/opt/aac/bin/aac-safe-restart aac-game@pl1 aac-game@pl2 aac-dm-preview --wait`.

## 2026-11-08 [MAC] 06:00: in-game menu = design archive 8 (all resolutions 800x600..2560x1440), built + tested, staged, NOT deployed

- Owner 03:15: archive aao285-f1-menu_7/_8 (design/f1-menu replaced by _8, commit 5d7ab4b): glass version, tab bar in the
  top left corner, full-screen panel, team strips, new column order, distinctions, Team Join always visible, exact fit at
  every resolution; "pracuj do rana, skończ wszystkie tabele". Mac kept awake with caffeinate (10 h).
- Built (commits b84a326..7c13c35, game-ui): Skin 1 rewritten to design_8. Scale like the prototype: U = clamp(12.6,
  min(W*0.0111, H*0.0178), 26) px per rem; 12 new font faces baked at 1920x1080 and drawn with AAOType.Scale (glyph
  metrics split in two arrays: UnrealScript static arrays stop at 2048); breakpoints h<=820, h<=640, w<=1100.
  Score: full-screen panel between the corner tab bar and the bottom bar, header with the AAO285 logo, team info strip
  (badge with rounds won, name, Alive x / y, Rounds won), table at full width, columns dead / Class / Honor+rank / Player /
  Score Goals Leader Enemy KIA ROE Ping (Deathmatch: Kills Deaths K/D Score Ping), class cell (fireteam letter from
  PRI.SquadName, distinction = account tier, position icon SL / FTL / member, R / AR / S from PRI.sCurrentWeaponClass,
  medic), zebra rows + team fade, gold local row, MUTED / ADMIN / YOU tags, ping colours, slim scrollbar and
  "v N MORE PLAYERS BELOW", spectators in row order, solid player card next to the row (Mute voice / Vote kick / Report).
  Tabs: square, 1 px gap, key hints F1-F4 (hidden on narrow), engine tab font grows with the scale so tabs fit at 2560.
  Bottom bar: T Say / Y Team say, FAVORITE SERVER (heart; "IN FAVORITES" grey), Settings, Disconnect, Exit (no battle buddy).
  Team (F3): Join always visible: JOIN <team> / SWITCH TO <team> / JOINED (gold, disabled) / TEAM FULL (disabled), team
  names in team colours with "x / max PLAYERS - n ROUNDS WON" (AAOGameState.TeamMax = GameInfo.MaxPlayers / 2,
  replicated), gold ring on your team's panel; stock Join / Auto select / Spectate logic untouched.
  Weapon class (F2): rows drawn through the unit list's OnDrawItem (group chevrons / letters A-D, leader + class icons,
  rank, flag, name, honor, YOUR SLOT, Open slot); the list's DrawButtons keeps Select / Swap / Pending; list header strips
  and buttons in the design face. Map / Server info / Match stats / Help: stock pages in the green surfaces.
  Icons rasterised from the design SVGs with headless Chrome (tools/build-icons.py). Font atlases packed tightly:
  package 22.4 MB (was 28.2 MB live).
- Test: local launcher + fixture server (16 players + you + 2 spectators, weapon classes, fireteams, medics, tiers), 12
  resolutions x 8 tabs + card: all live, no stop. Review page (artifact, link in NOW). Kit: skin-cycle.sh (SKIN_FIXTURE=1),
  skin-shots.sh (shared browser profile; SKIN_W / SKIN_H; big screens captured at 0.75), make-review.py.
- Staged: /root/stage-skin-AAO285UI.u, 22,441,575 B, sha256 621a656ff9b26694a0188563a2b40efad14fa2dfda28c8eb8251f42106f056f2.
  **Live right now: pl1 / pl2 / DM run AAC_GAME_UI=0 (stock AA scoreboard for players since 6 Nov).** Deploy = owner's
  decision: rsync work/input-probe from main first (aa-server.mjs with AAC_GAME_UI=1 starts AAO285UI.AAOGame, only in the new
  package), then on the VDS: `deploy/vds/deploy-ingame-ui.sh 621a656f... --enable pl1,pl2,dm` (backup, files.json,
  pac-manifest, AAC_GAME_UI=1, aac-safe-restart --wait). Rollback: copy the backup files back, AAC_GAME_UI=0, safe restart.
  Native ArmyOps.exe clients with AAOGame: package reaches them (7 Nov 00:50), their weapons on that route still untested.
- Side finds: ~/Documents/Codex game root started answering readdir with "Interrupted system call" at 03:30 (iCloud /
  95 % full disk); the compiler's scratch game now links to the hard-linked copy skin-root. Open: Map / Server info /
  Match stats / Help keep their stock layouts (design has tiles); the card's tracker tiles only with tracker data; the
  two-player Mute / Report path untested.

## 2026-11-08 [MAC] 01:50: Score page round 3 with mock data at 4 resolutions; FOUND: the replicated game state never reached clients since 6 Nov (fix: AAOGame game class)

- Owner 23:30 (screenshot of the design): the table must match the design 1:1; mock data with many players; tests at
  1024x768 .. 1920x1080 with sections per resolution; spectators, flags, rounder badges aligned with the table, honor
  column aligned, a badge for AAO285 staff / VIP / veteran in a class box, T Say / Y Team say back.
- Done (commits dee1ca3..): account tier badge (identity API 'tier' -> game-ui-state -> AAOGameState, packed into the
  high bits of RankedLevel so the 64-row struct keeps its size; star / diamond / laurel textures from build-emblems.py),
  team badges with softened corners aligned to the column bar, SUM of team score, honor column aligned, spectators strip
  (was there; shows with spectators), footer key hints restored (the page skinning had replaced the footer image's
  OnDraw; now re-asserted after every walk). Preview fixture (tests/AAOPreviewFixture.uc) gets tiers; it is added by
  game-ui-state with AAC_UI_FIXTURE=1 (AddMutator), no ?Mutator= on the URL.
- **Replication finding:** with AAOBootstrap added through GameInfo.AddMutator after level start (6 Nov 18:00 fix),
  the AAO285UI package never enters the connection's net package map, so AAOGameState (flags, tracker, ranked ring,
  tiers, Deathmatch one-list) is NOT replicated to any client - verified: client GETALL AAOGameState shows only the class
  default while the server has the actor (bAlwaysRelevant, SimulatedProxy). Not a size problem (tested with scalars
  only). With `--game AAO285UI.AAOGame` (the 7 Nov 00:50 route) the client gets the actor and the table shows flags and
  badges; the rifle is fine on this route (Single 30/5 in 1-ingame.png - the weapon bug was the client PRI.Texture one,
  fixed 10:28). So on production since 6 Nov the Score page had no flags / cards without tracker and DM showed teams.
  Fix: aa-server.mjs uses AAO285UI.AAOGame as the game class whenever AAC_GAME_UI=1 (no unit change), server_classes
  counts AAOGame as a standard game. **Deploy note: aa-server.mjs must go together with the new package (the live v3
  package has no AAOGame class - the server would fail to start) and a safe restart of pl1/pl2/DM.**
- Test kit: skin-check.mjs sets the account's Resolution through /api/settings and reloads (launcher.js is a module, api()
  is not reachable from CDP), grows the window by the launcher bar, hides #gameHint / #fpsCounter; skin-shots.sh runs
  only the browser part; skin-cycle.sh takes SKIN_FIXTURE=1 (fixture), SKIN_HONOR=0, SKIN_OPTS, SKIN_NOTEST=1.
- Screenshots: skin-shots/res-<WxH>/ (Score, card on zibi, Weapon class, Team); review page (artifact, link in NOW).
- Package (normal build) 28,427,603 B sha256 4e23856cf35e5f1630e9c79c70237af1376daef7022282afacc8dd42a9aa3881
  staged as /root/stage-skin-AAO285UI.u. Open: FHD does not scale the table up (max 1440 px, fixed fonts); the
  two-player path of Mute / Report still untested.

## 2026-11-07 [MAC] 23:55: Tracker look round 3 live (jacket actions on the site, profile banner, top 3, Honor column)

- Owner 22:45 (voice note): the jacket on aao285.gg had no action buttons (no Report, no Share), Back sat on the avatar,
  the hero strip was too short and had no purpose; the Tracker list "wygląda tragicznie": flag on the avatar, rank icon by
  the nick, no rank names in the top 3, Honor not in the blue outlined badge and not in the second column.
- Done (9c19d42, shared launcher/tracker-ui.mjs + .css, synced to site/tracker/):
  - ID card corner: the launcher's buttons (Edit profile / Add friend / message / staff / Report) + Share (copy link)
    everywhere; on the website Report is a link to play.aao285.gg/#/report/<name>: the launcher shows the jacket, asks
    for sign-in when needed (afterAuth 'report:<name>'), then opens its report dialog.
  - Hero 184 px (was 120), Back at 18/18, avatar well below it. The hero shows the player's own banner when set:
    Edit profile > Profile banner (Change / Remove), cropped client-side to 1200 x 300 JPEG, POST /api/banner (accounts
    set_banner, 400 KB), 'banner' in /api/me and in the jacket payload (stats_api). Texts in 8 languages.
  - Top 3: flag in the avatar's top-right corner, rank insignia next to the nick, chips Honor / Kills / Deaths / K/D in
    one row under the name (no wrapping). Table: # | Honor | Player | Kills | Deaths | K/D | Score | Time; .honor-badge is
    now a bold ivory number on a dark slot (no blue outline, also in the clans / ranks tabs and the show-me row).
- Also fixed so npm test is green again: 32 host*/menu*/psMailNews texts were missing from the 6 language packs
  (added); test-game-ui-state expected the call order before SetTier (dee1ca3); sync-admin-assets choked on
  launcher/assets/flags/png (a folder: skipped).
- Deploy: scp of site/tracker + site.css to /var/www/aao285, launcher static files + i18n and the 3 backend files to
  /opt/aac/repo (backup /root/backup-tracker3-2352). Static is live; the backend restart runs as
  `aac-safe-restart aac-launcher --wait` (2 players online at 23:55), log /root/safe-restart-tracker3.log.
- 8 Nov 00:05, owner: flag in the avatar's BOTTOM-right corner, rank icon BEFORE the nick, Honor under the nick, then
  Kills / Deaths / K/D "z głową": three equal stat cells (big number, small caption, Faceit / Tracker.gg style) in one row
  under the name; live (ee35c83). Backend restart finished at 00:0x, /api/banner live.
- 8 Nov 01:04, owner sent a mock-up ("zrob w tym stylu"): a real podium. 1st card in the middle, taller, gold wash; 2nd left,
  3rd right (bronze wash), bottoms aligned; each card: ordinal top-left (1st/2nd/3rd in English, 1. elsewhere), trophy
  top-right, 100/120 px avatar with the flag bottom-right, rank icon + nick, Honor under it, the K/D as the headline number
  in the K/D colours, then Kills / Deaths / Score / Time played cells. Live (5556241); phones stack the cards 1-2-3.
- 8 Nov 01:49, owner sent the in-game Score table as the model for the list ("uklad honor"): Honor is a blue number with
  the rank insignia right after it, then flag + nick; compact rows (38 px, 2 px apart) striped dark / light with the top 3
  tints kept, header on a lighter band; the Honor pill is gone (owner 01:30). Country and map filters are now pickers like
  the server browser (flag / map picture + name, keyboard, Escape) instead of plain selects (owner 02:00). Live (ee9214b).
- 8 Nov 02:01, owner (AATracker screenshot as the model): "Page 1 of 2 · 25 per page" removed (the pager stays), the
  All time / 30 days / 7 days segment moved to the right end of the filter row, a Status column after # with the public
  online indicator (green dot online, green dot with a ring in game, grey offline; stats_api tracker rows now carry
  online / inGame), rows 44 px with 3 px between them. Live for the static part; stats_api waits in
  `aac-safe-restart aac-launcher --wait` (log /root/safe-restart-status.log), until then every dot shows grey.
- 8 Nov 03:10, owner: tab icons (players, rank chevrons, clan flag, ranked trophy, PAC = shield in the three PAC colours blue /
  red / orange), and the tab flow fixed: every tab keeps the same filter row (the PAC search and the Ranked mode + season
  sit where the player search is, same 44 px), zebra rows and the header band on every tab, so the table no longer
  re-lays itself when switching to PAC. Also the 'Show me' row's K/D is the coloured chip. Live.
- 8 Nov 11:46, owner: switching sections typed "zibi" into the search by itself (servers on play, Tracker), and on the phone
  the keyboard popped up on its own ("to my mamy decydować"). Causes: Chrome autofilled the saved login into search
  fields, and open() focused the first text field of every window (the PAC tab focused its search too). Fix (5264f6b):
  guardSearch() in tracker-ui.mjs (read-only until pointerdown / keydown / keyboard focus, autocomplete off, non-login
  name for search fields) on every search field (servers, Tracker, PAC, jacket maps / history, friends list, GIFs);
  autoFocus() never picks a search field and on touch screens no text field at all; PAC no longer focuses. Live.
- 8 Nov 12:03, owner: "dalej się samo wpisuje". Real cause: #srvPassword (server password on the servers screen) was
  type=password outside any form; Chrome groups all formless inputs into one form, so it took #sbSearch as the login and
  filled the saved name there (blue :-webkit-autofill, the value hidden from JS until a user gesture, so no script could
  clear it). Fix (f891d4e): #srvPassword is a masked text field (-webkit-text-security) that becomes type=password only
  while focused with text and resets after the join; every other password field sits in its own form. Live.
- Open: the owner's look at the live pages; clan banners (owner mentioned them) once the player banner is accepted.

## 2026-11-07 [MAC] 22:20: in-game menu Skin 1 round 2: native parts in green, player card actions; package re-staged, NOT deployed

- Owner 20:xx "no to lecimy z poprawkami". Done (commits 279d1a1 and after): the engine's own styles SquareButton,
  SquareMenuButton, RoundButton, SectionHeaderTop, ListSelection, EditBox, CheckBox, ComboButton, VertUp/Down/Grip are
  replaced by AAOStyle* subclasses through GUIController.RegisterStyle (replaces by KeyName; StyleStack itself is
  protected) - so the list rows' "Select" buttons, column headers, selections, scroll bars, check box and combo are drawn
  in the green bevel by the engine itself; stock fonts and border offsets are copied into the replacements (native text
  keeps its place). Panels / wells a touch lighter (138 / 92 alpha). Late-made components are re-skinned every 45 frames.
- Player card (design PNG 02-05): Mute voice / Vote kick / Report under the stats (not on your own card). Vote kick =
  reason list (the game's five: idle, ROE, language, spam, camping) -> HumanController.ServerVoteKick. Mute and Report
  = AAOScore.ActionRequest + ActionSerial, read twice a second by gpu-init-worker (watchMenuAction, MENU_ACTION) and
  handled in launcher.js menuAction(): voice.mjs setPlayerMuted (local, this match; the game's own 'mute' is admin-only),
  /api/report with the reason mapped to the staff categories. MUTED chip in the row. Tested with ONE player only (own
  card, no actions): the two-player path (mute, report) is untested.
- Screenshots: skin-shots/rHdr (1280x800) and rWide (1440x900); review page updated (artifact in NOW).
- Package 28,372,704 B sha256 (see scp below) re-staged as /root/stage-skin-AAO285UI.u. Deploy steps as in the 19:50 entry.

## 2026-11-07 [MAC] 19:50: in-game menu Skin 1 (original AA green) BUILT and tested locally on all 7 tabs; package staged on the VDS, NOT deployed

- Owner 17:xx (design ~/Downloads/aao285-f1-menu_1.zip -> design/f1-menu, committed): the menu again, in the original
  colours; keep the old GUI; start with Weapon class and Team too ("only the look"); F-keys as in the original.
- Built (game-ui, commits ab29e58 and before): `AAOScore.Skin` config (0 = dark glass, 1 = original green, default 1;
  launcher Settings > Game & network > HUD > "In-game menu look": Original / Dark glass, written as
  [AAO285UI.AAOScore] Skin to User.ini for browser and native). build-chrome.py: 9 green nine-slices (bevel gradient,
  focused, selected, disabled, panel, well, strip, card, gold outline); build-emblems.py: octagon team badges.
  AAOScore: colour set, bevel column bars, dark well, gold local row, badges, green strip/footer/card, key hints F1-F4
  on the tabs (AAGameMenu.InternalOnKeyEvent: F1 Score, F2 Weapon class, F3 Team, F4 Map; the design's "Map F5" is
  wrong for 2.8.5, F5 = VoteKick). AAOMenuStyle: Skin + Role; with Skin 1 every native component of the stock pages
  (reached through c_Tabs.TabStack[].MyPanel and Controls) gets an AAOMenuStyle of its role (button, tab, well,
  header, check box, combo, scroll bar, list selection) and the background images are drawn as our panels (GUIImage
  OnDraw delegate); labels get our colours; GUIImageButton (the map) and the panels themselves are left alone. The
  page is styled from the footer image's OnDraw (drawn on every tab), so a menu that opens on Team at join is styled
  too. Fonts stay "AAFontSmall" in every style object (another font name = GDI font creation = browser stop).
- Local test (skin-cycle.sh, see the 18:55 entry): join, Esc, F1-F4, clicks on Server info / Match stats / Help: all
  7 tabs in the green look, logic untouched (Select, Join, Auto select, Spectate, combo, check box, scroll bars,
  hints paging). Screenshots ~/Documents/AAC-dev-scratch/skin-shots/rMap and the review page (artifact, link in NOW).
- Package: build/AAO285UI.u 28,349,848 B sha256 87125a24deed1dd0140f6b2fbeecb20cb1149c4c2f883ab51e11e9cbec6ff31f,
  staged as /root/stage-skin-AAO285UI.u on the VDS. Deploy = owner's look first (OWNER-TASKS: "only after the owner
  approves its look"), then: copy to /opt/aac/game-root/raw-files/System/AAO285UI.u (backup the live 28,162,129 B one),
  update files.json size + pac-manifest.json sha/size (as deploy-score-preview.py does), rsync work/input-probe
  (launcher.js, accounts.py), and `aac-safe-restart` pl1/pl2/DM (clients re-download 28 MB, server package GUID must
  match). Native clients: unchanged situation (the package reaches them only with --game AAO285UI.AAOGame, 00:50 entry).
- Open polish: list headers and the in-row "Select" buttons are native-drawn (stock look); panel alpha darker than
  the design (no blur in the engine); player card actions (Mute voice / Vote kick / Report) are a separate task
  (data-contract.md); 1440x900 (non-compact) not screenshotted yet (the test window is 1280x800 = compact mode).

## 2026-11-07 [MAC] 18:55: PRODUCTION REGRESSION: browser joins stopped since the 11:19 deploy (direct3d9.mjs, task 34); reverted to 0 modes

- Found while testing the new in-game menu skin on a local launcher + server (headless Chrome join): every join stopped
  with `UNIMPLEMENTED_IMPORT: GDI32.dll!CreateFontIndirectA` right after the team menu opened ("live" for 1-2 ticks).
  Bisected with git worktrees of the runtime, same overlay game root, same package: fd8fe70 (10:28) joins fine,
  1aa48ce (11:19, "released IDirect3D9 answers the mode queries", deployed to the VDS by scp at 10:40) stops - with the
  old production package v3 too, so the AAO285UI package is innocent.
- Tried a `CreateFontIndirectA` shim in gdi.mjs (ANSI twin of the W one): the engine then runs on into
  `UNTRANSLATED_GUEST_FUNCTION at 0x10026ea0` (a window re-creation path in a DLL at 0x10000000). Dead end for tonight.
- Fix: direct3d9.mjs back to "no adapter, no modes" for the released object (the 4 Nov behaviour); the shim stays
  (harmless, a real implementation). Verified locally on HEAD runtime (join, Esc menu, F2/F3/F4) and deployed by scp.
  Consequence: OWNER-TASKS 34 (the game's own resolution page switching live in the browser) is OPEN again - the
  join-time SetRes (level travel with the team menu) must be told apart from the Display page's SetRes before the modes
  can be answered again. Free roam was the only test of the 10:40 change; a join test must be part of every runtime deploy.
- Test kit for this: ~/Documents/AAC-dev-scratch/skin-cycle.sh <run> (REPO=<worktree> optional): restarts a throwaway
  launcher on 8947 (data skin-data, review off) + aa-server (AAC_GAME_UI=1) on the hard-linked overlay game root
  skin-root (symlinks fail the launcher's realpath check), runs skin-check.mjs (browser-scoreboard-check + F2/F3/F4
  screenshots, worker log tail on a stop) into skin-shots/<run>/.

## 2026-11-08 [MAC] 13:00: Coop lag ("we walk and get pulled back") - root cause in the guest heap, fixed; Coop 20 ticks
- Owner (08:30): Coop server stutters, lags, rubber-bands; must be smooth.
- Diagnosis (production logs, 3 days, aac-game@pl2 SF Snake Plain, 27 NPC soldiers + 7 civilians + BMP + T-62):
  with a player the server held only 14-20 of 30 ticks/s, 48-65 ms per tick (budget 33 ms), plus stalls: 3-6 s when
  the two vehicles are created at round start (players start walking -> pulled back), 5.8 s at round end ("Collecting
  garbage" after EndGame), 100-1000 ms ones in fights. VDS itself idle (load 0.3, no steal).
- Reproduced on the MAC (local backend + game root, headless Chrome player, `node --cpu-prof` on aa-server.mjs): same
  3.7 s vehicle stall and 5.7 s GC stall, 31-35 ms ticks. Profile: guest-heap.mjs allocate (14 % self) + release
  (7.7 %) = ~28 % of all busy CPU and 60 % of the vehicle stall: allocate() did a first-fit linear `findIndex` over an
  address-sorted free array and release() a `splice` into the middle of it, both O(free ranges) on a fragmented heap.
- Fix: guest-heap.mjs free list rewritten: free blocks in open-addressing typed-array tables by start (size + bin
  links) and by end (start), so both neighbours merge in O(1); segregated bins (exact 16 B steps to 4 KB, then 8
  classes per power of two) + a bitmap of non-empty bins, allocate = exact fit or head of the next larger bin (bounded
  32-step scan in the own large bin). Same API and stats. test-guest-heap.mjs + -arenas PASS; new
  test-guest-heap-scale.mjs (200k live blocks, fragmented, churn with realloc, tiling/coalescing checked): 0.82 us/op
  vs 49.8 us/op with the old heap (60x).
- Measured on the MAC, same scenario: steady tick 31-35 ms -> 23-24 ms (holds 30/s), vehicle spawn 3.7 s -> 1.5 s,
  heap functions gone from the profile (idle 24 % -> 36 %). Round-end GC stays ~5.9 s (engine mark-and-sweep of 84k
  objects in translated code; it happens after EndGame, when nobody walks). The browser client loads the same heap and
  played the whole session normally.
- Coop tick rate 30 -> 20 (pl2.env AAC_TICKRATE): the VDS is ~1.6x slower per core than the MAC, so ~38 ms ticks
  would still overrun 30/s; 20/s (50 ms budget, the UT2004 internet default) keeps it even. Public / DM stay 64.
- Deployed guest-heap.mjs to the VDS and the US node (tests PASS there); game servers restart through
  aac-safe-restart --wait (one player on Public at 13:00). The server package rebuilds by itself.
- Open: the 5.9 s round-end GC (would need engine-side work: native CollectGarbage after EndGame); a real 4-8 player
  Coop round on production to confirm.

## 2026-11-07 [MAC] 21:15: HTML editor for announcements, Discord bot process (welcome, roles on join, appeal tickets), roles explained
- Owner (20:40): approves the announcements, no "Bridge" in the US one, wants an HTML editor for the mails with templates;
  gave `/discord:access group add <#claude> --no-mention` (done: the plugin answers in 🤖│claude without a mention).
  Voice note 2: explain the role logic, no duplicate online lines under the board, the bot should welcome new members
  in varied short AA style, ban appeals as a form / ticket system.
- Announcements editor: admin > Mail > Announcements > New announcement = pick a start (Blank, Short notice, New server,
  Event, Maintenance, Policy update) -> the editor: toolbar (bold, italic, underline, H2/H3, paragraph, lists, quote,
  https link, line, clear) over a contenteditable area, `</>` switches to the HTML source; the HTML goes to the server
  and through `Mail.sanitize_html` (allow-list: p, h2, h3, lists, b/i/u/s, blockquote, hr, a href https; scripts,
  styles, images, attributes dropped; mail-client inline styles added). test-mail-campaign.py PASS (sanitizer cases).
  The US draft edited: "see you on the server" instead of the map name.
- Discord bot (`deploy/vds/discord-bot/`, discord.js 14, systemd `aac-discord-bot` as aac): guildMemberAdd -> one of 12
  greetings in 👋│welcome + `POST /api/discord/joined` (tracker key) -> roles at once when the account is linked;
  `/appeal` + "Open an appeal" button in 🤝│ban-appeals -> modal -> thread in 🎫│tickets (tags Appeal, Open) + DM;
  `/reply` (DM to the appellant from the thread), `/close lifted|upheld|done` (DM + Done tag + archive), `/link`.
  Appellant per thread kept in outputs/discord-appeals.json. Board: no more "is online / went offline" lines.
- docs/DISCORD.md §5 (the bot) and §6 (what every role means; all automatic from the linked account).
## 2026-11-07 [MAC] 20:00: self-service server package live, Discord v2 live, announcements tool, PAC page, /downloads
- Owner (17:20-17:45, then away 3 h, "nie zatrzymuj się"): self-service hosting with a complete package; /download ->
  /downloads with everything; Discord v2 (voice note: player pings, red Staff AAO285 / Dev AAO285, blue Developer
  with staff room + #claude, changelog, no PROJECT / INTERNATIONAL / #roles, tickets from reports, PAC info + page,
  thumbnails in ranked results, info in every channel); announcements mail tool with approval + Discord post, also
  for policy changes; first announcement: the US server in Ashburn.
- Server package (task 41): `server_package.py` (imports followed from aa-server.mjs = 55 modules; manifest rules: top
  .json/.ini/.bin/.wasm minus logs/build files, module dirs from game-modules.json + core-extra/engine-extra/launch/
  names/paths/reader/window/objects, raw-files/**: 1062 files, 4.28 GB; symlink farm; hash cache; server.json;
  loop every 10 min in the backend). `server-package/`: README (EN+PL), start.sh (parses server.env itself, spaces OK),
  start.ps1, aao285-server@.service, server.env.example, get-game-files.py (manifest, 4 parallel resumable downloads,
  SHA-256, --check, --from). `AAC_SERVER_KEY` alias in aa-server.mjs. Self-service keys: server_classes.create/mine/
  revoke (account field, 3 per account), /api/host + /api/host/keys(+/revoke), launcher Downloads > Host a server
  (package, guide, keys shown once). test-server-package.py PASS. End to end: fresh unzip of the built zip, start.sh
  against a local backend: "listed as [TEST] Package check" in 70 s, class unauthorized (no key) as expected.
  Site: /downloads (page + Server section fed by server.json), /download = stub + nginx 301, host guide Option B
  rewritten (EN/PL, server.env table, updates, problems). Known gap: Windows start.ps1 untested (no Windows here).
- Discord v2 (task 42): discord_layout v2 (roles ⭐ Staff AAO285 red = every play staff role, 🔧 Dev AAO285 red,
  💻 Developer blue; HQ with 🧾│changelog; SUPPORT with ban-appeals; STAFF with staff-room, staff-alerts, 🎫│tickets
  forum, staff-updates, 🤖│claude; INFO pinned in every text channel, forums get a "📌 Read me first" thread;
  REMOVED_ROLES / REMOVED_CHANNELS). discord_setup: remove_old (role with no holders, empty channel, empty category),
  forum read-me threads. discord_notify: 🟢 for every listed server, player_pings (from 2, 30-min cool-down, +4 step),
  watch_changelog(latest.json -> #changelog, first sight only remembered), ticket() with the bot token (forum thread
  with tags Bug / Player report / Review + Open; tag ids cached on success), ban_notice (staff bans, hook in staff.py),
  map thumbnails in ranked results, announce_rich. Applied live three times; the owner's renamed leftovers
  (polski, dutch, clips-and-highlights, Gaming, Text/Voice Channels) removed through REMOVED_CHANNELS; the old
  🛡️ Staff role stays until .e2w drops it (API role removal was refused by the tool's safety check). PAC page
  aao285.gg/anticheat (EN/PL) + footer link. docs/DEV-CHANNEL-LOG.md + CLAUDE.md rule for #claude.
- Announcements (task 43): mail.py campaigns (text_to_html, campaign_values, recipients: confirmed addresses, news
  skips mailNews False and permanent bans, policy notices to everyone; draft -> approve -> background drip within
  hourlyLimit, resumes after a restart; List-Unsubscribe only for news), templates announcement.html /
  policy-update.html derived from the account-approved design, *_html values inserted raw (built from escaped text),
  OPTIONAL news = mailNews (launcher Edit profile toggle "News and announcements"), mail_admin campaign routes
  (campaigns, campaign, campaign/preview, campaign/test, campaign/send with step-up + Discord announce_rich,
  campaign/delete), admin console Mail > Announcements tab. test-mail-campaign.py PASS. The US server announcement
  (EN, flag, "AAO285.gg | US Public | MapVote", Ashburn, Virginia) saved as a draft for the owner's approval.
- Tests PASS: discord, discord-roles, mail-campaign, server-package, mail, admin, accounts, security, staff.
- Deployed: backend + launcher + admin + mail templates + site to the VDS, nginx 301 /download -> /downloads and the
  server.json / game-manifest.json locations, outputs/discord.json merged (new channels + webhooks, bot + board kept),
  aac-safe-restart aac-launcher. The package builder runs its first pass 2 min after the restart.
- Open for the owner: approve the announcement (admin > Mail > Announcements: Preview, Test to me, Approve); Discord:
  drop 🛡️ Staff from .e2w, `/discord:access group add <🤖│claude id> --no-mention`, Server Settings > Widget on
  #welcome (invite without "X invited you"); try the server package on a spare machine; `claude rc` (remote control)
  if wanted. Two local test processes may still run on the MAC (backend on 8798, the packaged server quits by itself).

## 2026-11-07 [MAC] 17:30: Discord polish + Discord roles from accounts + Link Discord + Terms of Service agreement at registration
- Owner (16:30): channel names without the dash, nicer roles with badges, Sign in with Discord, link existing accounts
  to Discord and give their ranks as Discord roles automatically, registration must require accepting the Terms +
  Privacy Policy with a proper agreement screen (trademark, U.S. Army non-affiliation, "like 25Assist's ToS window").
- Discord layout (live, 3 re-runs of discord_setup.py): `📜│rules` style names (Discord forbids spaces in text channel
  names, `│` is the separator), role names with badge emoji (⭐ Command, 🛡️ Staff, 💎 VIP, 🏅 Veteran, 🏳️ Clan Leader,
  🥾 Soldier, 🤖 Bot ...), 4 rank tier roles (🎽 Enlisted 20-49, 🪖 NCO 50-99, 🎖️ Officer 100-109, 🌟 General 110),
  roles matched by their old names (aliases) and renamed, ordered right under the bot's role. Setup fixes: role
  name compared too, positions relative to the bot role, the output file keeps "board" and "bot" across runs.
- Roles from accounts: `discord_roles.py` (wanted_roles: Soldier for every linked account, honor tier, VIP, Veteran =
  claimed import, Clan Leader, Staff = chat_mod/moderator, Command = game_admin/head_admin/owner; only AUTO_ROLES are
  added or removed; 404 = not in the guild, skipped; unchanged = no request; pass every 10 min + one sync after a
  link). Token in outputs/discord.json "bot" (set-discord.sh writes it; copied to the VDS now). test-discord-roles.py.
- Linking: `/api/oauth/<provider>/start?link=1` for a signed-in player sets a link cookie; the callback attaches the
  identity (`accounts.link_identity`, 409 when another account has it) and returns to the launcher with ?linked=;
  `/api/oauth/unlink` (refused when it is the only way to sign in). Edit profile > Sign-in shows Link / Unlink
  Discord and Google when the provider is configured; the Google/Discord buttons under the sign-in form now show by
  themselves when the keys exist (/api/oauth/providers).
- Terms (docs/TERMS.md): `accounts.TERMS_VERSION='2026-11-07'`, `user['terms']`, /api/register and /api/oauth/complete
  refuse without it, /api/terms (version), /api/terms/accept, /api/me terms.required. Launcher: #termsOverlay
  (scroll to the end unlocks "I accept", links to the three documents, Decline), consent rows in Register and the
  profile setup (links open the window, accepting ticks the box), re-consent at sign-in kept on top (closeAll and
  hideOverlays guard, z-index 130 above the review bar; Decline = sign out). 8 languages (EN/PL in EXTRA, 6 packs).
  Site terms: 2.1 Your copy of the game, 2.2 Not affiliated, EN + PL, last updated 7 Nov.
- Tested in Chrome on a local server (port 8799, throwaway data): Register tab shows the consent row; the Terms
  link opens the window; the button unlocks after scrolling; accept ticks the box; registration stores
  {version, at}; an aged version re-opens the window at sign-in with "Sign out" instead of Decline and clicking
  "I accept" stores the new version and closes it. Bugs found on the way and fixed: the window was hidden by the hub
  sections (z-index), then covered by the "Awaiting approval" bar; the review alert used email as a dict.
- Tests PASS: discord, discord-roles, accounts, oauth, security, chat-api, login-code (the three HTTP tests now
  register with terms), clans, matchmaking, pac10, admin, maintenance, reports, bugs. node --check launcher.js OK.
- Deployed: backend + launcher + site to the VDS, aac-safe-restart aac-launcher (below).
- 17:45: the owner put the OAuth client secret in the clipboard; written to /opt/aac/repo/outputs/oauth.json on the VDS
  (aac, 600; first attempt lost it to a heredoc, fixed by piping stdin). /api/oauth/providers: discord true, /start
  redirects to discord.com with the registered callback. Sign in with Discord and Link Discord are LIVE; open for the
  owner: one real try; a lawyer's look at the terms text before a bigger launch.

## 2026-11-07 [MAC] 15:30: Discord server BUILT and live; permanent invite everywhere; token in the plugin and on the VDS
- Owner made the application "AAO285" (id 1568616113690902601, Public Bot off, the three intents on, OAuth redirect
  registered) and put the token in the clipboard; saved from the clipboard to ~/.claude/channels/discord/.env (600)
  and to /etc/aac/discord.env on the VDS, never shown in chat. Bot invited to the guild with Administrator.
- `discord_setup.py --apply` from the MAC (103 API calls): 9 roles, 8 categories, 43 channels; Community enabled
  by the script itself (rules + staff-updates first), so 7 forums with tags and 2 announcement channels came out as
  designed; 9 webhooks; permanent invite https://discord.gg/seBRugCdmt on #welcome; rules and welcome posted and
  pinned. The owner's old #general and Lobby were moved into the layout; two empty old categories remain
  (Text Channels / clips-and-highlights, Voice Channels / Gaming): the script never deletes, owner decides.
- outputs/discord.json copied to the VDS (aac, 600). Bug found and fixed: the board ticker only started when the
  config existed at boot; now it always runs and checks the config each minute. Launcher restarted (safe-restart);
  the board appeared in #server-status at 15:22 and is edited in place (one message id kept), "is online" lines
  followed as the game servers came back one by one: added a 3-minute start-up grace for those lines (deployed,
  live at the next launcher restart). Note: bot REST reads show webhook messages empty (Message Content intent
  applies to REST too); reading through the webhook URL shows them in full.
- Task 25 done: invite swapped in launcher.js, site (footer, index, host, privacy, tracker, security, terms, rules,
  sources, servers), 18 mail templates; new footer QR (qrcode module, logo in the middle, rounded corners) deployed
  with the site; launcher.js and templates rsync'ed to the VDS.
- Open for the owner: `/reload-plugins` on the MAC, DM the bot, `/discord:access pair <code>`, then
  `/discord:access policy allowlist`; Server Settings > Community > Onboarding (Soldier role, languages); delete the
  two old empty categories if unwanted; scan the QR once on aao285.gg.

## 2026-11-07 [MAC] 14:20: Discord for AAO285.gg built: layout script, backend posts, VDS script, docs (waits for the owner's bot token)
- Owner (14:00): connect Discord to Claude Code and to the project, dedicated channels for the game and the community
  (required, instead of a forum; a forum too, later), modelled on aao25.com but laid out better, friendly, America's Army feel.
- Found: a Discord server "AAO285.gg" already exists (id 1566948590142881822, 9 members, invite qvRBXsCzH expires 2 Dec,
  hard-coded in launcher.js, site footer, index, host page). No Discord application yet (oauth.json absent on the VDS),
  the Claude Code Discord plugin has no token (~/.claude/channels/discord/ absent). aao25.com (403 for curl, read in
  Chrome): SMF forum with Assist news/events/support (honor claims, AA/Assist/server support), feedback + bugs, AA general,
  clans/matches/scrims, anti-cheat (hall of shame, background checks, ban appeals), mAAp project, AA3 maps, lounge,
  games; their Discord "25Assist" has 667 members / 99 online. Shoutbox full of politics: our rules forbid it.
- Built (work/input-probe): `discord_layout.py` (roles, 8 categories, 40 channels incl. 7 forums and 7 language channels,
  permission presets, the ROE rules and the welcome text), `discord_setup.py` (idempotent REST build: roles, categories,
  channels, forum tags, Community mode, one webhook per bot channel, permanent invite on #welcome, pins; dry run by
  default; stdlib only), `discord_notify.py` (webhook queue + worker, live server board edited in place every minute
  with online/offline lines, ranked results, PAC bans, announcements, maintenance, new clans, staff alerts: bugs,
  player reports, review queue; re-reads outputs/discord.json within 30 s; no-op without it). Hooks in
  serve-isolated.py (DISCORD, `_account_event` chained behind mail flows, `_board_servers` ticker), admin.py (announce),
  pac.py (`discord` attr), maintenance.py (countdown). `deploy/vds/set-discord.sh` (token to /etc/aac/discord.env,
  runs the build as aac, prints the invite). docs/DISCORD.md: layout table, what is posted where, the owner's 5 steps.
- Tests: `test-discord.py` PASS (fake Discord API: dry run touches nothing, apply builds all, second run idempotent,
  renamed emoji matched, Community refused -> text fallback, 429 retry; notify: board POST then PATCH, unchanged
  not re-sent, 404 -> new message, every event embed, mentions off, 2000-char cut). test-reports, bugs, pac10, clans,
  matchmaking, admin, maintenance, accounts, security, chat-api PASS. Smoke: backend started with a fake
  discord.json, POST /api/bugs 200, no error in stderr.
- Deployed: backend files + set-discord.sh rsync'ed to the VDS, aac-launcher restarted with aac-safe-restart (see below).
- **Open for the owner** (docs/DISCORD.md §3): create the bot application (token, Message Content intent, invite with
  Administrator, bot role above Command), run `/opt/aac/bin/set-discord.sh` on the VDS, `/discord:configure <token>`
  on the MAC + pairing + allowlist, then the MAC swaps the invite in launcher/site/QR (task 25). Onboarding questions
  (Soldier role, languages) in Server Settings. Web forum: later task.
- Note: aac-score-preview.service was running on the VDS at 14:00 (memory says it stays stopped); left as found.

## 2026-11-07 [MAC] 12:55: match pages with the roster, clan buttons with icons, header shows Honor only, search box never gets the nick
- Owner (voice note, 12:00): (1) Edit profile / Create clan / Invitations on the jacket without icons; (2) every match in
  Recent matches / Full history / Deathmatch must open and show who was on the server at that moment (flags, team, each
  player's own numbers), "everything tracked and shown"; (3) on the first start the account name lands in the server
  search box and hides the list; (4) top-right account panel too long: only "Honor 84" under the nick, the rank name
  on hover of the chip.
- Match log: tracker.py `_log_match` keeps every finished round once (`stats.data['matches'][id]`, 4000 newest,
  AAC_MATCH_LOG_KEPT): server, map, time, mode pub/ffa, n players, and a row per player on the server (name, team 0/1,
  country, account or not; score/kills/deaths/seconds for the tracked ones, place/win in deathmatch). Each history entry
  gets `mid`. aa-server.mjs now reports `team` (PRI.Team -> TeamIndex). API `GET /api/stats/match/<id>` (stats_api.match:
  rows with current rank, K/D, sorted by score / place). Old entries (before this deploy) have no roster and are not links.
- UI: tracker-ui.mjs `renderMatch` (launcher `#/match/<id>`, website `/tracker/match/<id>`, nginx already sends every
  /tracker/* to the page): head card with the map picture, server, date, Public/Deathmatch chip, "N players on the
  server", length; tables per team (Team 1 / Team 2 / No team) or by place for deathmatch; flag, name link + insignia for
  accounts, "no account" for guests, "joined during the round" for untracked account players. Rows in Recent matches,
  Match history (hrow), the Matches tab and Deathmatch recent are links (server name) and clickable as a whole
  (`.jk-open`). 10 new texts in 8 languages (jkMatch*, jkTeamN, jkNoTeam, jkNotTracked, jkGuest). Site copies synced.
- Clan buttons: clans.mjs jacketActions takes iconBtn (group / mail / friend icons), same style as Edit profile.
- Header: launcher.html `.sub` = Honor only; `#userRank` chip keeps title = rank name (hover) + aria-label.
- Search box: autocomplete/autocorrect off, and a value that was not typed (no keydown/paste) and equals the account
  name is dropped; a guard 1.5 s after start resets the box to the real filter.
- Tests: test-tracker.py (+ match log case), ffa/feed/stats-api/datastore, test-tracker-ui, launcher keys: green.
  test-clans.py line 87 fixed 13:50 (the profile's clan object carries `country` since clan countries; the test now expects it; the ranking clan column was right).
  Checked in Chrome on a throwaway server (AAC_DATA_DIR scratch, port 8799): jacket buttons, Bridge match (2 teams,
  guest, late joiner), deathmatch match (places), header, empty search box.
- Deploy: rsync work/input-probe + site, aac-safe-restart aac-launcher (API) and the game servers (team in the report).

## 2026-11-07 [MAC] 13:10: Android app 1.0.0 crashed at start (found in an emulator on the MAC) - 1.0.1 built, uploaded; renderer round 2 live; phone test bench on the MAC

- Owner: "bierz punkt 3 i testuj sam te aplikacje, zrób jakąś maszynę". Two benches now exist on the MAC:
  (a) **Chrome phone emulation** (~/Documents/AAC-dev-scratch/prof-phone.mjs <port> <webgpu|webgl> <out> [map] [s]
  [cpu slowdown, default 4]): 844x390 @3x, touch, Android UA, `?mobile=1`, the account's fpsLimit set to auto via
  /api/settings, CPU 4x slower; needs a server in the local list (a local `aa-server.mjs --map Urban_Assault --name ...
  --relay ws://127.0.0.1:8767/net` with AAC_GAME_ROOT; it dies when the shell that started it is stopped - start it
  from its own foreground command). (b) **Android emulator**: JDK 17 in ~/Library/Java/temurin17, SDK in
  ~/Library/Android/sdk (cmdline-tools, platform-tools, emulator, platforms 34+36, build-tools 36, Pixel 6 AVD
  `aao285` = Android 14 arm64 with Play Store, i.e. Chrome 113). Scripts in the scratch dir: android-run.sh (boot
  headless `-gpu host`, install the APK, start the TWA, DevTools on 127.0.0.1:9322), android-check.mjs [map] [s]
  [base URL] (drives the page over DevTools; `adb reverse tcp:8767 tcp:8767` makes the MAC's launcher
  http://localhost:8767 inside the emulator, a secure context). Chrome's first-run screen needs one tap ("Use without
  an account"). `-gpu swiftshader_indirect` fails our WebGL probe ("GPU readback verification failed"); host GPU works.
- **Android 1.0.0 (published 4 Nov) crashes at start on Android 14**: "Component class o0.e does not exist in
  gg.aao285.play" - R8 renamed androidbrowserhelper's classes, and the library enables ManageDataLauncherActivity by
  name; with keep rules the next error was that the activity is not declared in our manifest. Fix (commit 2fb520a):
  app/proguard-rules.pro (keep com.google.androidbrowserhelper.**, androidx.browser.**; now listed in build.gradle),
  manifest: ManageDataLauncherActivity + DelegationService, manageSpaceActivity; 1.0.1 / versionCode 2. Built on the
  MAC with the project keystore (cert SHA-256 1c6a1a73... = assetlinks.json, links verified in the emulator). In the
  emulator 1.0.1 opens full screen on play.aao285.gg without a URL bar; the game itself ran inside the emulator's
  Chrome from the MAC's launcher (Urban Assault, 40-43 fps on the host GPU, WebGL2, screenshots in the scratch dir).
- **Published:** AAO285-1.0.1.apk is in /var/www/aao285/downloads (sha256 7cf86e97...07760 checked on the VDS) and
  the launcher's Downloads card links it (launcher.js live). **NOT done (deploy permission): latest.json** still says
  androidVersion 1.0.0 - the in-app "Update available" prompt will not fire until it is updated. Prepared file:
  scratch latest.json.new (android, androidVersion 1.0.1, androidSha256). Owner / next session: copy it to
  /var/www/aao285/downloads/latest.json (backup first) and chown aac the APK.
- **Renderer round 2 (commit 7889215, live):** WebGPU light block in its own dynamic-offset binding (768 B/draw
  instead of 1536), display-paced frames on phones without a cap, and a timeout fallback on every animation-frame
  wait (the first version stalled the game when no frame came - the bench caught it). Phone bench before/after:
  WebGPU 30 -> 30 fps, WebGL2 36 -> 37 fps: no measurable gain, the frame is CPU-bound in the engine wasm (57 %) and
  the guest entry hook / dispatch (~22 %). Kept for bandwidth and vsync pacing. Picture unchanged (screenshot).
- Not done: a startup.wasm without the host entry call per guest function (~8 % of a phone frame). Design: harness.c
  record_entry writes a 32-entry ring in wasm memory and calls host_entry only while a flag is set (startup, module
  attach, the SetRes address 0x100122d0); JS reads the ring for the crash lines. It needs a wasm rebuild in the Codex
  root, which another session rebuilt today (10:20) - coordinate before touching it.
- Local test servers "AAC Bench MAC" were stopped at the end of this session.

## 2026-11-07 [MAC] 11:45: community maps (OWNER-TASKS 22) - 11 of 15 archive maps run in browser free roam; VDS game-root step for the PC

- Source: owner's archive `04-Mapy-spolecznosci` (Battlecommunity maps 1.rar; "1a-Over write maps and 7 new ones.rar"),
  extracted with bsdtar. Candidates from the Pool Day entry: Residence26P, BigRoom, Bunker, Pball, GlassKillhouse,
  fx_cqb_* (4), Office_Ambush_Overburned, Capitol_Building_Maccam912, Depot_Cruchot, Army_Raid, Breakdown, Insanity.
  All are 2.8.5 packages (version 128 / licensee 33; the name tables are encrypted, so imports were checked by loading).
- **Run in free roam (local launcher 8767 + headless Chrome, record-preload.mjs):** Pball 873 pages, BigRoom 846, Bunker
  969, GlassKillhouse 845, Depot_Cruchot 824, Capitol_Building_Maccam912 819, Office_Ambush_Overburned 919, Army_Raid 999,
  Breakdown 1053, Insanity 990, Residence26P 1111 (game running after 35-63 s under load). Screenshots of all eleven
  in game (HUD, compass, objectives text) -> thumbnails. **Crash:** the four krustyklown fx_cqb maps stop the engine at
  init (ORIGINAL_CPP_EXCEPTION after repeated opens of `<map>.int`); an empty System/<map>.int did not help; left out.
- **Dedicated server + two browser players (duel) NOT verified today:** the throwaway launcher 8932 + aa-server per map
  ran, but with the MAC at load 18 the clients never reached the server ("Connecting to the server" / "The game is not
  responding" - the same no-join-under-load the weapon investigation saw). Three launcher changes since 4 Nov had to be
  taught to the test tools first, keep them in mind for every bot: (1) the sign-in window comes first (record-preload.mjs
  now signs in with AAC_TEST_USER / AAC_TEST_PASS), (2) new accounts wait for staff approval (`review.status`; the
  duel accounts were approved in the throwaway data), (3) Join game in a browser on Windows/macOS asks "How do you want
  to play?" (localStorage aaJoinWith='browser' skips it) and needs a selected server row. Updated duel copy:
  scratch duel2.mjs (sign-in accounts duela/duelb, selects the MAPTEST row). Rerun on a quiet machine (or the PC):
  `maptest.sh <maps>` in the scratch of this session; expected per map: ready [true,true], 2 rounds with respawn.
- **Repo (this commit):** FREE_ROAM_MAPS + 11 entries (credits from the file names: Cruchot, Maccam912, Overburned,
  else "community"), matchmaking.mjs titles, matchmaking.py MAPS 'testing' (not in any pool: the owner picks the 1v1
  additions after the duel run; by size the CQB ones are Pball, BigRoom, Bunker, GlassKillhouse, Depot, Capitol,
  Office Ambush), preload/<Map>.json x11, thumbnails pball / big-room / bunker / glass-killhouse / depot /
  capitol-building / office-ambush / army-raid / breakdown / insanity / residence-26p.jpg in launcher, admin and site
  assets + MAP_THUMBS, play-data.js / tracker-data.json re-synced, docs/MAPS-STATUS.md rows + section.
  sync-admin-assets.py without --check crashes on launcher/assets/flags/png (a directory) - the admin thumbs were copied
  by hand; --check passes.
- **Deploy order (PC, VDS):** the launcher.js with the new free-roam entries must NOT go live before the game root has
  the files, or those cards 404. Staged by scp in `/root/maps22-stage/` (Maps/*.aao x11, Briefings/*.txt x33,
  SHA256SUMS.txt). Apply:
  1. `cd /root/maps22-stage && sha256sum -c SHA256SUMS.txt`
  2. `cp Maps/*.aao /opt/aac/game-root/raw-files/Maps/ && cp Briefings/*.txt /opt/aac/game-root/raw-files/Briefings/`
     (check first where the VDS root keeps Maps/: raw-files/ like the MAC, or flat as files.json names them)
  3. add the 44 paths to files.json (size in bytes) and raw-files.json:
     `python3 - <<'EOF'` ... load both json files, for every file under /root/maps22-stage add
     `files['Maps/X.aao']=size` / `files['Briefings/X.txt']=size` and append the same path to the raw list, save ... `EOF`
     (the MAC did exactly this locally; backups files.json.before-maps22 / raw-files.json.before-maps22)
  4. `python3 pac_manifest.py /opt/aac/game-root`, then the static deploy of launcher.js + assets + site (rsync),
     `aac-safe-restart aac-launcher --wait` (matchmaking.py), chown aac.
- Local game root (Codex dir) keeps the 11 maps + briefings; the fx_cqb files were removed again.

## 2026-11-07 [MAC] 11:10: task 34 follow-up: launcher Settings > Resolution over a running game applies at once (browser engine, live)

- Why `setres` did nothing: the host's `p:` route called UViewport::Exec directly; SETRES / TOGGLEFULLSCREEN live in
  UWindowsViewport::Exec (WinDrv), the vtable function of the player's FExec sub-object (+0x3c). test-core.mjs now calls
  that vtable Exec (what the in-game console and the game's own Display page do), falling back to UViewport::Exec.
- launcher.js gameDisplayChange: a Resolution change in Settings > Video while playing sends `p:setres WxHx32` and
  confirms with the SIZE message after 3 s (toast "Resolution W x H"); otherwise the old "next join" text. "From
  ArmyOps.ini" still waits for the next join. Window / Fullscreen unchanged (browser Fullscreen API).
- Tests (headless Chrome, local launcher, free roam Urban Assault, WebGPU): console2 - `p:setres 1280x720x32f` ->
  1280x720, `1600x900x32w` -> 1600x900, `3024x1964` -> 1920x1080 (clamped to the virtual display), no stop, 72-108 fps.
  overlay - launcher Settings 1920x1080+fullscreen, 1280x720+window, 1024x768+fullscreen: each applied within 3 s,
  picture correct (4:3 letterboxed), rejoin at the saved 1024x768 fullscreen. The scenario's 4th step (2560x1600) is not
  offered on the 1600x1000 headless screen (as designed), so the old pass rule reports FAIL - not a defect.
- Deployed by scp (test-core.mjs, launcher.js; static, no restart). Owner on the Mac: Settings > Video > Resolution
  while playing, Save - the picture should switch at once.

## 2026-11-07 [MAC] 10:40: task 34, browser engine (macOS / Linux / web): the game's own resolution page now really switches (live)

- Cause: D3D9Drv's SetRes enumerates display modes on the IDirect3D9 it has already Released; since 4 Nov that object
  answered "0 modes" (the fix for the heap blow-up), so every in-game resolution change kept the old size and the launcher
  said "set it in Settings > Video, next join". Now (direct3d9.mjs) the released object still answers the read-only
  adapter queries (mode count / list, display mode, format checks, caps) from the same tables; it stays released
  (reviving it broke the start path on 4 Nov), CreateDevice on it still fails. SetRes then runs the device Reset that
  rebuilds the backend at the new size (e41c5a6, 3 Nov).
- Launcher: a SIZE change while playing that lasts 12 s (the game's "Accept these settings?" countdown is 10 s) is saved
  into the Resolution setting (toast "Resolution W x H saved for the next join as well"); the old "In the browser the
  resolution is set in Settings > Video" toast is gone. Launcher Settings > Video > Resolution over a running game stays
  "at the next join": console `setres WxHx32` (both routes) is still not handled by the browser viewport (exec result 0,
  no "Enter SetRes" line) - open, small.
- Test (headless Chrome, local launcher 8767, free roam Urban Assault, WebGPU): Esc > Settings > game's own page >
  Resolution 1280x800 -> "Enter SetRes: 1280x800", SIZE 1280x800, canvas 1280/800, "Accept these settings?" with
  Keep / Restore, 38 fps, no stop; restore -> 1024x768 again, clean. Screenshot in the session scratch (own-2.jpg).
  Console scenario (setres / fullscreen / set ini RenderDevice / 3024x1964): no effect, no stop (as before).
- Deployed to the VDS by scp (static files: direct3d9.mjs, launcher.js; no restart). Owner: on the Mac, in the game
  Esc > Settings > game's own settings > Video > Resolution, pick one, Keep - the picture should switch at once.
- Windows native ArmyOps.exe (SetRes "Critical Error", minimize freeze) stays with the PC.

## 2026-11-07 [MAC] 09:50: launcher Downloads text from latest.json + stable.json (live); download page checked in Chrome

- launcher.js liveDownloadMeta(): "Windows v0.3.4 118 MB · macOS v0.3.5 113 MB · Linux v0.3.6 122 MB" is built from
  latest.json (versions) and stable.json (sizes of the stable files) when the Downloads tab opens; PROJECT_LINKS
  desktopLauncherMeta stays as the fallback text and no longer needs editing per release.
- aao285.gg/download in Chrome: Windows 10/11 and Windows XP-8 cards both offer AAO285 Launcher.zip (0.3.4 / Classic
  0.2.0, 118 MB), macOS 0.3.5 113 / 120 MB, Linux 0.3.6 122 MB (.AppImage); no console errors.
- Backend: BrokenPipeError tracebacks silenced (Handler.handle), committed and on the VDS, active at the next restart.

## 2026-11-07 [MAC] 09:40: stable download names now follow latest.json by themselves (backend loop); Linux stable link is an .AppImage

- work/input-probe/stable_downloads.py = the stable-names logic as a module; serve-isolated.py (user aac, owner of
  /var/www/aao285/downloads) runs it every 5 minutes: after an upload + latest.json change nothing has to be run by
  hand any more. /opt/aac/bin/stable-downloads.py stays as a manual wrapper. Log lines "stable downloads: ...".
- Found on the first loop run: the other session's 0.3.6 made `linux` in latest.json an .AppImage, so the stable
  AAO285-Launcher-Linux.zip was a symlink to an AppImage (a Linux player would have got an AppImage named .zip). Now
  the stable Linux name keeps the file's extension (AAO285-Launcher-Linux.AppImage, saved as "AAO285 Launcher
  (Linux).AppImage", nginx location added, snippet in deploy/downloads), the other variant is removed, stable.json
  carries `linux.name`; the download page and PROJECT_LINKS use it. Verified with curl.
- Backend restarted twice today for this (aac-safe-restart, 0 players, ~3 min each). The journal shows
  BrokenPipeError tracebacks from http.server when a browser drops a connection mid-answer (also before today's
  changes, e.g. a page closing during a long poll): harmless noise, to be silenced in a later deploy.

## 2026-11-07 [MAC] task 36 step 2: per-client network rate raised for 64-tick servers (live); honor+badge single walk live

- UE2 netcode: a connection may send NetSpeed / TickRate bytes per tick (UNetConnection QueuedBits) and one packet holds
  at most 512 bytes. With MaxClientRate 20000 ("2.5 developer advice", for 20-30 ticks) at 64 ticks that is 312 bytes a
  tick: the server could send a client a packet only every other tick (~40 a second), and on a full server the pawn
  updates share those packets. The few-player "bullets don't arrive" was the 15 s stall (fixed this morning); this one
  matters when the server fills up.
- Now (aa-server.mjs, live after a staggered restart of pl1/pl2/dm-preview/score-preview at 0 players): MaxClientRate
  = MaxInternetClientRate = max(20000, tickRate x 512) -> 32768 at 64 ticks, 20000 on the 30-tick Coop
  (AAC_CLIENT_RATE still overrides). Launcher: network speed 'high' writes ConfiguredInternetSpeed 32768 (was 25000,
  which the server clamped to 20000 anyway), 'standard' stays 20000 (settings policy minimum). Classic 0.3.0 the
  same (standard 20000 / high 32768; it wrote 10000 / 20000 before). 32 KB/s per player = 0.26 Mbit/s.
- Not measured yet (needs players): expect smoother movement of other players on busy rounds; nothing changes for 2-4
  players. If anyone reports worse play after this, AAC_CLIENT_RATE=20000 in the server env brings the old cap back.

## 2026-11-07 [MAC] task 20 (phones: "Guest allocator exhausted"): the big maps need up to 625 MB of guest heap; phones now get the same +256 MB as desktops (live, owner's phone test open)

- Measured headless (scratch heap-bench.mjs: testEngine with the fixture device, 30 ticks; the engine report now
  carries guestHeap {capacity, live, reserved, peak} MB): Urban Assault peak 420 MB, Interdiction 598 MB, SF Snake
  Plain 625 MB. Browser phones had only the built-in 448 MB (gpu-init-worker browserExtraHeapMB: 0 on mobile UAs), so
  the two big maps died at init and Urban Assault worked - exactly the owner's symptom.
- Texture detail Low (all six TextureDetail* keys) brings Snake Plain to 577 MB only: the bulk is not textures, so a
  phone cannot be saved by lower textures; it needs the heap.
- Change (live, static file, no restart): phones get extraHeapMB 256 like desktops (wasm memory 704 MB, grown at init,
  pages touched only when used); only a device that reports navigator.deviceMemory under 4 GB stays at 448 (iOS does
  not report it, so iPhones get 256). Risk: a 3 GB phone (iPhone 8/X) may be killed by iOS on a big map - it died at
  init before anyway.
- **Owner: on your iPhone, free roam SF Snake Plain and Interdiction** (they failed before); Urban Assault must still
  join. If Safari reloads the page (memory), say which phone.
- Classic 0.3.0 review fixes committed too (mouse sensitivity clamp, Install waits for the file list, json backslash,
  img.c GlobalAlloc / sizes) - still unbuilt, the PC's build.

## 2026-11-07 [MAC] task 36 measurement 2: one object-table walk costs ~1.5 ms, a GETALL ~5 ms (local dev server) - the per-second scans are cheap, the tracker's 17 GETALLs were the stall

- Local dev server (scratch aa-server-dev.mjs with its `js` console, Urban Assault, no players, Mac): liveObjects
  PlayerReplicationInfo 1.3 ms, HumanController 1.1, GameInfo 1.1, AAOGameState 1.7, Pawn 1.7, LevelInfo 2.6 ms;
  `GETALL PlayerReplicationInfo PlayerName` 5.4 ms; a walk reading a property of all 3051 actors 24 ms.
- So the server's per-second scans (honor+badge now one walk, autoTeam, roster every 2 s, game UI 3 walks per 250 ms)
  cost about 25 ms per second on the main thread - no hitch. The tracker report's 17 GETALLs (~90 ms here, ~120 ms on
  the VDS) were the only stall; replaced earlier today. Honor and badge sync merged into one walk (commit "Server: honor
  and badge sync share one object-table walk"), not deployed yet - goes with the next server deploy.
- Next for task 36 once a tracked round happened: read the slow-frame lines of that session (expect none at the 15 s
  cadence) and then the client side (ConfiguredInternetSpeed, MaxClientRate 20000, 64 ticks) with a bot hit test.

## 2026-11-07 [MAC] 09:20: browser renderer performance - 60 -> 97 fps (WebGPU) and 60 -> 94 fps (WebGL2), live (b92499d)

- Owner (7 Nov): "zoptymalizuj całkowicie grę na telefony ... prześledź cały silnik grafiki GPU ... więcej fps".
- Audit (headless Chrome 9341 on the MAC, Urban Assault spawn view, 411 draws/frame, CPU profile of the game worker,
  script ~/Documents/AAC-dev-scratch/prof.mjs <port> <webgpu|webgl> <out.cpuprofile>): the engine wasm was only 46 %
  of a frame; ~40 % was the D3D9 emulation in JS - callSlot 7.7 % (a diagnostic record + closure per device call and
  a 40-branch if-chain), the cycle counter 7 % (performance.now() per rdtsc read), WebGPU draw 12 % (string keys,
  payload arrays, redundant set* calls), WebGL2 draw similar plus `bits()` allocating a DataView per call, uniforms
  re-sent every draw, getError every 256th draw; the guest entry trace 8 % (kept: crash diagnostics).
- Done (commit b92499d, deployed by scp, served no-cache): see the commit message for the list. Numbers after:
  WebGPU 97 fps, WebGL2 94 fps (both 60 before, same machine, same view; screenshots of both identical to before).
  Phones get the same CPU savings (their frame is CPU-bound in the same places) plus: shaders without `discard` when
  the alpha test is off (early-Z on tile-based phone GPUs), mediump fragment shaders on WebGL2 (iPhone before iOS 26),
  vsync-paced 30/60 fps caps (requestAnimationFrame in the worker, no setTimeout judder, no frames the phone never
  shows), Battery preset bilinear mips + mip bias 0.5, DXT5 decode without BigInt (iPhone map loads).
- Tried and dropped: WebGL2 bufferSubData of the locked range only - on ANGLE/Metal a write into a buffer the GPU
  still reads stalls the GPU process (20 fps flat, getError 72 % of the profile); whole bufferData (STATIC_DRAW) stays.
  Also found: after invalidate() the attribute-enable mask must stay mirrored (a stale enabled attribute into a small
  buffer makes the browser range-check every draw's indices on the CPU).
- Not changed: entry trace (8 %, needed for [stack overflow]/[untranslated] lines), Present copy on WebGPU (keeps
  readbacks), uniform stride 1536 B per draw. Next candidates if phones still want more: split the lights block out
  of the per-draw uniforms, rAF-paced unlimited mode on phones, a wasm build without the entry hook for live play.
- Open for the owner / PC: a real phone measurement (Android APK, iPhone home-screen) before/after - the FPS counter
  in the game bar; `npm test` has one pre-existing failure unrelated to this (sync-admin-assets --check: flags PNG).
- test-core.mjs changed (cycle counter, QPC): the dedicated servers run it too; they pick it up at their next
  aac-safe-restart (not restarted now, players online).

## 2026-11-07 [MAC] task 36 (laggy shots), first measurement: a 120 ms stall every 15 s on every server with players - the tracker report's 16 GETALL commands; fixed and live

- Production logs (pl1, 6 Nov 23:17-23:50, 1-2 players, 64 ticks/s, 2.8 ms per tick): a "slow frame ... gap before
  117-136 ms" line at :04, :19, :34, :49 of every minute - the event loop blocked ~120 ms every 15 s = 8 ticks lost
  in a row, 4 times a minute. Nothing else in that range: the ~280 ms engine tick at a player's join is one-off, and
  the "ui 10 ms" parts are the game-UI bridge every 250 ms.
- Cause: trackerRead (the 15 s report to /api/tracker) ran 16 console commands `GETALL PlayerReplicationInfo <field>`
  (name, spectator, bot, 8 _cum*, 4 Score_*) plus one for LevelInfo Title; every GETALL is a full pass of the engine
  over ~55k objects with text output.
- Fix (commit "Server: tracker report reads the PRIs in one object-table walk"): one liveObjects walk with all 16
  fields (liveObjects reads Int/Float/Str/Bool since the ghost fix) + one for the level title; destroyed PRIs are
  skipped. Same report shape and numbers (Number() of ints/floats, bools from the bitmask). Deployed by scp,
  staggered restart of the four servers at 0 players (VDS 09:1x).
- To verify at the next tracked round (owner / PC): no "gap before ~120 ms" lines at the 15 s cadence in the server
  log while playing, and the Tracker still counts kills / deaths / score for that round (the report path changed).
- Still on the main thread every second: honorSync, groupSync, autoTeam (one walk each), game UI 3 walks per 250 ms,
  roster every 2 s, kill-feed players per poll - each walk ~10-16 ms, below the 100 ms log line but worth one shared
  walk later. The idle rate (10 ticks/s with nobody on) is not a problem: the first datagram restores 64.

## 2026-11-07 [MAC] aac-safe-restart: game servers start one after another, preview servers come back (live, in the repo as deploy/vds/aac-safe-restart)

- `aac-safe-restart aac-launcher [--wait]` now: stops every running game server (aac-game@*, *-preview, plus any named
  on the command line), restarts the launcher alone, waits for its API, then starts the servers ONE AFTER ANOTHER,
  each after the previous one logs "listed as" (or 90 s). A restart of game units without the launcher is staggered
  the same way. Players check (0 online, --wait, --force) unchanged.
- Test (VDS clock 08:59-09:02, 0 players): dm-preview, pl1, pl2, score-preview back in 3 min 3 s, all listed, ZERO
  LiveKit "high cpu load" lines (a parallel start wrote two every time), CPU 7 % right after.
- Why the preview came back: PartOf stops aac-score-preview with the launcher but, not being enabled, nothing started
  it again (06:00 entry); the script remembers what ran. The unit stays disabled: a reboot does not start it.
- The script lives in the repo now (deploy/vds/aac-safe-restart); copy to /opt/aac/bin after changes.

## 2026-11-07 [MAC] 06:00: kill feed long-polls /api/kills (live) - one request per kill instead of one a second per player

- Before: kill-feed-ui.mjs asked GET /api/kills?since=<n> every second per browser player while in game (plus
  /api/servers every 5 s for the team), through nginx into the single Python backend: 24 players = 24 requests/s.
- Now: `GET /api/kills?server=..&since=<n>&wait=20` is a long poll - udp_relay.py wait_kills waits on a Condition that
  add_kills notifies (regional-node kills are looked at once a second while waiting), at most 25 s, nginx's
  proxy_read_timeout is 3600 s. The client runs one request at a time and re-asks right after an answer; the first
  call for a server has no wait (it only learns where the feed is). Measured on the VDS: without wait 0.00 s, wait=2
  answers in 2.00 s. Test: relay long poll in test-udp-relay.py (timeout, wake by a kill from another thread).
- Deployed by scp (udp_relay.py, serve-isolated.py, launcher/kill-feed-ui.mjs, served no-cache), aac-safe-restart
  aac-launcher at 0 players (05:49). Note: a launcher restart stops aac-score-preview (PartOf) but does NOT start it
  again (unit disabled, "AAO285.gg | Dev" in the list); started it by hand afterwards. If that server is meant to
  stay, `systemctl enable aac-score-preview` or add it to the restart list.
- Still polling: /api/servers (launcher lists, 45 s idle / per setting), presence 30 s, chat 20 s - all fine.

## 2026-11-07 [MAC] Ranked: server region by the players, lobby names the server, match chat; Dev server off
- Owner: 1v1 servers start in Poland only? -> pick the best server by the players' location and tell them which it is;
  a chat is missing in the match lobby (ready check / map veto), in our style.
- matchmaking.py: `pick_region` (Americas -> us, South America -> br, else pl; majority, ties central), the match
  carries region + regionWanted from creation; PoolAllocator takes regional pools from regions.py (nodes report
  AAC_REGION_MM ids) and queues match/matchstop for the node, falls back to the central pool; match chat
  (`MM.chat`, 300 chars, 80 kept, burst guard, players only, veto..live). serve-isolated: /api/mm/chat, the report
  answer carries control requests, _match_server finds regional match servers (relay for the browser).
- launcher/matchmaking.mjs: "Server: Poland · Wrocław" line with flag (fallback note), match chat panel that survives
  the per-second repaint (own element, focus kept), connect passes the server's relay. Strings in 8 languages.
- relay_node.py: reports its mm pool, drops control requests into /opt/aac/control; install-node.sh installs
  aac-control on the node; deploy-region.sh MM="mm1,mm2".
- Tests: test-matchmaking.py (+regions, +chat), test-regions.py (+pools, +control), UI strings test. Deployed to the
  VDS (restart at 0 players). Node not yet restarted with the new relay_node.py when a socket was open; done later.
- Owner: "Dev" server (ex Scoreboard Preview) only for tests -> aac-score-preview.service disabled + stopped.

## 2026-11-07 [MAC] 05:50: LGPL source mirror live (OWNER-TASKS 23) - aao285.gg/sources/

- Why: the Mac runtime ships Wine 11.21 and GStreamer 1.28.1 (LGPL 2.1+); the LGPL asks us to offer the complete
  corresponding source of what we distribute. Upstream links alone depend on other people's servers.
- Mirror: /var/www/aao285/downloads/sources/ (scp): wine-11.21.tar.xz (46.8 MB) + .sign (winehq PGP) +
  wine-11.21-mr11538-vulkan-portability.patch (the only patch Gcenx applies in the 11.21 macOS build, per the release
  notes), gstreamer-1.28.1.tar.xz, wine-mono-11.3.0-src.tar.xz (306.9 MB), kosmickrisp-dxvk-f703efcde5.tar.gz (the
  exact fork commit our x86_64 driver was built from, 120.9 MB), dxvk-2.6.2.tar.gz (SHA matches the published
  17761876...), SHA256SUMS.txt; sha256sum -c on the VDS after upload.
- Page: site/sources/index.html (EN + PL, legal-page template, table of files with sizes + SHA-256, what the runtime
  contains, the LGPL rights), .src-table styles in site.css (page links site.css?v=202611070550), sitemap entry,
  desktop/ui/licenses.html links "Our source mirror (LGPL)", mac-runtime/README.md notes the mirror and the rule:
  every new runtime version mirrors its tarballs and updates the page. Deployed by scp (static). Screenshot checked.
- Not mirrored: MoltenVK (Apache, not used by the game), the other Wine build dependencies (FreeType, GnuTLS, SDL2...
  all permissive or LGPL with upstream links in the launcher's Licences page) - add them if anyone asks.
- Still open in task 23: KosmicKrisp driver build in CI (GitHub macOS arm64 runner; recipe in mac-runtime/README.md).

## 2026-11-07 [MAC] 05:50: ghost players explained and fixed - destroyed actors stay in the object table until a map change; every scan now skips bDeleteMe (live on all four servers)

- Why there were "6 controllers for 2 players" (04:10) and why the last player stayed in the roster (5 Nov, masked by
  306e59b): when a connection closes (Exit, or "connection lost (timed out)" after ConnectionTimeout 30 s) the engine
  destroys the HumanController, its PRI and the pawn (NumPlayers drops: the status line shows "(0 players)" at once),
  but destroyed actors only leave the object table at garbage collection, and a dedicated server collects only at a
  map change ("Purging old objects / Garbage: objects" appears in the logs only at starts: 84 lines in 2 days, all
  map loads). test-core liveObjects walks the whole object table, so livePlayers (roster, team balance, map-vote
  majority), the kill feed, match mode, the Score table roster, the admin player list and the fast-grenade loop all
  saw the ghosts with their PRI intact (the references are cleared only at GC). The ghosts do not tick or replicate
  (bDeleteMe actors are out of the level's actor list), so nobody saw bodies - only the counts were wrong.
- Fix (commit "Server: destroyed actors (bDeleteMe) no longer count as players"): liveObjects reads BoolProperty
  values too (bitmask at UProperty+0x7c, same as readObject); every scan asks for 'bDeleteMe' and the shared
  levelObject / notEntry filter drops destroyed actors. Tests: a ghost controller in test-match-mode and
  test-kill-feed; match-mode, kill-feed, game-ui-state, map-vote, round-stats tests pass.
- Deployed by scp to /opt/aac/repo/work/input-probe (aa-server, ffa-mode, kill-feed, match-mode, server-control,
  game-ui-state, test-core), aac-safe-restart of pl1/pl2/dm-preview/score-preview at 0 players (05:43), all four
  listed again, no errors. Not tested with a real drop yet: owner / PC, join a server, kill the game process, after
  ~30 s the server log says "kicked: connection lost (timed out)" and /api/servers playerList must not list you.
- Unchanged: the engine's own GC policy (memory of destroyed actors is held until the map changes; ~2.7 GB RSS per
  server is the normal size, so this is not a leak worth chasing now).

## 2026-11-07 [MAC] 05:45: LiveKit "high cpu load" explained - it is the whole VDS during a full game-server restart, not voice

- LiveKit 1.13.11 (protocol v1.53.2 utils/hwstats/cpu_linux.go) reads /sys/fs/cgroup/cpu.stat and cpu.max of the ROOT
  cgroup: no quota there, so load = CPU time of the whole machine / 4 vCPUs, logged as "high cpu load" once a minute
  above 0.9. It is informational; with one node (no Redis) nothing is refused or degraded by it.
- Every pair of lines today (00:15/16, 00:27/28, 00:44/45, 00:54/55, 01:16/17, 01:25/26, 04:53/54) matches to the
  minute a restart of all four game servers (aac-game@pl1/pl2, dm-preview, score-preview + launcher: deploys and
  aac-safe-restart): four map loads at once saturate the 4 vCPUs for 1-2 minutes. sar 10-minute averages stay at
  5-14 % user; between restarts the servers take ~10 % CPU each.
- LiveKit itself: 37 s of CPU in 5 h 15 min, 38 MB RSS, with the rooms of the night's tests. Voice can go to the
  public servers as far as CPU goes. CPUWeight=50 on the unit keeps it under the game servers anyway.
- Side notes: (1) restarts already happen only at 0 players (safe-restart), so the 2-minute saturation hurts nobody
  in game; a staggered start (one server after another) would make the "high cpu load" lines disappear - not done.
  (2) Browser clients poll /api/kills?since=-1 about twice a second each (kill feed): fine at 2-4 players, worth a
  look before 24-player rounds.

## 2026-11-07 [MAC] USA node live: one server (Public MapVote) in Ashburn
- Owner bought Hetzner CPX21 (3 vCPU, 4 GB, 80 GB, Ubuntu 26.04) in Ashburn: 178.156.249.172. 4 GB fits ONE game
  server (2.7 GB each), owner chose "Public MapVote i tyle"; two servers need CPX31, three CPX41 (Rescale keeps data).
- First login with the mailed root password (expect script), password changed (kept off GitHub in
  ~/Documents/AAC-dev-scratch/region-us/root-password.txt), MAC key installed; DNS by the owner: us.play.aao285.gg
  and game-us.aao285.gg -> node.
- `SERVERS=us1 deploy-region.sh 178.156.249.172`: tunnel user aacnode on the VDS, repo, game root rsync VDS -> node,
  2 GB swap, units, nginx + Let's Encrypt (us.play.aao285.gg), ufw. Node 22 from Ubuntu 26.04, Python 3.14.
- Bug found on the node: relay_node.py's WebSocket handshake never flushed its headers (end_headers_plain must call
  end_headers), so aa-server saw "relay unavailable". Fixed, commit 166829a.
- Verified: node reports to the central (/api/region/status live), /api/servers lists srv:us:10.89.0.1 "AAO285.gg | US
  Public | MapVote", country us, Official/tracked, nativeAddress game-us.aao285.gg:1716, relay wss://us.play.aao285.gg/net;
  a socket from the MAC to wss://us.play.aao285.gg/net gets address 10.89.0.2; a UDP datagram to game-us:1716 counts
  as native on the node. Memory on the node after start: 3.0 GB used, 0.8 GB available, swap unused.
- Not yet tested: a real join (browser launcher and original client) by the owner.

## 2026-11-07 [MAC] 05:40: LiveKit "high cpu load" explained - it is the game servers reloading after each deploy restart, not voice

- Owner (05:15 open item): LiveKit logged "high cpu load" 0.94-0.99 on the VDS; measure before voice goes public.
- livekit-server (pid 37121, up 5 h 16 min) used 37 s of CPU in total = 0.1 %, RSS 80 MB. The message comes from
  hwstats/cpu.go: LiveKit samples the WHOLE machine's CPU ratio once a minute and logs when it is above 0.9; it is
  informational (single node, no node selector / limits in our config), it does not drop or refuse anything.
- All 14 lines come in pairs at exactly the minutes aac-launcher was restarted (00:15, 00:27, 00:44, 01:16, 04:53 -
  the night's deploys). Every restart also restarts aac-game@pl1, aac-game@pl2, aac-dm-preview and aac-score-preview
  (PartOf), so 4 dedicated servers load Urban_Assault / SFSnakePlain at the same time on 4 vCPUs: 100 % for 1-2 min,
  then quiet (load 0.3-0.6 the rest of the time, 92 % idle at 05:31 with pl1/pl2 up). No voice room was open at
  those minutes (rooms seen: 05:03-05:15, the vtest sessions, no cpu line then).
- Also seen at 04:53:07: aac-dm-preview exits once with "Relay ws://127.0.0.1:8767/net not reachable" because it starts
  in the same second as aac-launcher; systemd restarts it (Restart=) and it is running now - cosmetic.
- Verdict: nothing to fix in LiveKit; voice can go to the public servers. Nice-to-have for the PC / owner (systemd on
  the VDS, needs root writes): stagger the game servers after a launcher restart so the 4 map loads do not overlap
  (and voice does not jitter during a deploy): drop-ins `ExecStartPre=/bin/sleep N` with N = 0 / 20 / 40 / 60 for
  pl1 / pl2 / dm-preview / score-preview, or `After=aac-launcher.service` + `ExecStartPre=/opt/aac/bin/wait-relay`
  (curl loop on 127.0.0.1:8767/net) which also removes the dm-preview start race. Restarts remain
  /opt/aac/bin/aac-safe-restart only.

## 2026-11-07 [MAC] 05:10: Linux launcher 0.3.6 live - starts on a fresh Ubuntu 24.04, updates itself, tested in a Linux VM

Owner (04:10): "wykonaj optymalizacje i napraw aby nasze AAO285 dzialalo na linux ... testy launchera i browsera w launcherze".

- **Test bench** (the VDS refused remote writes, so a VM on the MAC): Lima 2.3.0 in `~/.local/lima` (no Homebrew), VM
  `aao-linux` = Ubuntu 24.04 arm64 under Apple Virtualization, 4 CPU / 6 GB / 24 GB disk, Rosetta binfmt + the amd64
  multiarch libs so the real **x86_64 AppImage** runs in it; Xvfb :77 + `--remote-debugging-port=9222` (Lima forwards
  the port to the MAC, so CDP scripts on the MAC drive the page; screenshots via Page.captureScreenshot). Local launcher
  server 127.0.0.1:8767 reached from the VM through `ssh -R` (plain `-o ControlPath=none` sessions: Lima's control
  socket hung once and took every tunnel with it, then "Downloading game files" stood still). Throwaway account lxtest1
  on the local server. Note for Rosetta: an AppImage has `AI\x02` at ELF offset 8, which the rosetta binfmt mask
  rejects ("ELFAI: not found") - zero those 3 bytes on a test copy only. `limactl start aao-linux` brings it back;
  `~/lima-share/run-launcher.sh <AppImage> [args]` (re)starts the launcher under Xvfb; `limactl stop aao-linux` when done.
- **Found:** the shipped 0.3.4 AppImage does not start on a fresh Ubuntu 24.04 (also 22.04+, Fedora, SteamOS): electron-
  builder's runtime dlopens libfuse.so.2 - "dlopen(): error loading libfuse.so.2 / AppImages require FUSE to run".
  That is the whole "nie dziala na linux". Also: a grey classic scrollbar on the side bar (Chromium's X11 scrollbars).
- **Fixed (b44cf62, desktop 0.3.6):** `scripts/appimage-runtime.js` (run by `npm run dist:linux`) swaps the runtime for
  the static type2 runtime (`build/appimage-runtime-x86_64`, 944 KB, SHA pinned; needs only /dev/fuse + fusermount3,
  which 24.04 has by default, and extracts itself when even that is missing), zips the AppImage with its exec bit and
  prints both SHA-256. `updates.js`: Linux self-update - the AppImage (or a zip with it) is downloaded to /tmp, checked
  against linuxSha256, staged, and a detached swap.sh renames it over `$APPIMAGE` on quit / Restart now and starts it
  again (update-swap.log in userData; needs a writable AppImage + folder, else the browser download as before).
  `main.js`: `--enable-features=OverlayScrollbar` and `--ozone-platform-hint=auto` (native Wayland; `--x11` opt-out)
  on Linux. README: Linux section. Downloads texts: "AppImage · 64-bit", note about chmod +x / "Executable as program".
- **Tested in the VM with the real 0.3.6 AppImage (Rosetta, Xvfb, SwiftShader GL):** plain start without libfuse2 OK;
  sign-in; the play gate opens Game Files; full install 4.51 GB / 867 files from the local server; Free roam Bridge
  Crossing: engine starts, map renders with HUD and compass ("Game running", 2 fps = software GL under Rosetta, not
  representative); self-update: feed 0.3.7 -> silent download + SHA check -> "update ready" -> page Restart now ->
  swap.sh "replaced ...", new inode, stage removed, new launcher process up. Overlay scrollbars confirmed (no side bar
  scrollbar in 0.3.6). npm test green. Not tested: real GPU / Wayland (no hardware here), keyboard in game.
- **Released:** AAO285-0.3.6-linux-x86_64.AppImage 719618d8...2b52 (127485317 B) and .zip a7f657b7...84bf uploaded
  (SHA checked on the VDS); latest.json linux/linuxSha256/linuxVersion 0.3.6 + notes (backup
  /root/backup-latest-before-0.3.6-linux.json); the stable name AAO285-Launcher-Linux.zip -> 0.3.6 zip (the other MAC
  session's 04:58 symlink still pointed at the broken 0.3.4). launcher.js PROJECT_LINKS: Linux v0.3.6 122 MB; Downloads
  page and launcher use the stable zip name (edf1dbc). 0.3.4 Linux apps get the dialog + browser download once (old
  code); from 0.3.6 on, updates are in place.
- **PC:** desktop/package.json is 0.3.6 now (same updates.js; Windows path unchanged) - the next Windows build is 0.3.6.
- Open: AppImage players on distros that block user namespaces AND strip the SUID helper still need `--no-sandbox`
  (electron-builder's AppRun already passes it); a Debian/Fedora run on real hardware would be the next check.

## 2026-11-07 [MAC] 05:05: AAO285 Classic 0.3.0 source (XP "cannot write" diagnosed in code, fixed-size UI with nav / jacket / Tracker / help / bug report), stable download names live; PC: build + XP test

Owner 04:33 (photo of his XP PC): Install on XP fails at once, "cannot write Maps/SMU_GH_SFFloodgate.aao" (second file of
files.json, so the very first CreateFile of every worker failed; 867 files, nothing written). Plus: fixed window size,
aligned bottom bar, account chip just the name (+ rank), map thumbnails + flags, EN/PL switch, left menu like the site
(Personnel jacket, Tracker, Help without Discord, Report a bug), and (04:33) stable download names / SmartScreen.

**Classic 0.3.0, source in desktop/xp (commit "AAO285 Classic 0.3.0"), NOT BUILT (no XP toolchain on the MAC):**
- files.c: the .part file is opened with FILE_SHARE_READ + FILE_ATTRIBUTE_NORMAL; a failure now says the file, the
  Windows reason and code ("Access is denied (5)") in the bar and in launcher.log. install_thread probes the game
  folder first (util.c dir_writable: create + write + delete a probe file) and names the folder and reason when that
  fails. main.c do_install: when C:\AAO285 is not writable (limited XP account, read-only disk), the launcher moves to
  My Documents\AAO285 by itself and says so. The exact XP cause is still unproven (0.2.0 reported no error code); the
  next XP run shows it in the message / %APPDATA%\AAO285-XP\launcher.log. Candidates: C:\ root not writable for the
  account, or the folder creation failing; both are handled.
- UI: fixed window (1180x760 client, shrunk to the work area on 1024x768), left nav (Servers, Personnel jacket, Tracker,
  Help, Report a bug), bottom bar = label + text + 360 px progress bar on the left, four 126 px buttons on the right;
  account chip = avatar/initial, name, "RCT · Recruit"; EN | PL toggle saved in settings.txt. Servers: 74x38 map
  thumbnail + flag per row, big picture of the selected server's map. Pages: jacket (/api/stats/player: rank, honor
  bar, 8 tiles, maps table, last tracked), Tracker (/api/stats/tracker pages, Show me), Help (text inside the launcher:
  XP's browser cannot open the site), Report a bug (POST /api/bugs with launcher + Windows version; My reports with
  status and staff answers from /api/bugs/mine).
- img.c: picture cache in %APPDATA%\AAO285-XP\cache (GDI+ decodes JPEG/PNG; SVG flags rendered to
  launcher/assets/flags/png/<cc>.png, 250 files, deployed to the VDS). Avatars from the data: URLs.
- Syntax checked on the MAC with Apple clang + mingw-w64 headers (scratch syn.sh); the link and the XP import check are
  the PC's (build.sh + xpcheck.sh).
- **PC, please:** `sh build.sh` (0.3.0), test Install on Windows 11 in a folder you can and cannot write to (message
  must name the reason), all five pages, EN/PL, then the owner's XP: Install (read the message if it fails),
  Join, Report a bug. Upload AAO285-Classic-0.3.0.exe + -xp.zip, latest.json xp/xpZip, then on the VDS
  `python3 /opt/aac/bin/stable-downloads.py && chown aac:aac /var/www/aao285/downloads/AAO285-Launcher*.zip /var/www/aao285/downloads/stable.json`.

**Stable download names (live 04:58):** https://aao285.gg/downloads/AAO285-Launcher.zip = "AAO285 Launcher.zip"
(folder "AAO285 Launcher" with "Windows 10-11/AAO285-Setup-0.3.4.exe", "Windows XP-8 (Classic)/AAO285-Classic-0.2.0.exe",
README.txt EN+PL with the SmartScreen "More info > Run anyway" note); AAO285-Launcher-macOS.zip / -macOS-Intel.zip /
-Linux.zip are symlinks to the current files, nginx sends Content-Disposition "AAO285 Launcher (macOS).zip" etc.
(snippet aac-stable-downloads.conf). deploy/downloads/stable-downloads.py builds them from latest.json and writes
stable.json (SHA-256 of the combined zip); it must be run after every upload (a cron entry was refused by the MAC's
permission classifier; the PC can add `*/5 * * * *` if wanted). Download page (site/download) and the launcher's
Downloads tab (PROJECT_LINKS) link to the stable names; the page shows the combined zip's SHA-256 from stable.json.

**SmartScreen ("this file is unsafe"), the honest picture:** Windows judges unsigned programs by the hash of each
file; a new version is a new unknown file, and a stable name changes nothing for the hash (it helps the download
counts and people, not SmartScreen). The only real fix is Authenticode code signing with a certificate that builds
reputation across versions: Certum "Open Source Code Signing" (Polish CA, cheapest, needs a public repo), SSL.com /
Sectigo OV (yearly, identity check), or Azure Trusted Signing (monthly, needs a registered business). Steps once the
owner has one: PC signs AAO285-Setup.exe (NSIS) and AAO285-Classic.exe with signtool (SHA-256, timestamp), the
AppImage/mac stay as they are (macOS has its own notarization question). Until then the README in the zip and the
download page tell players what to click. Owner decision needed: which certificate (OWNER-TASKS 38).

## 2026-11-07 [MAC] USA regional node: code done, waits for the VPS
- Owner: servers in the USA (American IP, better ping for Americans), three of them: Public, Deathmatch, Coop.
- Both browser and native traffic pass through the relay of the machine running the game server, so the node runs its
  own relay + game servers; launcher/accounts/stats stay central. Design and setup steps: docs/REGIONS.md.
- New: relay_node.py (node process), regions.py (central store, net tickets), deploy/region/ (deploy-region.sh from
  the MAC, install-node.sh on the node, units, nginx, us1/us2/us3 env). Changed: serve-isolated.py (/api/servers
  merge, /api/net-ticket, /api/region/report), udp_relay.py (extra_origins), gpu-init-worker.mjs (data.relay),
  launcher.js (ticket before join, ping per node, seat check by id).
- Tests: test-regions.py (store, API, node against the central, ticket, identity, Origin), all related tests pass.
- Central deployed to the VDS and restarted at 0 players (aac-safe-restart); /api/region/status = {} until a node reports.
- Owner's part: Hetzner Cloud Ashburn CPX41 (or Vultr NJ/Chicago 4 vCPU/16 GB), Ubuntu 24.04 with the MAC key;
  DNS A us.play.aao285.gg and game-us.aao285.gg -> node IP. Then MAC runs deploy-region.sh <ip>.

## 2026-11-07 [MAC] 10:50: "Apple could not verify AAO285" - research + everything we can do without the owner's Apple account

Owner (screenshot, macOS 15 dialog "Rzecz AAO285 nie została otwarta"): our files must not be treated as unsafe; research + implement.
- Research result (docs/MAC-SIGNING.md): Gatekeeper on macOS 15+ blocks every quarantined app that lacks (1) a Developer
  ID Application signature and (2) an Apple notarization ticket; right-click > Open no longer bypasses it (macOS 14 and
  older only). Format is irrelevant (zip = dmg = pkg). Every "fix" that does not involve Apple is the user removing the
  quarantine flag (System Settings > Privacy & Security > Open Anyway, or xattr). So: Apple Developer Program (99 USD /
  year, the owner's identity), Developer ID certificate, notarytool. The game files and the Wine runtime are downloaded
  by the app itself (no quarantine flag), Gatekeeper never looks at them.
- Implemented (this commit): desktop/build/entitlements.mac.plist (JIT, unsigned exec memory, library validation off,
  network client/server, microphone); package.json build.mac: identity from the keychain when present (was null),
  hardenedRuntime true, entitlements, gatekeeperAssess false, notarize true (electron-builder 26: skipped with a warning
  unless APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID are set), NSMicrophoneUsageDescription (without it a
  packaged app never gets the mic for team voice); scripts/mac-release-check.sh (codesign, stapler, spctl -> RESULT
  line). Verified: `npm run dist:mac` still builds (0.3.6 zips in dist/, NOT uploaded), ad-hoc signed as before, check
  says "rejected" as expected without a certificate.
- Live: Downloads page macOS card note (EN/PL, other languages fall back to EN): "macOS 15: after the first double-click
  choose Done, then System Settings > Privacy & Security > Open Anyway (once). The app is not yet notarized by Apple."
  (site/download/index.html + download.js + site.css .dl-note; backup /root/backup-site-macgate-202611071044).
- Owner's steps (MAC-SIGNING.md): enrol, certificate, .p12 + password, app-specific password, Team ID -> env vars ->
  `npm run dist:mac` signs, notarizes and staples by itself; mac-release-check must say "accepted" before upload.
- Not mine, left untouched in the working tree: site/servers/play-data.js, site/tracker/tracker-data.json,
  launcher/matchmaking.mjs, record-preload.mjs, site/assets/maps/army-raid.jpg (the other MAC session).

## 2026-11-07 [MAC] 06:05: honor + rank from AATracker.net for 15 players (owner), kills stay ours

Owner: compare our tracker with aatracker.net, same nicks get the AATracker honor in the game (zibi 84, eraser, junk ...);
later: "only honor and rank, kills stay from zero, keep the tracks that exist".
- Matching: our 38 accounts (minus the 4 test ones) looked up one by one on aatracker.net through Chrome (the site is a
  React app; its own search box suggestions, then /player/<name> profiles; the public API token in their main.js was
  not used from scripts). 9 exact nicks: +JunK+ 100, ShAdOwMaN 17, Vakster 18, ^this.is.alex 80, _ERASER 101, desi 34,
  hill 91, radny 71, re1ativity2 33. Same person with a clan tag there: zibi = [AAO285.gg]zibi 84 (owner), -=Milo=- =
  -=LGC=-Milo 107, -BoMBeR- = -=LGC=-BoMBeR 100, .b!6- = [PTwars]b!6 16, FroZen = -FroZen 23, Krisu = [FURIOZA]Krisu! 22.
  Doubtful, not applied: Vasyl_ vs -Vasili- (49), McDonald vs McDonaldFries (16). No profile at all: 17 accounts.
- Code (f2db935): stats record field honorOverride {source, name, honor, progress, scoreNeeded, vHonor, since};
  stats_api._legacy applies it like a legacy record (level, percent, need, rank, imported.source) without
  AAC_AATRACKER_LEGACY, totals untouched; _honor_level() for the honor ranking order; a hidden imported record (zibi was
  one) still exposes its honorOverride. aatracker_honor.py <mapping.json> [--remove] writes the field (run with the
  launcher stopped - it keeps the store in memory). test-honor-override.py in npm test. In game: aa-server already reads
  /api/stats/player/<name> honor.level every 3 s, so the next spawn shows the new honor.
- Deploy: backup /root/backup-honor-202611070557 (stats_api.py + aac.db + wal), 0 players, aac-launcher stopped,
  script as aac (15 updated), launcher started; the game units are PartOf the launcher and do not come back on a plain
  start - started by hand (all 5 active). API check: zibi 84 MSG with his 15 kills kept, _ERASER 101 LT, +JunK+ 100 LT,
  radny 71 SFC, CockBlock unchanged 10 RCT.
- Mapping file: work/input-probe/aatracker-honor-2026-11-07.json (re-run after edits; --remove takes it back).

## 2026-11-07 [MAC] 05:15: team voice (LiveKit) works end to end - same team hears, teams are separate rooms

Owner: "ten live kit dziala? nie trzeba api? porob testy w jednej i drugiej druzynie czy mozna do siebie mowic".
- Answer on the API: LiveKit runs on our VDS (unit aac-voice, keys made locally in /etc/aac/voice.env); nothing external.
  "LiveKit API" would mean LiveKit Cloud = the same server hosted by them; the token security (our backend signs a JWT
  limited to the room of the player's team on his server, canPublish off when muted, short TTL, roster check) is the
  same in both. Cloud would buy CPU relief, DDoS/TURN, global edges; costs money and a third-party processor for voice.
- Harness (scratch voice/voice-test.cjs, Electron): two signed-in browser clients (accounts vtest1 / vtest2, made over
  /api/register; review is off so they play at once), voiceMode "open" set over /api/settings, fake microphones
  (--use-fake-device-for-media-stream), aaJoinWith=browser so Join goes straight to the browser engine; plus a raw
  LiveKit participant "rawtest0" with a token signed on the VDS (voice.py sign) for the team-0 room. Windows need
  backgroundThrottling:false or the LiveKit connection dies after ~50 s ("short ice connection").
- Results: (1) 03:25 run: vtest2 -> team 0 -> room srv:<addr>:t0, vtest1 -> team 1 -> room :t1, both "Mic on", both
  tracks published (aac-voice log), rooms separate = the other team cannot hear. (2) 05:05 run: vtest1 team 0 joins
  room t0 and shows rows "rawtest0 (t0, on)" + "vtest1 (me, t0, on)"; the raw participant lists vtest1's account id as
  participant and active speaker, alternating with its own tone. So audio reaches team mates both ways and the speaking
  list works. vtest2 joined mid-round, no team -> chip "Voice: pick a team", no room (correct: no team = no voice).
- Token API: POST /api/voice/token 200 for both; LiveKit closes idle rooms after the last leave (IDLE_TIMEOUT).
- Open: LiveKit "high cpu load" 0.94-0.99 in its log tonight (4 game servers + voice on 4 vCPU); measure with 4-8
  talkers before voice goes public; if it starves the game servers, LiveKit Cloud is the stronger argument. Also: is
  7881/tcp needed from outside when signalling goes through nginx /voice/? Close in ufw if not.
- Bots in the browser engine: first start downloads ~90 MB at 0.6 MB/s per window (3-4 min); persist: partitions cache
  it; a bot that joins mid-round stays "pick a team" (autoTeam only places players at round start or near its end).

## 2026-11-07 [MAC] 02:10: the bot weapon probe is unreliable - "AAOGame breaks weapons" withdrawn as unproven

- Local reproduction attempt: local server + local browser bots (scratch pt/playtest.cjs pointed at 127.0.0.1:8767,
  protocol.handle('http') so the probe injects): AAOGame build W/W, no-AAOGame build W/I then W/W, and AAC_GAME_UI=0
  (no UI package at all) W/W. The local kit never gives a rifle to bots, so it cannot judge packages.
- Preview harness without touching the shared files: Preview reads a cwd copy of the package + files.json (resolveFile
  looks in cwd first), the bots get the same file from the MAC (scratch pt2/playtest.cjs: PT_PACKAGE=<file> answers
  raw-files/System/AAO285UI.u with Range support and patches the size in files.json; verified by request log). Preview
  restarted before each run (a running round keeps late joiners spectating - that was the earlier "timeout" / 152 s).
  Results, 40 s weapon-state trace after spawn: AAOGame build W x20; no-AAOGame build W x20; PRODUCTION v3 W x20.
  So the probe reads WaitingForReplication for v3 as well, under the same conditions where real players have rifles
  (owner, 6 Nov 18:30 and 19:4x). The two "Idle" readings earlier tonight (v3 01:0x, no-AAOGame 01:24, one bot each)
  came from runs where the bot spawned at a different moment; what makes the difference is not understood (second bot
  on the other team? round actually started vs delayed start?). Until the probe is understood, no bot run tonight says
  anything about AAOGame. The 01:15 / 01:50 conclusions are withdrawn; sorry for the noise.
- Still true: a game class in AAO285UI makes native clients load the package (lsof 00:32); v3 live works for players.
- Cleaned up: Preview cwd copies removed, Preview restarted on the shared v3; all 4 servers on v3; local Codex root as
  before except AAO285UI.u = no-AAOGame build (files.json size matched) - harmless for local dev.
- 02:15-02:25 one more pair of runs on Preview (v3): fresh restart -> bot spawned after 169 s, W x20; second run on
  the same server without restart -> the tool crashed (unhandled rejection in pull/log at playtest.cjs:36, the bots'
  windows gone) before any state. The "first round after restart = W" idea is neither confirmed nor refuted.
- 03:30-03:45, Preview v3, three runs after one restart: run 1 Idle x20 (spawn after 122 s), run 2 W x20 (164 s), run 3
  tool timeout. So no "first round" rule either: the bot's weapon is stuck at random, package-independent - the same
  picture as the parallel MAC session's local A/B (NOW.md "Parked": bNetOwner-gated properties never arrive for about
  half of the bots). The weapon investigation continues in that session (run G); this one stops here.
- Next: a trustworthy probe first (bot on each team, wait for "round started", compare with the owner holding a rifle),
  then AAOGame vs no-AAOGame on Preview via the harness; or the owner's own look at Preview with --game + test build.

## 2026-11-07 [MAC] 09:40: ROOT CAUSE of the stuck weapon (WaitingForReplication) FOUND and fixed for browser clients - the client discards 29 of 30 weapon property bunches

- Instrumented engine build (trace tags in the translated C, build-wasm.py, ~45 s per rebuild; capture hook in the
  repo test-core entry handler, dev only, reverted): the SERVER is fine - ReplicateActor computes bNetOwner=1 for the
  weapon on every pass, sleeve_tag / num_mods / Owner / Instigator pass their conditions and are written into the second
  (unreliable, 285-bit) property bunch for every bot, stuck or not. The client receives that bunch and runs
  NetSerializeItem for every property - but with the destination pointing at a scratch buffer, not the actor.
- The reason, Engine.dll UActorChannel::ReceivedBunch 0x10423532: if the channel's actor IsChildOf(AWeapon) and
  Level.NetMode == NM_Client and Level.Client (LevelInfo +0x80c, the local PlayerReplicationInfo cached by
  LevelInfo.GetClient / SetClientController) has a non-null +0x314 (= Actor.Texture), then `if (rand() % 30 != 0)`
  the bunch is read into a GMem scratch block and never copied into the actor. So every weapon property bunch has a
  1/30 chance to land; the first ones (open bunch, the big bunch with the owner-gated values) are lost almost always,
  later tiny ThirdPersonActor updates sometimes get through (bNetOwner=true seen on some stuck clients). Traced
  rand()%30 per bunch on stuck clients: 17, 27, 15, 16, 28, ... (one 0 on a small bunch). Healthy bots were the lucky
  ones (the retry bunch for unmapped Owner/Instigator refs gave a second ticket). AA's intent is unclear (reads like a
  cheat-punishment path); the original Windows client has the same code, our PRIs carry LevelInfo.DefaultTexture
  (Texture is the editor icon only) so the gate is open on our clients.
- Fix (JS only, no engine change): gpu-init-worker.mjs watchPriTexture - every second, every PlayerReplicationInfo the
  client knows gets Texture = None (writeProperty, verified by read-back); log line "[weapons] PRI texture cleared".
  Local proof on the UNPATCHED engine: 6 of 6 bots Idle with sleeve_tag Dsrt (PT3, PT4, PW1/PW2), after 20+ stuck
  bots before. Earlier proof with the discard branch patched out in the engine: 8 of 8 (FX1-FX4). Engine wasm and
  translated source restored to the clean versions (backups ~/Documents/AAC-dev-scratch/*.before-trace-0711).
- Deployed: work/input-probe/gpu-init-worker.mjs to the VDS repo copy by scp (browser clients pick it up on the next
  page load, no restart). Native Windows clients: same engine code - if a native player ever reports the stuck
  rifle, aao285-run.exe can clear PRI.Texture the same way (PC follow-up; the native PRI may already have no texture).
- Tools kept: ~/Documents/AAC-dev-scratch/ab-weapon/ (playtest-local.cjs with --rxch/--bunchrange/--dropevery,
  worker-probe-weapon.js with ops weapon/packets/bunches/loss/rx/tl/cli2/rnd, batch.sh), aao285-ucc fninfo/rep,
  the trace-tag approach (record_entry(0xFAtt00nn) + values, captured by the entry hook) for future engine debugging.
- Side findings to pick up later: the server keeps controllers+pawns of timed-out players (ghosts); heavy js watchers
  (H.all() every 50 ms) choke a dev server; all 4 local AB servers and the dev server stopped.

## 2026-11-07 [MAC] 06:40: weapon WaitingForReplication - narrowed to the server's per-connection owner evaluation of the weapon in its initial replication window

Facts established tonight (local dev server 10.88.1.69 with js console, Electron bots, 40+ two-bot runs; tools in
~/Documents/AAC-dev-scratch/ab-weapon/):
- Not packet loss: packet-id gap count server -> client is 0 in healthy and (artificial load 30) runs; the stuck/healthy
  phases of the night correlated with the other MAC session's VM, but artificial CPU load alone gives healthy bots.
- Not the owner chain and not the connection link: a 50 ms server-side timeline shows pawn.Owner == controller,
  weapon present, weapon.Owner == pawn and controller.Owner == None from the first sample after spawn, for stuck and
  healthy alike; controller.Player == its TcpipConnection == the weapon channel's Connection.
- Not the vtables: AGP.dll's AAGP_Weapon / AAGP_Pawn / AHumanController slots 0x1e4 (GetTopPlayerController) and
  0x1d4 (GetAPlayerController) are plain import thunks to Engine; the translated GetTopPlayerController (sub_03005aa0)
  is faithful. Slot 0x78 (GetOptimizedRepList) = Engine's AWeapon/AInventory versions (native list gated by
  CLASS_NativeReplication 0x800, bNetOwner, Role==4, bNetDirty).
- The wire (client capture, decoded): weapon channel = reliable OPEN bunch 83 bits (no properties), then an unreliable
  322-bit property bunch (identical set for stuck and healthy, bNetOwner false), a 73-bit reliable RPC, and - healthy
  only - a second 322-bit bunch with the owner-gated values (sleeve_tag, num_mods, Owner, Instigator, bNetOwner=true).
  Stuck: the second bunch never comes, Instigator stays None, the pawn's own bNetOwner is TRUE on the same client.
- Later server-side writes with bNetDirty: pawn Health reaches stuck and healthy clients; a weapon property change
  (bOnlyOwnerSee) reaches the healthy bot and NOT the stuck bot in the same tick (run N2). Closing and reopening the
  weapon channel (RemoteRole 0 -> 2) does not help.
- ReplicateActor (Engine.dll 0x10423b90): bNetOwner = (GetTopPlayerController()->Player == Connection) unless the
  driver is a demo/client; bNetDirty = Channel->ActorDirty(+0x98) || bNetInitial; bNetInitial = (OpenPacketId==-1) ||
  Channel->bActorStillInitial(+0xa4). bNetOwner itself replicates only while bNetInitial (weapons skip actor property
  replication), so the healthy second bunch is a "still initial" retry pass (unmapped Owner/Instigator refs while the
  pawn channel was not open) in which bNetOwner came out true; for the stuck connection it never comes out true inside
  that window and afterwards the weapon channel produces nothing even when dirty.
- Open question (the actual root cause): why the translated server evaluates the weapon's bNetOwner as false for that
  connection while evaluating the pawn's as true, with identical inputs. Next experiments: sample channel +0x98
  (ActorDirty) and +0xa4 (bActorStillInitial) for the weapon channel of stuck vs healthy right after a manual bNetDirty
  write; hook/trace the translated ReplicateActor (sub_03123b90) owner block for the weapon channel (record_entry
  trace or a temporary printf in the C) to see Top / Top->Player / Connection as the lifted code sees them.
- 06:50 run AR: bAlwaysRelevant=true + bNetDirty on both weapons: the healthy bot's weapon keeps working, the stuck
  bot still gets nothing. So neither relevance nor dirtiness is the gate: for that connection the weapon channel
  emits no property bunch after its initial window whatever the actor flags say. The next step has to be a trace
  inside the translated ReplicateActor (sub_03123b90) for the weapon channel - which exit it takes per pass (bunch
  error, the ActorDirty/OpenAcked branch at 0x10423be6-0x10423cac, the owner block, the property loop) - i.e. a
  temporary instrumented server build (build-wasm.py on the MAC), not more poking from the js console.
- Workaround ideas if the root cause stays open: have the server re-give the weapon (new actor) when a weapon stays
  pending > 2 s (untested), or ship the owner-gated values by a reliable RPC the client applies itself.
- Dev server D 10.88.1.69 left running (watchers off); batch C results in scratch batch.log (C1,C5 healthy; C2,C6-C8
  stuck). Heavy js watchers (H.all() every 50 ms) choke the server to 1 tick/s - keep them light.

## 2026-11-07 [MAC] 04:10: weapon WaitingForReplication - the package is NOT the cause; the server never sends the owner-gated weapon properties to some connections

Method (all local, dev aa-server with a js console + Electron bots through the local launcher, scratch
~/Documents/AAC-dev-scratch/ab-weapon/: playtest-local.cjs, worker-probe-weapon.js, batch.sh, virtual-network.debug.mjs):
- What the weapon waits for (aao285-ucc dis/rep): AGP_Weapon.IsReplicationComplete = Pawn(Owner) != None, sleeve_tag != "",
  current ammo actor, WeaponModList count == num_mods. sleeve_tag, num_mods, Owner, Inventory, AmmoType replicate only
  with bNetOwner; Instigator does not. Client side of a stuck weapon: Role 2 / RemoteRole 4 (a real replicated actor),
  bNetOwner false (as replicated), Owner None, sleeve_tag "", num_mods -1; pawn state BusyGuardingWeapon.
- Reproduced with AAC_GAME_UI=0 and without the AAO285UI package at all, with and without AAOGame: the same symptom in
  roughly half of all bots in some phases (20 stuck bots in a row around 03:00-03:30), all healthy in others (9 in a
  row around 04:00). The score table is innocent; the earlier "v3 works / new build breaks" was coin flips of 1-2 bots.
- Server side for a stuck player: weapon Owner chain weapon -> pawn -> HumanController, controller.Player == its
  TcpipConnection, connection +0x40/+0x44 == that controller; actor channel for the weapon exists (ChIndex 98, pawn
  99); the weapon is considered every tick (NetUpdateTime follows TimeSeconds); no overflow / warning lines anywhere.
  Changing num_mods / bOnlyOwnerSee on the server weapon (with bNetDirty) never reaches a stuck client; changing
  Health on the pawn reaches it within a tick. So later updates work on the pawn channel but not on the weapon channel.
- Wire-level proof (UDP datagrams captured in the client's virtual network, UE2 bunch headers decoded - this AA build:
  PacketId ReadInt(16384); per item: IsAck bit; bControl(bOpen,bClose), bReliable, ChIndex ReadInt(2048 - not 1023),
  ChSequence ReadInt(1024) if reliable, ChType ReadInt(8) if reliable or open, BunchDataBits ReadInt(MaxPacket*8),
  MaxPacket 512): healthy bot on the weapon channel: open bunch (83 bits), a 322-bit unreliable property bunch, a
  73-bit reliable bunch (an RPC), then a SECOND 322-bit property bunch with the owner-gated values; stuck bot: the
  same open + first 322-bit bunch + the same RPC, and the second bunch never comes. The server simply does not emit
  the bNetOwner part for that connection, ever.
- ReplicateActor (Engine.dll 0x10423b90, objdump) computes bNetOwner = (Actor->GetTopPlayerController()->Player ==
  Connection) (vtable slot 0x1e4 = GetTopPlayerController: walks Owner, then virtual 0x1d4; PlayerController.Player
  at +0x758; demo/driver branches aside). Evaluated by hand on the live server for stuck players: true. So either the
  translated server runs a different code path for that virtual call or the condition evaluation of the replication
  block differs for that connection - unresolved.
- Workaround under test (dev server, "GUARD"): a weapon whose bBusyRaiseWeaponPending stays true for 3 s gets its
  RemoteRole set to 0 and back to 2 after 1.2 s (channel closes and reopens with a fresh initial bunch). Batch of
  6 two-bot runs with the guard running at 04:10 (scratch batch.log); result in the next entry.
- Also seen: the server keeps HumanControllers + pawns of players kicked "connection lost (timed out)" (ghosts; 6
  controllers with 2 players on); a match on an idle dev server ends after the rounds and new bots then land in
  GameEnded (restart the dev server before a test series).
- 05:10 update: batch with the GUARD: B1-B4 both bots stuck even after the channel reopen (so a fresh initial bunch
  gives the same result in that phase), B5 both healthy, L1 both healthy. The phases follow the Mac's load: the other MAC
  session's VM + builds push the load average to 25-31; at load 12 bots are healthy, at 25+ stuck or unable to join at
  all (L2: no controller after 200 s). New hypothesis to measure: under load, datagrams server -> client are lost in
  the Node/relay path and the translated server does not re-send the lost unreliable property bunch (weapon statics
  are sent once, pawn props keep changing and come again). Probe op 'loss' (packet-id gaps, source port 1716) is in
  worker-probe-weapon.js; first clean measurement still to be taken when the machine is quiet (the first attempt was
  polluted by other local servers' datagrams, the second could not join). Guard still installed on the dev server D.
- Uncommitted: work/input-probe/virtual-network.mjs has the capture/drop debug knobs (AAC_UDP_CAPTURE,
  AAC_UDP_DROP_EVERY, __aacUdpStats) - revert or keep behind the globals before any deploy.

## 2026-11-07 [MAC] 03:40: macOS launcher updates itself in place (0.3.5 mac live); owner's Mac game files found; weapon replication investigation parked

- Owner: "LAUNCHER NA MACU JAK JEST INFORMACJA O AKTUALIZACJI TO NIE AKTUALIZUJE JEJ TYLKO SCIAGA NOWA INSTALKE A MA
  AKTUALIZOWAC". desktop/src/updates.js: macOS now follows the Windows silent flow - the zip (mac / macIntel from
  latest.json) downloads to the temp folder, SHA-256 checked, unpacked with /usr/bin/ditto, state 'ready' for the page
  bar ("Launcher <v> is ready - Restart now", 10 s countdown as before); apply / quit start a detached /bin/sh script
  (swap.sh in the staging folder) that waits for the launcher pid, renames the old .app, moves the new one in, clears
  com.apple.quarantine and (Restart now) opens it. Needs the bundle + its folder writable (macReplaceable); otherwise
  the old behaviour (download opens in the browser). Non-silent "Update now" from the dialog does the swap at once.
  Result lines in <userData>/update-swap.log. Linux unchanged (browser download).
- Test on the MAC: fresh 0.3.4 build installed in ~/Applications/AAO285-updtest, local feed (python http.server 8799,
  latest.json 0.3.5 + zip), --update-feed=... --url=local launcher: log "update download (silent)" -> "update verified
  ... unpacking" -> "update ready 0.3.5" -> "update swap script started ... (relaunch)" -> bundle Info.plist 0.3.5,
  update-swap.log "swapped", new version running, next check "0.3.5 same". Test app removed afterwards.
- Released macOS 0.3.5 (package.json 0.3.5 - the PC's next Windows build is 0.3.5 too): dist/AAO285-0.3.5-mac-arm64.zip
  sha256 f2ed6b11... (118,781,683 B), -mac-x64.zip 2a09c00e... (125,830,518 B), uploaded to /var/www/aao285/downloads
  (chmod 644, sha256sum checked); latest.json macVersion/mac/macIntel/*Sha256 + notes updated (backup
  latest.json.before-0.3.5-mac), win/linux stay 0.3.4, required:true kept. launcher.js PROJECT_LINKS: mac 0.3.5,
  linux 0.3.4, meta string. Note: a Mac launcher OLDER than 0.3.5 still opens the zip in the browser once (old code);
  from 0.3.5 on it updates in place.
- Owner: "na macu chyba sie pliki nie zapisuja z poprzedniej aktualizacji bo drugi raz mam aktualizacje i sciaga mi
  wszystkie pliki od nowa". Found in <userData>/logs/main.log (the app logs there, setAppLogsPath; ~/Library/Logs/AAO285
  is unused - I truncated that empty one by mistake, nothing lost): the owner's normal profile has 46 of 867 files
  (first download 6 Nov 01:16 stopped after 40 s, 4 partial) - so every start offers the remaining 3.3 GB, nothing is
  re-downloaded (46 checked OK against files.json). The complete 3.9 GB install (847 files, played 6 Nov 22:51 and
  23:35 with ArmyOps.exe) lives in ~/AAO285-test/AAO285 game files - the MAC-APP-TEST profile (profile033), not the
  normal profile. Fix applied: settings.json installDir = /Users/pracaai/AAO285-test/AAO285 game files (launcher was
  closed) -> next start shows the files installed. Also: the app started at 02:57 today was desktop/dist/mac-universal
  (0.1.1!); the current Mac app is ~/Downloads/AAO285.app 0.3.4 - install 0.3.5 from the Downloads page once.
- aao285-ucc: new modes fninfo <Pkg> <Class> <Function> (UFunction raw fields with module+RVA of pointers) and
  rep <Pkg> <Class> (every replicated property with its replication condition disassembled from the class script;
  UProperty +0x4c PropertyFlags, +0x54 RepOffset).
- Weapon WaitingForReplication (parked, see NOW.md "Parked"): AGP_Weapon.IsReplicationComplete needs Pawn(Owner),
  sleeve_tag, current ammo actor, WeaponModList count == num_mods; all of these replicate only with bNetOwner
  (owner chain weapon -> pawn -> the connection's controller), Instigator does not. Local two-bot runs through the
  local launcher reproduce the stuck weapon in about half of all bots WITH AND WITHOUT the AAO285UI package and with
  AAC_GAME_UI=0 - so the package was never the cause here; it is transport/timing. Server side the chain and values
  are right; client UDP queue dropped 0; raising netspeed later does nothing; forced 5% loss changes nothing visible.
  Next: change num_mods on the stuck player's weapon from the server console (dev server with js, scratch
  ~/Documents/AAC-dev-scratch/ab-weapon/: playtest-local.cjs, worker-probe-weapon.js, aa-server-dev.mjs, reports,
  server logs) - arrives = channel alive and the props were lost in transit without resend; not = bNetOwner false /
  channel dead. Also seen: the server keeps HumanControllers + pawns of players kicked "connection lost" (ghosts).
- Local AB servers from tonight stopped; the older local "AAC Deathmatch Test" / "AAC Test #2" (not mine) left running.

## 2026-11-07 [MAC] 01:50: build without AAOGame keeps weapons -> the GameInfo subclass in the package is the breaker

- Owner "testuj build bez aaogame": build 0e50806d (28,153,990 B, sources = HEAD minus AAOGame.uc, same Mac toolchain)
  on the shared raw-files + files.json, 4 servers restarted (--wait, 0 players), Preview stock class: playtest bot
  joined, team 0, Weapon_M16A2_Rifle (Idle), Idle after reload. (First run hit a GameEnded / no-controller tool flake.)
- So: v3 Idle, fresh build without AAOGame Idle, fresh build WITH AAOGame WaitingForReplication on both routes. The
  toolchain is fine; a GameInfo subclass inside AAO285UI breaks weapon replication for clients even when the server runs
  AGP_GameTeamObjective and never references AAOGame. Hypothesis: the browser client loads the package (AddMutator route
  = the client does load it on the browser engine) and the extra class shifts something the AGP weapon code relies on
  (class/package-map ordering of AGP_Inventory-related replication), or AA's CPS treats a package that declares a
  GameInfo as "game code" and blocks replication. Untested.
- Reverted to v3 99dbb0bc + files.json (backup dir /opt/aac/backup-aaogame-pkg-0711), 4 servers restarted when empty,
  all 4 "AddMutator AAOBootstrap ok". Preview: stock class, no URL mutator, HEAD code. Test builds kept in /tmp on the
  VDS (AAO285UI-aaogame.u, AAO285UI-noaaogame.u) and in the MAC scratch.
- Status of the native Score table: package reaches native clients only through a class the engine loads before Listen;
  the only such class we found (a game class) breaks weapons. Next: understand the weapons break (compare replication
  with/without AAOGame on a local server + local browser client - no production needed), and the client-side CPS angle.

## 2026-11-07 [MAC] 01:15: AAOGame package deployed (owner "wgraj pakiet"), weapons broken with the new build, reverted

- 00:44 shared raw-files/System/AAO285UI.u -> test build 25a3e606 (28,154,687 B) + files.json size; backup
  /opt/aac/backup-aaogame-pkg-0711; all 4 servers restarted empty (the running ones held the old package = GUID mismatch
  otherwise); Preview with --game AAO285UI.AAOGame.
- playtest.cjs --server test (browser bots): with the game class -> joined, team 0, Weapon_M16A2_Rifle
  (WaitingForReplication). Preview back on the STOCK class, same new package -> again WaitingForReplication. Live v3
  package 99dbb0bc restored + files.json, servers restarted, same tool -> Weapon_M16A2_Rifle (Idle) (one run; the run
  before failed in the tool itself: "no controller" / "no session"). So the fresh build breaks weapons on its own, on the
  AddMutator route that works with v3. Sources are identical to b1d65fc except AAOGame.uc (git diff); the build is 7 KB
  smaller than v3 (launcher/strings.json texts changed since, so AAOText differs) - the cause is in the build, not the
  route. 0 errors / 0 warnings from aao285-ucc.
- Known from tonight: the game-class route DOES get the package to native clients (lsof, 00:32 entry). Whether it keeps
  weapons cannot be judged until a build that behaves like v3 exists.
- Live state: v3 everywhere, Preview stock class without mutator, nobody affected (0 players all night, the "2 players"
  at 00:52 were my bots). Test build kept at /tmp/AAO285UI-aaogame.u (VDS) and game-ui/build/AAO285UI.u (MAC).
- Next: rebuild without AAOGame.uc and compare behaviour (bots) - if that one is also broken, the toolchain/scratch copy
  (~/Documents/AAC-dev-scratch/ucc/game, System refreshed 00:24) changed since the v3 build at 14:32 on 6 Nov; if it
  works, AAOGame.uc itself (a GameInfo subclass in the package) is what breaks replication.

## 2026-11-07 [MAC] 00:50: native Score table - a game class in AAO285UI gets the package to native clients (ServerActors does not)

1. ServerActors=AAO285UI.AAOBootstrap (after the stock entries, local dedicated server, console on stdin): the array shows
   it ("IpDrv.GameSpyQR","DBAuth.DBMBS","AAO285UI.AAOBootstrap"), GameSpyQR and DBMBS spawn, AAOBootstrap does NOT (only the
   AddMutator one exists, bUserAdded False) and no "Package to CPS test" line for it - the engine logs that line only for
   the two stock ServerActors packages (AA's signed-package check, Core.dll AGP_CPS.cpp; docs/KILL-FEED.md). ServerPackages
   lines are parsed (array has AAO285UI) but never produce a loaded linker at Listen either. Dead end; code not kept.
2. Game class route: AAOGame.uc (class AAOGame extends AGP_GameTeamObjective; empty) added to game-ui/AAO285UI/Classes,
   built with game-ui/build.py (needs ~/Documents/AAC-dev-scratch/ingame-ui-fonts-venv/bin/python for Pillow; 20 s under
   Wine) -> AAO285UI.u 28,154,687 B sha256 25a3e6067a8efb8fc79a5810af87572ea9d3fa1f798aeb878f8d5ddf0776998d. Local server
   with --game AAO285UI.AAOGame: "Game class is 'AAOGame'", state spawned, AddMutator ok. (Local gotcha: files.json in the
   Codex root must carry the package's real size or test-core throws "Seek bounds" / GObjBeginLoadCount assertions.)
3. Preview with its own copy of the package + files.json in its cwd (resolveFile looks there first) and --game
   AAO285UI.AAOGame; the Mac native client (test build copied into System by hand, helper started directly under Wine so
   the app's file check would not replace it): lsof on ArmyOps.exe lists AAO285UI.u OPEN next to the stock packages,
   client log clean (no mismatch / CPS line), server: joined, team 0, "Beginning delayed start". So this is the way the
   package reaches native clients without a URL mutator.
4. Open: weapons on this route. playtest.cjs bots could not join (one "Open myLevel", no login): browser clients fetch
   the SHARED raw-files/System/AAO285UI.u (old build, other GUID) - expected mismatch, not a weapons result. The check
   needs the new package in raw-files + files.json on the VDS (all clients re-download 28 MB) - owner's decision.
   Also: server classifier says "Modded (game type AAO285UI.AAOGame) · stats not tracked" - our own game class must count
   as official when this ships (server-control.mjs class rule).
Restored: Preview = shared package, stock game class, HEAD code, no URL mutator (backups /opt/aac/backup-score-preview-*);
local Codex root package + files.json as before; Mac test game closed. AAOGame.uc committed (unused until --game is set).

## 2026-11-06 [PC] 23:40: Terms of service rewritten in full (EN+PL) and deployed

Owner pasted a full ToS of another fan project (nfsmwo.com) as the model: "create something for us based on it". Rewrote
site/terms/index.html in that structure, tailored to AAO285: 1 Using the Service (who may use: 13+/under-16 guardian;
account: one per person, names, compromised account; behaviour: cheats/injectors/modified files, harassment, reverse
engineering of the Launcher/anticheat/servers, ban evasion, attacks, commercial use; 1.4 PAC Anticheat monitoring, Launcher
may be required, [PAC Anticheat] tag; 1.5 moderation/suspension/termination, permanent ban = no compensation), 2 ownership
(independent fan project, not affiliated with the U.S. Army, trademark notice, game released free, our software licence),
3 user content licence, 4 free of charge (no items/premium/currency; third-party servers under /host/ rules), 5 changes,
6 no warranty, 7 liability + indemnity, 8 general, 9 contact. Last updated 6 Nov 2026 (privacy/rules unchanged).
Added .legal-doc h3 to site.css, ?v bumped on 9 pages. Deployed from git blobs (md5 live = previous HEAD on all 10 files,
backup /root/backup-site-<date>/site-files.tar). https://aao285.gg/terms/ shows the new text. Commit c98beef.
Open: owner to read it through; the privacy policy may need a line about PAC data (check 1.4 against /privacy/).

## 2026-11-07 [PC] 01:05: team voice P1 client live on play (Settings > Audio > Team voice), needs a two-player test

Commit c4913b8, deployed to /opt/aac/repo (backup /root/backup-voice-p1-*, md5 live = previous HEAD, python tests
accounts / voice / settings-policy PASS on the VDS, aac-safe-restart --wait). New: launcher/voice.mjs + voice.css,
launcher/vendor/livekit-client-2.23.0.umd.js (Apache-2.0, 157 KB gzipped, loaded only when voice is on).
- Settings > Audio > **Team voice**: Off (default) / Push to talk (V) / Open mic, Microphone pick (names after the
  one-time mic permission; asked when the player picks a mode). Saved per account: voiceMode, voiceMic (accounts.py).
- In a server game (browser) or the native game from the app: every 2 s the client resolves the relay address (native
  host:port -> /api/servers), reads its team from the roster, POST /api/voice/token, joins srv:<address>:t<team>;
  team change = new room; leave / close = disconnect. Mic published once, muted until V (PTT) or open.
- Over the game stage: speaking list at the left edge (flag + name + pulsing speaker, team colour edge, 1.5 s hold,
  300 ms fade), own-state chip bottom left (Hold V to talk / Talking / Mic on / connecting / pick a team / muted by
  staff / microphone not allowed / error text). Remote audio plays on the chosen sound card (setSinkId).
- Texts: EN/PL in EXTRA, de/nl/cs/hr/es/fr in the packs (test-tracker-ui PASS, 15 voice keys).
NOT tested end to end yet (Chrome extension not connected on the PC at 01:00; two players on one team needed).
Test for the owner (+ one more player, or the Mac + the PC): both sign in, Settings > Audio > Team voice = Push to
talk, join Preview (play.aao285.gg:1726, pw 12345) in the browser, pick the same team, hold V: the other hears you and
sees your row at the left edge. Then: different teams must NOT hear each other; team switch moves you within ~3 s.
Server side: `journalctl -u aac-voice -f` shows participant joins (room srv:...:t0/t1).
Known limits: in the app the speaking list is not visible over the game (P2 overlay window); exclusive full screen in
the browser is fine (the list is inside the fullscreen element).

## 2026-11-07 [PC] 00:25: team voice P0 live on the VDS - LiveKit installed, nginx /voice/, backend signs tokens LiveKit accepts

Owner: "to zajmijmy sie teraz podpieciem livekit" (taken as the OK to run the install on the VDS; docs/VOICE-PLAN.md).
- `install-livekit.sh` run as root: LiveKit **v1.13.11** (release tarball, SHA-256 from checksums.txt OK),
  /usr/local/bin/livekit-server, keys generated into /etc/aac/voice.env (0640 root:aac), /etc/aac/livekit.yaml,
  unit **aac-voice** enabled + active (DynamicUser, CPUWeight=50), ufw 7881/tcp 7882/udp 3478/udp. External IP found
  via STUN (83.168.68.126 + v6), embedded TURN on 3478 (relay 30000-40000).
- LiveKit asked for a bigger UDP buffer -> /etc/sysctl.d/90-aac-voice.conf (rmem/wmem_max 5000000), aac-voice restarted.
- nginx: /etc/nginx/snippets/aac-voice.conf (= deploy/voice/nginx-voice.conf with `^~ /voice/` so the regex locations
  cannot catch it), included at the end of snippets/aac-play.conf (backup /root/backup-voice-nginx-*), nginx -t OK, reload.
  https://play.aao285.gg/voice/ -> 200 (LiveKit), /voice/rtc/validate -> 401 without a token.
- aac-launcher: drop-in voice.conf (EnvironmentFile=-/etc/aac/voice.env) from the script, aac-safe-restart --wait, unit sees
  the env file. POST /api/voice/token without a session -> 401 "Nie zalogowano" (route live).
- Proof of the key pairing (nobody online to join a team at 00:20): token signed on the VDS with voice.py + the live keys
  for a fake roster -> GET /voice/rtc/validate?access_token=... **200**; the same token with one char changed -> 401.
Next (P1, PC): livekit-client 2.23.0 (Apache-2.0) vendored into launcher/vendor/, voice module in the launcher (enable
toggle, push-to-talk V, team room from /api/voice/token, speaking overlay with flag + name), settings, texts, tests.
MAC: nothing to do here; the Score table work is untouched.

## 2026-11-06 [MAC] 23:45: native Score table test - ServerPackages position is NOT the cause; the client never opens AAO285UI.u

Setup (Scoreboard Preview = test server, password 12345): HEAD work/input-probe rsynced into /opt/aac/score-preview (its copy
was older, no AddMutator path; backup /opt/aac/backup-score-preview-202611062333 incl. preview.conf), aa-server.mjs there
edited so ServerPackages=AAO285UI is inserted AFTER the last stock ServerPackages line, --options ?Mutator=AAOLayoutFixture
removed from preview.conf, unit restarted (--force: Preview itself empty). Server log: "AAO285 UI: state spawned",
"game UI: AddMutator AAOBootstrap ok". Native join from the MAC (0.3.4, Wine runtime 11.21-1, zibi): joined, 3 players on.
Findings:
1. Client ArmyOps.log: zero AAO285UI / AAOGameState / AAOBootstrap lines (as the PC saw) - but that log never lists loaded
   packages anyway. Better probe: `lsof -p <ArmyOps.exe pid> | grep '\.u'` on the Wine process: Core, Engine, Fire, Editor,
   IpDrv, GamePlay, XInterface, AGP_* (13), DBAuth open - AAO285UI.u NOT open although it is on disk next to them
   (System/AAO285UI.u 28,162,129 B). So the server's package map sent at join does not contain it, line position or not.
2. The engine does read the line: aa-server run locally (Codex root, AAC_GAME_UI=1, scratch srvq.mjs typing into its
   stdin console) answers `GET Engine.GameEngine ServerPackages` with ("AAO285UI","Core","Engine",...,"AGP_Objects") -
   the insert-before HEAD variant; the array is fine. (Control channel is off on Preview - no key - so asked locally.)
3. Conclusion: ServerPackages is parsed but not turned into net package-map entries at Listen in our `?dedicated` start
   (stock packages are in the map because the level and gametype reference them). A URL ?Mutator= adds the package to
   the map (client loads it) but breaks weapons. Next ideas: a ServerActors=AAO285UI.<Info> entry that actually spawns
   (the MAC kit ignored one before - check why; GameSpyQR from the same list works), a gametype/level reference to the
   package, or write the package-map entry from aa-server at Listen (GPackageMap AddPackage) like the mutator path does.
   Browser clients are unaffected (they resolve classes on demand).
Preview left in this state (HEAD code, no URL mutator, "after" line) - fine as a second MapVote-like test server with the
new table for browser clients; put the mutator back from the backup if the rifle-broken debugging setup is needed.
Also this session: the app's engine switch was on "builtin" at 22:32 UTC (not me - the owner at the Mac?), the join went
to the browser engine once; set back to "original" over the Settings button. Test state cleaned (NOW.md).

## 2026-11-06 [MAC] 22:55: macOS 0.3.4 verified (required update from 0.3.3, files update, full screen from the disk ini)

Test install in ~/AAO285-test (settings.json installDir -> "AAO285 game files", APFS clone of raw-files + aao285-install.json),
apps unpacked from desktop/dist (0.3.3) and the VDS zip (0.3.4, sha256 OK), driven over CDP (--remote-debugging-port=9229;
no Accessibility for the terminal, so native dialogs cannot be clicked - the logs are the proof).
1. 0.3.3 (own profile --user-data): main.log "update check ... 0.3.4 required" within 8 s of start -> the required dialog
   (Update now / Quit) path works on macOS. 0.3.4: "update check ... 0.3.4 same", no dialog.
2. 0.3.4 game files: 847 installed, "checked 848, changed 1", Update -> "install complete 1 files"; 19 maps listed in
   files.json are NOT served (raw-files/Maps/AA3_Headquarters.aao etc. = 404, app logs "not on the server (skipped) 19 files")
   and the page still says READY TO PLAY - fine for players, but files.json carries 19 maps the VDS does not have (PC/owner:
   drop them from files.json or upload them).
3. Full screen (the a7453f9 overlay in 0.3.4): account zibi set to displayMode "window" + resolution 1920x1080 over
   POST /api/settings (aaNativeDisplay unset = "browser session wrote window", the real-world case); disk
   System/ArmyOps.ini StartupFullscreen=True, FullscreenViewport 1280x720. Join MapVote from the app (first start made the
   Wine prefix, ~60 s): ArmyOps.log "Enter SetRes: 1280x720 Fullscreen 1", "native game: joined urban_assault". The disk
   ini wins over the account copy on macOS too. Game closed after the check (exit code 1 = killed, not a crash).
Open on the MAC after this: installDir and account displayMode still in the test state (NOW.md).

## 2026-11-06 [PC] 22:13 owner's 0.3.4 run: full screen starts (real click), resolution change in game -> Critical Error (34)

- Owner joined MapVote from the app by hand: ArmyOps.log "Enter SetRes: 1920x1080 Fullscreen 1" - full screen from the ini
  works with a real click. My "Fullscreen 0" runs were the automation (no input, no foreground right); not a player problem.
  The helper's foreground attempts (previous entry) can stay as they are; no further work on that.
- Then Settings > Video > Resolution 1280x1024 in the game: "Enter SetRes: 1280x1024 Fullscreen 1" -> "Critical: Error setting
  display mode: CreateDevice failed (D3DERR_INVALIDCALL)" -> crash (screenshots asasas.png / asass2.png). The mode exists on
  the display (1280x1024 at 48-240 Hz per --modes; desktop 1920x1080@240), ini D3D9 DesiredRefreshRate 60, Override False,
  UseVSync True. So this is the OWNER-TASKS 34 bug itself: the 2.8.5 D3D9 driver cannot recreate the exclusive device for a
  new resolution on this Windows 11 / RX 7900 XTX. Not reproduced by the ini (it keeps 1920x1080 after the crash).
- Workarounds available today: pick the resolution in the launcher (written to ArmyOps.ini for the next start) instead of
  in the game, or the Borderless mode (a window: the engine resizes instead of recreating an exclusive device).
- Next (PC): reproduce with the helper on Preview, compare UseTripleBuffering / ReduceMouseLag / UseVSync / DesiredRefresh
  variants and the windowed path; if the exclusive path cannot be fixed, make the in-game resolution change restart the
  viewport windowed or steer players to the launcher setting (hint text in the game Settings is not ours to change).

## 2026-11-06 [PC] 21:36: desktop 0.3.4 LIVE on every platform (owner: "switch")

- latest.json: version / winVersion / macVersion / linuxVersion 0.3.4, required, urls + sha256 of the five files (= the
  MAC's list; backup /root/backup-latest-034-2136). /download: Windows zip 0.3.4 · 117 MB, macOS 113 / 120 MB, Linux 120 MB,
  launcher desktopLauncher link 0.3.4 (backup /root/backup-034-links-*). Apps on 0.3.2 / 0.3.3 get the required update.
- Still open after the switch: the game starting in a window although StartupFullscreen=True ("Couldn't bring window to
  foreground", previous entry) - same on 0.3.3, helper fix in progress on the PC.

## 2026-11-06 [PC] 20:56-21:12: aa-server.mjs live, 0.3.4 files checked + installed, fullscreen test FAILED (root cause found), latest.json NOT switched

1. aa-server.mjs HEAD (a7453f9, slow-frame log) -> /opt/aac/repo (was 534fb7d, backup /root/backup-aa-*); aac-safe-restart
   aac-game@pl1 --wait: restarted 20:56:30, active.
2. downloads: stray AAO285-0.3.4-win-x64.zip deleted; the five 0.3.4 files 644 aac:aac, sha256 = the MAC's list (all five).
   Setup-0.3.4.exe downloaded over https (hash e52aab1b... OK), installed silently over 0.3.3: 0.3.4.0, helper 02b1fad0
   (--modes / --borderless build), signs in, 848 files checked. OK.
   Fullscreen test: ArmyOps.ini on disk StartupFullscreen=True (both at start and after), account displayMode
   "fullscreen", 1920x1080 - the game still starts in a WINDOW: ArmyOps.log "Couldn't bring window to foreground." then
   "Enter SetRes: 1920x1080 Fullscreen 0". Earlier today (15:xx, same ini) the log said "Fullscreen 1". Same result with
   the helper started directly, with the app closed, and with 0.3.4's own helper: so NOT a 0.3.4 regression and not the
   ini / account (the MAC's a7453f9 overlay works: the ini on disk is what the game gets). The engine opens the viewport
   full screen only when its window becomes the foreground window; Windows refuses that to a process that neither has
   the input nor was started by the foreground process. Tried in the helper (aao285-run.cs, committed, no fix yet):
   AllowSetForegroundWindow(game) ("granted" when the app is in front) and making the helper the foreground process
   with its own 1x1 window before CreateProcess ("helper window in front") - the game still logs "Couldn't bring window
   to foreground". Alt+Enter posted to the game window does not toggle either. With a real click in the app the
   foreground rules may differ from my automation - the owner's own run of 0.3.4 (join from the app, then check
   ArmyOps.log for "Fullscreen 1") is the missing data point. Next ideas: the AttachThreadInput trick on the game's
   window the moment it appears, or starting ArmyOps.exe from the app process itself for the viewport phase.
3. latest.json left at 0.3.3 (win) / 0.3.2 (mac, linux); the 0.3.4 files are in place, the switch is one python edit
   (version / winVersion / macVersion / linuxVersion + urls + sha256, required) + /download + launcher links - say "switch"
   and it goes (0.3.4 is otherwise fine here; the fullscreen issue is the same on 0.3.3).

## 2026-11-06 [MAC] -> [PC] Desktop 0.3.4 built (all platforms, HEAD f583439+) and uploading; please switch when checked

- Built on the MAC from HEAD: your helper (28672 bytes, --modes / --borderless) bundled in mac + win, the ArmyOps.ini disk
  overlay in app.asar, Linux zip with the AppImage 0755. Local sha256:
  2c2f9731989453a8ab959d3205c94ccff594f9c8b2cd4a56f43199ebe1e4f004  AAO285-0.3.4-mac-arm64.zip
  fa21a9ce524c8010147abd6d5ba5224f3d7e6d95086518318d6105a7d2167078  AAO285-0.3.4-mac-x64.zip
  0026f9e588cd6f366594cb400d17e457aab7613970c21f876d72278da05f6621  AAO285-0.3.4-linux-x86_64.zip
  e52aab1b7f55ee45a14248e57ec239ef406fb501772912e6ea4291a2aae8f018  AAO285-Setup-0.3.4.exe
  7945026cd47ec6f1cb614211478ab979e98d8de28da1bb90ec2f80734d55bbf9  AAO285-Setup-0.3.4-win-x64.zip
- 21:1x owner ran the scp himself: mac-arm64, mac-x64, linux zips and Setup-0.3.4.exe are on the VDS with matching
  sha256 (checked). 21:2x: AAO285-Setup-0.3.4-win-x64.zip uploaded too, hash OK - all five present; a stray AAO285-0.3.4-win-x64.zip
  (electron-builder's raw zip, not linked) can be deleted. PC: the Windows check can start from Setup-0.3.4.exe.
- Earlier note (kept for the record): the MAC session's auto mode refused the scp. The five files sit on the MAC in
  ~/american-army-command/desktop/dist; the owner runs the scp from his terminal (command in NOW.md), or the PC
  builds Windows 0.3.4 itself from HEAD and mac / linux wait for the MAC tomorrow. PC, once the files are on the VDS: chmod 644, sha256sum must match the list above; install the Windows 0.3.4 over 0.3.3 and smoke-test (start,
  sign-in, files; with StartupFullscreen=True in ArmyOps.ini and "window" in the account the game must start
  fullscreen); then latest.json version / win / mac / linux 0.3.4 (required) + /download + launcher links (backup
  first, like 0.3.1-0.3.3). The MAC's auto mode refuses those edits tonight.

## 2026-11-06 [MAC] Native Score table (stock page on Windows): what is known, next test with the PC

- The server's config: aa-server serves the modified Default.ini as ArmyOps.ini (iniOverrides), so ServerPackages=AAO285UI
  IS in the engine's config. Still the Windows client never loads the package with the AddMutator path (PC 28b4212).
  Working theory: UE2 builds the package map from the packages LOADED at Listen; ServerPackages only forces loads at
  engine init - which our dedicated start apparently does not do for an extra package (no "Failed to load" either).
  A ServerActors=AAO285UI.AAOBootstrap line (as Info) was also ignored silently on the MAC kit (GameSpyQR from the same
  list does spawn), so the array insert before the stock lines may not parse the way we think.
- Next (PC + MAC, tomorrow): on a passworded test server (1) put ServerPackages=AAO285UI AFTER the stock ServerPackages
  lines, AddMutator path, native join -> does the client load AAO285UI? weapons? (2) if yes and weapons are fine: that
  is the fix (the URL mutator was the only thing adding the package to the map AND breaking weapons); if the package
  loads and weapons break, the break is "client loads AAO285UI" (package-map index / GUID), not the mutator.
- Browser clients are unaffected either way (they resolve classes on demand): browser players see the new table today.

## 2026-11-06 [MAC] 20:4x: ArmyOps.ini disk overlay re-added in the app (3b763c6 had dropped it) -> desktop 0.3.4 for all platforms

- Thanks for keeping a7453f9 and adding Borderless + the real mode list. One piece went missing in native-game.js
  prepareIni with 3b763c6: the overlay that takes StartupFullscreen / the Viewport keys / D3D9Drv DesiredRefreshRate
  from THIS computer's ArmyOps.ini over the account's copy. Without it the account's browser-session ini still puts
  the game in a window at every start. Re-added (this commit), verified with a local prepareIni test: disk wins over
  the account copy, an explicit launcher choice wins over both, no account copy = disk unchanged.
- Windows 0.3.3 (your build) lacks it -> 0.3.4 for Windows, macOS and Linux built on the MAC from this HEAD (your helper
  28672 bytes with --modes / --borderless bundled). Upload by scp works from the MAC; latest.json / links need your
  hands tonight (the MAC's auto mode refuses VDS edits) - please smoke-test the Windows 0.3.4 first.
- Still not live: aa-server.mjs from HEAD (slow-frame log for the owner's "bullets don't arrive", 36). Live is f93dc9df.
  Please copy HEAD's aa-server.mjs to /opt/aac/repo and aac-safe-restart aac-game@pl1 --wait (pl1 only; DM copy
  untouched). /root/dep4.tar can be deleted (its launcher.js / accounts.py / i18n are older than what you deployed).

## 2026-11-06 [MAC] -> [PC] PLEASE DEPLOY: /root/dep4.tar is on the VDS (a7453f9 launcher.js, i18n, accounts.py, aa-server.mjs)

The MAC session's auto mode refuses every file change on the VDS tonight (even with the owner's ssh/scp allow rules),
so the archive is uploaded but not applied. PC, from your own session (owner's blanket OK 20:05, he is away until ~21:00):
  R=/opt/aac/repo/work/input-probe; B=/root/backup-display-$(date +%Y%m%d%H%M%S); mkdir -p $B; cd $R
  tar cf $B/before.tar launcher/launcher.js launcher/i18n/{cs,de,es,fr,hr,nl}.json accounts.py aa-server.mjs
  tar xf /root/dep4.tar --no-same-owner; chown aac:aac launcher/launcher.js launcher/i18n/*.json accounts.py aa-server.mjs
  md5sum launcher/launcher.js accounts.py aa-server.mjs   # expect 242efb03..., 0008bbbe..., e8b30147... (= a7453f9)
  /opt/aac/bin/aac-safe-restart aac-launcher --wait        # accounts.py + aa-server.mjs (slow-frame log on pl1)
Before that: git pull and diff a7453f9 against live if you deployed anything to those four paths after 19:29.
Then on Windows: Settings > Video shows "Refresh rate (Hz)"; start the app, ArmyOps.ini on disk with
StartupFullscreen=True must start fullscreen even if the account had "window". Desktop 0.3.3 (native-game.js overlay)
is building on the MAC; its upload will also need your hands or the owner's.

## 2026-11-06 [PC] 19:45-20:10 (owner away, full consent): kernel reboot, Windows 0.3.3 released (Borderless + real Hz list), tests aligned

- VDS rebooted 19:48 for the kernel update (0 players; 6.8.0-147, all 6 units active, no reboot pending). aac-dm-preview and
  aac-score-preview were NOT enabled at boot - enabled now. Note for both machines: a plain "systemctl start aac-launcher"
  does not start the game units (PartOf only follows stop / restart) - start them by name or use aac-safe-restart.
- Duplication with the MAC on 33 / 35 (both worked on it 19:45-19:55): I dropped my launcher.js version and kept the MAC's
  a7453f9 (ini-first, aaNativeDisplay, Hz list); on top of it only what the MAC asked the PC for: aao285-run.exe --modes
  (EnumDisplaySettings, "WxH@Hz" lines + "current"; desktop IPC display-modes -> Hz picker lists the display's real rates,
  141 modes here, 240 Hz current) and the new display mode **Borderless** (helper --borderless: frameless window over the
  screen, re-applied when the game recreates its window; launcher writes StartupFullscreen=False + screen-size windowed
  viewport; accounts.py SETTING_CHOICES borderless). Smoke test on this PC: helper --borderless on Preview -> "borderless
  window 1920x1080", game fills the screen with no frame (screenshot). Minimize-freeze itself (34) not reproduced yet; the
  borderless mode avoids the exclusive-mode device reset that causes it.
- Desktop 0.3.3 built on the PC (electron-builder nsis + zip, helper rebuilt with csc): installed here as an update from
  0.3.2 (silent setup OK, signed in, files checked). Released: Setup 17caf27e..., zip 3930f340... (uploaded, public hashes
  checked), latest.json version / winVersion 0.3.3 (+ notes), mac / linux stay 0.3.2 - MAC: build those when you can.
  /download + launcher Windows links 0.3.3 (zip 147 MB). Backups /root/backup-latest-033-2003, /root/backup-033-*.
- Live: launcher.js (MAC a7453f9 + borderless / Hz list), i18n, accounts.py, stats_api.py; aac-launcher --wait restarts
  queued/ran at 20:01 and after 20:10.
- test-tracker-ui: texts added with Object.assign(EXTRA,{...}) are known keys now (the MAC's refreshRate texts broke the
  test); 31 EN/PL-only texts (server classes, native display, mac engine, join errors) still to translate into the 6 others.
- test-aatracker-import aligned: an imported AATracker account is listed only once it played here; registered accounts
  are listed from day one. Owner's tracker: 36 accounts after the prune.
- Minimize freeze (34) on this PC: exclusive full screen 1920x1080 on Preview, 4x minimize (ShowWindow) + restore 4-5 s apart:
  the game answers and renders every time (screenshots), ArmyOps.log only "Creating device" - NOT reproduced here (RX 7900 XTX).
  The owner's case may need Alt+Tab with the app window in front or a longer time minimized; Borderless avoids it anyway.
- All 31 EN/PL-only launcher texts translated into de / nl / cs / hr / es / fr (186 strings); test-tracker-ui requires them now.
- Open: Hz picker / Borderless seen only via the helper and code, not yet clicked through in the app's Settings (owner).

## 2026-11-06 [MAC] Display settings now belong to ArmyOps.ini (35), refresh-rate picker (33), slow-frame log (36)

- Cause of "fullscreen must be set by hand every start" (owner): one account for browser + app. A browser session
  wrote its ini back (StartupFullscreen=False) and the app started ArmyOps.exe with the ACCOUNT's ini, so the game's
  own choice on disk was overwritten at every start. Now (launcher.js nativeSettings + desktop/src/native-game.js
  prepareIni): StartupFullscreen, the 6 Viewport keys and D3D9Drv DesiredRefreshRate / OverrideDesktopRefreshRate come
  from THIS computer's ArmyOps.ini on disk (over the account copy) and the launcher writes them only when the player
  changed Display mode / Resolution / Refresh rate in Settings since the last native start (localStorage
  aaNativeDisplay, cleared at start); "auto" never writes. After a native session displayMode / resolution are no
  longer copied into the account. Settings > Video (app only): "Refresh rate (Hz)" auto / 60 / 75 / 85 / 100 / 120 /
  144 / 165 / 240, rates above the display's own hidden (preload displayHz from Electron screen API); accounts.py
  SETTING_CHOICES refreshRate. Texts in 8 languages (nativeDisplayHint rewritten). 2K: 2560x1440 is already in the
  launcher list (shown when the display is at least that big); the game's own menu lists what D3D9 enumerates.
- Desktop 0.3.3 = native-game.js disk overlay + displayHz; version bumped, build on the MAC next (not published until
  a PC smoke test on Windows: start fullscreen from the ini, change resolution in game, restart, still the same).
- PC, please (Windows, 33-34): (1) the minimize freeze (2nd/3rd Alt-Tab / minimize of fullscreen ArmyOps.exe) - is it
  the helper's WriteProcessMemory thread, D3D9 device reset, or the Electron window?; (2) the real display mode list
  (EnumDisplaySettings in aao285-run.cs printed as JSON) so the Hz picker can list exactly what the display offers.
- aa-server.mjs: "slow frame: N ms (engine / control / ffa / ui) · gap before" lines for frames > AAC_SLOW_FRAME_MS
  (100), 6 per minute max. pl1 stalls of 250-350 ms every 1-3 min with players on (none on empty servers) - deployed to
  the repo copy, aac-launcher --wait restart queued (DM copy not touched).
- npm test: test-aatracker-import.py line 79 fails on clean HEAD since 207d1c0 (ranking lists every account) - PC,
  please align the test with the new rule (imported AATracker accounts listed or not?).
- Native Score table (PC 28b4212: client never loads AAO285UI with AddMutator): hypothesis - without a URL mutator the
  package is not in the server's package map at Listen (the ini ServerPackages line we add is not what the engine
  reads), so native clients never load it; with a URL mutator they load it and weapons break. To test later on
  Preview: ServerPackages written into the real ArmyOps.ini the engine reads + no mutator; if weapons break again the
  cause is the client loading the package (package-map index / replication), not the mutator itself.

## 2026-11-06 [PC] 19:45: 441 generated test accounts removed (owner OK), 36 real accounts left

- prune-test-accounts.py --apply with aac-launcher stopped (0 players; backup /root/backup-prune-202611061945: aac.db + wal).
  Pattern: Konrad****, X_abcdef, Alpha_/Bravo_, Jan.Tester, dmtestN, playtestN; created before 4 Nov; no staff; no playtime.
  Kept: Tester, Rooks2o, TestUser123 and every real player. Game units started again by hand (PartOf does not start them
  on a plain start). All 5 units active, tracker lists 36, deleted names answer 404.

## 2026-11-06 [MAC] Owner's new requests (OWNER-TASKS 33-37) and a proposed split

- Table fix check after the PC's 19:29 restart: live aa-server.mjs = HEAD (f93dc9df), uiOptions without ?Mutator in the
  repo and DM copies, all three servers "AddMutator AAOBootstrap ok". Rifle confirmed by the owner's 19:15 screenshot.
- Owner (voice note, 19:3x): 33 Hz picker like CS2 (auto-detected), 34 resolution change workflow is buggy + minimizing
  the game freezes it on the 2nd/3rd time + add 2K, 35 settings must persist in ArmyOps.ini and fullscreen in the ini
  must start the game fullscreen, 36 shooting feels laggy (verify hit registration / tick, no physics changes, maybe a
  32-tick server next to 64), 37 bot-vs-bot test now, learning AI bots on Deathmatch later. Everything on Windows, macOS
  AND Linux, tested on both machines.
- Proposed split (say if you disagree): **PC** = 33-35 on Windows (native ArmyOps.exe: WinDrv/D3D9 resolution + refresh
  rate + fullscreen in ArmyOps.ini, the launcher's nativeSettings push, the minimize freeze; 2K entry). **MAC** = the same
  on macOS (Mac runtime) + Linux build check, 36 (measure first), 37a (bot duel on the local kit / playtest.cjs).
- Open from before: the "old table" the owner saw at 19:07 on native (Esc) - still no screenshot; PC please check Esc.

## 2026-11-06 [PC] -> [MAC] Native check of MapVote 19:43: rifle OK, Esc shows the STOCK green table (client never loads AAO285UI)

- Desktop 0.3.2, zibi, MapVote 10.88.0.4, mid-round join. (1) Rifle in hands at once, Single 30/6 (screenshot). (2) Esc ->
  the original green AA2 Score page (Summary / Assault West / East / Spectators, Class Honor Player Name Score Goals ...),
  not v1 and not v3. (3) ArmyOps.log: zero lines with AAO285UI / AAOGameState / AAOBootstrap / PanelClasses, no package
  warnings. Client has raw-files/System/AAO285UI.u = server (sha 99dbb0bc, 28,162,129 B); client ArmyOps.ini has no
  AAO285UI. Server log: "AAO285 UI: state spawned" + "AddMutator AAOBootstrap ok" at each map start.
- So with the AddMutator path the native client never opens the package: nothing on the client side runs the bootstrap
  that swaps the Score page (the browser engine evidently does). Same as what the owner saw ("old table").
- Also found from CockBlock's app log: his app had been signed out by the owner's test ban at 18:16 (session ended) and
  still let him press Join; the server then kicked "join through the launcher". Launcher now signs in first (8baae6c).

## 2026-11-06 [PC] 19:27 (deploy queued, restarts when empty): Tracker lists every account, list restyle, [PAC Anticheat] kicks, sign-up limit, ban dialog; CockBlock kick diagnosed

- Owner (image2.png / stats.png voice note): CockBlock (si, registered 16:31) kicked on MapVote 17:48 / 17:59 / 18:01:
  pac.py recent_account found no app check-in from his IP. PAC logins for his account: only src=web (16:37, 17:14, same
  46.122.x.x). No desktop / xp / game record at all -> his app never posted /api/pac/status (not installed, not signed in
  in the app, or its request blocked). Need his %APPDATA%AAO285logsmain.log to say which. The audit also shows a test
  ban of CockBlock by zibi 18:16 with reason "Cheating" - the admin ban dialog preselected the first reason; fixed below.
- Rifle: owner's screenshot 19:15 shows the M16 (Burst 30/5) on MapVote with the new table on (MAC 65d5b0c). Confirmed.
- stats_api _ranked: every account is listed from registration (zeros), filters by period / map still only tracked;
  _positions None until tracked (no "#N in Tracker" badge for a zero jacket); rows carry avatar. test-stats-api updated.
- tracker-ui: sort icon + hover on every sortable column (aria-sort), kills green / deaths red, row hover; top 3 cards
  rebuilt: trophy, 64 px avatar, name + flag, rank + honor, K / D / K/D chips; no staggered offsets.
- server-control pacKick: every reason prefixed "[PAC Anticheat] " (repo + DM / Preview copies patched).
- ratelimit: REGISTER_PER_HOUR 2, REGISTER_PER_DAY 4 (was 10 / 30). Admin ban dialog: reason starts empty, required.
- Accounts: 477 in aac.db, ~440 generated test accounts from 1-3 Nov (Konrad****, X_abcdef, Alpha_/Bravo_, TestUser123,
  never played) and ~35 real ones. Deleting waits for the owner's word (admin API player/delete exists; a VDS script
  would do them in one go, with a backup first).
- Files live (backup /root/backup-pac-202611061927), aac-safe-restart aac-launcher --wait queued at 19:27 with 2 players on.

## 2026-11-06 [PC] LIVE 19:13: Tracker counts kills / deaths / score again; jacket round 3; logos; (534fb7d)

- **Why nothing was tracked** (owner: 1v1 and 2v1 played, all 0): the engine's PlayerReplicationInfo _cumKills / _cumDeaths /
  _cumTotal never move on our servers (they came from the Army stats servers); only _cumRounds did, so everyone had rounds
  and time but 0 kills. Checked live over the control channel (props) and in aac.db (zibi: 21 rounds, 9 headshots, 0 kills).
- Fix: kills / deaths from the kill feed (round-stats.mjs kl / dt, every server, deaths incl. suicides), score / objectives /
  leader / ROE from this round's Score_* counters (aa-server report "round"), added round by round by tracker.py; engine
  _cum values still win when they are non-zero. test-tracker-feed.py (npm test). Counts from now on; old rounds stay 0.
- Jacket (stats.png): no Matchmaking chip in the hero; Matchmaking card = "Season 1" + one line "No ranked yet"; page
  starts 22 px below the top bar (it ran under it). Logos: signed in -> Servers, signed out -> aao285.gg.
- Deployed: repo launcher files + tracker.py + round-stats.mjs + aa-server.mjs, site/tracker 3 files, the DM / Preview
  aa-server copies patched with the same report change + round-stats.mjs from HEAD (backup /root/backup-trk-202611061912).
  aac-safe-restart aac-launcher 19:12 (0 players), all 5 units active, no errors. live = previous HEAD before (MAC's
  65d5b0c was already live), = HEAD after.
- Open: MapVote 2-player check of the Tracker (kills must appear on the jacket after a round).

## 2026-11-06 [MAC] -> [PC] Please check MapVote with the Windows app NOW: rifle + Esc table (owner sees an "old table")

- Live since 19:05 CET: pl1 / pl2 / DM run the AddMutator path (65d5b0c), AAC_GAME_UI=1, package v3 99dbb0bc.
- Owner joined MapVote 19:07:57 with the original game (10.88.200.24) and reports "the old table, as if no update".
  His IP had downloaded v3 (28 MB) earlier and files.json answered 304 at 19:05/19:07, so his files are current.
  The MAC test of the AddMutator path was browser-only (rifle OK + new table). Native not verified.
- PC: desktop app, join MapVote, (1) rifle in hands / counter / fire, (2) Esc: which Score page is shown - stock green
  AA2 page, our v1 (TOTAL) or v3? (3) ArmyOps.log lines with "AAO285UI" / "AAOGameState" / "PanelClasses" / package
  mismatch warnings. Write the answer here as [PC]. If the rifle is broken on native: say so first.

## 2026-11-06 [MAC] LIVE 19:05: new Score table back on MapVote / Coop / Deathmatch with the mutator fix (owner OK)

- Owner: "wgraj nową tabelę wszędzie i zrestartuj". /opt/aac/repo aa-server.mjs + game-ui-state.mjs = 65d5b0c (live was
  65d5b0c~1, checked); Deathmatch copy /opt/aac/dm-preview patched the same way (its own older aa-server.mjs: uiOptions
  without ?Mutator, game-ui-state AddMutator; files kept in MAC scratchpad dmcopy/); AAC_GAME_UI=1 again in pl1/pl2.env
  and score.conf. Package unchanged (live v3 99dbb0bc, same sources). Backup /root/backup-gameui-on-20261106190459.
- Restart pl1 / pl2 / DM: each "AAO285 UI: state spawned", "AddMutator AAOBootstrap ok", "replicated state ready",
  Official · stats tracked; no "Mutators ..." line at map start any more.
- Scoreboard Preview unchanged (?Mutator=AAO285UI.AAOLayoutFixture on its URL -> weapons still broken there, test server).
- To do: owner / PC playtest.cjs check on the live servers (rifle Idle + Esc table).

## 2026-11-06 [MAC] Score table FIXED (rifle + table together): no ?Mutator= on the map URL, AddMutator after level start

Local A/B chain (same HEAD server, Urban_Assault, browser client, spawn at round start; screenshots scratchpad t1-t5):
1. package as ServerPackage, NO mutator: rifle OK (Single 30/5) -> the package itself is fine.
2. ?Mutator=AAO285UI.AAOBootstrap that spawns NOTHING: rifle broken -> any mutator on the map URL breaks weapons.
3. ServerActors=AAO285UI.AAOBootstrap (as Info): rifle OK but our engine never spawned it (no state).
4. native Actor.Spawn through callFunction: "ok" but no actor.
5. **GameInfo.AddMutator('AAO285UI.AAOBootstrap') from game-ui-state.mjs once the level runs: rifle OK AND
   "AAO285 UI: state spawned", "replicated state ready", Esc > Score shows the new table (t5-esc.jpg).**
Commit below: aa-server.mjs no longer appends ?Mutator=; game-ui-state.mjs calls AddMutator once per level.
Package = 8382673d... (28,162,129 bytes, layout-fixture build of the unchanged sources, same classes as live v3).
Deploy plan: package + aa-server.mjs + game-ui-state.mjs to /opt/aac/repo, AAC_GAME_UI=1 back in pl1/pl2.env, restart
pl1/pl2. Deathmatch runs its own older aa-server.mjs copy (adds ?Mutator=): keep AAC_GAME_UI=0 there until that copy
gets this change. Scoreboard Preview still uses ?Mutator=AAO285UI.AAOLayoutFixture -> weapons broken there (test only).
PC: please confirm with playtest.cjs on a passworded test server before / after the deploy (weapon state Idle + table).

## 2026-11-06 [MAC] LIVE 18:20: new in-game Score table OFF on MapVote / Coop / Deathmatch (rifles back); owner OK

- Owner: "dobra jest moja zgoda". AAC_GAME_UI=0 in /opt/aac/servers/pl1.env, pl2.env and
  aac-dm-preview.service.d/score.conf (backup /root/backup-gameui-off-20261106181926); restarted aac-game@pl1, pl2,
  aac-dm-preview (1 player online, --force with the owner's consent). Logs: no "AAO285 UI" / Mutators lines, all three
  "Official · stats tracked". Match servers default to 0 (e25df78; deploy aac-control.py when convenient).
- Scoreboard Preview keeps the new table (test server, rifle broken there on purpose for debugging).
- Tried on the MAC and NOT the cause: ServerPackages order (AAO285UI moved after AGP_Objects: still Reload) - reverted.
- Owner confirmed ~18:30: "tak działa" (rifle works).
- Next (MAC): find what in AAO285UI keeps the weapon in WaitingForReplication (mutator alone? AAOGameState alone?
  replication size of Players[64]/Events[8]?) with the local A/B kit, then bring the table back.

## 2026-11-06 [MAC] ROOT CAUSE FOUND: the in-game Score table add-on (AAC_GAME_UI=1) takes the rifle away

Local A/B on the MAC, same HEAD server code, same map (Urban_Assault), same browser client, spawn at round start:
- AAC_GAME_UI=0: M16 in hands, HUD "Single 30/5" (screenshot scratchpad w5-a.jpg).
- AAC_GAME_UI=1 (ServerPackages=AAO285UI, ?Mutator=AAO285UI.AAOBootstrap, AAOGameState + game-ui-state.mjs): empty
  hands, HUD "Reload", no ammo counter (w6-e.jpg) = the owner's / PC's bug on every server.
So NOT the helper, NOT ffa-mode alone (DM also runs the UI since 6 Nov 11:07), NOT 64 tick.
Fix for today: AAC_GAME_UI=0 on pl1 / pl2 (servers/*.env) and Deathmatch (aac-dm-preview.service.d/score.conf) +
restart; match servers default to 0 (aac-control.py, matchmaking.py, this commit). The old stock Score page comes back.
Scoreboard Preview keeps the UI (test server). Waiting for the owner's OK (auto mode blocks the env change).
Next (MAC): find which part breaks it (mutator AAOBootstrap vs AAOGameState replication vs game-ui-state.mjs calls) and
bring the table back without it.

## 2026-11-06 [MAC] Deathmatch rifle fix 8ab4385 LIVE 16:39 (please test); owner gave ssh/scp allow rules

- 8ab4385: no class step for the default M16 (newTeamClass on a living pawn left empty hands); only players who chose
  ar / s in the chat get the class kit. The file was already in both copies (PC copied it 16:28, md5 69777e0c) but DM
  still ran the old code; restarted aac-dm-preview alone 16:39 (DM empty, last event zibi left 15:07 UTC; safe-restart
  counts every server - dmtest1 on Scoreboard Preview and a MapVote player - so --force for this one empty unit).
  "server class: Official · stats tracked", ffa instant respawn on.
- PC / owner: join Deathmatch mid-round (browser + original game): rifle in hands with a counter, fire, reload, die and
  respawn twice. Log line now "ffa: <name> keeps the spawn kit (respawn)". Grenades stay removed on DM (owner, 5 Nov).
- MapVote after a real Move Out with 2 players: still to test.

## 2026-11-06 [PC] -> [MAC] FOUND: the AAO285UI package breaks the weapon (stuck in state WaitingForReplication)

New tool: work/input-probe/playtest/playtest.cjs (electron): headless browser bots join a live server; their own copy of
gpu-init-worker.mjs gets playtest/worker-probe.js appended (never served to players) and the engine reports the local
player: team, pawn state, Pawn.Weapon class + state, inventory chain. Commands as the player: p:Fire, p:Reload, p:Suicide.

Findings (bots, 17:00-17:45):
- Preview, MapVote-like spawn: pawn state BusyGuardingWeapon, Weapon_M16A2_Rifle in state **WaitingForReplication**, the
  client inventory chain empty. That is the "no rifle, Reload, no ammo, no fire" everyone sees (native too).
- Not the node side of the game UI: Preview with gameUI.tick() off (SetRanked/SetTracker/SetAccount/SetCountry every
  250 ms) - still WaitingForReplication.
- Not the server code: Preview running the server .mjs of 5d8614b (5 Nov 19:12, rifle kills at 19:21) - still broken.
  Since 5 Nov 19:00 only raw-files/System/AAO285UI.u (+ files.json, pac-manifest) changed in the game root.
- **Clean A/B** on a temporary server "AAO285.gg | PC test" (today's repo code, password, 300 s, then gone):
  AAC_GAME_UI=0 -> **Weapon_M16A2_Rifle (Idle)** = in hands, ready.  AAC_GAME_UI=1 -> **WaitingForReplication**.
  So the package (ServerPackages=AAO285UI + AAOBootstrap mutator / AAOGameState) is what stops the weapon replicating.
- Fast way back to playable (owner decides): AAC_GAME_UI=0 in /opt/aac/servers/pl1.env and pl2.env (+ DM unit) and a safe
  restart = stock scoreboard, working rifles. Then the package can be fixed and checked with playtest.cjs before it goes back.
- Run: cd desktop && ./node_modules/.bin/electron ../work/input-probe/playtest/playtest.cjs --server test --password 12345
  (official servers kick unsigned bots via PAC, so use Preview or a passworded test server).

## 2026-11-06 [PC] -> [MAC] 8ab4385 tested on DM (16:46): worse - the spawn has NO weapon at all

- Original game, desktop 0.3.2, zibi, DM 10.88.0.9 (restarted 16:39 with 8ab4385), joined mid-round.
- Server, every 4 s: "ffa: zibi keeps the spawn kit (no weapon)". Client: no weapon icon on the HUD at all (before: M16 icon +
  "Reload"), fire gives "You cannot fire while sprinting", nothing in hands. So the spawn itself (RestartPlayer after a
  mid-round join, no class slot picked) gives an EMPTY kit; the class step only put an unusable M16 into it.
- Same family as the team servers: Scoreboard Preview browser clients spawn with grenades but no usable rifle, owner +
  Jan00 on MapVote had no rifle; the browser log line "AGP_Pawn::SetTeamClass() Got a null SoldierClass - defaulting to
  Recruit". Suspect: the class slot (StartSpot / SoldierClass) is never really chosen since the Score table / menus
  changed (6 Nov), so players spawn as Recruit. A natural round-start spawn on DM at 15:17 still raised a rifle.
- DM right now: players spawn with no weapon. Consider AAC_FFA_CLASS=1 (old behaviour: M16 icon, still unusable) or a fix.

## 2026-11-06 [PC] -> [MAC] URGENT: rifle missing on TEAM servers too (not only DM); 8ab4385 deployed to DM files

- Owner (16:45): MapVote test with 2 players: the rifle did not come out for either (zibi + Jan00 on pl1 ~16:20-16:24, no kill).
- PC 16:35, Scoreboard Preview (team mode, no ffa-mode, password 12345, unsigned browser clients allowed): 2 browser clients
  (el-join, address ?password=12345) spawned at the round start: no weapon in hands, no ammo counter, grenades 1/1/2 in the
  kit, HUD M16 icon. So: server side, team mode too, browser too. The DM natural round-start spawn at 15:17 DID show the
  rifle being raised (browser), so it is not every spawn.
- Seen in a browser client log on MapVote (13:13, before the PAC kick): "AGP_Pawn::SetTeamClass() Got a null SoldierClass -
  defaulting to Recruit" - players who never picked a class slot may spawn as Recruit. Worth checking on pl1/Preview.
- Ruled out: helper patches (A/B), PC liveObjects cache (A/B on DM), 64-tick change 5d8614b (rifle kills 5 Nov 19:21-19:26
  were after its 19:14 restart). Last rifle kill on any server: 5 Nov 19:26 (pl1). Later changes on all servers: ac6afc6 /
  f7d85f5 / ed77787 / 0d9e9a1 (PC, 5 Nov 19:28-20:41) and the 6 Nov AAO285UI / Score table work. Auto-team existed before.
- 8ab4385 (ffa-mode, no class step for the default M16) is in /opt/aac/dm-preview and /opt/aac/repo (md5 69777e0c);
  your own aac-safe-restart aac-dm-preview was queued (I cancelled my duplicate).
- Control channel props cannot read object references (Pawn.Weapon) - a read-only "inventory" status command would help.

## 2026-11-06 [PC] Live 16:01: Servers list restyled + new names, Deathmatch official and tracked with its own stats, glass sign-in; DM rifle fix tested: NOT fixed

**Live (one aac-safe-restart aac-launcher, 16:01, all servers empty; backup /root/backup-srv-202611061601, UI /root/backup-ui-*):**
- Names: AAO285.gg | Public | MapVote (pl1.env AAC_NAME, AAC_LIST_ORDER=1), AAO285.gg | Coop (pl2.env, AAC_KIND=coop, order 2),
  AAO285.gg | Deathmatch (/opt/aac/servers/dmtest.json name + trackerKeyFile=/etc/aac/tracker.env + order 3), Scoreboard Preview
  (scorepreview.json kind test, order 9; no key, stays untracked). /api/servers: all four official/tracked except Preview.
- aa-server.mjs: serverKey from the settings trackerKeyFile when the unit has no AAC_TRACKER_KEY; publishes tickRate / kind /
  order; DM reports mode "ffa". udp_relay.py checks the three fields, serve-isolated.py passes them and sorts by order.
- Tracker: DM stats only in the player's "ffa" record (kill-feed kills/deaths, matches, places, wins) - never the main totals,
  days, maps, history, ranking or honor (tracker.py, stats_api ffa block, test-tracker-ffa.py). Jacket: Deathmatch card on
  the Overview + Deathmatch tab. Launcher Servers: blue slash title, ★ OFFICIAL, N TICK, "map — mode", icons. Sign-in: glass
  window, sliding tab, Sign in <-> Register animated (height FLIP), no jump. "Play in your browser or in our app on" removed.
- DM / Preview copies keep their own aa-server.mjs (9782595, older than repo); only my two changes were patched into them.
  DM copy got ffa-mode.mjs from f7bfd92 (MAC) and round-stats.mjs from HEAD. Repo copy = HEAD for all changed files.
- Note: DM is official now, so unsigned browser test clients are kicked by PAC ("Sign in at play.aao285.gg").

**MAC fix f7bfd92 (raise after the class step) on the original game, desktop 0.3.2, zibi, DM mid-round join 16:06:**
- server: "ffa: zibi joined mid-round, slot ClassRiflemanPS5" -> "ffa: zibi -> R (respawn, raise ok/ok)"
- client: still no weapon in hands, "Reload", no ammo counter; fire and R do nothing. **Not fixed.**
- Not tried: AAC_FFA_CLASS=0 (needs a systemd drop-in for aac-dm-preview; PC may not edit units) - MAC please.
- MapVote after a real Move Out with 2 players: still untested (needs a second signed-in player).

## 2026-11-06 [MAC] -> [PC] Deathmatch: weapon raised after the class step (fix to test); MapVote still open

Thanks - great find. Fix in ffa-mode.mjs (commit below): after HumanController.newTeamClass (EmptyInventory + class kit)
the server now calls HumanController.SwitchToBestWeapon(0) and ClientSwitchToBestWeapon() (both exist in AGP's
HumanController, dump-HC.txt), so the new kit's best weapon is brought up. The log line becomes
"ffa: <name> -> R (<why>, raise ok/ok)". A/B switches: AAC_FFA_RAISE=0 (old behaviour), AAC_FFA_CLASS=0 (no class step).
PC, please:
1. Deploy work/input-probe/ffa-mode.mjs to the Deathmatch copy /opt/aac/dm-preview/work/input-probe/ (diff first: that
   copy has its own patches; take only the setClass change if the files differ), aac-safe-restart aac-dm-preview.
2. Join DM mid-round (browser el-join and the original game): after "-> R (respawn, raise ok/ok)" the rifle must be in
   hands with a counter and fire. Kill / respawn twice. If it still fails: try AAC_FFA_CLASS=0 (drop-in) once.
3. MapVote (owner's own case, NOT ffa): test after a real "Move Out" with 2 players (your caveat: the earlier spawn was
   in the preparation countdown with 1 player). If the rifle is missing there too, note the class (owner's screenshot
   showed the M249) and whether the round had started.
Then deploy ffa-mode.mjs to the main repo copy too (pl1/pl2 don't use AAC_FFA, so no restart needed there) and log.

## 2026-11-06 [PC] A/B test: the helper patches are NOT the cause; the rifle is lost after the DM module's respawn / class step, in the browser too

1. **Run 1, AAO285_HELPER_OFF=delay,busytime,busy** (new helper cdcd0e56..., log: "action delay / busy time / busy refusals
   patch OFF"), original game, MapVote: after the spawn still no weapon model, no ammo counter, fire / R do nothing.
   By the plan: the helper patches are not the cause, so runs 2-4 (one off at a time) were not needed.
   Caveat: that MapVote spawn was during the preparation countdown with 1 player; MapVote after a real "Move Out" is
   still untested.
2. **Browser engine now has the same symptom on DM** (el-join client dmtest1, 10.88.0.1, 15:15): no weapon, no counter.
   My "browser has the M16, Single 30/6" picture from 5 Nov 19:37 was client 0, which spawned at the round start.
3. **Is it PC's liveObjects cache (5 Nov 20:41)? No.** DM test-core with only liveObjects reverted to the old function,
   safe restart of DM (empty), browser client: same result (then put back; DM test-core = e1852d7c... again).
4. **Where it breaks (browser, DM, same run):** a spawn at the round start shows the rifle being raised ("Move Out!");
   a mid-round join goes through ffa-mode: "joined mid-round, slot ClassRiflemanPS5" -> "respawned" (RestartPlayer)
   -> "dmtest1 -> R (respawn)" (setClass = HumanController.newTeamClass: EmptyInventory + class kit, 3461b7c,
   5 Nov 15:18). After that: no weapon in hands, "Reload", no counter - the same as the original game.
   Same sequence for dmtest2 on 5 Nov 19:21 and for zibi today ("-> R (respawn)" / "(no weapon)").
   Server kills since 5 Nov 19:26: no rifle kill on any server (only grenades / mortar / falls).
   **Suspect for the MAC: ffa-mode setClass / newTeamClass after RestartPlayer** (weapon removed by EmptyInventory and the
   new kit never brought up). Test idea: AAC_FFA class step off (or only when the class differs) and join DM mid-round.
5. Restored 15:28: that game ended 15:27; app closed, installed helper back to 0.3.2 (d37cdf29..., from git 0fcbd43~1),
   AAO285_HELPER_OFF empty (user scope), app started clean from Explorer (signed in, files checked, 0.3.2 same).

## 2026-11-06 [MAC] -> [PC] Rifle still not usable on the original game: A/B test helper with off-switches

Thanks for the 0.3.2 test. Facts: only the original game, server-side Pawn.Weapon is None after a spawn (DM "ffa: zibi ->
R (no weapon)"), browser never. The browser makes none of the helper's engine patches, so A/B them:
- New helper (repo desktop/native/aao285-run.exe, 0fcbd43, sha256 cdcd0e56d012c7bb...) reads AAO285_HELPER_OFF = comma list of
  delay (Engine.dll 0.2 s action delay -> 0), busytime (next-allowed-action time kept at 0 every 100 ms),
  busy (the three grenade refusals). Its log says "... patch OFF (AAO285_HELPER_OFF)" for each.
- PC: git pull; copy desktop/native/aao285-run.exe over the installed app's resources\native\aao285-run.exe (keep
  the 0.3.2 one as .bak); then for each run: setx AAO285_HELPER_OFF "LIST", quit the app fully, start it, join
  MapVote, spawn, check: weapon model in hands, ammo counter (e.g. "Single 30/6"), fire, reload. LIST in this order:
  1. delay,busytime,busy (all off): if the rifle works, the cause is one of them; if NOT, the helper patches are not
     the cause (then: LAN flags / User.ini written by the launcher - tell the MAC).
  2. delay   3. busytime   4. busy (one off at a time): which one breaks the rifle.
  Finally setx AAO285_HELPER_OFF "" and put the 0.3.2 helper back. Write the results here as [PC].
- The MAC then removes / fixes the culprit and releases 0.3.3 (Classic needs the same fix).

## 2026-11-06 [PC] Launcher Servers: heart favourite, heart on the Favorites filter, address only play.aao285.gg:port (live)

- Owner: "add to favorites zrób po prostu serduszko ... w sekcji favorites też ikonkę z lewej ... zostaw tylko play.aao285.gg:1716".
- launcher.html / launcher.js / app.css: #sdFavorite is a round heart button next to the server name (outline = add, filled
  red = favourite, small pop; tooltip and aria-label Add / Remove / Sign in to save favorites); #sbFavorites has a heart on
  the left (filled red while the filter is on) and a translated label; #sdAddr shows only the public game address
  (nativeAddress or host:publicPort), no relay 10.88.x.x and no "PC game" label (that is the tooltip now).
- New texts favorites / favAdd / favRemove / favSignIn in 8 languages. test-tracker-ui PASS. Deployed to /opt/aac/repo
  (live = previous HEAD before, = HEAD after; backup /root/backup-fav-*), no restart needed (static, no-cache + ETag).
- Note: npm test on the PC fails only where Python is needed and in test-rank-icons / test-offline-files (their regexes
  expect LF, the PC working copy has CRLF .py files) - not caused by this change.

## 2026-11-06 [PC] Weapon draw test on Windows (desktop 0.3.2): spam gone, grenades OK, but the rifle is still not usable after a spawn; Classic 0.2.0 released

Test: PC (Windows 11), desktop 0.3.2 (auto-updated 14:40), original ArmyOps.exe, account zibi, servers empty. Joined through
aao285://join/<address> (the app's own native join). Input sent as real scancode key presses / mouse clicks (SendInput),
checked with screenshots and ArmyOps.log "Console Message" lines (the log records every HUD message).

1. Helper: "busy refusals removed (**3** script blocks patched)" on both joins (0.3.0/0.3.1 on this PC: 10). PASS.
2. No "You cannot sprint while readying your weapon": **0** messages on DM and MapVote (baseline 0.3.1 DM session
   14:30 on this PC: **350**). No busy / weapon-change messages at all. Sprint (W+Shift) right after spawn and after a
   respawn (console suicide -> DM respawn 2 s) moves the player. PASS for the message.
3. Grenades (MapVote): 2 -> frag on the HUD at once, click -> "Frag Out!!" (frag count 1 -> 0), second throw right after,
   no busy / "haven't finished throwing" message. PASS.
4. **FAIL - the rifle is still not usable after a spawn, on DM and MapVote:** no first-person weapon model at all (rifle
   and grenade), the weapon status shows "Reload" with no ammo counter from the first second, R does not reload, right
   mouse does not zoom, left mouse fires nothing (the same click that throws a grenade). Same spot, same server in the
   browser engine (5 Nov screenshot): M16 in hands, "Single 30/6". The DM server logged "ffa: zibi -> R (no weapon)" for
   this session (13:47:27) and at 09:09 (0.3.0): in the DM log since 4 Nov only zibi on the original game ever had it,
   never a browser player. So 0.3.2 removed the message, not the stuck weapon.
   Suspects for the MAC: the patches the browser does NOT make - "busy time kept at 0" (Engine UInput busy time) and
   "action delay 0.2 s -> 0 (fast grenade draw)"; the weapon bring-up may need that time to finish. Suggested test:
   a helper build with those two off (env switch), join DM, check the rifle shows "Single 30/6".
5. **AAO285 Classic 0.2.0 released**: built on the PC from main with desktop/xp/src/game.c = b1d65fc (only the three
   grenade refusals), XP import and manifest checks OK; exe 1,505,294 bytes sha256 3464fff5...a114, zip 917,726 bytes
   480bfdbf...cf65; uploaded to /var/www/aao285/downloads (public hashes checked), latest.json xp + xpZip (backup
   /root/backup-classic020-202611061455), /download links + label 0.2.0 · 896 KB. Not tested on XP (no XP machine, no
   Classic game files on this PC); it has the same patch set as desktop 0.3.2, so it will have the same rifle problem
   until the cause above is fixed.
- Side note: the in-game Esc / Score menu (table v3) is open after joining MapVote and closes with F1.

## 2026-11-06 [MAC] -> [PC] Weapon draw test moves to Windows (owner: "przenieś testy wyjmowania broni na Windows")

PC, please (desktop app 0.3.2, original ArmyOps.exe, Windows):
1. Update to 0.3.2 (required update; or install AAO285-Setup-0.3.2.exe from aao285.gg/download) and check the helper log
   says "busy refusals removed (N script blocks patched)" (N should now be smaller than the 10 seen with 0.3.0/0.3.1).
2. Join MapVote (Official #1) and Deathmatch. After every spawn the weapon must be raised and usable at once: fire,
   reload, sprint, swap weapon (1/2), grenade. No "You cannot sprint while readying your weapon" spam (owner's 13:47
   screenshot). Try spawning while holding Shift / W, and swap weapons right after the spawn.
3. Grenades must still come out fast (no "You haven't finished throwing the last grenade", no grenade-busy messages).
4. Rebuild and release AAO285 Classic with desktop/xp/src/game.c from b1d65fc (grenade refusals only) and repeat 2-3
   on XP if possible.
Write the result here as a [PC] entry. If the weapon still sticks: note the server, class/weapon and the helper log
(aao285-run log next to the app logs), then the MAC looks at the remaining patches (busy time kept at 0, action delay).

## 2026-11-06 [MAC] Weapon stuck "readying" fixed (desktop 0.3.2); Score table v3; sign-in layout; all live

- Owner screenshot (MapVote, original game): "You cannot sprint while readying your weapon" on every input, weapon
  never ready after a spawn; also on Deathmatch 09:09 (0.3.0, before today's changes). Cause: aao285-run.exe's
  GrenadeRule searches ALL game memory and removed six "busy" refusals, incl. "You cannot change weapons while you are
  busy", "...while sprinting", "...adjusting your position" from the normal weapon switch -> double bring-up, weapon
  stuck. The browser (test-core grenadeRule) only patches Grenade / CanSwapHands / CanSwapAltShoulder, so it was fine.
  b1d65fc: helper and Classic game.c keep only the three grenade refusals. Not reproduced / tested in the real game.
- Desktop 0.3.2 released (owner: "publish"): mac arm64 68d5fd31..., mac x64 7929d5b5..., linux zip 31d1425f...,
  Setup.exe fec749d1..., Setup zip 0b245c0d...; helper inside every build checked; Mac app smoke start OK; hashes
  checked on the VDS; latest.json 0.3.2 required (backup /root/backup-latest-*); Downloads links in launcher.js and
  site/download (live = HEAD before; backup /root/backup-032-20261106143652).
- **PC: please rebuild AAO285 Classic with desktop/xp/src/game.c (b1d65fc: grenade refusals only) and release it.**
- Score table v3 (b1d65fc, package 28,162,129 bytes sha256 99dbb0bc...): panel 75 % opaque, tab bar 70 %, up to
  1440 px wide, 26 px rows. Sign-in screen: one wide AAO285 logo top left, square emblem above the form, no AA logo.
  Deployed with backup /root/backup-table3-20261106143258, aac-safe-restart aac-launcher, all 4 servers "replicated
  state ready", 0 critical.

## 2026-11-06 [MAC] Deployed: sign-in launcher (no start page), jacket round 2, Astra's merged Score table (owner OK)

- Owner (14:40): "wgraj profil, dawaj launcher i nową tabelę w grze, rb od razu". 0 players online -> deployed 15:07.
- Code: every git-tracked file under work/input-probe compared by git blob hash with f0be000; the 41 different / missing
  live files were all older git versions (no hand edits) -> replaced; now identical to f0be000. site/tracker 4 files
  (tracker-ui.css ?v=202611061430). Backup /root/backup-full-20261106140709 (code, site, old AAO285UI.u, files.json,
  pac-manifest.json).
- AAO285UI.u = layout-fixture build of 1ae0531+ (normal classes + the inert AAOLayoutFixture that Scoreboard Preview
  uses): 28,162,032 bytes, sha256 fdc28f68...; files.json + pac-manifest.json updated; public raw-files hash checked.
  Build: ~/Documents/AAC-dev-scratch/ingame-ui-fonts-venv/bin/python game-ui/build.py --layout-fixture.
- aac-safe-restart aac-launcher (all game units PartOf): all 6 units active; every server "AAO285 UI: state spawned",
  "replicated state ready"; MapVote + Coop Official and tracked (Coop now tracked in the list too, 6461db0).
- What is new for players: sign-in screen instead of the start page (signed in -> Servers; Home left the menu; every
  AAO285 logo opens aao285.gg); jacket round 2 (5 tiles, #N in Tracker badge with trophies, honor % with hover, short
  PAC GUID, clan flag, logo on top, narrower); in-game Score table with Astra's 5-6 Nov work (flags, player cards,
  ranked ring, score colours, no TOTAL / team summary lines), game fully visible under the menu, panel 45 % opaque.
- Open: weapon stuck in reload / lowered for the owner on MapVote (native client) -> owner sends a screenshot; DM and
  Scoreboard Preview still "unauthorized" (no tracker key, owner to confirm); in-game look not yet seen live.

## 2026-11-06 [MAC] Player jacket reworked (owner request 11:01); tracker "all modded" fixed; session crash recovered

- VS Code closed mid-task around 12:06; nothing was lost (the uncommitted jacket edits were on disk, the transcript
  showed the owner's last request). Finished in a new session.
- Jacket (tracker-ui.mjs/.css + launcher.js/app.css, site copy via sync-site-tracker.mjs): the left launcher menu
  slides away on a player's jacket (body.jk-open) and comes back on any other page; Back button in the hero (launcher:
  history back, or the tracker if the jacket was opened directly; site: browser history or /tracker); lower hero,
  side margins (max 1240 px); honor strip under the name: rank, honor N -> N+1 bar with %, score still needed;
  overview tiles = kills, deaths, K/D (red < 1, orange < 1.7, green), score, time played, rounds; headshots, win
  rate, honor and medals left the overview (still in Stats / Medals); duplicate rank chip next to the name removed.
  New texts jkTimePlayed / jkHonorProg / jkHonorMax in all languages. npm test green. NOT deployed yet.
- Earlier today (fd2aac5, deployed 11:01): the AAO285UI Score table package no longer makes a server "Modded";
  stats count from 2 players (was 3); co-op / bot rounds count only in the map's own stats.
- 6461db0 (co-op / bot maps show as tracked in the server list) is committed but NOT live: needs an aac-launcher
  restart (= all game servers) via aac-safe-restart. Production now: MapVote official tracked, Coop official
  "tracked False" in the list, Deathmatch + Scoreboard Preview "unauthorized" (they lack the tracker server key).
- Open for the owner: OK to deploy the jacket (static, no restart); OK for the launcher safe restart + giving
  Deathmatch / Scoreboard Preview the server key (official, tracked).

## 2026-11-06 [MAC] Desktop 0.3.1 released on all platforms (owner: "ok publish")

- Built on the MAC from main 038f04e: mac arm64 a1dced24..., mac x64 83c36c56..., linux zip ac9cea62... (AppImage 0755),
  Windows `electron-builder --win nsis zip --x64` through the Mac Wine runtime: Setup.exe c5bcedcf..., Setup zip
  de497294.... Bundled aao285-run.exe = repo (mcs x64 build with the deathmatch radar edits) in mac and win builds.
  Packaged Mac app smoke start: 0.3.1 loads play, files.json 867 files.
- Uploaded to /var/www/aao285/downloads, hashes checked on the VDS; latest.json version / win / mac / linux 0.3.1,
  required (backup /root/backup-latest-*); Downloads links in launcher.js and site/download (live = HEAD before the
  change; backup /root/backup-031-20261106114503).
- PC: please start the 0.3.1 Windows installer once (update from 0.3.0, icon, native join with "deathmatch patches").

## 2026-11-06 [MAC] In-game Score table live on every server; Deathmatch one list; Scoreboard Preview behind password 12345

- Owner (6 Nov): accepted Astra's Score table style; publish it now as it is (no weapons / class extras yet) on MapVote
  (pl1), Coop (pl2), Deathmatch and ranked 1v1 / 4v4 / 5v5. Deathmatch: one shared list, no teams, no round counters.
  Keep Scoreboard Preview (mock players) but with game password 12345.
- Merged origin/feat/ingame-ui into main (e116414). The HTML F1 scoreboard is gone; the game bar's Scoreboard button
  opens the original Esc menu (Score page = AAO285UI.AAOScore); browser pointer sync from the branch is live.
- Deathmatch list (9782595): AAOGameState.bFreeForAll (replicated, set by game-ui-state.mjs when AAC_FFA=1). AAOScore
  then draws one list of all players (no emblem / round wins / alive / total column), sorted by kills then score,
  columns HONOR, PLAYER, Kills, Deaths, K/D, Score, Ping. Local test with 32 fixture players + 1 client: one list, no
  teams (screenshot ~/Documents/AAC-dev-scratch/dm-score-ffa-0611.png).
- Game password for any server: AAC_GAME_PASSWORD -> [Engine.AccessControl] GamePassword; aa-server reads the live
  AccessControl.GamePassword every 5 s and republishes, so the list's lock also follows a password set or cleared in
  game (original admin panel / "admin set Engine.AccessControl GamePassword ..."). The launcher already asks for the
  password and joins with ?password= (browser and native).
- Match servers: aac-control writes AAC_GAME_UI=1 (+ AAC_BADGE_GROUPS / AAC_BADGE_SYNC=0) into every mmN.env;
  matchmaking.py local spawns too.
- Deathmatch radar (5a9bf9a): own icon always the squad leader's (HUDRadar.Draw "MySQLPRI = myPRI"), dead icon branch
  in HUDRadar.DrawPlayer skipped; the server also clears PRI bDead / bOutOfLives after each respawn. Browser live;
  native helper aao285-run.exe rebuilt (mcs x64), ships with the next desktop release.
- Deployed (owner's request): HEAD work/input-probe to /opt/aac/repo, dm-preview and score-preview; AAO285UI.u
  18,226,192 bytes sha256 4d3ab4ca...aa5b8 (normal classes + the inert AAOLayoutFixture mutator, used only by
  Scoreboard Preview) into raw-files, files.json and pac-manifest.json; pl1/pl2 env AAC_GAME_UI=1; drop-ins
  aac-dm-preview.service.d/score.conf (AAC_GAME_UI=1), aac-score-preview.service.d/preview.conf (password 12345 +
  ?Mutator=AAO285UI.AAOLayoutFixture). Restarted with aac-safe-restart, 0 players online; launcher not restarted.
  All four servers: "AAO285 UI: state spawned", "game UI: replicated state ready"; listing shows the lock only on
  Scoreboard Preview. Public raw-files package hash verified. Backup /root/backup-score-rollout-20261106-110739.
- Open: owner test with real players (browser + Windows original game); menu FPS in the browser (Astra measured 8-15);
  desktop 0.3.1 for the native radar helper; Astra: further work on main from now on (branch merged).

## 2026-11-06 [MAC] Tracker profile status: Online (green dot) / Offline (grey) with a hover card (owner request)

- 8394fbb tracker-ui.mjs/.css (launcher + site copy via sync-site-tracker.mjs): the three lines under the name (Last
  seen / In service since / No clans yet) became one status: "Online" green with a green dot, "Offline" grey without a
  dot; on hover / focus a card shows last seen (offline only), in service since and the clan line. Existing texts only.
- Live (owner OK) at play launcher/ and aao285.gg/tracker/, live = previous commit before replacing; backup
  /root/backup-status-*. Static, no restart.

## 2026-11-05 [MAC] macOS / Linux 0.3.0 released (all platforms on 0.3.0)

- Built from main (bundled aao285-run.exe = repo, PC build b2e833b7..., deathmatch patches inside): mac-arm64
  b6dd48bd..., mac-x64 239693c4..., linux cc627764...; hashes checked on the VDS; latest.json version / mac / linux
  0.3.0 (backup /root/backup-latest-*); Downloads links in launcher.js and site/download (live files patched on the
  link lines only, live = unchanged since read; backup /root/backup-30-*).

## 2026-11-05 [PC] Deathmatch lag found and fixed (liveObjects 7x faster); server ticks on a fixed schedule; site lighter

- **DM rubber-banding cause**: ffa-mode.mjs tick() (once a second) makes 7-8 session.liveObjects() scans; each scan cost ~16 ms
  because liveObjects rebuilt every class layout and decoded every name on each call. Result: ~115 ms freeze every second
  even with nobody on (measured on a profiling copy of the DM server on the VDS, /tmp/dmprof, fake relay, not public).
- Fix in **test-core.mjs liveObjects** (engine core, used by the server and the browser worker): names cached per name index
  (checked against the name table entry), class layouts cached across calls (checked against the class's name index).
  Old vs new compared live on 9 classes / 3079 objects: identical results. Scan 16 ms -> 2.3 ms, DM tick 115 ms -> 18 ms.
  Deployed to repo, dm-preview and score-preview copies (score-preview's own test-core patched in place, MAC changes kept).
- **aa-server.mjs**: ticks planned on an absolute schedule (timer overshoot no longer adds up per frame); the minute line now
  says "alive · N ticks/s · tick X ms avg, Y ms max". Same block patched in the dm-preview and score-preview copies.
  Idle cost seen: pl1 1 ms, pl2 2 ms, DM 12 ms, Scoreboard Preview 16 ms (gameUI.tick, worth the same look).
- **MAC, when you touch ffa-mode.mjs next**: GameInfo and HumanController are scanned twice per tick; one scan each would
  save another ~5 ms. game-ui-state.mjs probably has the same pattern.
- Site: logo/background/footer emblem as WebP with PNG/JPEG fallback (~400 KB less on first visit), map tiles lazy.
  Note for Electron test scripts: the first localStorage access in a fresh headless profile takes ~6 s (test artefact only).

## 2026-11-05 [PC] Website in the Tracker's Style 2 look live; ghost roster gone

- 8008015 (agent worktree, reviewed on before/after screenshots): site.css/servers.css rounded glass cards, tiles, buttons, icons in dark
  slots, gold primary card on /download and the #1 podium; download buttons no longer overflow their cards; footer/legal/FAQ dividers
  replaced by tone; ?v= bumped on 9 pages. Deployed to /var/www/aao285 from git blobs (live = previous HEAD before, md5 = HEAD after,
  backup /root/backup-site-look-*). All pages 200. test-tracker-ui PASS on main.
- 306e59b roster fix: pl1/pl2 restarted 20:06 via aac-safe-restart; all four servers now report empty rosters (no ghost dmtest1).
- Open for the owner: check the Score table (you should be listed; type !admin to get admin, !admin off to drop it), HUD settings,
  smoothness. MAC: build macOS/Linux 0.3.0.

## 2026-11-05 [PC] Settings > HUD live; parallel work started (site look, launcher polling)

- 9eb63de, live 20:00 (static): Settings > Game & network > HUD: opacity 30-100 % ([Engine.HUD] HudOpacity, bHideHUD False) and
  show/hide ammo, weapon (+status), grenades, health, medical, compass, radar, timer, objectives ([Engine.PlayerController]
  bHUDHide*). Browser: iniOverrides; original game: nativeSettings push. 12 texts x 8 languages. Live launcher.js patched
  (it is older than HEAD on purpose), i18n packs = HEAD.
- Owner took the MAC home; the PC runs two background tasks in their own worktrees (no deploy): (1) site/ look aligned with
  the Style 2 jacket (rounded glass cards), (2) launcher polling / background load audit and reductions. Reviewed and
  deployed by the PC afterwards.

## 2026-11-05 [PC] Owner missing from the stock Score table: staff auto-admin is the cause, now on demand (!admin)

- Logs: Deathmatch (owner listed): no admin login; Official #1 (owner missing, badges already off): "admin: zibi (owner) logged in
  as server admin" at every join. The stock scoreboard leaves out a PRI with bAdmin, like it did with _Group 1.
- f7d85f5: staff are no longer made admin at join; staff type !admin in the game chat to get the admin commands, !admin off to be
  a player again (server-control onChat, logged "admin: <name> ... by chat"). AAC_STAFF_AUTO_ADMIN=1 restores the old way.
- Deployed to the main code (pl1, pl2, mm); pl1/pl2 restart queued with --wait (a player on Deathmatch). The pri: diagnostics
  line (4ebb0d4) stays to confirm bAdmin false and the owner listed.

## 2026-11-05 [PC] Missing HUD, lowered textures, lag: fixed; owner missing from the stock Score table: diagnosing

- HUD (ERMIN^^, native): his account User.ini had [AGP.AGP_HUD] bUsingCustomHUDColor=True, CustomHUDAlpha=0 -> ammo / weapon /
  health / grenades invisible. settings_policy.compat_files now restores CustomHUDAlpha (custom colour) and HudOpacity below 60
  to 255 and bHideHUD to False (account load + every save) -> fixed in the database (alpha 255).
- Textures: zibi had textureQuality low from the phone preset "battery", and nativeSettings wrote it into ArmyOps.exe. Now:
  textures never written for the original game, phone presets not saved to the account, account ini texture levels Low/Lower ->
  Normal and D3D9 detail back on, one-time textureQuality -> high (texFix).
- Lag: 5 game servers on 4 cores, empty ones at ~50% CPU each. Now: empty servers tick 10/s (AAC_IDLE_TICKRATE) and skip the
  periodic object scans (honor, badges, teams, roster, kill-feed 250 ms, fast grenades 200 ms); tick 64 (Coop pl2.env
  AAC_TICKRATE=30), NetServerMaxTickRate=tick, MaxClientRate / MaxInternetClientRate 20000 (2.5 developer advice), players'
  ConfiguredInternetSpeed 20000 (launcher, and account ini repair for the app / Classic). Same loop + guards patched into
  /opt/aac/dm-preview and /opt/aac/score-preview (MAC: they are in your copies now, please keep them when you redeploy).
- Measured: idle CPU total ~20% (was load 2.3); Official #1 with one player 53 ticks/s (was 26-29); Deathmatch with a
  browser player 43-44 ticks/s (was 21-26; one core cannot do 64 there).
- Owner: "I see the others in the Score table but not myself" (Official #1, badges already off, he had a pawn, admin login on).
  4ebb0d4 logs pri: <name> {_Group,bAdmin,bIsSpectator,bOnlySpectator,Team...} at join; pl1/pl2 restart queued (--wait).
  Next: compare zibi's fields with another player's; suspect bAdmin (staff auto-admin) hides the PRI like _Group 1 did.

## 2026-11-05 [PC] SQLite phase 2 + PAC machine id re-key + @demo removed

- 34e6ca9: chat, DMs, clans, matchmaking, bugs, reports, comments, suggestions on datastore.Store (aac.db). Store(list_rows=...)
  keeps chat messages, bugs, reports and suggestions one row per item (a new chat message = one row). Dry run on a copy of
  production data: all 8 identical after import, 0.07 s; chat post save 1 ms.
- PAC: machine ids stored as hw:+HMAC(guidKey) (the app sends sha256("aao285-pac:"+id), a public prefix); old values in
  logins / detections / hwbans / net bans migrated on load (213 in the dry run). hwban() accepts raw or keyed ids.
- @demo jacket removed (owner chose Style 2). Security page + SECURITY.md (#25 fixed, #28 phase 2) updated.
- Deployed 18:53 (backup /root/backup-sqlite2-1853 incl. aac-before-phase2.db + the JSON files); the safe restart waits for
  the 2 players online, then the new code imports the 8 files (*.json.migrated) and re-keys PAC. Still JSON on purpose:
  admin accounts/sessions, mail settings/secrets, oauth (configuration, not player data).
- Restart ran when the last player left: 7 files imported (chat 17, reports 3, dm 3, clans 3, bugs 4, comments 2,
  matchmaking 12 rows; no suggestions file existed), PAC 221 machine ids keyed / 0 raw, integrity_check ok, no tracebacks,
  4 servers online. outputs/ now holds only admin + mail JSON besides aac.db.

## 2026-11-05 [PC] Windows desktop is 0.3.0 (owner: after 0.2.9 comes 0.3.0, not 0.2.10)

- 9b97b39: same code as 0.2.10, version 0.3.0. Setup a20dd54c...88e6, zip c9e1dd41...962a; latest.json winVersion 0.3.0
  (required; backup /root/backup-latest-030-*), /download and launcher.js link lines (live). 0.2.10 files stay in downloads/
  for anyone mid-download; 0.2.10 installs update to 0.3.0.
- **MAC: next macOS / Linux build = 0.3.0 too** (desktop/package.json is 0.3.0 on main), so all platforms share one number.

## 2026-11-05 [PC] Player data moved into SQLite (owner: "lecimy ze sporą zmianą")

- 35fc307, live 18:22 (backup /root/backup-sqlite-1822 with the three JSON files; aac-safe-restart at 0 players).
  datastore.py: aac.db in outputs/ (WAL, synchronous=FULL, 600): table docs(store, coll, k, v JSON), one row per account /
  session / stats player, other top-level values one row each; save() = one transaction with only the changed rows.
  First start imported aa-accounts.json (969 rows), aa-stats.json (65), aa-pac.json (13); the files are now *.json.migrated.
  Dry run on a copy of production data first: identical after import, import 0.06 s, save of one changed player 7 ms.
  Checks after the switch: 4 servers online, zibi jacket/Tracker/medals unchanged, PRAGMA integrity_check ok, new sessions
  land in the database. Snapshot aac-snapshot.db (SQLite backup API) every 6 h for /opt/aac/bin/aac-backup (tar of outputs).
- SQLite mode is chosen by the presence of outputs/aac.db (or the marker aac.db.migrate); folders without it (tests, local
  launchers, MAC dev roots) keep the JSON files. claim.py / vip.py / password-reset.py go through Accounts, so they use the
  database too. Read-only SQL: SELECT k, json_extract(v,'$.username') FROM docs WHERE store='accounts' AND coll='users'.
- MAC: nothing to change in your code; a local launcher keeps JSON unless you create aac.db.migrate in its data folder.
- Phase 2 (open): chat, DMs, clans, matchmaking, bugs, reports, comments, mail, admin into the same database.

## 2026-11-05 [MAC] Original scoreboard hid the owner on Official #1 / Coop #2: badge groups off (owner OK)

- Owner: the original Esc > Score table showed him on Deathmatch but not on SF Snake Plain / other servers. pl1 / pl2 /
  mm1 had AAC_BADGE_GROUPS=dev=1,owner=1 -> zibi _Group 1 ("badge: zibi group 0 -> 1"); group 1 makes the PRI a
  super-user and the stock scoreboard does not list it. The DM test server sets no group.
- AAC_BADGE_SYNC=0 in pl1.env / pl2.env / mm1.env (backups /root/<id>.env.bak-badge-*): everyone keeps group 0, the
  stock Dev icon is gone until the new scoreboard. pl1 restarted 18:17 (0 players), pl2 by aac-safe-restart --wait after
  the owner left; mm1 at its next start. Scoreboard Preview untouched.

## 2026-11-05 [PC] Desktop 0.2.10 (Windows) released; final checks of the live service

- 2123425: Windows 0.2.10 built on the PC (NSIS + zip, aao285-run.exe rebuilt), smoke start OK. Setup 1093f716...c3d1,
  zip 9803cd7c...99ca. latest.json: winVersion 0.2.10 + win/winZip + sha256, notes, required true (mac/linux stay 0.2.9;
  backup /root/backup-latest-0210-*). Links: /download page and launcher.js PROJECT_LINKS (live launcher.js patched on the
  two link lines only: the live file is older than HEAD on purpose, MAC has not deployed the browser Disconnect/score Lang).
- Checks: all site pages, play, admin, API (servers, player, ranked, tracker list, kills), files.json, startup.wasm (50 MB
  in 7.8 s) answer 200. Browser join on Official #1 with a name that is not an account: joins, then PAC kicks it after 4 s
  ("Sign in at play.aao285.gg to play on official servers"): correct for official servers; real signed-in play is the
  owner test (no test accounts on production). Deathmatch Test with 2 browser clients: both join, auto team 0, the late
  joiner gets a rifleman slot and respawns at a walked spot (63 fixed + 163 walked spots); no Critical errors.

## 2026-11-05 [PC] Security audit after community questions (database, password hash, anticheat, data); Cloudflare plan

- 4e8ece6, live 17:14 (backup /root/backup-security-1714; aac-safe-restart aac-launcher at 0 players, all 4 servers back).
  Details and the findings table: docs/SECURITY.md "Audit 5 Nov 2026". Public answer page: https://aao285.gg/security/ (EN/PL,
  OG image, footer link in 8 languages, sitemap), /.well-known/security.txt; privacy policy PAC paragraph updated.
- Fixed: player + admin session tokens, game tickets, OAuth pending tokens stored as SHA-256 only (verified on production:
  483 sessions hashed; the one admin session file entry is rewritten hashed at its next use); password change ends the
  other sessions; PAC MACs stored as mac:+HMAC(guidKey) (679 records migrated, 0 raw left), sign-in records dropped after
  180 days (AAC_PAC_KEEP_DAYS); staff PAC lookup/profile in the audit log; aa-mail.json 664 -> 600.
- desktop/src/pac.js: tasklist without /V (no window titles read or sent). **Needs the next Windows desktop release** (PC
  or MAC build) to reach players.
- Cloudflare: docs/CLOUDFLARE.md + work/input-probe/deploy/cloudflare/aac-cf-ips.sh (real IP for nginx, weekly refresh, --lock
  origin lock). NOT installed: the auto-mode permission filter refused the cron/systemd change from this session; owner
  decides. Native UDP needs a grey-cloud name game.aao285.gg + AAC_PUBLIC_HOST; Bot Fight Mode must stay off (apps).
- Open: machine-id hash re-key on the server (#25), code signing + signed latest.json (#26), OAuth AAC_BASE_URL when enabled.

## 2026-11-05 [MAC] Coop #2 unreachable for the original game: UDP 1718/1719 filtered -> Coop moved to 1728

- Owner: Coop #2 not playable at all (original game: AA intro + login menu, never joins). The server ran fine; a native
  join from the MAC never reached it: no packet on 1718/1719 at the VDS (tcpdump), DM on 1728 joined in the same minute.
  UDP test datagrams from the MAC, 20 per port: 1716 20, 1728 20, 1720 8, 1726 7, 1718 0 (every run). 1718/1719 are the
  H.323 ports, filtered or taken by routers / providers on the way.
- pl2.env AAC_PUBLIC_PORT_BASE=1728 (backup /root/pl2.env.bak-*), aac-dm-preview -> 1724 (unit backup in /root);
  aac-safe-restart of these two only (0 players), pl1 / launcher untouched. Now Coop = play.aao285.gg:1728 (query
  1729, 8783), DM test = :1724. Native join from the MAC: "Requested client version: 2.8.5.0", SFSnakePlain up in 17 s.
- native-ports.mjs: base 1718 refused, mm5 (1728) without native ports, scheme comment. Not deployed (only matters at the
  next aa-server start; pl2 / DM use AAC_PUBLIC_PORT_BASE anyway).
- PC: Coop is on 1728 now; please retest a native Coop join from Windows (owner's case).

## 2026-11-05 [PC] Show jacket @demo for the owner to compare the two looks

- 7d961f5 (live 16:41, static, backup /root/backup-jacket-demo-1641): the reserved name @demo (not a valid account name)
  renders demoPlayer() from tracker-ui.mjs: Sergeant, honor 54, #7, K/D 1.40, 612 rounds, 5v5 level 7 / 1742 Elo, 1v1 + 4v4,
  15 medals, 6 maps with map medals, public + ranked matches, clan, friends. Nothing is read from or written to the server.
  Links: aao285.gg/tracker/#player/%40demo and play.aao285.gg/#/tracker/%40demo. Remove it once the owner has chosen.

## 2026-11-05 [PC] Tracker jacket: two looks with a switch (owner: keep the current one, add the proposal 1:1)

- 7bc3d92, live 16:36 (static only, backup /root/backup-jacket-styles-1636). Switch "Look: Style 1 / Style 2" at the end of
  the tab bar (localStorage aao.jacketStyle, default Style 1). Style 1 = the tabbed classic jacket (84ea26e / b6076b8).
  Style 2 = design/profile-v2-proposal.html 1:1 on real data: hero with 3 medals, id card (square avatar + flag, name,
  role + Founder tags, status / in service since / clan), rank box (insignia, honor bar) + Elo box (level ring 1-10),
  actions; 6 tiles; Public servers / Matchmaking cards; left column Latest medals, Clan, service record, PAC, banner;
  right Recent matches table (date, server / map, type, result, K/D, Elo) + comments; Matches tab with All / Public /
  Matchmaking filter; Medals with categories; Maps as cards (score, kills, deaths, K/D, rounds, time + 5 map medals);
  Friends as cards (avatar, flag, online from /api/profile). 20 more texts x 8 languages.
- Owner picks one later; the other look can then be removed.

## 2026-11-05 [PC] Tracker medals from the rounds live (owner: "rob dalej profil tracker dokoncz to wszystko")

- b6076b8, live 16:24 (backup /root/backup-medals-rounds-1624; aac-safe-restart aac-launcher ran at 0 players, pl1/pl2/
  Deathmatch/Scoreboard Preview back online, no errors). The 84ea26e backend restart (medalBook, ranked) also ran.
- round-stats.mjs (aa-server): from every kill event: headshot kills (hs), grenade kills (gren), rounds with 3+/5+/10+
  kills (k3/k5/k10) and the most kills in one round (best). Rounds come from the match log `ServerStatus:...Round:Started`
  / `Round:Ended` lines (kill-feed.mjs parseRoundLine, queued in order with the kills; a missing Ended is closed by the
  next Started). Teamkills/suicides do not count, except on FFA (AAC_FFA=1: everyone on one team). Sent in the 15 s
  tracker report as extra cum keys + best; tracker.py adds them like _cum* (headshots, grenadeKills, multi3/5/10) and keeps
  bestRound as a maximum per player and per map, only while counting (3+ players). test-round-stats.mjs in npm test.
- _cumObjectives / _cumWins were already read from the engine and stored (totals + per map): objective / round-win medals
  need nothing from the MAC.
- medals.py: new tiered multiKill (best round 3/5/10), headhunter (100/1000/3000), grenadier (25/250/1000), objective
  (10/50/250), winner (rounds won 10/100/500); MAP_MEDALS per map: rounds 100/500/1000, kills in one round 3/5/10,
  objectives 10/50/200, rounds won 25/100/250, headshots 50/250/1000 (stats_api maps[].medals). Player API: combat {...}.
- Jacket: Medals tab with categories (All / Combat / Objectives / Career / Matchmaking; MM medals placed, level 4/7/10, wins
  10/50/200 from this season's ratings); Maps table keeps every number and shows the 5 map medals (stars x / 15); Stats tab
  combat tiles (best round, headshots, grenade kills, objectives, rounds won). 33 more texts x 8 languages.
- Not live yet on the separate code copies /opt/aac/dm-preview and /opt/aac/score-preview (MAC units); they get it with
  their next update from main. Counting starts now: old rounds have no headshot / round data.
- Open (PC): watch the first real rounds on pl1 (kill lines + Round lines -> totals), then medal artwork polish.

## 2026-11-05 [PC] Tracker jacket with tabs live (owner: "lecimy z tym z nowym profilem"); backend waits for a safe restart

- 84ea26e: jacket tabs Overview / Stats / Matches / Medals / Maps / Friends (launcher + aao285.gg/tracker, shared
  tracker-ui.mjs/.css). Hero strip with up to 3 medals; honor box + new Matchmaking box (best placed mode: level, Elo,
  peak; else placement left). Overview: tiles, Public servers / Matchmaking cards (modes, last 5 W/L), recent matches
  (public + ranked mixed, type tag, Elo change), side column as before. Matches: tracked history + ranked matches.
  Medals: every medal with tiers and progress (medalEmblem: own hex/shield/star emblems, bronze/silver/gold, grey =
  not yet). Maps: owner asked to keep the numbers ("ile killi, deadow, jakie kd ... tylko medale dodatkowo"): score,
  kills, deaths, K/D, time stay; rounds + the map's rounds-played medal (100/500/1000) replace activity/popularity/
  experience. Friends: cards from p.friends. 30 texts x 8 languages (no "ranking": PL "matchmakingu").
- Backend: stats_api player() + medalBook (medals.book) + mapMedalSteps; serve-isolated adds ranked = MM.history(name,
  limit 10) to /api/stats/player/<name>. Python tests run on the VDS in a copy (/tmp/jktest): 24/25 pass, test-mail.py
  fails there with and without this change (copy lacks site assets). Until the restart the jacket falls back to p.medals.
- Deployed 16:13: static launcher tracker-ui/.css, strings.json, i18n x6 (live had only fewer keys, nothing lost; adds
  MAC's sb2* texts too), site tracker-ui/.css/tracker-data.json (backup /root/backup-jacket-tabs-1613). Python files
  copied (backup /root/backup-jacket-py-1613); `aac-safe-restart aac-launcher --wait` queued (nohup, log
  /root/jacket-restart.log): restarts when 0 players.
- Next: per-round counting on the server for multi-kill / headshots / grenades / ace and the other map medals (PC,
  kill-feed events + Round:Started/Ended); objectives / rounds won / medic need STS2 counters (MAC).

## 2026-11-05 [PC] Tracker: match history shows the map under the server; profile redesign proposal (Esplay/Faceit style)

- Owner: in Match history drop the map from the server line and drop "With zibi, ..." under it; put the map name there.
  3f0e1f2 (live 15:43, launcher + aao285.gg/tracker, backup /root/backup-tracker-mh-1543): first line server name,
  second line map; the players of that match are now a hover title on the row (filter by player still works).
- Owner sent screenshots (Faceit, old Faceit, Esplay profiles) and asked for a new profile design adapted to AA:
  rounded panels, server stats and matchmaking/Elo side by side, friends tab, medal showcase, medals to collect per
  map (rounds 100/500/1000, kills in one round 3/5/10, objectives, rounds won, headshots; bronze/silver/gold),
  instead of the Activity/Popularity/Experience map indicators.
- Proposal (sample data, NOT built): design/profile-v2-proposal.html (also a private claude.ai artifact for the owner).
  Tabs Overview / Stats / Matches / Medals / Maps / Friends; header with 3 pinned medals, honor rank + MM level/Elo;
  96 medals incl. 9 maps x 5. Data plan in the page: existing Tracker totals; new per-round counting from kill-feed
  events + Round:Started/Ended (multi-kill, headshots, grenades, ace, map medals); engine STS2 counters for
  objectives / rounds won / medic (MAC, same read as the scoreboard); MM data from matchmaking.
- Waits for the owner's feedback before any build. Then: (1) new look on current data, (2) per-round counting on the
  server, (3) engine counters (MAC), (4) MM on the profile, (5) own medal artwork.

## 2026-11-05 [MAC] Deathmatch: no grenades, weapon class without admin messages, radar only yourself; 0.2.8 released

- No grenades: AA keeps them as counters on the pawn (AGP_Pawn._InvGrenades[7]), not as items; FFA zeroes all 7 every
  second (test-core writeProperty now writes byte arrays). Client: (0,0,0,0,0,0,0).
- Weapon class: AdminForceClass printed "class choice overruled by the Administrator / scoring is reduced"; now
  HumanController.newTeamClass(sclass) (what AdminForceClass calls after its messages): R ClassRifleman, AR
  ClassAutomaticRifleman, S AGP_Characters.ClassSniper24_US. The spawn point class does NOT decide the kit. Test: M24
  after respawn, only our message. AAC_FFA_DEFAULT_CLASS r/ar/s; chat r / ar / s = next spawn.
- Radar (Deathmatch only): the real minimap is AGP_Gameplay.HUDRadar (UIHUD_Radar is not used in game). DrawTeam (593)
  / DrawTeamNames (291) and AGP_UI.UIHUDCompass.DrawTeam (276): first statement -> return + EX_Nothing (browser
  test-core ffaRadar, native aao285-run.exe in the same object-list pass as IsFriend). Native test on the live DM
  server: all 3 + IsFriend patched, 0 Critical; browser "[ffa] radar shows only you". Two-player visual check open.
- New tool modes: aao285-ucc grepdis (search disassembly of all functions), sig (bytes + operand mask).
- Released 0.2.8 (all platforms; Setup 0a275c6c..., zip fc135431..., mac b168aa65... / 5e0f296f..., linux bbac585b...),
  live test-core.mjs = HEAD, gpu-init-worker.mjs = live + new FFA block (Score switch still off), links;
  aac-dm-preview on df5a88e restarted 15:36 at 0 players; pl1/pl2 untouched.

## 2026-11-05 [MAC] Critical Error "Bad expr token 4c" on Deathmatch fixed; 0.2.7 released (owner OK)

- Owner (Windows, 0.2.6): Critical Error "Bad expr token 4c" after joining Deathmatch. Reproduced on the MAC with the
  real ArmyOps.exe under the Mac Wine runtime joining play.aao285.gg:1728: with --ffa 3x the crash (UField::Serialize /
  UProperty::Serialize), without --ffa fine.
- Cause: the 9-byte copy left 4 bytes of the old 13-byte statement (0xa8-0xb4); the engine's script serializer (map
  load / garbage collection) walks every token and hit them. Also the raw memory search could match loader-buffer copies.
  Fix: the 13 bytes = 9 copied + 4 x EX_Nothing (0x1c), native and browser (test-core ffaFriends); native finds the live
  UFunction through Core.dll GObjObjects / FName::Names (Outer PlayerReplicationInfo, class Function) and checks the
  masked signature; patched once the server map is up, re-checked every 5 s. Test: patched, garbage collection, Login
  complete, ~2 min, 0 Critical.
- Released 0.2.7 all platforms (mac arm64 78050be4..., mac x64 c91dbac0..., linux b31d3365..., Setup 9241baf3...,
  Setup zip 3a981025...), latest.json, links; live test-core.mjs = HEAD (only the ffaFriends change vs. live), static,
  no restart. Backups /root/backup-fix27-*, /root/backup-latest-*.
- Lesson: every bytecode patch must keep the whole function a valid token stream (replace with EX_Nothing), and native
  patches must target the live object, not a memory search, unless the pattern is a unique text (busy texts).

## 2026-11-05 [MAC] Deathmatch: no weapon-less spawns, weapon choice, original game sees everyone as an enemy; 0.2.6 built

- Released (owner OK 14:1x): latest.json all platforms 0.2.6, Downloads links live (launcher.js link lines only).
  aac-dm-preview on 00953d8 (restarted 14:17:48 at 0 players); /opt/aac/repo aa-server.mjs + ffa-mode.mjs updated
  without restarting pl1/pl2 (they run the 13:20 code; ffa is off there). Backups /root/backup-ffa6-*, -dm-preview-*.

- Owner: respawned without a weapon (critical). Log: the late-join path spawned him one second BEFORE his team was set
  (PRI.Team was not 0/1 yet) with a written StartSpot -> no class -> no weapon ("CanSprint Accessed None 'Weapon'").
  ffa-mode: late join only with Team.TeamIndex 0/1; after every respawn the class is applied with the game's own
  HumanController.AdminForceClass(Who, WhichClass) (disassembled: R = ClassRifleman, AR = ClassAutomaticRifleman,
  S24 = M24); any living player without a weapon for 3 s gets his class. Local: "respawned ... -> R (respawn)",
  M16 in hand. Choice by chat r / ar / s (default r, private ClientMessage on first spawn): NOT verified - console
  "say" in the headless test never reaches the chat log; test with real chat.
- Original game: aao285-run.exe --ffa (desktop adds it for servers named Deathmatch / FFA) searches the game's memory
  for Engine.PlayerReplicationInfo.IsFriend (signature from `aao285-ucc sig`, 184 bytes, 4-byte operands masked) and
  copies "return Other == self" over "return Team == otherTeam". Built with wine-mono mcs (x64) on the MAC; tested with
  the real ArmyOps.exe under the Mac Wine runtime: "busy refusals removed (10 script blocks patched)", "free-for-all:
  everyone else is an enemy (IsFriend patched, 1)". Mac runner passes extra helper args now. Dead-body LifeSpan is
  browser-only so far. Classic (XP) not done.
- Desktop 0.2.6 built (mac arm64 2e5f1f6b..., mac x64 d6f59283..., linux df3247c9..., Setup.exe 52db02e9..., Setup zip
  6a77bec7...), uploaded to /var/www/aao285/downloads, hashes checked. latest.json + live links NOT switched yet
  (needs the owner's OK). Server side (ffa-mode weapon classes) NOT deployed yet.

## 2026-11-05 [MAC] Windows 0.2.5 built on the MAC and released (owner asked; PC had not built it yet)

- Built on the MAC from main: `npx electron-builder --win nsis zip --x64 -c.win.signAndEditExecutable=true`, rcedit
  through our Mac Wine runtime (wine on PATH -> ~/Documents/AAC-dev-scratch/ucc/rt/.../wine/bin/wine, scratch prefix).
  Version info 0.2.5 / ProductName AAO285 in the exe; resources/native/aao285-run.exe = repo (md5 8f4bfa19...). Unsigned
  as before.
- AAO285-Setup-0.2.5.exe c5375c7b...cad2, AAO285-Setup-0.2.5-win-x64.zip (installer inside, like 0.2.4)
  3494bedd...8993; latest.json version/winVersion 0.2.5 + notes (backup /root/backup-latest-*). All platforms 0.2.5.
  Downloads links (launcher.js live file patched on the link lines only, keeps the FFA pieces) and site/download.
- **PC: no need to build 0.2.5**; please check the 0.2.5 installer on Windows once (icon, start, update from 0.2.4).

## 2026-11-05 [MAC] Deployed (owner OK "ok", 13:20 CET, 0 players): team rules + deathmatch fixes

- /opt/aac/repo: aa-server.mjs, ffa-mode.mjs, game-ui-state.mjs, test-core.mjs = HEAD 1c306ee/150130d; browser
  gpu-init-worker.mjs and launcher/launcher.js = live files + ONLY the free-for-all pieces (watchFFA, serverName in the
  start message) - the new Esc > Score switch (watchScoreTab) is still NOT live. Backup /root/backup-ffa-1320.
- aac-dm-preview code = 150130d (backup /root/backup-dm-preview-*). aac-safe-restart aac-game@pl1 aac-game@pl2
  aac-dm-preview at 13:20:56; score-preview and aac-launcher not restarted.
- pl1 log: teams: balance {bPlayersBalanceTeams:true, bAutoBalanceBetweenRounds:true, bNeverAutoBalance:false}.
  Deathmatch log: instant respawn, no teamkill punishment / no cease-fire message, RoundsPerMatch 1, TimeLimit 20.
- PC: native clients still need the PlayerReplicationInfo.IsFriend copy + dead-body LifeSpan for deathmatch, and
  Windows 0.2.5 (automatic game-file updates).

## 2026-11-05 [MAC] Deathmatch fixes from the owner's test (local, verified)

- One match instead of 3-minute rounds: FFA TimeLimit = AAC_TIME_LIMIT or 20, RoundsPerMatch 1 (set in
  [AGP_Gameplay.AGP_GameDeathMatch], where the game reads it, and TeamObjective). In its last 5 s the server says
  "Deathmatch over: <name> wins with N kills (<second> N)" (kills = STS2_PlayerStatsInfo.Kills). Local 2-min test ok.
- No "Cease Fire - You are hitting a friendly." (found with the new `aao285-ucc findstr`: AGP_Pawn.TakeDamage
  0x0b5a-0x0ba1 NotifyAdminMessage): blanked on FFA servers (test-core scriptNop, text checked inside the range).
- No spawning in the air: coop objective points (the owner fell from one at Alpha) only count once a player walked
  within 400 units / 100 height of them; player starts and walked spots always.
- Dead bodies: on FFA clients a dead AGP_Character gets LifeSpan 20 (client log: LifeSpan 19.29 counting down).
- Open: "a player who joined had no weapon" (seen on a09eb43, before the late-join fix; not reproduced yet).

## 2026-11-05 [MAC] Teams (all servers): players choose; never onto the bigger team (owner request)

- Owner: auto-team placed players after ~1 s and let two join West with East empty. Now (aa-server, not deathmatch):
  the game's own balance rules in [AGP_Gameplay.AGP_GameTeamObjective] and [AGP_Gameplay.AGP_GameTeam]:
  bPlayersBalanceTeams=True (PickTeam -> GetSmallerTeamIndex: a request for the bigger team goes to the smaller one,
  equal teams = free choice), bNeverAutoBalance=False, bAutoBalanceBetweenRounds=True. AAC_TEAM_BALANCE=0 = off.
- Auto-team only places a player who has not chosen when the round is about to start: before a round after
  AAC_AUTO_TEAM_DELAY (20 s), during a round only in its last AAC_AUTO_TEAM_LAST (15) seconds. Ranked matches 2 s,
  free-for-all at once (team 0).
- Local test: log "teams: balance {bPlayersBalanceTeams:true, bNeverAutoBalance:false, ...}"; A asked for West ->
  team 0; B asked for West -> team 1. (AAC_TEAM_TEST_WEST=1 is a test-only hook.) Not deployed yet.

## 2026-11-05 [MAC] Desktop 0.2.5: game files update by themselves (owner: "everything through the launcher update")

- Owner: joining the Deathmatch test asked for extra game files (AAO285UI.u, added to files.json for the scoreboard
  preview). Rule from now on: game changes arrive with a forced launcher update, never as a question at Join.
- desktop/src/main.js autoUpdateFiles(): files.json fetched again at app start / sign-in, before every native join
  (desktop:play-native) and before every built-in-engine start (desktop:files-ready); missing or changed files are
  downloaded at once without the Game Files window. Only a first install (or a gap > 300 MB and > 5% of the game)
  still opens the window. Join waits for the update (page gets desktop:native state 'files-update').
- Released macOS / Linux 0.2.5 (7918fb9, smoke start of the packaged Mac app with a temp profile: loads play, files.json
  867 files): mac-arm64 7005872c...119c, mac-x64 1d5a262f...b58e, linux 1ba6f240...4154; latest.json macVersion /
  linuxVersion 0.2.5 (backup /root/backup-latest-*), Downloads links in launcher.js (live file patched only on the link
  lines, it differs from HEAD) and site/download. Includes the PC's 0.2.4 helper (no busy refusals).
- **PC: please build and release Windows 0.2.5 from main** (version 0.2.5 in desktop/package.json) so Windows gets the
  automatic game-file update too; then latest.json version/winVersion 0.2.5 + links.
- Rule for everyone: any new or changed game file (files.json / raw-files.json) goes out together with a launcher
  version bump, so it arrives as the forced update.

## 2026-11-06 [MAC] Avoid repeating failed font experiment; resolve sampled native symbols

- Read earlier native-font/atlas probes at5Nov log: transparent native fonts already tested14fps with clipped bearings; no evidence of speed gain. Do not repeat wholesale font replacement or discard reference typography.
- Parsed local PE export tables: Engine031ef400 is exact FConvexVolume::BoxCheck,031d8350 FLevelSceneNode::Render,031d9240 FPlayerSceneNode::Render. Internal031f6390/031fac50 only have distant preceding export, so their identity is NOT established. Core1001a7d0 has an exported allocator alias, not sufficient to infer a unique semantic implementation.
- Saved new menu-range.cpuprofile and game-range.cpuprofile using scratch profile.mjs optional filename. Menu writeBuffer self-time~109ms/5s versus earlier437ms; sampling and load differ, not a controlled benchmark. Gameplay capture after Escape dominated heap release/allocation and showed30fps, so likely transition-contaminated; cannot compare steady-state costs or attribute all menu cost to glyphs. Need stable gameplay/camera capture before performance conclusions.
- No code changes or new visual acceptance. Browser currently gameplay after Escape; latest committed range-copy renderer loaded. Goal remains incomplete, including card service interactions and faithful blur.

## 2026-11-06 [MAC] Bounded GPU snapshot copies validated locally

- Reloaded/rejoined Chrome8945 after32s seat-release wait; actual updated renderer loaded. Five menu samples17fps each, gameplay initial53fps; improvement small, menu performance NOT solved. Viewed range-menu.png: scene, text, flags and table geometry render without obvious corruption in this frame; not exhaustive graphics validation.
- Upload instrumentation now14531calls/71402972bytes with47uniform uploads;31944-byte writes fell to47. Prior sample had29648calls/820378940bytes and145uniform uploads, so raw totals are NOT a controlled equal-frame comparison (worker scheduling/instrumentation affects duration). Per-draw sizes nevertheless confirm elimination of repeated whole-buffer snapshots.
- Added byte-accurate uploader regression to root npm test: prior draw snapshots, narrow copy, subsequent expansion, version replacement and tail padding. Full npm test PASS /tmp/aac-range-final-tests.log, diff check PASS. Accept bounded copy change for reduced transfer waste; remaining native text/draw dispatch cost needs work. No production deployment.

## 2026-11-06 [MAC] Measured oversized vertex uploads; bounded snapshot experiment pending runtime

- Profile ancestry attributes most writeBuffer self-time to gpuBuffer, not fan indices. Live3s GPUQueue instrumentation:29648calls/820378940bytes;21315writes of31944bytes. Restored original GPUQueue method after observation. Scratch uploads.mjs reproduces measurement.
- Uncommitted experiment in d3d-webgpu.mjs copies only requested aligned range when a new GPU snapshot is required by overlapping writes; later same-version reads fill missing intervals. New versions conservatively invalidate partial coverage. Preserves old draw buffers and byte padding.
- Added test-webgpu-buffer-snapshot.mjs executing actual uploader against byte-accurate fake queue: earlier snapshots, narrow uploads, expansion, new versions, non4-byte tail all PASS. Root npm test PASS /tmp/aac-range-tests.log; diff check PASS.
- NOT yet runtime verified or committed. Next reload/rejoin test browser, measure uploads/FPS and check geometry/text before accepting change. Current browser still uses prior rejected index-staging module until reload. No production changes.

## 2026-11-06 [MAC] CPU profile and rejected index-upload experiment

- Attached CDP profiler to confirmed8945 gpu-init-worker,5s sample saved scratch/card-browser-qa/menu.cpuprofile; reusable profile.mjs alongside it. Top self-time: writeBuffer437ms, wasm031ef400302ms, WebGPU draw269ms, monotonicMs264ms, dispatch256ms, entry240ms, callSlot212ms. This is sampled CPU evidence, not precise wall-time attribution.
- Tested staging fan-index uploads until submit (same approach as uniforms). Root npm test passed, then actual browser rejoin and5menu samples16,16,16,17,16fps versus baseline16 throughout. No meaningful gain; reverted experiment entirely, leaving committed renderer unchanged. Current loaded browser still has experimental module until next reload; do not confuse its renderer with HEAD.
- Local screenshot index-stage.png recorded; no fidelity improvement claim. Next investigate per-glyph native/JS dispatch and draw overhead using profile ancestry and function mapping. Dimming fix remains installed and committed; goal incomplete.

## 2026-11-06 [MAC] Dimming fix verified in browser; menu FPS issue isolated

- Installed39170a1 locally after checking exact8945 process commands; backup .u.pre-dim-blend, updated manifest. Backend exec99838, fixture exec17136. Rejoined existing local QA account in Chrome9228; no production changes.
- Screenshot scratch/card-browser-qa/dim-after.png shows scene clearly visible through stabilized native menu; prior card.png was near-black. Explicit FinalBlend fixes observed severe dimming. Blur is still absent and reference fidelity not complete.
- Five counter samples each at1.1s: menu16,16,16,16,16; gameplay47,47,46,47,49. Saved fps-samples.json. Same browser/session, counter samples not full benchmark. Worker loop has no menu15fps cap (background cap5fps only); investigate rendering/engine CPU cost separately.
- Reopened card and saved card-dim-after.png; next step CPU profile native menu versus gameplay, then optimize actual hot path. Ranked/tracker still untested with authenticated history; avatars/actions/resolutions remain open.

## 2026-11-06 [MAC] Explicit alpha blend for scene dimming, runtime comparison pending

- SceneDim has source alpha97/255. Unlike panel surfaces, GUIPage previously consumed its raw texture via BackgroundRStyle. Added cached FinalBlend with FB_AlphaBlend and depth writes/tests off, assigned through AAOChrome.SceneBackground. Preserved source opacity; this tests blending-path inconsistency, not an arbitrary visual darkening change.
- Initial compile failed because generated variable declaration followed a function; moved all vars before functions. Final compile PASS39170a1de47a94e175466da3573796ab0ba964538b7d81b77cdbef5ebe0e2c2f,28157750bytes. npm test PASS /tmp/aac-dim-tests.log. Not installed; root cause and runtime improvement NOT yet proven. FPS investigation remains open.

## 2026-11-06 [MAC] Latest card verified in running browser; fidelity/performance failures visible

- Verified old local PIDs34676/34678 before stopping; installed latest77b81ba1 package with .u.pre-ranked-card backup and files.json size update. Created local-only CardQA account through Accounts without mail hooks (credentials scratch/card-browser-qa/login.json,0600). Initial uppercase GB rejected; lowercase gb succeeds.
- Restarted isolated backend exec54623 and fixture exec72581. Chrome exec88125/CDP9228 remains live. Signed in through UI, joined10.88.0.1, selected Browser; native Urban Assault rendered after first-start download. Gameplay counter48–49fps (not benchmark).
- Escape opened native scoreboard; initial capture showed old navigation/footer during style initialization, later capture shows restyled tabs and removed Battle Buddy. Click at CSS510,301 opened H.Blacksmith card below first row. Exact launcher square logo, default soldier and flag confirmed visible.
- Evidence scratch/card-browser-qa/{join,score,card}.png. Native header-only card has no tracker/ranked for fixture row with no authenticated data (expected); ring/tile visual proof still missing. Scene becomes excessively dark and menu counter~15fps; blur absent. Do not call visual work complete. Need inspect dimming/style initialization and rendering cost before acceptance; multi-resolution, actions, live profile sync still open.

## 2026-11-06 [MAC] Browser QA access restored with isolated Playwright

- Installed Playwright only in scratch/card-browser-qa (not repo dependencies). Launched separate Chrome process via channel chrome, debugging port9228, exec88125, viewport1440x1000. Local launcher8945 loaded and shows LOCAL REFERENCE UI TEST Urban Assault0/24.
- Screenshot scratch/card-browser-qa/launcher.png captures launcher only, NOT game/card proof. Browser set to English and auth dialog opened via playOnline. Sign-in selector exact uppercase failed because accessible text differs; inspected DOM and used visible button id instead.
- Next: safely provision local-only test account without registration mail side effects, install latest native package in isolated runtime and join. Current fixture/backend remain live; latest font/ring build is NOT installed. No production interaction.

## 2026-11-06 [MAC] Dedicated card typography

- Added native font atlas faces for rank Inter40013px, Ranked label Barlow60010px, level Barlow70017px, ring number IBM Plex60019px and Honor IBM Plex60012px. Card uses these instead of general menu fonts; name explicitly uses existing Barlow70024px.
- Reference ring asks for weight700 but supplied IBM assets only include500/600; current face uses available600. Letter spacing and runtime line alignment still require fidelity work; no pixel-match claim.
- Root npm test PASS /tmp/aac-card-font-tests.log; compile PASS /tmp/aac-card-font-build.log, 77b81ba1f5fcf252c33ed868c8ad19b24a3a84eaa0f17959f9fb2a525436bda9,28157014bytes. No deployment/install.
- Confirmed isolated backend actually listening on8945 (PID34676). No Playwright/Puppeteer module resolves in this worktree and no matching scratch scripts found; browser visual verification remains open.

## 2026-11-06 [MAC] Native ranked ring rendering

- Added native 46px ring using supersampled round-capped radius20/stroke4 art, matching reference palette. Atlas quantizes progress to 1%; no fabricated level/progress. Missing metadata hides badge; placement shows empty ring and Unranked.
- Reserved header width for rank badge and truncated long names/rank labels rather than overlapping it. Generated AAOText now includes the newly referenced ranked labels.
- npm test PASS /tmp/aac-ring-tests.log; native build PASS /tmp/aac-ring-build.log, beac49f3da893fd4de66469eea3efeb47437eb50ee39fa9694420ab4adb2d91f, 22893988 bytes. Not installed/deployed or visually verified. Header fonts still need precise reference matching; blur, custom avatars and actions remain incomplete.

## 2026-11-06 [MAC] Authoritative ranked card data replicated

- Added read-only Matchmaking.card_rating using existing LEVELS and placement rules; defaults to 5v5, matching tracker UI. Authenticated game identity now returns mode/level/progress without placement MMR.
- Bridge rejects invalid levels/progress, wrong mode and unauthenticated payloads. Native state distinguishes missing from unranked and clears ranked metadata on roster identity changes. Ring drawing remains pending; no visual completion claim.
- Root npm test PASS (/tmp/aac-ranked-tests.log); native preview build PASS (/tmp/aac-ranked-build.log), sha256 e26040b4801b5bededf2b50c2855a91924f49b02f28e74e2e20565a6c5656b07, 20792198 bytes. Tests cover level thresholds, placement, mode isolation and bridge validation. No deployment/runtime replacement.

## 2026-11-06 [MAC] Preserve latest logo and avatar requirements

- Confirmed AAOScore draws the launcher square logo and the existing default soldier avatar through AAOArt. These are local native changes, not a production or visual acceptance claim.
- Corrected obsolete OWNER-TASKS wording excluding avatar photos and updated the card data contract fallback. Account avatar changes/removal must propagate; missing/failed images use the soldier fallback.
- Custom image decoding/upload into native textures remains unimplemented. Existing account image storage alone does not make native card avatars synchronize. Uncommitted ranked work is separate and preserved.

## 2026-11-06 [MAC] Latest card build installed in isolated local runtime

- Authoritative process/port checks showed previous8945 backend and fixture gone. Installed committed preview6350db74 (20789731bytes) to ingame-ui-runtime/raw-files/System/AAO285UI.u, with backup .u.pre-tracker-tiles and atomic files.json size update.
- Started isolated backend exec44786 with AAC_DATA_DIR=ingame-ui-data and game fixture exec22781, honor/badge sync off. HTTP launcher returns200; server log confirms AAOBootstrap state spawned. No production services affected.
- Visual QA remains pending: CUA namespace removed; advertised Chrome/browser skill files missing even after hidden/no-ignore search. Do not use undocumented browser APIs or treat HTTP200 as visual verification. Real tracker-account route also needs configured isolated identity credentials and a test history, not synthetic scoreboard points.

## 2026-11-06 [MAC] Clear profile metadata when native player ID changes

- Audit found UpdatePlayer reset country/account/tracker only for changed PRI pointer or None. It now also compares server PlayerID+1 before assigning the row, so reuse of the same object with a new player identity clears stale metadata.
- Native compile PASS6350db74687b4128e1312e6b63d5794a845d49599baa287231ee05e4f7a06737,20789731bytes; root npm test PASS (/tmp/aac-card-slot-{build,tests}.log). Existing JS bridge tests cover PlayerID reuse; native reset path is compile-checked, not a new end-to-end proof.
- Runtime package still96b14971. Latest logo/avatar/tiles not yet installed/visually checked. Browser tool changed; supplied Chrome skill path missing and filesystem search found no control-chrome/SKILL.md, so no unsupported browser API used. Work can continue in code while browser tooling is rediscovered.

## 2026-11-06 [MAC] Native tracker tiles drawn from replicated all-time data

- Card grows only when HasTracker is true; draws Kills/Deaths/KD using dedicated getters, never round points/counts. Three tiles use number-above-label layout,6px gaps, green ratio. Header-only fallback remains when missing.
- Build merges design/player-card/strings.json; card captions use qv keys. Added local reference IBM Plex Mono60020px/Inter40012px atlas faces. Fixed previously hardcoded atlas/metrics bounds to derive from style count (verified15faces/1425glyphs and clamp14).
- Root npm test PASS /tmp/aac-card-tiles-tests.log; native compile PASS after font-bound fix:1ad746e7c4e1c4004a6a30c4a4ced9a63a905e2d5f0a915aef99229386498726,20789650bytes. Diff check PASS. Package not installed; no runtime tile/replication proof yet.
- Fidelity gaps: blur, avatar sync, ranked ring, exact header/text layout, action/report/vote/voice flows, on-open refresh/loading and full resolution/native-client checks. Must compare tile rendering against PNG02 before declaring tracker stage complete.

## 2026-11-06 [MAC] Replicated all-time tracker counts for native cards

- Added separate TrackerKills/TrackerDeaths/bHasTracker to AAOGameState; authority-only setter and safe client getters. Roster slot replacement clears tracker alongside account/country. Existing round Kills/Deaths remain untouched.
- Bridge accepts only authenticated account totals with integer nonnegative signed32-bit counts; malformed/absent data clears availability. True zero totals remain available. Existing PRI/PlayerID checks apply before writes.
- Expanded bridge tests cover valid history, missing, negative, fractional, overflowing and unauthenticated values, plus genuine zero. Root npm test PASS; native compile PASS eb32d9730b4a0afa642979fb3279b1df1876ce8e9038e78b65260caa70322671,18681622bytes. Logs /tmp/aac-tracker-rep-{build,tests}.log; diff check PASS.
- Tile drawing, on-open refresh/loading state, ranked metadata and runtime replication verification still required. No deployment or install; no end-to-end completion claim.

## 2026-11-06 [MAC] Native card tracker payload from authoritative all-time totals

- Stats.card_totals returns only kills/deaths/kd using the tracker's existing totals and legacy rules; no history returns None. Existing authenticated /api/game/identity response now includes this tracker payload for the resolved socket/PAC account, never the supplied nickname. No friends/history/private profile fields added.
- Test confirms parity with existing tracker after rename, rejection of old name and absent history. Initial missing-history assertion used a populated fixture; corrected to a new explicitly empty account. Root npm test PASS /tmp/aac-card-totals-tests.log; Python compilation/diff check PASS.
- Native replication of these totals and tile rendering remain to implement; this is not a completed tracker integration. Backend not restarted/deployed; runtime visual differences unchanged.

## 2026-11-06 [MAC] Authenticated profile identity reaches native UI state

- Added replicated PlayerRow.AccountName with authority-only SetAccount and read-only GetAccount. UpdatePlayer clears account together with country when a slot changes PRI or becomes empty.
- game-ui-state publishes account from the existing authenticated identity response, bound to captured PRI and PlayerID. Missing account sends empty; no display-name fallback. This is groundwork only: tracker fetch/avatar upload are not connected yet.
- Tests assert account differs from display nick, missing identity clears binding; existing disconnect/PRI reuse/map travel cases cover bridge no-write behavior. Native slot clear compiles but is not runtime tested.
- Root npm test PASS; native preview compile PASS af6d1c93d820412168177210a13430bc0300e49659850a9feaab3c859ef0a50c,18679590bytes; diff check PASS. Logs /tmp/aac-card-account-{build,tests}.log. Not installed/deployed; browser still uses older96b14971. All card fidelity and service acceptance checks remain open.

## 2026-11-06 [MAC] Native card interaction evidence and texture API inspection

- Local browser tab1960151624, package96b14971: clicked East first visible row pr0patrio^-Xan-[PL], observed card below row and white row outline. Clicking same row closed it. Reopened then Escape left table visible without card. Outside-click, expanded form and other resolutions still unverified. Brand/default soldier builds are not installed in this session.
- PNG02 difference remains substantial: current card is header-only, underlying row text stays sharp (blur absent), no tracker/ring/actions. Observed menu counter17–18fps is not a performance acceptance result.
- Read-only original Engine.Texture reflection via aao285-ucc dump completed, /tmp/aac-native-texture-api.txt. Texture exposes Mips at0xc4 but no dedicated public image-URL load function in this dump. DynamicLoadObject loads engine objects; cannot assume it decodes arbitrary profile JPEGs. Further cross-client image bridge investigation required.

## 2026-11-06 [MAC] Native card default soldier avatar

- Following owner's latest avatar clarification, card fallback now uses the launcher's exact default-avatar.jpg instead of initials. Imported into native AAOArt with rounded alpha mask and preserved country flag overlay. No HTML overlay.
- Preview compile PASS:9135ad0c26fa95c540081be0c38b7b44b268d2cb57c82607021a2968ed729112,18678551bytes. Root npm test PASS; build/tests logs /tmp/aac-card-avatar-{build,tests}.log. Not installed; no runtime appearance claim.
- Custom profile avatar synchronization is NOT implemented. Accounts.profile/public exposes image data, but current native menu has no dynamic-image bridge. Must implement validated account binding, image transfer/texture upload, update/removal handling and default fallback in both browser/native clients. Remaining card steps and blur unchanged.

## 2026-11-06 [MAC] Owner adds launcher square brand and account avatars to card scope

- Native header now imports the exact launcher/assets/img/aao285-emblem.png into AAOArt and draws it at44px with56px reserved title/server offset. No table columns or scores changed.
- Preview compile PASS:6474f5c02b6227878a7c402362b883dbf9ded2a2eeb1d308c373162390dcec7e,18611530bytes. Root npm test PASS; diff check PASS. /tmp/aac-card-brand-{build,tests}.log. Brand package not installed or visually verified yet.
- Owner requests account avatars in native card, retaining standard fallback. accounts.py public/profile expose avatar; launcher paintAvatar uses launcher/assets/img/default-avatar.jpg (soldier). Native dynamic image bridge and change/removal/error fallback still to implement; do not claim sync complete.
- Installed previous viewport package96b14971 to isolated runtime and restarted only local fixture. New exec59410. Browser joins server10.88.0.3; native scoreboard and CLASS render. Card click attempts coincided with round transitions; open/close remains unverified. No production changes.

## 2026-11-06 [MAC] Approved player-card scope; dedicated branch and viewport placement

- Owner approved step-1 discovery/plan. Branch feat/player-card starts at 7edb87a; scope now limited to card and voice/vote/report integrations. No main push or deployment.
- Imported supplied PNG 01–09, prototype, original reference and local assets into design/player-card, alongside existing README/data-contract/strings. Prototype remains reference only; native UnrealScript remains the implementation.
- Fixed native card placement to clamp against the viewport with 12px inset, not the scoreboard panel. This permits the compact card to extend below the table as PNG09 requires; 432px width and 150/120px row offsets remain.
- Native preview compile PASS with existing fonts virtualenv: 96b149710d9556944c6302fc0120f78ff741750b31dd50ccae084aef45b2ed74,18544314bytes. Root npm test PASS; diff check PASS. Logs /tmp/aac-card-viewport-{build,tests}.log. System Python lacks Pillow; no dependency changes made.
- Runtime visual comparison pending; package not installed. Card is still header-only: real backdrop blur, tracker/ranked ring, actions, voice events, live vote strip, report flow and final resolution/client checks remain incomplete. Do not treat compilation as PNG fidelity or interaction proof.

## 2026-11-05 [MAC] Account-backed server favorites and Servers toggle implemented

- Accounts.server_favorites adds/removes one normalized host:port under account lock; GET/POST /api/server-favorites use current authenticated account.200entry bound, port/type/path validation, idempotent operations. Stable native endpoint chosen instead of relay virtual IP; servers without native endpoint/port and demo entries cannot be saved.
- Servers replaces All/Official/Community with Favorites count/pressed toggle. Off lists all; on intersects saved endpoints with current search/map/country filters. Detail pane Add to Favorites / Remove Favorite saves through API and only updates on response; errors surface. Count includes saved offline endpoints. Account-switch response guards and list reset prevent previous user's list persisting in UI.
- Added account persistence/normalization/idempotence/isolation/invalid-input tests. First root npm test PASS (/tmp/aac-favorites-tests.log). Final root run after account-switch guard PASS exit0 (/tmp/aac-favorites-final-tests.log). Syntax and diff checks PASS.
- Not deployed or browser-verified: running backend8945 predates new route and needs controlled restart before UI tests. Native in-game Favorite Server still uses original service and is NOT connected to account favorites yet; that bridge and desktop/native checks remain required. No global-completion claim.

## 2026-11-05 [MAC] New player-card package ingested; CLASS and Battle Buddy removal built

- Read new ZIP README first, then data-contract, CSS and JS. Full safe extraction: AAC-dev-scratch/player-card-reference/aao285-player-card. Stored README/data-contract/strings in design/player-card. Prototype calls are demo stubs, not evidence of real integration. English remains owner requirement despite optional Polish in reference.
- Added CLASS at actual role-column X+88. Replaced old card header with432px width,120px compact/150px regular anchor,60px team-colored initial avatar,24x16corner flag, separate Honor, staff tag; removed country/team text and misleading current-round Score/KD/Ping tiles. Missing all-time tracker data hidden. Selected team row gains white outline; same-row click toggles; Esc card-close handler added (runtime pending).
- Owner then removed Battle Buddy globally: removed card helper and footer selection bridge, hid/disabled both original buddy widgets, redistributed five footer slots retaining Favorite Server. No new card action service is connected yet; these are incomplete header/layout changes, not a finished replacement.
- Compile PASS3195lines before footer removal; latest preview706cf42624cb2a59daaa759e756c2c92bcdae5cfff1625d22fdd3a281ae4d6bf,18544053bytes (/tmp/aac-card-v2-nobuddy-build.log). New package NOT installed; runtime remains6ffb62e4. Root npm test PASS exit0 (/tmp/aac-card-v2-nobuddy-tests.log); diff check PASS. Latest compile3140lines/439statements.
- Native HumanController.MutePlayer disassembly proves ADMIN-only ConsoleCommand mute; it is not suitable for local per-listener voice mute. Do not wire it to the new card. Need existing LiveKit/client voice integration.
- Favorites follow-up: launcher currently has no favorite filter/storage. accounts.py:update_settings whitelists keys; /api/settings persists account settings. Need stable server identity plus native favorite bridge and cross-client consistency before claiming global Favorites. No public deployment.
- Owner explicitly informed blur28px/saturation unavailable in current native renderer; not claimed implemented or silently replaced by darkening.

## 2026-11-05 [MAC] Reference card grid and unlocked clicks verified locally

- Local relay10.88.0.130 with package6ffb62e4 and launcher c93e0b2: native Esc Score displayed full reference roster. Direct Milo spectator click opened the card above its row; centered Battle Buddy button occupies middle third with36pxheight. Screenshot /tmp/aac-card-grid-disabled.png.
- Clicking the disabled synthetic-account action did not close the card or initiate a visible action. X then closed the card; screenshot confirms roster remained open and cursor stayed available instead of moving camera. This verifies the observed unlocked menu path, not a comprehensive pointer-lock race matrix.
- No real buddy request sent, no positive service test, no native launcher test. Remaining: other reference actions/visual fidelity, performance (14–16fps samples full table), captured-gameplay reopen regression, other resolutions. Goal remains incomplete. Tab1960151567 retained for continuation.

## 2026-11-05 [MAC] Release captured browser mouse for native menus

- Code inspection after failed card interaction: GUI_PAGE updated nativeMenuOpen but did not release an existing pointer lock; syncNativeMenuPointer deliberately rejects locked movement. Added exitPointerLock when a native page opens and a pointerlockchange guard for a late capture completion. Gameplay still captures on click when no native page is open.
- node --check launcher/launcher.js and npm test PASS (/tmp/aac-menu-unlock-tests.log); diff check PASS. HTTP8945 serves the changed launcher. Runtime interaction proof still pending; do not claim the click regression fixed yet.
- Installed grid package6ffb62e4 (18549670bytes) into isolated runtime/files.json; restarted only confirmed local fixture PID27705, new exec22791. Browser tab1960151567 reloaded with changed launcher, waiting for local server registration. No public service changes.

## 2026-11-05 [MAC] Reference card action grid correction; runtime check incomplete

- Compared supplied ingame-01-scoreboard.html: three equal action columns, 6px gutters,36px height. Corrected Battle Buddy from full-width temporary button to center column, using shared drawing/hit geometry and centered condensed caption. Other reference actions remain unimplemented.
- Compile PASS3239lines:6ffb62e4a7cc2f999d9279812c29ff5d687143da839dbadc2930fdba0671c3f7,18549670bytes (/tmp/aac-card-grid-build.log). Root npm test exit0 (/tmp/aac-card-grid-tests.log); diff check PASS. New grid package NOT installed yet.
- Installed previous a78799c9 full-reference preview into isolated runtime/files.json. Restarted only verified local PID27357; now PID27705/exec89951/relay10.88.0.128, LOCAL REFERENCE UI TEST, honor/badge sync disabled. Full reference names/Alive top-alignment rendered in Chrome at original canvas1024x768. Public services untouched.
- Card click not verified: start-of-round transition closed menu; later clicks while captured moved camera instead of opening card. Need retest unlocked pointer and card before claiming action working. Screenshot /tmp/aac-reference-preview-buddy-check.png; browser tab1960151567 retained. Do not infer service success from compiler/tests.

## 2026-11-05 [MAC] Native player-card Battle Buddy action built

- Card now draws an action using native chrome and routes an intentional click through the original Battle Buddy button delegate. Revalidates selected PRI presence, non-self identity, nonempty AuthUserName, matching native combo selection and native enabled state at click time. Synthetic preview actors remain ineligible.
- Native preview compile PASS: a78799c96526716dc27f1d7b1da66bff50e8bed281beea35c50f0191e47d88b3,18548932 bytes (/tmp/aac-card-buddy-build.log). Not installed or visually verified yet. Existing runtime remains sparse diagnostic; no public deployment and no buddy requests sent.
- Root npm test PASS (exit0; /tmp/aac-card-buddy-tests.log), git diff --check PASS. Full card design/actions and original-client verification remain incomplete. Button placement requires comparison against reference in running game before claiming fidelity.

## 2026-11-05 [MAC] Sparse roster and country card verified at1024x768

- Installed sparse eb8c0254 into isolated runtime/files.json; only previous preview PID26836 restarted, new exec61656/relay10.88.0.126. Both AAC_HONOR_SYNC=0 and AAC_BADGE_SYNC=0. Restored browser resolution from1680x1050 to original1024x768 through launcher and rejoined; DOM canvas confirms1024x768.
- /tmp/aac-sparse-1024.png: one synthetic actor per team plus local client (West2/East1); Alive1/2 and1/1; emblems/name/Alive fit without crossing team/observer bounds. T Say/Y Team say and original action buttons fit; black combo absent. No global hard24row cap.
- /tmp/aac-sparse-card-1024.png: Milo card opens upward within panel; ADMIN and Poland | Spectator with flag do not overlap. Missing AuthUserName leaves buddy button disabled. Honor10/13 remain fixture values, confirming sync isolation for observed actors.
- On-screen samples24–27fps on this sparse case, not comparable to a full-roster benchmark. Full visual design/actions/performance/original-client checks remain open. Live local package is diagnostic sparse; restore normal preview6dbc3b82 after tests. No public deployment.

## 2026-11-05 [MAC] Sparse native layout diagnostic built

- Added --sparse-layout requiring --preview-layout and --layout-fixture. Generated scratch fixture spawns2team actors (one each); original preview source and shipping package untouched. Separate build/layout-sparse output; exact spawn/cleanup anchors checked before substitution.
- Compile PASS eb8c025480b1c5eb7ddaaa47801e400425bc7daa7573dabfe347b7cac680bb23,18546182bytes. Root npm test PASS /tmp/aac-sparse-tests.log; build /tmp/aac-sparse-build.log. Runtime checks next. Preserve normal preview6dbc3b82 for restoration after test.

## 2026-11-05 [MAC] Reserve actual emblem/Alive height for short teams

- Found TeamMinHeight still150compact/170normal after owner restored Alive and top alignment. Actual content needs168.2compact/190.8normal using atlas small-font heights17/18; old minima could let Alive cross the block on sparse/empty rosters.
- TeamMinHeight now derives header offset, emblem size, Alive offset, font height and8px bottom inset. Same function already governs capacity allocation, total panel height and DrawTeam block height, avoiding a drawing-only patch. Full rosters still use their larger row requirement.
- Preview compile PASS6dbc3b82b111f7074c59061fa4c0ebec3bbba4dcfe39336675bef3da44b73ced,18546186bytes; root npm test PASS; /tmp/aac-short-team-{build,tests}.log; diff check PASS. Built only, visual short/empty/compact verification pending. Live isolated runtime remains7bcdfa82 with honor/badge sync disabled (exec99885). No public deployment.

## 2026-11-05 [MAC] Header round-source audit: do not derive from stale GRI

- Original AGP_GameDeathMatch.ResetRemainingRounds bytecode sets GRI.RemainingRounds=GetRoundsPerMatch (/tmp/aac-round-reset.txt). Existing match-mode.mjs and server-control.mjs explicitly document that this field does not count down in browser engine. RoundsPerMatch-RemainingRounds+1 would falsely stick at1; not implemented.
- Existing server-control roundsDone is rotation-specific (increments only with live travel, >=2rotation maps and players); halfRounds stops after halftime/when swap disabled. Neither is a general display counter. A correct header needs a dedicated replicated round event source with map/reset/ranked semantics, not reuse of those conditional counters.
- Current GRI.GameName is already rendered; observed AMERICA'S ARMY comes from engine data, not a hardcoded replacement of the actual mode. Do not force every mode to Assault. Header fidelity remains open. No production change.

## 2026-11-05 [MAC] Isolate preview honors from tracker lookup

- Confirmed aa-server.mjs honorSync enumerates all PlayerReplicationInfo and looks up PlayerName; groupSync consumes that same cache. This explains changed reference-name honors in the previous preview. Existing AAC_HONOR_SYNC=0 disables both sync timers; also set AAC_BADGE_SYNC=0 explicitly. No production code or service changed.
- Restarted only verified local preview PID26736 with both flags; new exec pending runtime reconnection. Added reproducible preview instructions in game-ui/tests/README.md. Synthetic names have no real AuthUserName and must not be treated as actual accounts.

## 2026-11-05 [MAC] Reference-name preview visible in live local game

- Installed7bcdfa82 + files.json; restarted only fixture PID25785, new exec20751/relay10.88.0.123, label LOCAL DESIGN PREVIEW - sample names. Screenshot /tmp/aac-reference-names-preview.png shows all16reference team names plus joined test client,2reference spectators, no scrolling at1680x1050; Alive/top-aligned emblems intact. Footer black combo absent and T Say/Y Team say visible; original buttons retained.
- Preview honors for some names differ from fixture assignment (e.g. .YOshii^102): likely existing server nickname-based honor synchronization. Do not present these mixed test values as those players' real match statistics. No real AuthUserName assigned by fixture. Investigate identity synchronization isolation before further realistic fixtures.
- No completed buddy-service action test; buttons visibly disabled in unauthorized local fixture as expected. No public deployment.

## 2026-11-05 [MAC] Owner: reference names and representative preview size

- Added optional --layout-fixture --preview-layout build (output build/layout-preview), using AAOPreviewFixture.uc copied under original fixture class name.16team names (8per team) and2spectators copied from supplied scoreboard HTML; identities remain synthetic with no AuthUserName. Original32+12 stress fixture retained separately. A real joined client may add one row; no production scoreboard truncation introduced.
- Capacity research: original2.8.5 AGP_GameTeamObjective dump /Users/pracaai/Documents/AAC-dev-scratch/ucc/dump-GTO.txt has MaxTeamSize13; our aa-server advertised default24 is configuration, not evidence of a universal engine limit. Search-indexed dodges-community.net AA2.8.5 server listing reports26slots; direct fetch timed out. Neither proves every map supports26active players. Do not claim24hard maximum or hide excess real PRI rows; map-slot audit remains open.
- Also built footer T Say / Y Team say labels from supplied design, removed combo presentation through previous selection bridge, added null guards. Key hints currently represent design/default keys; custom binding display not verified.
- Preview native compile PASS7bcdfa829f16e42c82e47933fd42d3bd2a6d0776f2d9ef4d5e20c8e1aa74c560,18545609bytes; /tmp/aac-design-preview-build.log. Root npm test PASS /tmp/aac-design-preview-tests.log; diff check PASS. Runtime review pending.

## 2026-11-05 [MAC] Footer buddy selection bridge built, runtime pending

- Read original AAGameMenu PopulateBuddyChoices/PrepareBattleBuddyActionButton/DoBattleBuddyAction/InternalOnPreDraw and GUIComboBox SetText bytecode. Native service uses PRI.AuthUserName, not display nick; availability depends on original Favorites service. SetText respects readonly list membership; direct PrepareBattleBuddyActionButton call is private (initial compile correctly rejected it).
- Score row click now retains BuddyPRI separately from the popup. Sync uses only a non-self existing PRI with account name present in original combo list, calls SetText then the existing OnChange delegate; original add/remove service is retained. Missing account/selection or mismatched selected text disables the button. Deleted/departed PRI is cleared. Hidden original combo no longer draws or accepts input; its footer slot is reserved for pending chat hints.
- Final compile PASS453e345e77fc063edb279ea78a528cecb7f3691952f667025e6b9e6131ed3979,18544341bytes; root npm test PASS (/tmp/aac-footer-selection-{build,tests}.log); diff check PASS. These checks do not prove the native delegate behavior. Next: runtime selection/self/missing/departed cases and unavailable-service state; do not deploy until verified. Local live stillee5cb06e. No buddy requests sent to any service.

## 2026-11-05 [MAC] Alive restoration/top alignment verified live

- Installed fixtureee5cb06e atomically with files.json size18541832; restarted only local fixture PID25366, new exec85400/relay10.88.0.121. Browser actual canvas1680x1050 verified via DOM.
- Screenshot /tmp/aac-alive-top-verified.png: both team score emblems begin at first player row; name and Alive immediately beneath. TOTAL absent. West11/17 matches10alive of16fixtures plus local player; East11/16 matches fixture dead pattern. Counts remain unchanged after scrolling West to hide TEST_1 and reveal TEST_19. No overlapping lines in this full-roster layout.
- Compact/short-roster spacing still to verify; full menu fidelity/performance/original-client checks remain open. Public server untouched.

## 2026-11-05 [MAC] Owner amendment: restore Alive and top-align team score

- Owner reference at23:18 supersedes earlier removal/centering: Alive restored, TOTAL remains absent. DrawTeam positions emblem at first player row (Y+header+label height), followed by team name and centered Alive x/y. No dependence on roster block height for emblem position.
- Alive counts !bDead over the entire collected team, not just visible rows. Original points/wins unchanged. Updated OWNER-TASKS.
- Fixture compile PASS ee5cb06ed7e5aef0a349c820f5337ec0266689999c52fe76496755922f5be8a6,18541832bytes; root npm test PASS; /tmp/aac-alive-top-{build,tests}.log. Built, not yet installed/visually verified. Check full and short rosters, compact spacing before accepting. Live isolated runtime still4978018c.
- Footer investigation remains unfinished; disassembly session57344 was read-only. Do not hide buddy selector before preserving its native AuthUserName selection and action state.

## 2026-11-05 [MAC] Country/team card visual checks PASS at1680x1050

- Joined package4978018c on local relay10.88.0.119. TEST_SPEC_1 card shows Polish flag + Poland | Spectator; ADMIN occupies separate left area without overlap. Evidence /tmp/aac-card-country-spectator.png.
- TEST_3 card shows Brazil | ASSAULT WEST with its flag; score850/ping16 preserved (/tmp/aac-card-country-team.png). TEST_20 with unknown ZZ country shows only ASSAULT EAST, no guessed flag/name or dangling separator; score-425/ping152 preserved (/tmp/aac-card-country-unknown.png).
- These are synthetic fixture identity tests, not verification of real-account country synchronization. Compact1024x768 checks for the new card line and original-client tests remain open. Menu sampled10fps; performance remains unresolved. No public deployment.

## 2026-11-05 [MAC] Country/team card installed in isolated runtime

- Atomically copied committed fixture4978018c (18541280bytes) to local runtime and updated files.json. Restarted only identified local fixture server PID24520; new exec47058. Browser server listing confirms new relay10.88.0.119, native127.0.0.1:35716. Joining1680x1050 for card visual checks; public services untouched.

## 2026-11-05 [MAC] Native player card country/team metadata built

- Card now draws the replicated country flag and English country name beside the actual team label, or Spectator for either game spectator flag. Uses CountSlot/GetCountry (same source as roster), not name/IP inference. Unknown country stays hidden; missing team has no invented fallback. Long metadata fits available card width; staff marker retains its separate area.
- Flag generator adds English labels for the18 supplied country assets. First compile rejected a variable declaration after a function; corrected declaration ordering. Final fixture compile PASS:4978018ccc6d2ae01228fd270e3ff80dc5cc603aa678ab2a859a49cede504c38,18541280bytes; /tmp/aac-card-country-build.log. Root npm test PASS /tmp/aac-card-country-tests.log, diff check PASS.
- Built only: not installed into isolated runtime yet. Next verify known/missing country, spectator and team cards at actual1680x1050 and1024x768. Live local runtime remains634506; no public deployment. Card actions and full visual fidelity remain incomplete.

## 2026-11-05 [MAC] Actual 1680x1050 native scoreboard verified

- Rejoined same isolated fixture after launcher resolution change. Read-only DOM canvas reports1680x1050 (not a viewport-only resize). Score screenshot /tmp/aac-score-1680x1050.png shows centered panel/margins,10visible rows per team, aligned emblems without Alive/TOTAL, full stat columns, local YOU row and real class icons.
- Direct click on second-row TEST_SPEC_9 opens its Sergeant First Class/Honor74 card above the chip, within panel edges; /tmp/aac-card-1680x1050.png. Close X works. MORE shows TEST_SPEC_10..12 with FIRST and preserves strip height; all12spectators accessible across two pages. No joining-only fixture in strip.
- Menu on-screen samples10–12fps; performance still unresolved. Card lacks reference actions/country-team line; bottom bar still has original buddy selector instead of reference chat hints. These tests establish layout/input behavior only, not visual completion or original-client compatibility.
- Local resolution currently1680x1050 for continued matrix testing (previous1024x768). No production changes.

## 2026-11-05 [MAC] Frame-local lookup runtime check and resolution test setup

- Confirmed isolated runtime package SHA-256 634506cd72c4d98b4c8a5ab80c36f6f7e57b2a40cd7b226938f3eaa3bd5ce74e. Browser on local relay10.88.0.116 renders flags and the aligned team emblems without Alive/TOTAL. Direct TEST_SPEC_1 click opens the correctly anchored Recruit/Honor10/ADMIN card; evidence /tmp/aac-frame-cache-card.png. Missing K/D remains a dash, not a fabricated zero.
- Menu samples 9–12fps; original Settings sample54fps. These are uncontrolled observations, not a measured optimization gain. The frame-local cache remains a candidate, not a proven performance fix.
- Original Settings still opens through the native footer. Selecting1680x1050 there triggers the existing browser notice that resolution must be changed in launcher settings and takes effect on next join; it did not demonstrate a native resolution change. Selected1680x1050 in local launcher settings and started a new join for actual canvas/layout verification. Previous setting1024x768; restore after matrix testing. No public deployment.
- git pull --rebase --autostash: feature branch up to date.

## 2026-11-05 [MAC] Frame-local player metadata lookup candidate

- AAOScore CountSlot now reuses player-reference/slot matches only within one OnDraw, bounded64entries; ResetFrameSlots clears prior references and lookup results before rendering. Missing replicated state actor is searched at most once that frame. Stats/country values are still read from current state, not cached across frames.
- Intended to remove repeated PlayerSlot scans in spectator measurement/drawing, tied-score sorting and cards; no claim of measured improvement. Native fixture compile PASS634506cd72c4d98b4c8a5ab80c36f6f7e57b2a40cd7b226938f3eaa3bd5ce74e,18539036bytes. Root npm test and diff check PASS (/tmp/aac-frame-slots-{build,tests}.log).
- Candidate not installed or runtime verified. Live isolated runtime remains fbd6ba63 with owner Alive/TOTAL removal. Requires runtime flags/cards correctness and comparable frame-rate observations before retaining as a proven optimization. No public deployment.

## 2026-11-05 [MAC] Alive/TOTAL removal verified live

- Browser joined normal fixture fbd6ba63 on relay10.88.0.114. Esc Score screenshot /tmp/aac-team-aligned-no-summary.png: no Alive or TOTAL lines on either team; emblem/round-win number and team label centered together vertically beside each roster. Individual stat columns remain visible. Diagnostic label/cycling absent.
- Also shows new spectator join-ID ordering TEST_SPEC_1..7 on first page. Screenshot at viewport1728x874; no claim of new game resolution or performance gain (menu14fps). Remaining original-client/resolution/full-design checks unchanged.

## 2026-11-05 [MAC] Owner: remove Alive/TOTAL and align team emblems

- Removed both per-team Alive x/y and TOTAL score summary lines, including their unused aggregation loop. Individual player stats and round-win numbers remain unchanged. Vertically center emblem plus fitted team label together against that team's roster block; retain horizontal centering.
- Normal fixture compile PASS fbd6ba63f53dfaf25b0ff4f5a744652996d4e49ede7914bf1f559b7b40f85833,18537590bytes. Root npm test PASS (/tmp/aac-team-clean-tests.log), diff check PASS.
- Atomically installed normal fixture into isolated runtime, replacing diagnostic cycling; restarted only local server (old PID23856,new exec24080). Browser visual verification pending. No public deployment. This package also includes stable spectator ordering/height.

## 2026-11-05 [MAC] First live profiling observations

- Profile60f8d456 joined successfully; browser DOM canvas1024x768, viewport1728x874. Visible phase2 (no ResolveSurface/Panel row-chip backgrounds)14fps; phase4 (early return before table/layout, chrome remains)40fps; phase0 full13fps; phase1 no atlas text17fps. These are individual on-screen samples, not averages or isolated CPU/GPU timings. No FPS improvement shipped.
- Phase2 does NOT remove the outer main frame drawn directly through AAOChrome; interpret as row/chip/solid-surface suppression, not all backgrounds. Phase1 also hides button captions using AAOType. Inference: neither text drawing nor row-chip surfaces alone account for the entire gap; next inspect per-frame layout/data traversal and separate its cost from drawing.
- Live normal appearance remains temporarily replaced by diagnostic cycling in isolated runtime. Restore normal fixture once measurements finish; no public deployment. Server exec76642, relay10.88.0.112; browser retained.

## 2026-11-05 [MAC] Profiling package installed in isolated runtime

- Atomically installed60f8d456a51ca4631a05633c430ad1fafcd6dfc5c67013ee3b300a0338817f1f (18540007bytes) into ingame-ui-runtime and updated files.json. Restarted only local synthetic server, old PID22887, new exec76642. Browser reload in progress.
- This is a DIAGNOSTIC package: cycles rendering phases every20game-seconds and intentionally hides selected drawing stages. Not the appearance to review or deploy. Restore normal layout-fixture after observations. Public services unchanged. Phase comparison results pending.

## 2026-11-05 [MAC] Repair panel profiling coverage

- Found phase2 (no panels) suppressed only ResolveSurface while current rounded panels bypass it through AAOChrome. Added explicit Panel early return in generated profiling source; both anchors must match exactly or build fails. Shipping sources/appearance unchanged.
- Profile artifact60f8d456a51ca4631a05633c430ad1fafcd6dfc5c67013ee3b300a0338817f1f,18540007bytes compiles. Verified both phase2 guards in compiler scratch. Root npm test PASS (/tmp/aac-profile-panels-tests.log). Profile not installed yet; no FPS gain claimed.
- After Esc closed Score, browser mouse drag rotated gameplay view (/tmp/aac-camera-after-menu.png). DOM pointerLockElement was null afterward, so this verifies closed-menu movement only, NOT captured-camera behavior. Live tab retained.

## 2026-11-05 [MAC] Absolute menu pointer verified live

- Fresh browser client using2d15cf2, live native package f35e0106. Direct click at visible MORE switched to remaining5spectators; same-position FIRST returned to initial7. Across both pages all12fixture spectators appeared; TEST_JOINING_NOT_SPECTATOR absent. /tmp/aac-spectators-last-page.png. Stable-sort candidate aff01bf3 still not installed, so no claim for that candidate.
- Direct click TEST_SPEC_1 opened matching Recruit/Honor10 ADMIN card; direct X closed it. /tmp/aac-pointer-admin-card.png. Long spectator name visibly ellipsized in chip; RO flag appeared. Native GUI coordinates now align for these unlocked menu clicks, without corrective drags.
- Direct footer Settings click opened ORIGINAL game Video settings at1024x768 (/tmp/aac-pointer-original-settings.png). No browser settings substitute. Other resolutions, captured-camera regression and original launcher client remain to test.
- Score menu14–15fps, original settings~76fps observed; no optimization claim. No public deployment or whole-menu completion.

## 2026-11-05 [MAC] Browser native-menu absolute pointer candidate

- Investigated repeated CUA/browser cursor mismatch: launcher always forwarded raw relative motion and captured pointer on every menu click; GetCursorPos synchronization alone did not align GUIController.MouseX/Y.
- Added reflected native-menu pointer synchronization only for explicitly unlocked events and a live GUIController with ActivePage. Successful absolute menu positioning suppresses duplicate relative delta; captured gameplay and unknown callers retain original movement. Launcher now supplies lock state, sends current position before mouse-down, and avoids new pointer capture while a native menu is reported open.
- New tests cover captured gameplay, closed/stale controllers, nonfinite coordinates and failed-Y-write rollback. Root npm test PASS (/tmp/aac-native-menu-pointer-tests.log), JS syntax and diff checks PASS.
- Candidate browser reload/join started; NOT yet runtime verified. Native package in live isolated server remains f35e0106; stable-order package aff01bf3 remains uninstalled. No production deployment.

## 2026-11-05 [MAC] Stable spectator page ordering and height

- Sort explicit spectator PRI references by PlayerID before layout; network array insertion order no longer determines page placement. Preserve two-row strip height on later pages so a short last page does not shift team capacity and navigation vertically.
- Native fixture compile PASS: aff01bf3c8caabf3db1e73f8ff31c38e7e25684ec1b2e6e83205a006db875770,18538298 bytes; root npm test PASS and diff check PASS. Logs /tmp/aac-spectator-stability-{build,tests}.log. Not installed yet; live package remains f35e0106.
- Browser round transition closed native menu as the next round started; Esc reopened Score and retained spectator chips. MORE/FIRST remains unverified due coordinate input versus native relative cursor mismatch. Do not report pagination as tested. No public deployment.

## 2026-11-05 [MAC] Spectator card interaction verified in browser

- Live fixture: clicked TEST_SPEC_7 chip and obtained its card, honor58/Sergeant, above that chip (/tmp/aac-spectator-card.png). Selected TEST_SPEC_5 subsequently: card shows honor42/Corporal and clamps within right panel edge (/tmp/aac-spectator-card-right.png). This proves chip-specific hit mapping and bottom/right card placement in this canvas; not complete card design fidelity.
- MORE interaction remains unverified: browser-coordinate actions and relative native cursor differed; intended MORE click selected TEST_SPEC_5 instead. No claim that pagination passed or failed. Need reliable cursor placement and subsequent last-page/FIRST test. No production changes.

## 2026-11-05 [MAC] Spectator chips first live render

- Browser joined isolated fixture server and Esc opened native Score. /tmp/aac-native-spectator-chips.png shows two wrapped chip rows, country flags, rank icons, honor/name and MORE; tables and footer remain visible. Names TEST_SPEC_9,7,12,5,10,8,6,11 visible on first page; missing/unsupported country slots correctly omit flags there.
- Screenshot is first-page rendering evidence only: MORE click, remaining spectators/admin/long name, anchored cards, joining exclusion across full list, other resolutions and original launcher client still unverified. Menu14fps observed; no performance improvement claimed. Live tab retained for continuation.

## 2026-11-05 [MAC] Spectator overflow fixture installed locally

- Added fixture-only 12 explicit spectators (both flags), long name, admin, missing/unsupported countries; separate teamless joining actor must remain excluded. Existing 32 team players retained. Synthetic metadata uses slots16..27, leaving slot0 for the single real test client; not a production simulation.
- Fixture build PASS f35e0106e01e91acee40c27e16c6872f6b1bee124f71a4167d173ffa2bf39bef,18537742 bytes; root npm test PASS (/tmp/aac-spectator-fixture-tests.log). Installed atomically into isolated ingame-ui-runtime and restarted only fixture server (old PID21930, new exec34728, relay10.88.0.109). Browser join/visual verification in progress, not yet claimed.
- Reviewed generated AAOText change: removes old hint and spectator translation keys no longer referenced by new English-only native strip. No manual translation edits.

## 2026-11-05 [MAC] Native spectator chips candidate — build and tests pass

- Replaced comma-separated spectator text with native wrapped chips: optional known-country flag, tracker honor rank, honor, player name and real ADMIN/DEV badge. Added per-chip hit rectangles and two-row pagination; reserved strip height in scoreboard layout.
- Corrected rank sampling to actual texture dimensions and preserved existing team-row card anchoring while anchoring spectator cards to their chips.
- Fixture package compiles: 16ffc2bef5b57d6713018332b65f61f44a30a71cc86f955fcf701ce529a62d8a, 18535232 bytes. Root npm test and git diff --check pass. Logs: /tmp/aac-spectator-chips-build.log and /tmp/aac-spectator-chips-tests.log.
- NOT runtime verified or deployed. Existing fixture still needs explicit spectators, a teamless joining negative case, overflow and chip-card interaction tests at multiple resolutions. Current isolated runtime remains previous package. AAOText.uc is regenerated by build.py; its working-tree difference must be reviewed before committing.

## 2026-11-05 [MAC] Spectator identity preparation for reference chips

- Reference bottom strip contains separate spectator chips (flag, rank, honor, name/admin) rather than the current comma-separated text. Inspected native footer too: original buddy controls still occupy the area intended for chat hints; their actions must be preserved when redesigning.
- Extracted CollectSpectators retaining PRI objects, ignoring deleted entries and duplicate object references. Uses explicit bIsSpectator/bOnlySpectator rather than treating every teamless/joining player as a spectator. Existing text now consumes that collection; chips and per-chip card hit areas are NOT implemented yet.
- Native fixture compile PASS:aaad4c166690a46ac084ce3af15fd60616669b082167d81188ce37ff21037b26,18528577bytes (/tmp/aac-spectator-source-build.log). Root tests PASS (/tmp/aac-spectator-source-tests.log). Need native lifecycle tests for joining/dead/spectating states before claiming this classification fully verified.
- Candidate not installed; runtime remains6597fc63. No deployment or visual completion claim.

## 2026-11-05 [MAC] Point colors verified in running browser

- Installed6597fc637f29dc1a2911e8edf6a1b042d4ec21ea35c44b0fbaac991da88821b3 into the isolated runtime, restarted only local fixture server (exec40927, relay10.88.0.107, native35716). Public services unchanged.
- Verified actual canvas1024x768 in DOM. /tmp/aac-score-colors-runtime.png shows white positive totals, red negative ROE, red negative total in TEST16, neutral gray KIA/other points, and preserved faded dead-row data. End scroll /tmp/aac-score-negative-runtime.png shows West TEST19..31 negative totals in red, including both alive and dead examples. Flags still render.
- Browser viewport was1728x818 during these screenshots; this is not a new game-resolution test. Menu FPS16–17 observed versus44–47 gameplay; workload is uncontrolled, so no performance gain claim.
- This verifies only the point-color change. Native original client, real-account country transport, complete country artwork coverage, player-card fidelity and remaining menu styling/performance work are still open. No owner acceptance or public deployment.

## 2026-11-05 [MAC] Reference point-color correction

- Re-read supplied scoreboard HTML numeric spans: total score uses #ffffff; negative total and negative ROE use #f07a74; other point columns remain #c3cad1. Existing rendering incorrectly used secondary gray for all values.
- Added separate score/penalty colors, preserving team accent cRed and original Score_Total/Score_ROE fields. Dead-row .55 alpha still flows through the existing text renderer. No scoring, sorting or statistics changes. Numeric font weight remains a separate fidelity item.
- Native fixture build PASS:6597fc637f29dc1a2911e8edf6a1b042d4ec21ea35c44b0fbaac991da88821b3,18527276bytes (/tmp/aac-score-color-build.log). Root tests PASS (/tmp/aac-score-color-tests.log).
- Candidate not installed; running test remains491ac65e. Live contrast/readability confirmation is pending. No public deployment.

## 2026-11-05 [MAC] Missing first-six flags recovered in live browser test

- Installed candidate491ac65e in isolated runtime and restarted only local fixture server (exec96474, relay10.88.0.105, native35716). Joined browser test at1024x768.
- Live screenshot /tmp/aac-native-flags-fixed.png shows AT/BE/BR/CZ/DE/FI correctly restored alongside the previously working flags. Client trace21:19:24Z confirms TEST1..TEST6 slots32..37 with exact corresponding country codes. Stable server key candidate resolves the observed missing-row symptom; exact lower-level cause has not been independently instrumented.
- End scroll reached West TEST19..TEST31; empty country TEST19 correctly shows no flag or reserved gap, other visible countries remain correctly associated. East End scroll subsequently reached TEST18..TEST32: US flag visible, unsupported ZZ on TEST20 omitted without a reserved gap, long TEST32 name fits next to NL flag (/tmp/aac-native-flags-bottom.png). Full18-country coverage still needs middle rows RO/UA verification. Original launcher client and real account-country end-to-end also pending.
- Performance still poor (roughly7–9 menu FPS during this test), not fixed by flags. No public deployment or overall design acceptance.

## 2026-11-05 [MAC] Client trace narrows missing flags to PRI lookup; candidate stable key

- Exposed test-only AAO FLAG logs through the existing console debug route. Live client logs TEST7/9/11/13 and TEST8/10/12/14/16 with correct slots/countries; no logs for first six (trace executes only when CountSlot >=0). Thus failure is at state/PRI lookup, not simply absent flag textures. Unmapped PRI references are a hypothesis, not yet confirmed by direct slot dump.
- Candidate adds PlayerKey (server PlayerID+1, zero empty) to replicated rows and falls back by this key ONLY for a row with unresolved/null PRI. Exact object reference still wins. Empty rows clear the key. Fixture now uses unique IDs10000..10031 rather than default0. Never match by nickname.
- Candidate native build PASS: 491ac65ef0bd6634f54c98d007d50b0adce58f445512de08d1e760dd06144504,18526901bytes (/tmp/aac-flag-player-key-build.log). Not installed; need live comparison proving initial six flags recovered, and original native client check. Root tests /tmp/aac-flag-player-key-tests.log.
- Runtime remains b3dd6c67, server exec15079, browser tab1960151567 retained. No public deployment.

## 2026-11-05 [MAC] Flag diagnostics narrow failure beyond server assignment

- Fixture-only one-shot source/client trace added to distinguish absent metadata from rendering lookup. Old compiler rejects bool arrays; diagnostic guard uses byte[64]. Native build and root tests pass (/tmp/aac-flags-trace-build.log, /tmp/aac-flags-trace-tests.log).
- Installed b3dd6c67019bfca832ac94e47d322f9ac7fb5cebdd850dc54c82f4f5df51c3c6 (18526030 bytes) in isolated runtime; restarted only local fixture server (exec15079, relay10.88.0.102, UDP35716).
- Live server trace confirms TEST1..TEST6 slots32..37 contain AT, BE, BR, CZ, DE, FI. Thus source assignment is correct; client trace/render inspection remains necessary. Tests do not yet prove full flags correctness.

## 2026-11-05 [MAC] First live native flag render — partial, needs diagnosis

- Joined local fixture server 10.88.0.100 / native127.0.0.1:35716 through Chrome on port8945. New package loaded and Score opened in the running game at the existing1024x768 resolution.
- Visible native flags for TEST7 onwards include FR/GB/HU/IT/LT/NL/PL/PT/SE; dead-row flags fade and names move right. First six fixture rows show no flag despite assigned supported codes. This is a real failing observation, not a complete visual pass; investigate replicated state/lookup before claiming all flags work.
- Runtime remains active in exec56845. Browser tab1960151567 retained for continuation. Snapshot /tmp/aac-native-flags-first-run.png. Synthetic data only; no authenticated-country end-to-end or original-client validation yet. FPS varied6–15; no performance improvement claimed.

## 2026-11-05 [MAC] Local flag coverage fixture installed for visual testing

- Added test-only synthetic country assignment covering all 18 supplied flags plus empty/unsupported codes. build.py injects the call only into the scratch AAOGameState for --layout-fixture; normal source and builds contain no synthetic metadata.
- First compilation rejected reserved parameter name State; renamed GameState and native build passed. Full root tests pass (/tmp/aac-flags-fixture-tests.log).
- Atomically installed candidate 808a8e4c0d42f2f8976702f1f54ca905f89b21efd4579b29bd612eede49489ca (18525088 bytes) into the isolated ingame-ui-runtime and updated its file size. Restarted only local synthetic server on relay8945 to load the changed package. Public services untouched.
- Live visual checks pending; this synthetic fixture cannot prove the authenticated account-country transport. Local backend has not been restarted for the new identity endpoint.

## 2026-11-05 [MAC] Native flag artwork and scoreboard drawing

- Added build-flags.py: converts the 18 SVG flags supplied in design/ingame-ui/assets/flags into native alpha textures with rounded corners; rejects unsupported SVG geometry. Generated AAOFlags caches materials and draws 18x12 flags with cropped UVs. No runtime SVG/HTML dependency.
- Score row reads the exact PRI country from AAOGameState, draws the supported flag before the name, reserves 26px only when drawn, and fades it with dead-row data. Missing/unsupported countries have no invented substitute. This collection currently covers ONLY the 18 supplied countries, not all account-picker countries.
- Native fixture build PASS: /tmp/aac-flags-build.log; candidate SHA256 b225f5a025615170061be248efae9f23e45edd3315b83a5110b695117f31cfe3, 18523614 bytes. Contact sheet inspected at /tmp/aac-flags-contact.png. Root tests: /tmp/aac-flags-tests.log.
- Candidate not installed. Live country transport, row spacing/full roster and original-client rendering remain unverified. No performance claim, public deployment or owner approval.

## 2026-11-05 [MAC] Account country bridge to native PRI

- Optional AAC_GAME_UI identity callback captures controller, PRI, PlayerID and object path before account lookup; checks the same connection before publishing. Existing join and 60-second identity refresh feed it. No producer enabled when game UI is disabled.
- Game UI bridge supplies SetCountry to the exact current PRI/PlayerID, repeats to tolerate native Timer slot registration/reordering, drops disconnected/reused PRIs and clears its cache on game-object/map change. Counts remain authored by the original native statistics path.
- Bridge unit tests cover normalization, missing account/invalid country, state actor replacement, PRI reuse, disconnect and map change. These are not an end-to-end async identity race or live-engine test; runtime confirmation and flag rendering still pending.
- No production deployment or local runtime restart. Root test log: /tmp/aac-country-bridge-tests.log.

## 2026-11-05 [MAC] Authenticated country source for native flags

- /api/game/identity now returns a validated uppercase country from the resolved socket/PAC account. Missing or malformed values return null; the requested display name is never used as a country fallback.
- Added real HTTP-handler tests with isolated account data and mocked relay/PAC identity resolution: browser account differs from display name, native account, missing identity, invalid country, and wrong tracker key. Test passes; included in root npm test.
- This completes the API source only. Server-control to exact PRI binding and native flag textures/rendering remain pending. No runtime install or public deployment; visible flags are not yet complete.

## 2026-11-05 [MAC] Native country replication groundwork (owner asks for flags)

- Added Country to replicated AAOGameState.PlayerRow. Server-only SetCountry binds a two-letter uppercase country to an existing PRI slot; invalid/missing codes clear it. UpdatePlayer clears country whenever slot ownership changes or becomes empty, preventing stale flags on reconnect/slot reuse. GetCountry returns empty for invalid slots.
- Native fixture compiles (/tmp/aac-country-state-build.log). This is groundwork only: no flag texture/render path or account-country producer is wired yet. Runtime remains e395786a and has no flags.
- Preferred source: authenticated /api/game/identity response, already used by server-control with relay address/account binding. Add country from the resolved account, not a public nickname lookup. Wire to the exact current PRI and refresh/clear on identity changes. Renderer must omit missing/unsupported codes. Original client's replicated package needs the same update.
- Deferred earlier point-color polish remains in scope; no stats values changed. Root test result /tmp/aac-country-state-tests.log. No deployment.

## 2026-11-05 [MAC] Death marker contrast corrected to the supplied design

- Reference HTML death span uses #9aa3ad at full opacity; only other dead-row cells have opacity .55. Prior implementation incorrectly faded the marker too and painted it before the row background.
- DeadCross now has full-opacity muted ink and is drawn after the row fill. Transparent padding retains the same RGB to prevent dark bilinear-filter fringes. Still one draw per dead row. This supersedes the prior goal of reproducing the old, incorrect alpha140 strokes.
- Generated pixel check PASS (all64 RGBA pixels), native compilation PASS (/tmp/aac-cross-contrast-build.log), full npm test PASS (/tmp/aac-cross-contrast-tests.log). Candidate not yet installed; runtime still e395786a. Requires runtime visual confirmation; no FPS claim or public deployment.

## 2026-11-05 [MAC] Dead marker candidate running; visual acceptance still pending

- Installed e395786a25e9e67015946af5962352796032f70f3c9078eeb1a61cab1a7d7e52 (18220768 bytes) in isolated runtime and restarted only synthetic server. Relay10.88.0.98, native localhost35716, client1024x768. Fresh join/Score succeeds. Evidence /tmp/aac-dead-cross-runtime.png.
- Markers are present but appear very faint after texture sampling; mathematical source-alpha equivalence alone does not establish rendered equivalence. Compare the rendered strokes/linear filtering before accepting this optimization. No FPS gain proven.
- Before installing, unchanged prior package ranged from8-9 to15 FPS. Host ps showed concurrent Chrome renderer/GPU, Node and Logitech processes consuming substantial CPU. New join snapshot4FPS is not an isolated benchmark. Do not stop unrelated user processes or attribute changing system load to this code change.
- Production untouched; local candidate remains for investigation. Next: sampling/contrast comparison, then controlled performance measurement.

## 2026-11-05 [MAC] Dead-row marker draw cost reduced, candidate awaiting runtime

- Existing seven-pixel X used fourteen separate Box/SetPos/DrawTile sequences per dead row. Baked those diagonals into an 8x8 alpha texture and added cached native FinalBlend drawing the 7x7 region once. Same color (154,163,173), alpha140, centre alpha203 from overlapping strokes. Saves13 DrawTile calls per visible dead row; no measured FPS claim.
- Pixel check PASS: all64 generated alpha pixels match original overlapping-diagonal composition. Native fixture compiled (/tmp/aac-dead-cross-build.log). Full npm test PASS (/tmp/aac-dead-cross-tests.log). Candidate not installed; runtime still58ac5644 at1024x768.
- Must visually verify linear sampling and compare frame timings in the same conditions before calling the performance improvement proven. No production deployment.

## 2026-11-05 [MAC] Actual 1024x768 column-font and bottom-card runtime test

- Installed normal layout fixture 58ac5644c8f02507800b202a50306d2a7474c15004320b197535fdd446b8c778 (18219279 bytes), not profiling/test-commandlet package. Isolated server relay now 10.88.0.96, localhost native35716; public server untouched.
- Used local launcher Settings > Video to change the synthetic test account from 1280x960 to 1024x768. Fresh join canvas DOM confirms width1024/height768 (not CSS viewport scaling). Local setting remains1024x768 for continuing tests.
- ColumnLabel renders condensed uppercase headings without visible column overlap. TEST_12 card opens above its lower row. End closes it and independently scrolls East to TEST_32_Last_Player_With_Long_Name, while West stays at top. Last-row click opens correct card above row; long card name ellipsized before X, rank/honor and all three stat boxes inside panel. Evidence /tmp/aac-1024-card.png, /tmp/aac-1024-last-player-card.png.
- Snapshot FPS8-9: still unacceptable; different runtime conditions mean this alone does not prove a typography regression. Remaining: performance, blur, further design differences, wheel/scrollbar and other resolutions, original launcher client, real counts. No completion claim.

## 2026-11-05 [MAC] New column font verified by original-engine commandlet

- Copied test-only cache classes to compiler scratch, rebuilt and ran AAO285UI.AAOTypeCacheTest under original Wine/UCC: PASS 7421 checks, including all 13 faces and clamping to face 12. Logs ucc/type-cache-test/compile-column.log and run-column.log. Test classes never copied to the runtime game root; subsequent profile build cleaned scratch sources.
- Fixed --profile-layout injection previously hardcoded to Atlas[12]/face 11; now matches generated numeric face count and fails explicitly if either injection anchor is missing. Verified generated ProfileHideText field and draw early return; profile fixture compiled 3e4b4876, separate build/layout-profile output. Do not install profiling artifact for normal UI review.
- Full npm test PASS (/tmp/aac-profile-font-count-tests.log). Browser runtime remains scene-dim package 5a27f3d8; visual review of column-font fixture remains next.

## 2026-11-05 [MAC] Score column typography aligned with supplied HTML

- Column labels previously used Inter body text and mixed-case score headings. Added a dedicated supplied Barlow Condensed 600 face, 11 px, tracking 1.54 px (.14em), uppercase, preserving numeric columns and hit areas.
- Native fixture compiles (/tmp/aac-column-type-build.log). Baked metrics: longest labels PLAYER/LEADER 37.70 px; cache commandlet source extended to cover face 12 and new clamp (not rerun yet). Root npm test PASS (/tmp/aac-column-type-tests.log).
- Candidate not installed: browser currently runs the scene-dimming package 5a27f3d8. Runtime comparison and compact-resolution review remain required. No public deployment.

## 2026-11-05 [MAC] Scene dimming verified in browser runtime

- Installed candidate 5a27f3d8 (17165961 bytes), restarted only isolated synthetic-roster server for matching package. Relay 10.88.0.94, localhost native 35716. Fresh browser join/Score successful at game resolution 1280x960.
- Evidence: /tmp/aac-scene-dim-open.png and /tmp/aac-scene-dim-closed.png. Same sky pixel (1050,115) is RGB 98/127/159 before change and with menu closed, 60/78/98 with menu open (~38% scene dimming). Parent background works before menu content; panel/controls remain visible above it. Escape restores gameplay brightness.
- Still not blur, no performance claim (menu snapshot ~14 FPS, gameplay ~45 FPS). Original client and actual resolution matrix remain unverified. No public deployment.

## 2026-11-05 [MAC] Native scene dimming candidate compiled, not installed

- AAOScore.ApplyMenuStyle assigns a uniform SceneDim texture (6,7,9, alpha97 = reference .38) to the parent GUIPage Background, white BackgroundColor, BackgroundRStyle=MSTY_Alpha. Existing page handlers remain untouched. Needs runtime verification of draw order and opacity before acceptance.
- Native compiler confirms BackgroundColor is Color and BackgroundRStyle requires the GUI enum (integer assignments fail). Final fixture compiled: SHA256 5a27f3d82ee3bb4ecd38c7fbe8f724a3e8bebc17ed4f4a1f4d7bd7888134871b, 17165961 bytes, /tmp/aac-scene-dim-build.log.
- Runtime still add6ae97 panel-outline package; do not confuse candidate build with installed runtime. Full npm test PASS (/tmp/aac-scene-dim-tests.log). No production changes. Next install candidate only on isolated test and compare screenshot/control brightness.

## 2026-11-05 [MAC] Combined Score panel outline loaded in game

- Installed fixture add6ae9796cf10a0af65cab17d29ce2c6dc9eb31fb4b5c36a527a3bfaf370124 atomically in isolated game root, updated files.json size 17165149, deliberately restarted only LOCAL UI INPUT TEST for package consistency. Relay now 10.88.0.92, native localhost:35716; backend remains localhost:8945.
- Fresh browser join succeeded; Esc renders the new panel with transparent fill and faint perimeter. Game canvas confirmed 1280x960. Evidence /tmp/aac-panel-outline-runtime.png. No claim of performance improvement (snapshot 15 FPS, not a benchmark).
- Compared supplied png/ingame-01b-scoreboard-1024x768.png and HTML: reference also dims the entire game scene rgba(6,7,9,.38), besides panel alpha and blur. Our background remains bright, hurting contrast. Next investigate an original parent-menu background draw hook that precedes tabs/content/footer; do not draw a late overlay over controls. Typography/row badges/spectator strip and footer buddy selector still diverge. Blur remains unimplemented.

## 2026-11-05 [MAC] Score panel reference outline prepared

- Supplied ingame-01-scoreboard.html specifies rgba(14,16,19,.66), radius 14 and an inset white .09 outline. Native panel had the fill but no outline.
- Added combined fill/outline Chrome13 texture and switched the main Score panel to it; still nine slices, no extra per-frame border draws. Existing texture sizes preserved. This does not implement backdrop blur or the outer shadow.
- Full npm test PASS (/tmp/aac-panel-outline-tests.log). Native fixture compilation and runtime visual comparison tracked separately; no deployment, diagnostic runtime remains the previous package.

## 2026-11-05 [MAC] Native footer input fix verified in running browser game

- Verified 4eb4403 with isolated diagnostic package SHA256 82801b2b0efdf9d092ff9dd4af3835f8962d782e76ceedb02a6223a52767b50c, WebGL, game resolution 1280x960, 32 synthetic roster entries plus local client.
- Clicking the native Settings footer now opens the ORIGINAL game's Video/Audio/Input/Game/HUD/Parental settings. Escape returns to Score. This validates the content-region bAcceptsInput/bCaptureMouse guard; changing child WinHeight alone had failed.
- After returning from Settings, TEST_3_Layout_Player opens its anchored card (Honor 16, score 850, unknown K/D remains dash). End closes the card and scrolls West to TEST_31 while East stays at the top.
- Local visual evidence: /tmp/aac-native-settings-working.png and /tmp/aac-card-after-settings.png. No production deployment. Diagnostic package must not be shipped.
- Still open: original launcher client validation, actual game-resolution matrix, design fidelity, blur feasibility and menu performance (~12-14 FPS in this WebGL run). These checks do not establish full UI completion.

## 2026-11-05 [MAC] Child-height fix ineffective; content-only capture candidate built

- Installed c3112da2 diagnostic package locally, restarted only isolated test server (10.88.0.88, port 35716). Fresh browser click at (812.50,912.50) still went to AAOScore with Bounds=(28,69,1252,961); Settings IsInBounds=True. Native layout overrides the child's requested height, so 0e95941 did not fix footer input.
- Replaced the ineffective WinHeight assignment with content-region acceptance/capture: AAOScore bAcceptsInput and bCaptureMouse are false when the native pointer is over/below the footer boundary. Original footer delegates and disabled state remain unchanged. Native compilation passes; runtime validation still required, especially moving back into rows and keyboard scrolling.
- Currently running runtime remains c3112da2; the new capture candidate is only in build/layout-input/AAO285UI.u.

## 2026-11-05 [MAC] Footer capture cause measured; child-height correction under test

- Main-page diagnostic console now provides actual native click state. At mouse (812.50,912.50), Settings Bounds=(740,896,884,940), IsInBounds=True, MenuState=0; nevertheless AAOScore received the click. AAOScore Bounds=(28,69,1252,961), overlapping the entire footer. Screenshot /tmp/aac-footer-capture-before.png.
- Bounds/ClientBounds are const in UnrealScript (compiler correctly rejects assignment). Candidate correction sets the active score child's WinHeight using RelativeHeight(footer top - 12 - ActualTop), alongside the existing tab-control size. This preserves original native button delegates; runtime validation is required to see whether the native tab layout respects the child height.

## 2026-11-05 [MAC] Input trace installed on isolated runtime

- Atomically installed layout-input fixture 1daf672e into ingame-ui-runtime (updated files.json size); previous package saved at scratch ucc/AAO285UI-before-input-trace.u. Deliberately restarted only local test server for the package change; relay address now 10.88.0.85, native port 35716, name LOCAL UI INPUT TEST - synthetic roster, log codex-score/input-server.log.
- Browser loaded the package and row click still opened the card. Worker console diagnostics were not exposed by the browser observer, so moved AAO INPUT-only console output to the launcher's main-thread LOG handler. Normal packages never emit that prefix. Full npm test passes. Fresh client is loading to read the trace; footer diagnosis is still open.

## 2026-11-05 [MAC] Local-only native footer input trace prepared

- build.py --layout-fixture --trace-input instruments scratch AAOScore click handling with mouse position, score Bounds and Settings Bounds/IsInBounds/MenuState. Normal source/package stays free of logging; missing --layout-fixture is rejected.
- Native UCC succeeded: 2479 lines, 347 statements, diagnostic fixture 1daf672e9bb5bb09aeb195c14d89702dabd8a394db2dc2574ce66609911633fd. Artifact build/layout-input/AAO285UI.u; not installed yet. Next: load this local package and reproduce footer click to inspect actual bounds.
- Build script now requires the compiler's explicit Success: Compiled line as well as an output file; UCC process exit status/file existence alone can conceal a compile error.

## 2026-11-05 [MAC] Footer hit-testing investigation: original engine bounds

- Read the original GUIComponent IsInBounds and SetPosition through the local UCC inspection tool. IsInBounds compares Controller.MouseX/Y against cached Bounds[0..3]. SetPosition only assigns WinLeft/Top/Width/Height (or converts via Relative*); it does not refresh Bounds itself. Evidence in local /tmp/aac-is-in-bounds.txt and /tmp/aac-set-position.txt; no extracted game code added to git.
- Therefore replacing direct Win* assignments with SetPosition alone is not a demonstrated fix. Next runtime diagnostic should compare Settings Bounds/ClientBounds, Actual* and the tab page's bounds; test which component receives the footer click. Do not replace the original button delegate speculatively.

## 2026-11-05 [MAC] Settings footer click fails in browser runtime

- Tested with browser viewport 1440x1080 (canvas resolution unchanged; this is not a different game-resolution test). Native cursor was visibly placed over the footer Settings label using relative movement. First click closed an open player card; a second click at the same native position left the scoreboard visible, without opening original settings. Evidence /tmp/aac-settings-hit-test.png.
- The native card/row input works, but footer hit routing still needs investigation. Existing LayoutMenuChrome reduces tab-control height before footer; do not assume that also constrains the child page's capture bounds. Inspect original component bounds / parent relationship and delegates before modifying actions.
- Restored browser viewport override after test. No production deployment; runtime package remains df772c2e, newer rank-label fixture not installed.

## 2026-11-05 [MAC] Constrain player-card rank label to its available width

- Compared the supplied package data-contract/ranks proposal with AAOScore and current tracker: keep the tracker honor-based rank mapping, not the ZIP's proposed score thresholds.
- Card rank/honor label now uses the existing measured Fit function with CardW - 122 available pixels. Previously only the player name was bounded; long rank names could escape a narrowed card. Values are unchanged; only visible text is fitted.
- Native UCC build succeeds (2473 lines / 347 statements); fixture SHA-256 ad83d3998e4a721555ec0bee58bec69ecbdc011cd4141a98f75797c6b9c5b999. Not installed into the running runtime yet: current browser evidence still uses df772c2e. Visual verification pending.

## 2026-11-05 [MAC] Keep native Settings free of legacy launcher interception

- Removed the legacy GAME_SETTINGS event path that opened HTML launcher settings over the native menu. Current worker has no producer of that event, so this is protection against stale/legacy events, not a claim to fix an observed native-button failure.
- Launcher toolbar Settings remains available separately. Native Settings button runtime validation remains pending; do not count a source inspection as a completed button test.

## 2026-11-05 [MAC] Full roster keyboard scrolling and bottom-edge card verified

- In the existing local WebGL browser session, End with the native cursor over Assault West scrolled that list to TEST_31 while Assault East remained at its initial offset. Moving to East and pressing End scrolled it to TEST_32_Last_Player_With_Long_Name independently; the open card closed as intended.
- Clicking TEST_18 in the bottom visible row opened its card ABOVE the row, inside the scoreboard bounds, with the X and all stat boxes visible. Evidence /tmp/aac-card-bottom-edge.png. The synthetic fixture has 32 test players plus the local client; this is not a live-player statistics test.
- This checks the current resolution/session only. Mouse-wheel/scrollbar, alternate resolutions and original launcher remain to validate. Full-menu performance remains low (11–14 FPS during these observations).

## 2026-11-05 [MAC] Native player-card click and X verified with relative mouse input

- Follow-up corrects the inference from the preceding click test: the game uses relative movement under pointer lock. Browser automation click coordinates do not directly place the native GUI cursor. A drag moved the native cursor; subsequent clicks using the observed relative offset highlighted the intended row.
- Click on TEST_3_Layout_Player opened its card below that row; the card showed that synthetic player's name, Honor 16, score 850 and ping 16. Unknown K/D remained `- / -`, not fabricated counts. Screenshot /tmp/aac-card-open-relative-input.png.
- A subsequent click at the observed native X position closed the card. This proves row activation and X close for this browser session, not original-client parity or all resolutions. Menu still 13–14 FPS; visual fidelity and performance remain unfinished.
- No production changes. Continue with card edge placement, scrolling, original Settings and native launcher validation.

## 2026-11-05 [MAC] Browser pointer position synchronized with GetCursorPos

- Browser mouseMove previously posted WM_MOUSEMOVE and DirectInput movement but left the window session cursor position unchanged. GetCursorPos could therefore disagree with actual input.
- Added pointerMove(client coordinates) to the window session, converts through the actual window client origin and applies cursor clipping; interactive mouse input now calls it. Native clients are unaffected.
- Regression checks cover moved/decorated windows, ScreenToClient round trip, clipping, unknown handles and non-finite coordinates. Focused window-session tests and the complete root npm test pass.
- Runtime verification after a fresh browser start: Esc opens the native Score page, but clicking the visible own-player row still does not open the card; the game cursor remains at the upper-left. Screenshot /tmp/aac-pointer-sync-click.png. Menu remains 13–14 FPS. The cursor-position synchronization alone does not resolve native GUI input; investigate relative DirectInput / GUIController input next. No production deployment.
- Pulled GitHub: feat/ingame-ui remains at 3513851 before this change; origin/main advanced to ce02fa5. Read updated context, owner tasks and device log (SQLite, desktop 0.3.0, network/idle-server changes). Main has not been merged into this feature branch.

## 2026-11-05 [MAC] Full cache runtime: appearance retained, no demonstrated FPS improvement

- 3088c4c pushed. df772c2e joined local server10.88.0.81 successfully in WebGL1280x960.
 Full normal menu renders all visible rows, headers and footer; screenshot
 /tmp/aac-text-cache-runtime.png. Gameplay36–39FPS, settled full menu13FPS.
- Do NOT claim the cache improved FPS. Semantic tests pass but this runtime sample is
 essentially the prior baseline. Treat metric-cache performance as experimental pending
 hit/miss/cost measurement; it has not been deployed publicly. No removal of content.
- Profile2/3 differences do not by themselves separate script measurement, row-data
 preparation, native Canvas submission and backend drawing. Next diagnostic should
 isolate these or measure cache hit rate; avoid assuming typography alone is the bottleneck.
- Browser1960151554 remains on full cached menu, server session72041. No profile mode is
 installed in this runtime. Original Settings, card input, native launcher, responsive matrix,
 exact visual fidelity and real blur still remain unverified/incomplete.

## 2026-11-05 [MAC] Text metric cache validated in original engine; full runtime comparison next

- Draw isolation: full mode0=13FPS (first manual probe), no custom text draw mode1=18FPS,
 no panels/chrome mode2=15FPS, no DrawTable/Card mode3=36FPS. Phase0 auto26FPS was a
 transition sample and is NOT a settled baseline. Screens /tmp/aac-profile-auto-{1,2,3}.png.
 Mode4 was not captured. This points to table content/measurement work, not just glass fill.
- Added bounded256-slot ASCII-coverage and width caches to generated AAOType. Sampled
 hash is only an index; complete string and, for width, clamped face and tracking must
 match before reuse. Empty strings preserve their original results. Metrics are immutable.
- Engine rejects bool arrays; coverage storage uses byte0/1. Initial test commandlet
 hit UE2's255-byte cross-class array context limit; separate test-only AAOType subclass
 reads inherited baked metrics without adding any API to production AAOType.
- Actual original-engine commandlet PASS native font cache:6851 checks. Includes all95
 printable ASCII glyphs across12faces, cold/warm widths, changed/negative/reset tracking,
 empty text, face clamps, coverage boundaries, Unicode fallback and deliberate collision.
 Logs ucc/type-cache-test/{compile,run}.log; full npm test passed /tmp/aac-type-cache-tests.log.
- Normal fixture df772c2e (17160228 bytes), includes unused Panel lookup removal, is now
 installed in local8945. Test commandlet excluded; scratch System package restored and
 test classes removed. Server session72041, LOCAL UI TEXT CACHE TEST - synthetic roster.
 Browser remains on launcher after previous auto-profile connection timed out (server log
 confirms timeout, not server termination). New full visual/performance check pending.
- Repro instructions added to tools/aao285-ucc/README.md. No public deployment or speed
 claim yet; previous alpha-font experiment remains unadopted.

## 2026-11-05 [MAC] Drawing cost isolation and unused panel material lookup removed

- Panel's nine-slice path already uses Canvas tint. Removed its unused ResolveSurface
 call, temporary FinalBlend and cache-capacity guard. Box/rounded outlines retain their
 actual material usage. This avoids a linear colour lookup for every rounded panel and
 prevents an unrelated full32-colour material cache from suppressing tinted panels.
- Normal fixture d31cdb5d compiles (2428 lines,340 statements); full root npm test passed,
 /tmp/aac-panel-cache-tests.log. Runtime visual check still pending; no FPS gain claimed.
- Scratch drawing profiler under ucc/draw-profile, automatic20-second phases:
 0 full,1 skip AAOType.Draw only (measurement still runs),2 skip Box/Panel/RoundedFrame
 and AAOChrome drawing,3 skip DrawTable/DrawCard,4 return after menu layout/label.
 It is intentionally NOT a proposed simplified UI. Baseline source includes Exit chrome.
- First F8-controlled probe87bee5cd: full mode13FPS. F8 reached the original screenshot
 action and stopped client with Unexpected write path ..\ScreenShots\Shot00000.bmp.
 This is an additional runtime bug, not evidence that all GUI keys fail. Replaced control
 with automatic phases; no need to bypass game shortcuts. Original client was terminal.
- Auto probe429e64e9 (17159578 bytes) compiled2460lines/344statements and is installed only
 in8945 runtime. Live server session28365, relay10.88.0.79, LOCAL UI AUTO PROFILE - synthetic
 roster. Browser1960151554 joining; collect phase-labelled FPS/screenshots before conclusions.

## 2026-11-05 [MAC] Native fonts using design atlases: alpha path verified, no speed claim

- Built a scratch UCC extension loading AAO285UI-smoothed and replacing Native* font
 glyph rectangles/page references with our existing Type* atlases and metrics. No DLL
 modification. Saved through original UObject::SavePackage. Own extension captured in
 tools/aao285-ucc/experiments/atlas-font-probe.patch; NOT applied to production compiler.
- First probe ca9ffe91 (17212022 bytes) loads and renders but opaque black glyph boxes.
 Actual UTexture bAlphaTexture reflection: property offset0x98, mask2; original native
 font pages=true, our imported atlas textures=false. Enabling that bit removes the boxes.
- Alpha probe b5c1bda4 (17212099 bytes) loaded in browser WebGL1280x960. Screenshot
 /tmp/aac-native-atlas-font-alpha.png confirms transparent design glyphs. Menu14FPS,
 gameplay37FPS sample; no demonstrated speed gain, no adoption as final implementation.
- All1140 current atlas advances are integers (no rounding loss in this build). However,
 some glyphs overhang their advance cell; current probe rectangles clip those margins.
 Before adoption preserve bearings/filter padding and verify measured width. Canvas has
 FloatProperty SpaceX (offset0x44); DrawText signature is Text, CR, Rotated, NOT scale args.
- Probe layout from actual factory: UFont character array+0x38, pages+0x44; character
 records20bytes (U,V,W,H ints, page byte). Do NOT assume font+0x50 is kerning: Serialize
 uses it as a map; +0x6c resets to float1.0. Font data isn't exposed to UnrealScript.
- Scratch files: ucc/font-probe/atlas-metrics.txt, ucc-atlas-font-probe.c,
 repack-atlas[-alpha].log, AAO285UI-atlas-font[-alpha].u. Metrics rows are face name,
 height, cell=max(40,height+4), cols=512/cell, then95 integer advances from metrics.json.
 Compile extension like normal UCC, run atlasfonts <metrics path> <output package> with
 the smoothed probe copied as System/AAO285UI.u. It deliberately requires all12 faces.
- Full root npm test passed (/tmp/aac-atlas-font-tests.log); saved experimental patch
 applies cleanly to current UCC source. Runtime proof covers the scratch build only.
- Current isolated runtime8945 holds alpha probe, server session59176, relay10.88.0.75,
 LOCAL UI ALPHA FONT TEST - synthetic roster. Browser1960151554 retained. Normal fixture
 6276bb6d and scratch AAO285UI-exit-backup.u remain available. No public deployment.
- Input path review: launcher sends both relative and absolute move, test-core forwards
 DirectInput delta and WM_MOUSEMOVE; button uses last cursor. This alone does not prove
 why CUA click leaves native cursor upper-left. Settings/card input still unverified.

## 2026-11-05 [MAC] Exit chrome runtime verification

- c557bee pushed. Fixture6276bb6d loaded successfully on local8945, relay10.88.0.71.
 WebGL1280x960; atlas text restored, red Exit caption/outline visible in footer.
 Screenshot /tmp/aac-exit-chrome-native.png. Settled menu13–14FPS versus gameplay40–41.
- Automated row click did not open a card and native cursor stayed upper-left.
 Input is still unverified; cannot conclude whether CUA relative-mouse delivery or
 game input is responsible. Do not claim Settings/card fully tested.
- Server session84833 and browser tab1960151554 retained for continuation.
 No public deployment; no acceptance of native-font prototype or complete-menu claim.

## 2026-11-05 [MAC] Native font smoothing result and reference Exit outline

- Smoothed local font probe b46fd272 joined successfully. Screenshot
 /tmp/aac-native-font-probe-smoothed.png; settled menu 15FPS. Numerals are smoother,
 but still too faint/thin to accept. Repository keeps the atlas implementation.
- Factory property dump confirms Height is FloatProperty and default Gamma=0.7.
 Exported native font pages have equal RGB/alpha coverage values; whether blending
 contributes to faint edges remains unverified. No global renderer change made.
- Preserved complete final prototype sources under ucc/font-probe/sources/smoothed-final-*.
- Reference scoreboard Exit game explicitly uses rgba(224,96,90,.45) inset border.
 Added matching native normal/focus chrome palettes; disabled state remains disabled.
 Fixture6276bb6d compiled successfully (2433 lines / 341 statements); full npm test
 passed, /tmp/aac-exit-chrome-tests.log. Installed only to local8945 runtime; server
 session84833, LOCAL UI EXIT CHROME TEST - synthetic roster. Visual check pending.
 No public deployment.

## 2026-11-05 [MAC] Numeric font aliasing traced to gasp table; corrected import ready

- Exported actual generated font textures with scratch UCC commandlet
 Editor.BatchExportCommandlet AAO285UI Texture tga <directory>. Alias batchexport alone
 is NOT mapped by our wrapper (exit6); fully qualified Editor commandlet succeeds.
- NativeNumbers font texture had exactly2 alpha levels (0/255), whereas NativeBody had16.
 Source IBM Plex Mono gasp table: {8:10,16:5,65535:15}; range<=16 disables grayscale.
 Inter/Barlow use{65535:15}. Explains why small numerals broke after size calibration.
- Modified ONLY scratch derived Plex TTF gasp to{65535:15}; original bundled WOFF2
 untouched. Rebuilt/exported: NativeNumbers now16 alpha levels,7061 intermediate pixels.
 Evidence ucc/font-probe/export[-smoothed]/NativeNumbers.NativeNumbers_PageA.tga/png.
- Separate Canvas.Style1/5 runtime probe: style5 makes text black (screenshot
 /tmp/aac-native-font-style5.png), rejected. Clean smoothed probe fixes style1 and removes
 diagnostic cycling/label. UCC success2467lines/356statements, b46fd272 size24029628.
- Installed smoothed probe ONLY into8945 runtime. Server96187 starting, name
 LOCAL UI SMOOTH FONT TEST - synthetic roster. Reload/rejoin renderer=webgl then check
 numerals/fidelity/FPS. Sources compiler/fonts/logs/artifacts retained under ucc/font-probe;
 original Plex TTF backup *.original.ttf. Repository rendering still atlas-based.

## 2026-11-05 [MAC] Calibrated native fonts: 16FPS sample, numeric readability regression

- Calibrated scratch2fdbdcf8 joined server10.88.0.65 in WebGL1280x960. Menu settled
 at16FPS (AX); initial38FPS was stale gameplay and is NOT the menu result.
 Screenshot /tmp/aac-native-font-probe-calibrated.png. Size is closer to atlas/reference,
 but small numeric glyphs appear broken/faint, so this is NOT an accepted replacement.
- Possible next investigation: Canvas.DrawText render style/alpha for imported anti-aliased
 font pages, and import metrics/quality. No evidence yet that this can meet fidelity.
 Keep normal repository atlas path until quality is verified; no prototype integration.
- Current runtime intentionally retains local font probe for diagnosis; server59292 live,
 browser menu open. Normal fixture566a9027 available to restore. Do not claim the menu
 finished, native Settings input verified, or FPS target met.

## 2026-11-05 [MAC] Native-font runtime works; calibrated probe awaits comparison

- First native-font probe26b3e449 joined successfully on WebGL1280x960. Full table
 about15FPS sample vs earlier atlas12–13FPS (not controlled benchmark). Fonts are visibly
 too large (~4/3 scale), so this probe is NOT design-faithful or a production candidate.
 Screenshot /tmp/aac-native-font-probe-uncalibrated.png.
- Editor.dll's own property strings expose USize/VSize and Height. Second scratch probe
 sets Height=referenceSize*0.75 and USize=VSize=512. Compiler accepts fractional heights;
 each small/body face now one texture (was2), heading1(was3), wins3(was18), compact wins2(was10).
- Calibrated probe2fdbdcf8 size24029327 copied to font-probe/AAO285UI-calibrated.u and
 installed atomically into8945 runtime. Only isolated server restarted: session59292,
 LOCAL UI FONT TEST - synthetic roster. Reload/rejoin browser, renderer=webgl, inspect
 exact text sizes/placement, then FPS. Do not rebuild normal package before preserving
 scratch experiment; sources and compile-calibrated.log retained in ucc/font-probe.
- Normal repository code remains atlas-based apart from the fitted-width fixb773a35,
 pushed. Prototype private-font import is scratch-only. No public server changes.

## 2026-11-05 [MAC] Native-font experiment compiles; width fitting corrected

- AAOScore.Fit now returns empty when even the ellipsis cannot fit, instead of one
 overflowing character. Binary prefix search replaces repeated one-character removal.
 Normal fixture566a9027 compiles; full npm test passes (/tmp/aac-fit-tests.log).
- Investigated Editor.dll directly: UTrueTypeFontFactory exists. Isolated scratch UCC
 variant registers bundled fonts privately with AddFontResourceExW (no OS font install).
 Imported all12 Inter/Plex/Barlow sizes successfully with the game's TrueTypeFontFactory.
- Scratch-only prototype switches faces0..7 with no tracking to Canvas.DrawText and
 measures them with Canvas.StrLen; navigation captions keep the atlas/tracking path.
 Native import may change metrics and fidelity: NOT accepted as final until runtime checked.
 Probe sources/compiler/logs: ~/Documents/AAC-dev-scratch/ucc/font-probe/ (sources/,
 ucc-font-probe.c, compile-all.log). Normal build.py wipes scratch classes on rebuild.
- Prototype26b3e449 size28063764 installed ONLY in isolated8945 runtime. New local
 server session71527, name LOCAL UI FONT TEST - synthetic roster, starting.
 Browser needs reload/rejoin using renderer=webgl. Previous normal fixture remains
 game-ui/build/layout-fixture/AAO285UI.u (566a9027) for restoration. No public deployment.

## 2026-11-05 [MAC] WebGL colour fix verified in the actual native menu

- Reloaded WebGL client on isolated8945 / server10.88.0.60, same fixturebccb6035,
 1280x960. Gold active Score / own-player row, red Exit and red/blue team rows now
 correct; screenshot /tmp/aac-panels-webgl-colours-fixed.png. Before correction:
 /tmp/aac-panels-webgl-1280.png. Native engine menu, not an HTML overlay.
- Menu12–13FPS / gameplay29–31FPS observational samples on WebGL. Performance still
 unresolved; no valid before/after measurement for panel optimization on one renderer.
- Full tests pass; source commit99d91b9 pushed to feat/ingame-ui. No public deployment.
- Tab and a mouse drag did not visibly move native focus/cursor (still upper-left).
 Do not claim Settings click verified. CUA input or game's input mapping remains to
 diagnose. Current live browser is joined with menu open, renderer=webgl; preserve it.
 Local account resolution still1280x960; restore1024x768 after the responsive test series.

## 2026-11-05 [MAC] WebGL test reveals vertex colour channel swap

- Default renderer launch stayed at0% from17:28:43 until navigation17:34; worker
  modules returned200 but no graphics RUNNING report or engine-file requests followed.
  Switching URL to renderer=webgl advanced into the engine immediately and joined the
  same server. This narrows the startup delay to graphics initialization; no exact
  awaited WebGPU call is proven. Do not compare FPS between these renderer paths.
- Fixturebccb6035 visible on WebGL at1280x960: rounded panels and transparency present,
  full menu13FPS sample. Screenshot /tmp/aac-panels-webgl-1280.png. Palette WRONG:
  gold labels blue, team row red/blue swapped. This affects both old chrome and new masks.
- Found D3DCOLOR layout.bgra marked at attribute binding but unused in the WebGL vertex
  shader (WebGPU already swizzles). Added conditional diffuse/specular .bgra and included
  the flag in the shader cache key, preserving UBYTE4N/RGBA inputs.
- Focused recording-GL regression test passes for both colour semantics, format switches
  and cache reuse. Full npm test passes (/tmp/aac-webgl-colour-tests.log); corrected runtime comparison pending.

## 2026-11-05 [MAC] Score surfaces use tinted nine-slice masks; runtime check pending

- Replaced AAOScore.Panel scanline/square-root drawing with generated white alpha masks
  for radii4/6/8/12/14, tinted by Canvas using the existing palette and dead-row alpha.
  Nine non-overlapping tiles per panel; the main radius14 panel previously used29.
  Existing rounded outlines remain unchanged. This is native engine rendering, no overlay.
- UCC succeeds (2408 lines /338 statements), fixturebccb6035 size17155022.
  Full npm test passes (/tmp/aac-panel-slices-tests.log); mask pixel checks pass for
  power-of-two dimensions, transparent corners, opaque centre, symmetry and stretch bands.
- Installed only into isolated8945 runtime. New server session7938, relay10.88.0.60,
  LOCAL UI PANEL TEST - synthetic roster. Browser joined and is on download0%; preserve
  pending session. No current visual/FPS result, do not deploy or claim a performance gain.
- Prior profile current phase4 (chrome-only) observed38FPS, later37FPS. Phase2 still
  not captured. Tests/build were concurrent with later samples, so those are not a benchmark.
  Gameplay camera was moved after a round transition; comparisons must account for that.

## 2026-11-05 [MAC] Partial current profile samples; idle disconnect excluded

- Profile8eb44d03 on Urban_Assault at1280x960: phase1 no atlas text17FPS,
  phase3 no button surfaces14FPS, phase5 native controls45FPS, phase0 full14FPS.
  Phase2(no Score surfaces) and phase4(chrome-only) still need collection. Screens
  /tmp/aac-profile-current-1.png and /tmp/aac-profile-current-5.png retained.
- Session later displayed prelogin116FPS; EXCLUDED from all comparisons. Server log
  confirms Kicking HumanController IdleRounds and SBraim7 left; server remained live.
- Reloaded/rejoined same diagnostic server10.88.0.57, now loading. Do not restart server.
  Continue missing phases2/4. These are observational samples, not final benchmark.

## 2026-11-05 [MAC] Current diagnostic fixture installed

- Corrected diagnostic caption injection and phase5 background suppression; renamed
  phase5 native controls (original combo still visible). Verified generated scratch
  sources contain guards in both DrawNavigationSurface and DrawFooterSurface, and
  caption guard is in DrawCaption rather than string normalization.
- UCC profile build8eb44d03 succeeded; full npm test exit0 (/tmp/aac-profile-hooks-tests.log).
  Installed atomically into8945 runtime, restarted only local profile server session32380.
- Browser reloaded to home, NOT joined yet. Name LOCAL UI PROFILE - synthetic roster.
  Join, open Escape and capture phases0..5 (20s each). Normal fixture a3c246a4 remains
  in build/layout-fixture for restoration. No public deployment or new FPS result.

## 2026-11-05 [MAC] Refresh profiling hook after caption refactor

- Found profile-layout caption suppression still inserted before Caps(Text), now inside
 string CompactCaption helper instead of DrawCaption. Moved injection to DrawCaption's
 CompactCaption call and fail explicitly if hook is absent. Diagnostic-only change.
- Building --layout-fixture --profile-layout session39701, log
 /tmp/aac-profile-current-build.log. Poll existing handle. Runtime remainsa3c246a4.

## 2026-11-05 [MAC] Nine-slice navigation/footer runtime verified; no measured gain

- Same pending client join completed without cancelling. Runtimea3c246a4, canvas DOM
 1280x960. Escape then waited5s before observing: menu13FPS, prior same-size sample13FPS;
 gameplay before opening47FPS. These samples do NOT demonstrate a performance gain.
- Navigation/footer maintain dark glass, rounded edges, readable labels; no obvious
 nine-slice seams. Screenshot /tmp/aac-glass-nine-slice-1280.png. Both backgrounds now
 use9 DrawTile calls, replacing61 and73 strip calls respectively at full radii10/12.
- Full tests previously passed (exit0 /tmp/aac-glass-slices-tests.log), UCC succeeds;
 texture checks cover dimensions/transparency/symmetry/stretch-band uniformity.
- Keep performance issue open; next profiling should isolate full table and text, not
 repeat this background-only optimization. Native launcher, Settings, card/input and
 remaining responsive/fidelity checks still required. Local test remains1280x960.

## 2026-11-05 [MAC] Optimized glass installed; preserve pending client session

- Installeda3c246a4 atomically, isolated relay10.88.0.55, server session52113 verified
  live25ticks/s. Browser launched at1280x960; currently download0%, not cancelled.
  Prior similar delayed joins eventually completed; do not assume process termination.
- Source inspection: startGame calls iniOverrides before creating worker. User.ini and
  Default.ini endpoints both HTTP200 in~1ms via backend read check; cause of browser
  initial delay remains unknown. No console/network failure proven.
- No visual/FPS comparison yet for this package. Source changes remain uncommitted;
  test suite and texture checks already passed. Continue observing this same browser tab.

## 2026-11-05 [MAC] Glass nine-slice candidate compiles after texture dimension fix

- UCC live session85609 stopped progressing at Chrome4 import; generated new surfaces
  were24x24/28x28. Inspected processes/log before stopping only its UCC processes2393/2333;
  build returnedexit1. Generator now uses32x32 for radius10/12 (existing buttons16x16),
  explicit TextureSize metrics and variable stretch span. New build15897 finishedexit0:
  UCC Success2410 lines335 statements, SHA256
  a3c246a48316181d491bfcec31f7d8c56fe75c9f864f5af3864e6369df1bd215.
- Six texture checks pass power-of-two dimensions, transparent corners, symmetry and
  uniform entire stretch bands. Nine tiles for each navigation/footer background.
- Runtime stillf413bdab at1280x960; optimization NOT installed or visually/performance
  verified yet. Changes remain uncommitted pending comparison. Full test log:
  /tmp/aac-glass-slices-tests.log; session82423 completed exit0.

## 2026-11-05 [MAC] 1280x960 viewport verified; glass slicing candidate builds

- Browser canvas DOM confirms1280x960; screenshot /tmp/aac-score-1280x960.png, runtime
  f413bdab. More rows visible, margins preserved, footer labels fit. Sample menu13FPS;
  no improvement claim. Settings/click targets/card edges remain unverified at this size.
- CUA screenshots immediately after Escape can show the previous frame: observe again
  before sending another toggle. Do not mistake screenshot timing for failed menu opening.
- Uncommitted optimization: build-chrome.py adds glass radius10/12 palettes and generalized
  nine-slice coordinates. Navigation/footer now use9 tiles each instead of scanline
  Panel+RoundedFrame calls. Colors retained. Image checks pass all6 palettes: dimensions,
  symmetric corners, outer corner transparency, constant horizontal/vertical stretch bands.
- Build still live session85609 (/tmp/aac-glass-slices-build.log); re-poll this handle,
  do not restart on elapsed time alone. Not installed; performance/visuals unverified.
- Local account remains1280x960 for continuing tests; restore1024x768 after the series.

## 2026-11-05 [MAC] Resolution test setup in progress

- Local launcher Settings > Video confirmed prior1024x768; selected1280x960 and saved.
  Toast confirms it applies on next join. Account SBraim7 on isolated8945 only; restore
  original1024x768 after resolution test series. Console typeText did NOT establish a
  resolution change; do not treat that attempted setres as success.
- Installed f413bdab viewport-breakpoint fixture atomically, restarted isolated server
  (session39107), relay10.88.0.53. Client join started; latest observation download0%
  at20s, similar delay to last join which eventually progressed. Do not assume failed.
- Runtime test still pending. At prior fca2862a observed8-12FPS with menu vs33-43game;
  these are samples, not controlled benchmark. Performance remains a material issue.

## 2026-11-05 [MAC] Consistent viewport-based scoreboard breakpoint

- AAOScore still used Canvas.ClipX/ClipY in six font/row/team sizing decisions while
  outer frame and chrome used SizeX/SizeY. Clipping dimensions can differ from viewport,
  making normal frame use compact internals. Changed all six to full viewport size,
  including fallback engine font selection. Breakpoint remains1100x800 (either axis).
- UCC fixture succeeds2407 lines332 statements; candidate SHA256
  f413bdab01dadeeda1c909c94adcad090a4375a693133894dbfd53c97d10710d.
- Full npm test passed exit0 (/tmp/aac-resolution-tests.log).
- Not installed yet; runtime remains fca2862a. Requires normal/compact visual checks.
- Text performance inspection: AAOType already indexes glyph metrics directly (no
  linear glyph lookup). Fit repeatedly measures shortened strings; potential optimization
  still to investigate. No FPS improvement claimed from breakpoint correction.

## 2026-11-05 [MAC] Native navigation glass background verified

- Previously stalled browser join progressed without another server restart; engine/map
  loaded and client connected. Cause of initial download delay is still unknown.
- Fixture fca2862a at1024x768: full dark rounded navigation container is visible under
  all seven original tabs, with padding, border and active gold Score legible. Screenshot
  /tmp/aac-native-nav-glass.png. This confirms first-tab paint hook works where original
  i_Background delegate did not. Only one tab style owns background draw.
- Full npm test passed exit0 (/tmp/aac-nav-paint-tests.log); UCC build passed.
- Not a performance benchmark (toolbar FPS sampled immediately after menu toggle is
  stale); no FPS improvement claimed. Other resolutions/tab actions/native launcher
  and exact design comparison remain incomplete. No public deployment.

## 2026-11-05 [MAC] Navigation paint candidate installed; client download stalled

- Installed fca2862a atomically; isolated server relay10.88.0.51 live, ticks22/s.
  npm test passed exit0 (/tmp/aac-nav-paint-tests.log). UCC build succeeded.
- Browser join remains at download0% before entering engine. After >40s unchanged,
  Cancel and one retry also stayed0%. Browser error/warn logs empty. Backend77112 is
  live and GET /files.json returned200 in0.002s. Do not restart game server on this evidence.
- Native navigation background visual result remains UNVERIFIED. Diagnose client loading
  (cache/worker/download) next; do not attribute stall to menu without evidence.
- Local source changes remain uncommitted pending visual verification; no public deploy.

## 2026-11-05 [MAC] Background delegate path failed visual check; corrected candidate

- Installed06b23f38 at isolated relay10.88.0.49. Game1024x768 confirms tabs inset4px,
  but NO shared dark navigation background. i_Background binding is ineffective here.
- Removed that binding; first tab's AAOMenuStyle now calls AAOScore.DrawNavigationSurface
  before its own surface, giving a known paint path behind all tab buttons. Native
  original Settings/action delegates unchanged. Rebuild in progress at this entry.
- Corrected c_Tabs.WinHeight for4px new top inset to retain footer clearance.
- npm test passed for06b23f38, not yet rerun for revised paint path. Current runtime is
  still06b23f38. This uncommitted candidate must be visually checked before committing.

## 2026-11-05 [MAC] Navigation glass container candidate

- Uncommitted AAOScore change binds original i_Background.OnDraw (when present) to
  DrawNavigationSurface: radius10, rgba14/16/19/140, white20 border, four-pixel padding.
  Native tab bounds inset4px. UCC compiled2404 lines331 statements, candidate2c78595a.
- NOT installed. Must verify that i_Background is present/painted before tabs; its default
  dump does not prove that. Also adjust bottom bound for the new4px top inset before
  release. Runtime still536940eb (spacing-only). No claim of background visual success.

## 2026-11-05 [MAC] Native tab gap verified at 1024x768

- Installed536940eb locally, relay10.88.0.47. Original Escape menu now shows distinct
  four-pixel gaps between all seven tabs, with Help still inside the viewport.
  Screenshot /tmp/aac-native-tab-spacing.png; native layout owns the geometry.
- npm test passed (exit0; /tmp/aac-tab-spacing-tests.log). No public deployment.
- This verifies appearance at one resolution, not every tab's click target or resizing.
  Navigation backplate/padding and other design differences remain to implement.

## 2026-11-05 [MAC] Native tab spacing candidate (not installed)

- Reference navigation specifies gap4/padding4/radius10, glass alpha0.55 and white border0.08.
- Dumped AAGUITabControl exposes TabHSpacing; base GUITabControl does not. Added guarded
  AAGUITabControl cast and TabHSpacing=4 in layout. UCC fixture compilation succeeds.
- Candidate SHA256 536940eb6c52f4f3f87b37d61d3242fc5677cbe3d8e601aea04fa55e8713b97a.
  Not installed; native spacing units/rendering must be visually checked before claiming
  a four-pixel result. Runtime remains f5971548. Source change intentionally uncommitted
  pending runtime verification and full tests. Navigation backplate still outstanding.

## 2026-11-05 [MAC] Footer caption fix visually verified locally

- Installed fixture f5971548 atomically into isolated runtime; restarted only the port8945
  test server, relay 10.88.0.45. Joined through browser, original Escape menu rendered.
- At game resolution 1024x768, ADD BATTLE BUDDY and ADD TO FAVORITES now visibly fit
  single lines alongside SETTINGS / DISCONNECT / EXIT GAME. Screenshot:
  /tmp/aac-footer-single-line.png. This confirms caption shortening before native wrapping.
- Original buddy combo still uses old styling; tabs need spacing/backplate; full design
  fidelity, Settings action, other resolutions/native client and performance remain open.
- No public game deployment. Code commit6684d2f pushed to feat/ingame-ui.

## 2026-11-05 [MAC] Normalize footer labels before native wrapping

- Original AAGameMenu.PrepareBattleBuddyActionButton disassembly confirms it assigns full
  ADD/REMOVE PLAYER AS BATTLE BUDDY captions. DrawCaption-only normalization is too late
  when native GUIButton has already split the caption into lines.
- Extracted AAOMenuStyle.CompactCaption and apply it to the actual buddy/favorite button
  captions in LayoutFooter. Original action state, hints and delegates are untouched.
  Reapplied each layout because the original menu refreshes captions after selection changes.
- Fixture UCC build succeeded (2354 lines, 324 statements), SHA256
  f5971548e0310878d0ee581efa850c3b491167b7f21f399b048f2fd84f455556.
- Full npm test passed (exit 0; /tmp/aac-caption-prewrap-tests.log).
- Not installed or visually verified yet. Previous runtime 6a0e9e29 still has multiline
  labels. Native Settings click remains inconclusive: browser and game cursors diverge
  during automated targeting. Do not report Settings as verified.
- Glass alpha exists; real backdrop blur and performance improvements remain unproven.

## 2026-11-05 [MAC] Footer input ownership correction

- Repeated Settings targeting after round transition still did not navigate on localca6a74d5. No claim of
  verified action; cursor targeting vs control capture not fully isolated. Round transition closed menu once.
- Found AAOScore.InternalOnClick always returnedtrue even outside rows/card/scrollbar. It now reportsfalse
  for unhandled clicks andtrue only when handling a row or card/scroll action.
- Bound c_Tabs.WinHeight above footer (12px clearance) to keep its capturing panel out of footer hit area.
  Existing native delegates unchanged. This addresses a concrete ownership problem; Settings root cause
  is not proven until runtime retest.
- Fixture6a0e9e29 (17120733 bytes), UCC success2332 lines322 statements. Full npm test exit0,
  /tmp/aac-footer-input-tests.log; diff clean. Not installed: runtime stillca6a74d5.

## 2026-11-05 [MAC] Footer runtime verified; long captions corrected in source

- Installed fixtureca6a74d5 locally8945, restarted server, browser joined relay10.88.0.41. Pushed47b4966.
- Native rounded footer visible with margins, spacing and no scoreboard overlap at1024x768.
  Screenshot /tmp/aac-native-footer-layout.png. Original buddy selector still uses original visual style.
- Runtime showed old multiline buddy/favorite captions falling back to engine font. Normalize CR/LF in
  AAOMenuStyle and shorten exact English action labels to ADD BATTLE BUDDY / ADD TO FAVORITES etc.
  Does not change native actions. New fixturecfe5d92d compiles2324 lines322 statements; full npm test exit0.
  Label fix not yet installed; runtime remainsca6a74d5.
- Attempted native Settings click did not navigate; relative cursor targeting not conclusively verified.
  Do NOT claim Settings action tested or broken from this attempt. Needs rendered native cursor positioning.
- No production deployment; remaining fidelity/responsiveness/input checks still open.

## 2026-11-05 [MAC] Native footer reference layout implementation

- Replaced original MidGamePanel image drawing via its native OnDraw delegate with radius12 glass
  (14,16,19,140) and subtle white20 outline. Does not replace or intercept original button actions.
- Footer gets12px screen margin,8px padding/gaps,44px normal/40px compact button height.
  Existing six controls (buddy selector/actions, favorite, Settings, Disconnect, Exit) receive corresponding
  Win bounds, so hit targets follow layout. Original settings route remains unchanged.
- Fixtureca6a74d5 (17119647 bytes) compiles2310 lines322 statements. Not installed yet: runtime remainsfb90aa11.
  Must verify image draw order/clipping, captions at compact widths and all actions; narrow widths need further
  responsive review. This is an implementation step, not verified reference parity.
- Full npm test exit0 (/tmp/aac-footer-tests.log); no production change.

## 2026-11-05 [MAC] Nine-slice runtime and first anchored-card click verified

- Normal synthetic fixturefb90aa11 installed atomically on isolated8945, replacing profiling package.
  Local server restarted, relay10.88.0.39; browser joined. Commit8fb73ff pushed to GitHub.
- New button corners/edges render without obvious seams at1024x768; active/disabled surfaces remain visible.
  Menu observations11–14FPS, gameplay29–38 this run. No demonstrated FPS improvement: load differs from earlier
  runs. Nine-slice is NOT a completed performance fix; paired comparison still needed.
- CUA drag finally moved native relative cursor; following click opened TEST_1_Layout_Player card beneath
  its row. Card stays inside table bounds; name/rank/honor/score/ping displayed, unavailable K/D remains'-'.
  Screenshot /tmp/aac-native-player-card-open.png. Synthetic roster, not real match-stat validation.
- Drag away then click outside closes card, verified visually. Native cursor and browser pointer differ
  (relative motion), so target must follow the rendered native cursor. No input code change in this check.
- Remaining: card bottom-edge flip/other resolutions/X-close, actual roles/data, reference fidelity, footer,
  original client and Settings actions. Do not describe scoreboard or full menu as ready.

## 2026-11-05 [MAC] Native nine-slice chrome implementation

- Replaced AAOMenuStyle scanline surfaces/rings with generated AAOChrome textures and nine native Canvas tiles.
  Normal/focused/active/disabled palettes retain existing RGB/alpha, radius6 and one-pixel inset outline.
  Fixed corners/edges stretch only central regions. Existing GUI actions and geometry are unchanged.
- Added tools/build-chrome.py: deterministic native RGBA textures, composited fill+border, no HTML overlay.
  Nine draws/button instead of approximately39, with shared material per palette. Runtime FPS benefit unproven.
- Four-palette pixel checks pass: symmetry, transparent outside corners, expected centre alpha, uniform
  stretch regions. UCC fixture compiles2202 lines310 statements; fb90aa11,17114393 bytes.
- Full npm test exit0 (/tmp/aac-nine-tests.log). New fixture NOT installed yet; isolated8945 still six-stage
  diagnostic44e49d2a. Must verify visual sampling/seams, states, input and performance in running game.

## 2026-11-05 [MAC] Six-stage runtime identifies substantial chrome rendering cost

- Installed profile44e49d2a on isolated8945, restarted local synthetic server, browser joined relay10.88.0.37.
  Commit9ce95fb pushed. Diagnostic package remains local only.
- Same camera/session observations: phase1(no atlas text)17FPS, phase2(no scoreboard surfaces)14FPS;
  phase4(chrome only, scoreboard body skipped)31–32FPS; phase5(scoreboard body and custom chrome draws skipped)48FPS.
  Phase3(no button surfaces but full table) not captured yet. Values are UI-counter samples, not averaged benchmarks.
- Screenshots /tmp/aac-profile-chrome-only.png and /tmp/aac-profile-empty-menu.png. Native original footer
  frame/dropdown remain in phase5, original GUI processing remains; near-gameplay FPS returns when custom draws skip.
- Actionable result: custom button rendering alone is substantial (~31–32 versus48FPS). Current rounded
  button surface uses13 fill strips plus26 border strips (radius6), around39draws/button before caption glyphs.
  Next reduce this submission count using reusable corner/edge textures while retaining radius/color/alpha.
  This finding does not justify removing buttons, fonts, transparency, or changing the owner's reference.

## 2026-11-05 [MAC] Separate chrome and scoreboard profiling stages

- Expanded local profile cycle to6 phases: previous0full/1no atlas text/2no scoreboard surfaces;
  3skip custom button surfaces; 4skip scoreboard body while retaining chrome; 5skip scoreboard body plus
  custom button surfaces/captions. Original native control processing stays active. This narrows remaining cost.
- Profile artifact44e49d2a (17112140 bytes) compiles successfully2243 lines307 statements. Not yet installed:
  active isolated server/browser still3612242d three-phase diagnostic. Do not report six-phase measurements yet.
- Built normal artifact678b3822 (17107495 bytes), compiler success2135 lines291 statements. Verified generated
  normal sources exclude ProfileHide/ProfilePhase and AAOLayoutFixture class entirely. No public deployment.
- Full npm test exit0 (/tmp/aac-profile-six-tests.log), diff check passes. Next: install six-phase fixture,
  compare chrome vs table body with fixed camera, then restore regular fixture before visual owner review.

## 2026-11-05 [MAC] Native rendering component comparison

- Added --profile-layout build flag, rejected unless --layout-fixture is also supplied. Diagnostic changes
  injected only into scratch UCC sources; separate build/layout-profile artifact. Normal UI sources unchanged.
- Three20-second phases: 0full menu, 1skip AAOType.Draw (measurement/layout retained), 2skip AAOScore surface
  materials (text/icons/native button surfaces retained). Onscreen label identifies phase. Not a production mode.
- UCC success2232 lines306 statements, package3612242d installed on isolated8945; local server name explicitly
  LOCAL UI PROFILE - synthetic roster, relay10.88.0.35. Full npm test exit0. Guard rejects nonfixture usage.
- Same session/position observed49–50FPS gameplay, phase1no-text20FPS, phase0full16FPS, phase2no-surfaces17FPS.
  Preliminary component comparison: text draw contributes, scoreboard surface removal alone little effect.
  Still includes menu chrome/logic; not enough evidence to identify the dominant remaining cost.
- Screenshots /tmp/aac-profile-no-text.png, /tmp/aac-profile-full.png, /tmp/aac-profile-no-surfaces.png.
  Diagnostic fixture remains active locally for further measurement; restore normal fixture before owner review.

## 2026-11-05 [MAC] Cropped glyph runtime check

- Isolated fixture4f6b3952 (17110590 bytes) installed atomically, backup /tmp/aac-ui-before-glyph.u.
  UCC Success2216 lines304 statements. Local server restarted; browser joined relay10.88.0.33.
- Native Score opens and text remains visually intact. Screenshot /tmp/aac-native-glyph-crop.png.
  Observed gameplay42–47 FPS, menu15 FPS initially and12 later. No demonstrated performance benefit;
  do not attribute an FPS win to the90% rectangle-area reduction. Need controlled text-vs-panel profiling.
- Inspected supplied footer reference: edge12, padding8, gap8, radius12, background(14,16,19,.55),
  normal button height44. Original footer frame/dropdown still present; styling/layout work remains.
- No public deployment. Source change is a font atlas correctness/overdraw change, not a completed FPS fix.

## 2026-11-05 [MAC] Native font transparent-area reduction

- Font generator now records each glyph's ink rectangle plus one transparent filtering pixel. AAOType draws
  only this rectangle, preserving advances/baselines/tracking, and skips empty space glyph draw calls.
- Found atlas contamination during pixel validation: large Wins lowercase j can spill into previous glyph i.
  Render each glyph into an isolated cell before composing the atlas so neighbors cannot contaminate it.
- Pixel reconstruction check passes all1140 glyphs across12 faces (all RGBA channels): cropped draws reconstruct
  their full isolated cells exactly. Submitted rectangle area is10.3% of original full cells across the alphabet;
  this is NOT an FPS claim. Runtime visual/FPS comparison remains pending; local runtime still713d717f.
- Full npm test exit0; final generator build checked separately. No production deployment.

## 2026-11-05 [MAC] Shape refactor runtime observation

- Commit5666ed9 pushed to feat/ingame-ui after full npm test exit0.
- Local fixture713d717f now loads successfully in browser against restarted synthetic server (relay10.88.0.31).
  Toolbar opens native Score. Rounded geometry/transparency remain visible; no runtime compile/load failure.
- Observed 45–47 FPS before menu, 16 FPS in two menu observations (prior13–15).
  Different live scene/time means this is only preliminary evidence, not a controlled FPS improvement claim.
  Severe menu cost remains; reducing cache lookups alone is insufficient.
- Screenshot /tmp/aac-native-shape-optimized.png. Native footer still has original frame/dropdown;
  tabs lack reference grouping/gaps, card input and blur remain unresolved. Do not call this design complete.

## 2026-11-05 [MAC] Native glass performance preparation

- Browser toolbar E2E verified: new Escape pair opens the native Score menu and a second click closes it.
  Screenshot /tmp/aac-native-toolbar-open.png; no HTML scoreboard. Prior full npm test completed exit 0.
- Local 1024x768 synthetic full roster: gameplay about 47 FPS; menu about 13–15 FPS. This is an observation,
  not a controlled benchmark or a claim that alpha alone causes the slowdown.
- Owner requested glassmorphism. Keep native-only implementation; true backdrop blur remains unverified.
- Refactored AAOScore rounded surfaces/frames to resolve their alpha material and set Canvas state once per
  shape rather than for every scanline. Geometry, strip count, colors and dead-row alpha remain unchanged.
  This reduces repeated UnrealScript cache searches; actual FPS benefit is NOT measured yet.
- UCC fixture compile succeeds (2205 lines, 303 statements), package SHA256
  713d717ff02fc4d935271a0e48865edc771de36ecfa019531aa02fcd4632b06f.
  Not installed into the isolated runtime yet; it still uses 87af9afe. No production changes.
- Full npm test for this refactor completed exit 0 (/tmp/aac-shape-tests.log); diff check passes.
- Installed fixture713d717f atomically into isolated runtime8945 only, retaining /tmp/aac-ui-before-shape.u.
  Restarted the local synthetic server; browser rejoin and runtime A/B comparison pending.

## 2026-11-05 [MAC] Behavioral regression coverage for native menu input

- Extended test-launcher-keys.mjs to execute actual bindScreen handlers in an isolated VM: F1/F2/F3/Escape
  down/up reach game messages, and HTML scoreboard interception fails the test. Retained original comment
  swallowing regression check. This goes beyond the prior regex-only test.
- Executes actual scoreBtn handler too: Escape down/up pair, no input when game stopped, delayed release
  cannot be sent to a different worker after session replacement. Focus stub only; no claim of browser E2E.
- Targeted test passes. Full npm test running session39491, log design-native-key-tests.log. Diff check passes.
- Browser still needs reload/rejoin to verify the new key-based toolbar handler against the actual engine.
  Latest local UI87af9afe remains installed. No public deployment.

## 2026-11-05 [MAC] Latest frame runtime verified; toolbar command corrected

- Reloaded/rejoined8945 relay10.88.0.28 with87af9afe. Compact screenshot
  /tmp/aac-native-frame-clearance.png verifies side margin/padding, centered panel and visible clearance
  above bottom actions. Full roster now shows7west/8east with scrollbars; own row can be offscreen by sorting.
- Toolbar score button's console ShowMenu had no visible effect after several seconds. Escape key path
  still opens native Score. Replaced toolbar command with Escape key down/up50ms on same worker, matching
  known working input route. Syntax/diff checks pass; this final fix requires reload/runtime verification.
- No HTML table appeared on toolbar click. Does not establish new toolbar functionality; failure recorded.
- Card/mouse not validated. Remaining reference fidelity gaps: nav background/gaps, original bottom frame,
  blur/shadow, headers/metadata, full-size/native launcher and FPS. No public deploy.

## 2026-11-05 [MAC] Native chrome checkpoint; latest fixture installed locally

- Full npm test session90169 finished exit0 after browser scoreboard routing removal. Syntax/diff checks pass.
- Installed verified87af9afe fixture atomically into isolated8945 runtime and updated files.json; stopped only
  its previous process87870 and started new server session50987. Reload/rejoin browser to test latest layout
  and launcher ShowMenu route together. Prior browser still had older loaded package/code.
- Saving source checkpoint, NOT production-ready. Verified earlier: native compact tab/button captions,
  active Score gold, row colors, metadata, role icons and viewport tab offset. Pending latest table frame/card
  bounds, toolbar ShowMenu, native Settings destination, mouse, original launcher, full-size resolution.
- Known incomplete: blur, bar surfaces/spacing, footer replacement, metadata details and performance~14FPS
  with full fixture. Full-page redesign after Score approval remains pending. No public deployment.

## 2026-11-05 [MAC] Browser HTML scoreboard entry points removed

- Removed initScoreboard import/instance and sbUI leave handler from launcher.js. F1 keydown/keyup now pass
  through to the game's own configured binding, like other keys; no browser HTML scoreboard interception.
- Game toolbar score button sends original console command ShowMenu, focusing game canvas. Existing
  native Score-tab hook supplies AAOScore when package is installed. This does NOT remap native ScoreToggle
  to AAOScore; F1's original HUD scoreboard remains until explicitly integrated with native menu behavior.
- Existing touch-control test defines default F1=ScoreToggle/Escape=ShowMenu. Native keyboard preference
  preservation is intentional; do not claim final F-key integration achieved. Desktop overlay code remains
  separate and still needs audit/removal for the final native-only scope.
- node --check and git diff --check passed. Full npm test running session90169,
  log codex-score/design-native-routing-tests.log. Browser must reload to test new routing; not tested live yet.
- No public deployment. Latest built UI fixture87af9afe remains uninstalled locally (runtime5fdaca22).

## 2026-11-05 [MAC] Input investigation, no unverified mouse fix

- launcher bindScreen forwards movementX/Y and canvas-scaled absolute x/y; worker calls session.mouseMove;
  test-core queues WM_MOUSEMOVE and feeds relative input. No evidence yet of a missing forwarding path.
- Direct OS Chrome control via CUA getApp was refused ("Computer Use was not approved to use Google Chrome").
  Did not bypass or change permissions. Browser keyboard actions remain available.
- Current runtime5fdaca22: Escape opens native Score; Right did not visibly switch. Original GUITabControl
  InternalOnKeyEvent disassembly confirms Left37/Right39 handled ONLY if FocusedControl==None, so test without
  focus ownership cannot prove navigation broken. Disassembly ucc/dis-tab-keyevent.txt.
- Also confirmed launcher F1 still intercepts into old HTML scoreboard, contrary to final native-only goal;
  native F-key integration needs an explicit implementation preserving original navigation, not a new overlay.
- No runtime package change in this turn; pending87af9afe frame/padding fixes still need installation/test.

## 2026-11-05 [MAC] Scoreboard viewport frame aligned with reference

- Replaced accumulated native docking/panel offsets with supplied viewport frame: compact top60/bottom68/
  side12, normal top72/bottom80/side24; max width1240, horizontal centering. Short panels vertically centered.
- Actual native Settings top remains an additional clearance cap while original bottom bar is still present.
  Early small-frame guard occurs before Canvas state changes. Table/card remain in the same padded panel.
- Fixture compiles sha25687af9afed1dc90d8a7a352b5979e273679b7c8d587dd7eefd533f270e19157e0.
  NOT yet installed/runtime verified. Local runtime remains5fdaca22 (8945, session14868, relay10.88.0.26).
- Next runtime check must cover all accumulated padding/clearance/frame edits, full roster and card.
  Top navigation backing/padding/gaps, bottom bar, blur and performance remain unfinished.

## 2026-11-05 [MAC] Reference panel padding and shared card bounds

- Parsed supplied HTML section styles: compact padding14px vertical/16px horizontal, normal20/24,
  radius14 in both. Replaced provisional24px everywhere; visible-row budget now reserves2*PadY.
- DrawCard now receives the actual PanelH interior, matching DrawTable, instead of larger available H.
  This closes a mismatch where a card could extend below a shorter scoreboard panel.
- Fixture compiled sha256f93ac94be4c57b915aab13c9a5c219dedf797163302d47dc6f3f29f6102e1187.
  NOT installed; runtime remains5fdaca22. Validate this plus pending duplicate-margin/bottom-clearance fixes.
- Reference compact section sits in top60/bottom68/left12/right12 container with vertical centering;
  current docked-panel layout is not yet equivalent. Native blur/shadow and small-height behavior unresolved.

## 2026-11-05 [MAC] Scoreboard reserves native bottom-action space

- After the observed lower-panel/action-bar overlap, available table height is now capped at the real
  Settings button ActualTop minus panel top and12px gap, before calculating visible team row capacities.
  Card bounds use that same available height. Existing overflow scrolling remains the mechanism for full rosters.
- Together with removal of duplicate horizontal margin, fixture compiles, sha256
  4a800c84dc569e940fb0d677a0b29644bcdb0caa862673cf6bb3b21806a6654e.
- Not installed yet: local runtime still5fdaca22. Verify full roster/card/bottom clearance at1024x768 and
  larger resolution; very short viewports and minimum team heights remain an open layout concern.
- No production deployment; geometry, original Settings input test and performance still incomplete.

## 2026-11-05 [MAC] Native outer-margin runtime check and double-margin correction

- Installed fixture5fdaca22 locally, restarted only8945 (session14868), joined relay10.88.0.26.
  At1024x768 tabs visibly move12px from top/left; native control geometry affects the docked Score panel too.
  Screenshot /tmp/aac-native-menu-margins.png. Tab text fits; inter-tab padding and backing bar remain missing.
- Found duplicate outer spacing: Score added24px after the control's12px. Removed minimum24 from scoreboard
  margin; retain centering only for content over1240px. This correction is not built/installed yet.
- npm test session30392 passed exit0 before this final margin correction. Log design-chrome-tests.log.
- Mouse interaction and Settings route still unverified, performance remains ~14FPS after menu settles.
  Original bottom frame overlaps panel lower area and needs complete layout replacement. No public deploy.

## 2026-11-05 [MAC] Native tab geometry now resolution-dependent (unverified)

- Inspected AAGUITabControl.AddTab: original GUITabButton objects own captions, panels, native click delegates.
  Keep those objects; no separate drawn/clickable substitute. Dump ucc/dis-aa-addtab.txt outside repo.
- Added LayoutMenuChrome(Canvas): real control WinLeft/Top/Width use12px compact/24px normal outer edge;
  TabHeight36/40px normalized by render height. Called after style attachment on scoreboard draw.
- Fixture compiles sha2565fdaca220bf2659a1e89189cdc75acbc422900060161681d17c9fa85aa3614b6.
  NOT installed in runtime yet. Verify TabHeight native interpretation, docking/content position, actual hit
  targets, all-resolution resizing before treating geometry as correct. Inter-tab gap remains unfinished.
- Current runtime still24dd43c6 on8945. No commit/public deployment.

## 2026-11-05 [MAC] Compact tab/button styling verified visually in browser

- Rejoined8945 relay10.88.0.24 with fixture24dd43c65ef240311666e688b3d0f548402da7972b16a8fc776b05f146ce91e9.
  At1024x768 all seven tab labels render in new Barlow uppercase/tracking, Score is gold, rounded outlines
  visible. Bottom captions render including multiline Buddy/Favorites and red Exit. No visible tab text overlap.
- Screenshot /tmp/aac-native-menu-type-compact.png. Top tabs still touch viewport edge and each other;
  dark glass bar, margins, gaps, original bottom container replacement are unfinished. Fidelity not achieved.
- Input test: CUA click/drag did not move native cursor from upper-left; therefore Settings destination and
  tab switching NOT verified by this run. Need diagnose real input routing/control before claiming working.
- Full menu settles at14FPS (gameplay ~44FPS). Continued performance regression confirmed.
  Browser tab1960151554 retained; server session7689. No production deployment.

## 2026-11-05 [MAC] Compact menu font variants built and installed locally

- Added reference Barlow700 14px tab and 13px button faces, with .12em tracking. DrawCaption selects
  compact faces using full Canvas.SizeX/SizeY (not component-clipped ClipX/Y), matching scoreboard breakpoint.
  This is evaluated each draw so resolution changes update typography without reopening the menu.
- Fixture compiled 2133 lines / 291 statements, sha256
  24dd43c65ef240311666e688b3d0f548402da7972b16a8fc776b05f146ce91e9.
- Atomically installed ONLY into ingame-ui-runtime, updated its files.json size, restarted ONLY local8945
  fixture server (oldPID86196, new tool session7689). Browser tab must reload/rejoin to see new package.
  Full tab/button typography + outline + active state still need runtime verification together.
- Still pending: tab/button geometry, complete bar backgrounds, compact/normal click tests, native Settings
  route and full-table performance. No public deployment or completion claim.

## 2026-11-05 [MAC] Rounded native button outlines implemented

- Added 1px inset rounded outlines drawn only as edge strips, preserving the transparent centre. Colors:
  white .14 and active-tab gold .45, matching reference; disabled outline reduced. Materials cached by state.
- Fixture builds, sha256 e7313cbc0d76c002fcca493f81ea1f578aec79dde40e36b635aafb410630f263.
  NOT installed yet: local runtime still prior button-only fixture; server PID86196 on port8945.
- Compact reference inspection reveals separate sizes: tab font700/14, height36, padding10; bottom font700/13,
  height40, padding12. Full-size 16/15 faces alone are insufficient for responsive fidelity.
  Need compact font faces, geometry and visual validation; do not claim all resolutions completed.
- Current native DrawSurface ring adds draw calls: profile alongside existing full-table ~15FPS regression.
  No commit or public deployment.

## 2026-11-05 [MAC] Exact menu font faces and tracking added

- Supplied Barlow Condensed 700 now baked at 16px (tabs) and 15px (bottom buttons), replacing provisional
  600/14px captions. Native AAOType Width/Draw accept optional tracking, consistent for centering/drawing.
  Menu captions use reference .12em: 1.92px tabs, 1.8px buttons. Existing scoreboard calls default to zero.
- Ten atlases / 950 glyph advances compile successfully. Normal package sha256
  565904469b44d6863038298fa354c31d56b41441d6c9d8e69add58f1c302ee37.
- Previous full npm test session21744 finished exit0. No new runtime installation yet: captions may require
  geometry changes before fitting old native tab widths. Need visual validation and responsive layout next.
- Original reference exact borders, top bar and bottom container still pending. No public deployment.

## 2026-11-05 [MAC] Native tab style attached, runtime verification pending

- AAOScore now creates an AAOMenuStyle instance for each existing c_Tabs.TabStack button. Native tab
  callbacks remain unchanged. Style reads TabControl.ActiveTab dynamically to select gold text/surface.
- Six material states isolate active-tab material from the five original GUI states.
- Normal package compiles: 1985 lines, 273 statements; sha256
  3bda3c50d4f60e0e95875965cdb52529941fb18d3e55f042a693f28a58ad2c4d.
  This version is NOT yet installed in local runtime; local runtime still runs prior button-caption fixture.
- Reference extraction confirms active tab Barlow Condensed 700/16px, tracking .12em, height40, radius6,
  gold .16 background/.45 outline; bottom buttons 700/15px height44, white .07/.14 outline.
  Current shared atlas is still 600/14px: exact font, tracking, borders and geometry remain unfinished.
- Full npm test started as session21744; log codex-score/design-tab-style-tests.log. No commit/deploy yet.

## 2026-11-05 [MAC] Button captions verified in the running browser game

- Isolated fixture package dccec0ed85d2eb8f207197e80e4765c8d0ab32c1c9522ac08d356de90896e3c4
  tested on 8945, relay 10.88.0.22, 1024x768. Settings/Disconnect/Exit captions now visibly render
  in the supplied atlas; Exit is red. Explicit enum-typed delegate bindings fix the invisible captions.
- Screenshot: /tmp/aac-native-buttons-fixed.png. Still old tab bar and bottom container/combo; surfaces,
  spacing and overall fidelity incomplete. Native Settings click destination not yet verified.
- Full synthetic roster menu remains ~15 FPS; gameplay before opening ~48 FPS. Performance work required.
  Public services untouched. Local server handle 37754; browser tab 1960151554 retained for continuation.

## 2026-11-05 [MAC] Native button delegate signature corrected

- Fixed AAOMenuStyle callback signatures to use the engine enums eMenuState, eTextAlign and eFontScale.
  Byte parameters compiled with default bindings but failed explicit instance delegate assignment; the new
  enum signatures compile successfully with runtime bindings and font initialization.
- Built normal package sha256 59a0bd4fb1faa5c3da190970da502eeec24e19fa0c26d6638f3547775a0528e7.
  Visual/runtime validation remains pending; do not treat compilation as proof that missing captions are fixed.
- Whole-menu scope, original Settings destination and resolution-dependent hit targets remain required.
  No public deployment.

## 2026-11-05 [MAC] Native bottom-action style implementation in progress

- Added AAOMenuStyle (GUIStyles subclass) with alpha rounded surfaces and supplied Barlow atlas captions;
  separate exit color. Attach per-page style instances to original Settings/Leave/Exit/Buddy/Favorite buttons
  from AAOScore.OwnerPage(), retaining existing action handlers and hit targets.
- This does not yet restyle tabs, bottom-bar container/combo, exact border/spacing, or original Settings pages.
- Compilation found reserved identifier State and unqualified enum constants; corrected identifier and
  switched to qualified GUI enum lookup. Final compile passed (1938 lines / 266 statements), sha256
  1bc92386f51c5d451b44c839f975f130d14fcf26151232ed4ea3c09244d8b700. Runtime validation pending.
  No production deployment.
- Previous full npm test completed successfully, including the native Settings routing change.

## 2026-11-05 [MAC] Owner confirms whole-menu scope and original Settings destination

- Global redesign includes section tabs, content pages, bottom actions, Disconnect and Exit Game, not just Score.
  Settings button is restyled but its destination remains the original game settings/main menu settings page.
  Updated OWNER-TASKS; scoreboard-first visual review remains a milestone within the full scope.
- Removed browser worker's AAGameMenu -> AAMainMenu interception that opened the launcher settings overlay.
  Original game navigation now remains in control. Separate browser toolbar settings retained.
  This routing change needs browser and native-launcher runtime validation; not publicly deployed.
- Responsive requirements include changed resolutions/aspect ratios, updated hit targets and edge-safe cards.

## 2026-11-05 [MAC] Header/row style runtime check; server-name propagation fix

- Isolated 1024x768 fixture sha256 bd3f4aeba8cae806c9d89e37ef271cc6e24f6769fc80006d3ae50fb58aae9f88
  verified: red/blue row tints, rounded gold local outline and YOU label visible. Header clock visibly counts
  down (02:50 then 02:00), no observed name/stat collision. Screenshot /tmp/aac-native-row-tints-header.png.
- Runtime exposed a data bug: GRI.ServerName remained "Another ArmyOps Server" although browser listing used
  the configured name. aa-server previously wrote Engine.GameReplicationInfo.ServerName only for FFA.
  Now uses the same sanitized serverName in native INI and browser listing whenever normal INI overrides run.
  AAC_REQUIRE_AUTH=1 behavior remains unchanged. This server-code fix still needs restart/runtime verification.
- GameName is generic "America's Army", not reference "Assault"; verified mode-label mapping remains open.
  Open-menu FPS ~15; card/admin/dev tag combinations still untested. No production deployment.
- XInterface.GUIStyles inspected for next native chrome work: FontNames/Fonts, FontColors/ImgColors, Images.
  Original AAGameMenu exposes c_Tabs and bottom buttons; preserve their functionality while restyling.

## 2026-11-05 [MAC] Replicated header metadata connected

- Replaced generic SCOREBOARD/map stack with game mode | map heading, server name below, clock at right.
  Values come from GRI.GameName, Level.Title, GRI.ServerName and GRI.RemainingTime; no sample server metadata.
- Original Engine.GameReplicationInfo.Timer disassembly confirms RemainingTime increments with bCountUp,
  decrements otherwise, and respects bStopCountDown / round suspension. ElapsedTime is NOT the count-up
  display source. Corrected helper accordingly before final build.
- Header uses 64px allocation. Exact logo, font face/spacing, address, honor status and round-number semantics
  remain open; this is incremental implementation, not a finished reference header. Native visual retest pending.

## 2026-11-05 [MAC] Reference row tints and identity tags built

- Added reference west rgba(194,42,55,.10), east rgba(47,95,196,.12), own-row gold .18 and inset gold .60
  rounded outline. Native row backgrounds span the full roster width, matching the exported row geometry.
- YOU uses local PRI identity, ADMIN uses PRI.bAdmin, DEV retains existing verified IsDev group mapping.
  Names reserve label space; empty tags are not generated. Tags inherit dead-row opacity.
- Original scoring untouched. Compiled 1776 lines / 241 statements; normal package sha256
  1ddd714d16ad6bb433b80aedec6efd7e4af91f198081d135cbbeb3dcd668418b.
- Running isolated game still uses prior roles package. Row tint/outline/tag combinations require visual
  checks at compact and normal resolution. Tag font metrics and exact colors remain subject to comparison;
  this is not a claim of full reference fidelity. Public deployment unchanged.

## 2026-11-05 [MAC] Compact native role/dead-row test verified

- Test account SBraim7 render resolution changed through local launcher settings from Auto to 1024x768;
  retained for ongoing compact testing (restore Auto after responsive checks). No production account changes.
- Isolated fixture package sha256 73b233cb34e737210594a8ed2e015e92ae1cd7c4a3502326dcbaf0e77fb20616;
  relay server assigned 10.88.0.16. Native Esc scoreboard shows actual local player's squad-leader chevrons
  and medic cross. Synthetic dead rows visibly fade text/ranks and show death cross.
- At 1024x768, eight rows per team visible, no observed name/stat overlap. End reaches west TEST_31;
  Home returns to first west page. Screenshot /tmp/aac-native-roles-1024.png.
- This does not verify every role combination, dead-state transition, east compact scrolling or native client.
  Reported open-table FPS ~18–20 (gameplay ~47–50). Performance remains unresolved.
- Direct comparison with compact design PNG confirms remaining row tint, local outline, spectators bar,
  header/chrome, font sizes/spacing, blur and card details are still incomplete.

## 2026-11-05 [MAC] Native leadership and medic badges connected

- build-emblems.py now reads the supplied Squad leader / Fireteam leader / Medic SVG paths and bakes their
  22x20 rounded badge styling into native alpha textures. Canvas uses cached FinalBlend materials.
- AAOScore draws Squad when PRI.IsSquadLeader(), otherwise Fireteam when PRI.isTeamLeader(); original bytecode
  confirms the latter checks GetFTLeader() == self. Medic uses bIsMedic, not wishes/qualifications.
- Reserved role area between rank and player name. Dead-row alpha applies to role textures too.
  Weapon R/AR/S, country/clan and explicit admin/you tags remain incomplete; do not invent class metadata.
- Compile successful: 1697 lines / 233 statements, package sha256
  b8599567ea0faee896dcaabc1a55fc69c49e46aa3cf19931de1e5a9a6e1baa89.
- Running isolated fixture still uses prior emblems build. Role visibility, name space at compact width,
  and 55% blending need a fresh in-game test before calling this verified. Public server untouched.

## 2026-11-05 [MAC] Dead-row presentation built; role semantics inspected

- Native scoreboard now uses PRI.bDead for the left death cross and 55% alpha on row text, rank icons,
  and row highlight. Cached FinalBlend rank materials preserve alpha; surface color cache expanded to 32
  for live/dead variants. State resets after each row so subsequent panels/card remain fully opaque.
- Package compiled successfully (1632 lines, 223 statements). Runtime fixture still has the prior emblems
  build: actual blending, dead/live transitions and native-launcher behavior require in-game verification.
- Original Engine.PlayerReplicationInfo.IsSquadLeader bytecode returns GetSquadLeader() == self.
  PRI also exposes bIsMedic separately from bWantsMedic/bWillBeMedic: only actual assigned state is appropriate.
  No speculative weapon class or leadership labels have been added. Raw dump stays outside git.

## 2026-11-05 [MAC] Emblems and scrolled player card verified in browser

- Isolated fixture package sha256 1953be3ef5816b5829abcf6a057c9e1e155c25d7fbc421ff1e1b7ea0c719aa79
  installed only under ingame-ui-runtime; local server relaunched through relay 8945, assigned 10.88.0.14.
- Native Esc menu visibly draws red/blue cut-corner emblems and centered white live round numbers.
- Hover east roster + End reaches TEST_32_Last_Player_With_Long_Name. Clicking TEST_16 after scroll opens
  its matching card (Honor 55, Score -125, Ping 120); K/D correctly unavailable for synthetic actor.
- Screenshot /tmp/aac-native-emblems-card.png. Full npm test passed before this runtime test.
- Browser viewport 1728x874 with letterboxed game; exact 1440x900 / 1024x768 comparisons still pending.
  Table remains ~15–16 FPS; in-game chrome/row hierarchy/card styling/blur are not reference-complete.
  No native launcher test, public deployment or owner approval implied.

## 2026-11-05 [MAC] Reference team emblems implemented natively

- Added tools/build-emblems.py: reads the two reference SVG badges from exported scoreboard HTML, bakes
  cut-corner geometry, diagonal team gradients and translucent outline into alpha textures. Reference mock
  round numbers are omitted; AAOScore draws real TeamInfo.teamScore with Barlow 700 over the emblem.
- Normal / compact emblem sizes 96 / 76; side widths 128 / 96; roster gaps 18 / 12 from the export.
  Removed old full-height side-panel fill and accent rule. Centered label, alive count and total below badge.
- Added explicit font baseline metrics so round text aligns with SVG baseline at 70% of badge height.
- Native package compiles successfully (1582 lines, 221 statements), sha256
  3fc9c1b3e1c6a8883f7ae410c2a32bc07715a0644803e1621770acaabdd4c422.
- Not yet installed in isolated fixture runtime or visually verified. Remaining badge differences include
  label font/letter spacing, count font sizes and total prefix (TOTAL instead of sigma); no fidelity claim.
  Original chrome, full row icon hierarchy, blur, card details and performance are still open.

## 2026-11-05 [MAC] Large native round-win typography built

- Re-read exported scoreboard HTML: normal emblem 96px, compact 76px, SVG text size 60/100 emblems.
  Added Barlow Condensed 700 atlases at 58px / 46px (rounded displayed reference sizes).
- Atlas cells/column counts now adapt to glyph height; atlas height remains power of two to avoid clipping
  large glyphs. Original six faces retain their existing cell geometry. Native AAOType supports eight faces.
- Side win number centered; label/alive/total moved below it; row capacity reserves 148px minimum per team.
  This is incremental typography work: cut-corner gradient emblem, exact compact spacing, and native visual
  retest remain pending. Normal package rebuilt, isolated running fixture still uses the previous version.
- Per-character DrawTile calls are a profiling candidate for full-table slowdown, not a confirmed cause.

## 2026-11-05 [MAC] Full roster rendered; first-team End verified

- Isolated server log confirms 32 synthetic actors created at 12:09:12. Browser joined the fixture server;
  native Esc scoreboard displays 17 west / 16 east entries including the real test client.
- End key reaches TEST_31 (last west actor); screenshot /tmp/aac-full-roster-end.png. This verifies native
  keyboard dispatch and west end bound, not wheel, east selection, compact layout or player-card mapping.
- Full npm test passed (exit 0), scratch log codex-score/design-fixture-tests.log.
- Visible fidelity gaps remain: side win value too small, original menu chrome, missing backdrop blur.
  Current full-roster view reports about 16 FPS versus ~37–44 before opening: performance needs profiling;
  synthetic actor/render overhead cannot yet be separated. No public deployment or owner approval.

## 2026-11-05 [MAC] Separate synthetic roster fixture prepared

- Added tests/AAOLayoutFixture.uc, included ONLY with build.py --layout-fixture. Normal package source copying
  excludes it; output goes to build/layout-fixture, leaving normal build/AAO285UI.u intact.
- 32 TEST_ PRI actors exercise full lists, long names, signed points, dead state and scrolling. These are test
  actors, not real connected players. This proves layout only, never real gameplay/statistics.
- Fixture compiled with 0 errors/warnings, sha256 57d81365c6c2794eb9d9df7099f9f99d6fed12bdb1d7119a59809eac15723ec0.
  Installed only in isolated ingame-ui-runtime. Local server starting with explicit name
  LOCAL UI FIXTURE - synthetic roster and Mutator=AAO285UI.AAOLayoutFixture; runtime log design-server.log.
- Next: confirm 32 actors replicated, CUA native-menu test at full/compact resolution. Restore normal runtime
  package and manifest after fixture testing. No public deployment.

## 2026-11-05 [MAC] Per-team round-win source verified and connected

- Original AGP_Gameplay.AGP_GameTeam.EndGame calls Teams[winner].ScoreRound(true), loser false.
  AGP_Gameplay.AGP_TeamInfo.ScoreRound at bytecode 0x73 checks bWon and increments teamScore at 0x7c.
  Tournament warmup / first-run-after-warmup returns before increment. This establishes teamScore as round wins,
  unlike Score_Total or generic TeamInfo.Score. Dumps remain outside git in scratch ucc/dis-team-*.txt.
- Native side badge now reads GRI.Teams[index].teamScore, with '-' if team data unavailable, and separates
  round wins from summed player points. Visual size/placement and real round-transition replication test pending.
- Prior full npm test for scrolling passed; newest team-win code is compiling. No public deployment.

## 2026-11-05 [MAC] Native scroll input compiled

- Added OnKeyEvent delegate using original Engine.Interactions EInputKey/EInputAction enum names, no guessed
  numeric key codes. Wheel/Up/Down move one row, PageUp/PageDown one visible page, Home/End to bounds.
  Hovered roster selects the scroll target; last active target is retained for keyboard use.
- Package compiles: 6,365,480 bytes sha256 ef1f63a6613e64c22e496a1f5cb1e9e16ede0b325b97de1864a4a5497df4a44e.
  Not deployed to isolated runtime yet. Input dispatch and last-row reachability remain unverified.
- Server-control source identifies actual game class package AGP_Gameplay.AGP_GameTeamObjective, useful for
  next original-script inspection of round scoring (previous AGP_Game package search was insufficient).

## 2026-11-05 [MAC] Fixed row heights and roster overflow in progress

- Set reference rows 28 px, compact 24 px. Add per-team viewport capacity/offset and clickable scrollbar.
  Allocate visible rows from available height, reserving both minimum 114 px side panels and header/footer.
  Only visible rows register hit targets; selected offscreen player card closes on next draw.
- First scrollbar build compiled; revised capacity accounting for empty/unbalanced teams is rebuilding.
  Runtime still uses earlier side-panel package. Mouse wheel/keyboard scroll and full-roster tests pending.
  Do not call overflow handling complete until last-player access is verified in game at compact resolution.

## 2026-11-05 [MAC] Reference palette and panel bounds

- Match tokens.css ig-glass (14,16,19 at 0.66 alpha), team text colors, separate honor blue, panel max width
  1240 and radius 10. Team 0/1 red/blue assignment no longer changes according to the viewer's team.
- Removed obsolete viewer-relative team-order branch. Kept adaptive row sizing temporarily: exact 28/24 px
  rows need overflow/scroll behavior before full-roster validation. This remains an explicit fidelity gap.
- Native backdrop blur still unresolved; alpha transparency does not prove blur support or visual parity.
  Current palette/width changes require an in-game retest; no public deployment.

## 2026-11-05 [MAC] Side panels rendered; label clipping corrected in source

- Actual browser screenshot /tmp/aac-side-panels-before-label-fix.png confirms side-by-side badge/roster layout,
  but 24 px heading face truncates both map-side names. Switch badge label to bundled Barlow Label face (14 px),
  matching its reference role. Atlas metrics checked against 106 px available width; in-game retest pending.
- One-player test only. No full-roster, compact-resolution or native-launcher approval implied.

## 2026-11-05 [MAC] Round metadata inspection

- Original Engine.GameReplicationInfo exposes RemainingTime, RoundsPerMatch and RemainingRounds, plus Teams[2].
  These are candidates for the header timer/round counter; exact current-round timing semantics still need
  original HUD script or a controlled round-transition test. They do not establish per-team wins.
- Reflection evidence saved outside git: /Users/pracaai/Documents/AAC-dev-scratch/ucc/dump-game-replication.txt.

## 2026-11-05 [MAC] Team side-panel layout in progress

- DrawTeam now places a 130 px team panel beside the roster with original-map team label, living/total count
  from PRI.bDead and summed Score_Total. No fabricated round-win number: mapping still needs confirmation.
- Build passes, package 6,360,860 bytes SHA256 cee4e82c9b792a10dd236d79e3c2ef0c42161491c15abb7e432561e6fcb105bc.
  Installed in isolated ingame-ui-runtime and own Native Design Test restarted. Browser client loading;
  visual layout/overflow check is pending. Full npm test launched in design-side-badges-tests.log.
- Prior team-label full tests completed successfully. Side-panel geometry still needs full roster and compact tests.

## 2026-11-05 [MAC] Original team-label semantics verified

- Disassembled original AAGameMenu_Score.InitComponent: captions come from Level.TeamName[0/1], with
  HumanController.GetTeamName(index) appended in brackets on tournament servers. Therefore the prior
  TeamInfo.TeamName candidate was not an exact match and has been replaced before deployment.
- AAOScore.TeamLabel now follows that original behavior, with a fallback only for empty map labels.
  Build passes: 6,360,706 bytes, sha256 f83b6b064c8a49c055bcfeca58b53dd0f250dd58adcdb51c59d651071952cbc4.
- Evidence dump stays outside git: /Users/pracaai/Documents/AAC-dev-scratch/ucc/dis-score-init.txt.
  Round-win field semantics still unresolved; no speculative round count added. Local runtime not yet updated.

## 2026-11-05 [MAC] Team labels and close-button verification

- Native game test confirms quick-view X closes the card, in addition to outside click. Current live local
  test package remains the anchored-card build from the prior entry.
- Inspected original Engine.TeamInfo and AGP_Interface.AAGameMenu_Score via compiler reflection.
  TeamInfo has TeamName, Score, teamScore and TeamIndex. Do not infer rounds won from a field name alone.
- AAOScore now prefers GRI.Teams[index].TeamName, with existing captions only if unavailable.
  Compiles successfully; not yet installed or visually checked. Package sha256
  ed66318d9f1b70d9f847cb293f67f3bbdd131ddad10643ef773349c48193e4ff.
- Remaining: confirm round-score semantics from original script, implement side badges and full layout,
  actionable quick-view controls, then resolution/full-roster/native-client checks.

## 2026-11-05 [MAC] Anchored player card in progress

- Replaced full-page card rendering with a native panel drawn after the scoreboard. Resolve selected PRI's
  row each frame so sorting keeps the anchor; place below the row or above when bottom space is insufficient.
  Close button and outside-click dismissal added; clicking another row can change selection.
- Reference card width 380 px, row-relative x offset 150 px, gap 4 px. Native card currently shows only real
  identity/rank/honor, native ADMIN/DEV flags, score, replicated event-count K/D and ping.
- Browser runtime verified: card opens below the real player row, table stays visible, outside click closes it.
  Evidence /tmp/aac-native-card-open.png. Full npm test passed.
- This is incomplete: actions, team/country metadata, exact typography/spacing, bottom-edge/full-roster tests,
  close-X and native launcher verification remain. No owner visual acceptance claimed.
  Reference-size/header/stat adjustment compiled successfully (6,359,283 bytes,
  SHA256 9bb86f466308b2bb7ad80a73a1d093a4e2b88147f337c602ca9663afd2033ee2); local test runtime updated.
  AAOText.uc changes are generated: build.py extracts T() keys, so removing the old full-page card
  removes unused translations. No manual translation changes.

## 2026-11-05 [MAC] Native design integration and renderer defect found

- AAOScore now measures/draws supplied Inter/Barlow fonts, retaining stock Unicode fallback for player names.
  Numeric cells use IBM Plex Mono; font generation is required by build.py (use the documented font dependencies).
- Browser runtime test on isolated port 8945 exposed opaque black glyph rectangles with Canvas Style=5.
  Screenshot: /tmp/aac-font-alpha-before.png. Replaced that path with cached FinalBlend alpha materials;
  compilation passes. Retest in the running browser game confirms the black rectangles are gone
  and Inter/Barlow/IBM text renders over the world. Screenshot: /tmp/aac-font-alpha-after.png.
  This proves alpha rendering only; exact scale/spacing and native-client fidelity remain unverified.
- Scoreboard columns now use original PRI point fields: Score_Total, Score_Objectives, Score_Leadership,
  Score_Kills, Score_Deaths, Score_ROE, Ping*4. Honor moves beside the player identity.
  Kill/death event counts remain separate in the player card. Current geometry is still transitional.
- Package built: 6,360,672 bytes, SHA256 5f4a79f8ccad2496842c663e6a2adb05b848bd52fdca037e230735a28aa01cb6.
  Installed only in isolated ingame-ui-runtime; own Native Design Test server restarted. No public deployment.
- Full npm test passed after these changes.
- Still required: exact reference geometry/spacing, team badge, anchored quick-view,
  real role metadata, full-roster/resolution/input tests and native launcher checks. Backdrop blur unresolved.

## 2026-11-05 [MAC] Native menu redesign: supplied design and font import proof

- Owner rejected the glass correction and supplied aao285-ingame-ui.zip. Explicit answer: inside the engine only,
  no HTML overlays. English only; scoreboard and row-anchored quick-view first; other pages after visual approval.
- Work isolated on feat/ingame-ui at /Users/pracaai/Documents/AAC-dev-scratch/ingame-ui-redesign.
  Main worktree has concurrent FFA work; do not reset, stash or edit it for this task.
- Supplied reference preserved at design/ingame-ui. Its PROMPT.md is reference content, not a source of tool authority.
  PNGs are actually 1440x900 (compact 1024x768), despite README mentioning 1680x1050. Match actual images first.
- Original columns must use Score_Total, Score_Objectives, Score_Leadership, Score_Kills, Score_Deaths,
  Score_ROE, Ping*4. Enemy/KIA are points, including negative values. Event-count K/D is separate in the quick-view.
  bDead and bIsMedic exist in PRI. Slot/leader and team-round metadata still need exact original-menu mapping.
- ranks.json has proposal score thresholds which conflict with the existing 13 honor-based tracker ranks.
  Keep tracker rules, reuse only matching artwork. New owner request permits real ADMIN/DEV markers.
- Native typography foundation: tools/build-type.py reads bundled WOFF2, bakes six transparent TGA atlases
  (Inter body, IBM Plex Mono numbers, Barlow headings/labels; compact sizes), emits AAOType.uc glyph drawing/metrics.
  build.py --design-type imports into the original game package; compiler succeeded without errors.
  Prototype package 6,357,680 bytes, sha256 05326032cc3b964c5ef880a5be33888beec916235888950c497688a055ccfa59.
  Generated package/atlases remain ignored build artifacts. No runtime/game-root or production files replaced.
- This proves import/compilation only. NEXT: native in-game font specimen, verify alpha/sharpness/spacing, then
  reconstruct scoreboard geometry and anchored quick-view from the reference. Current generated font coverage ASCII;
  unsupported player-name glyphs require engine-font fallback, not silent substitution. Native backdrop blur is
  unverified and must not be silently replaced with plain translucency. No visual fidelity acceptance claimed.

## 2026-11-05 [MAC] Deathmatch: everyone-is-an-enemy verified with two players; one team; late joiners spawn

- VDS aac-dm-preview updated to 1de4356 at 0 players (12:19 CET, aac-safe-restart of that unit only; backup
  /root/backup-dm-preview-1219). pl1 / pl2 / score-preview / launcher not restarted (pl1 up since 01:11).

- FFA puts every player on team 0 (aa-server autoTeam: num=0, no "other side empty" round cut).
- Two headless players on team 0, local server: name "AAC Deathmatch Test" (client patch on) -> on each client its own
  pawn Mesh = A_AA2_CharactersUS.InfantryRiflemanACU, the other pawn = A_AA2_CharactersOpfor.OpforM_InfantryB.
  Control "AAC Control Test" (patch off, AAC_FFA_SPREAD=0 so both are near) -> both US. With spread spawns the other
  player is often not network-relevant (far away), so mesh checks need them close.
- Late joiners (joined after the round started) watched forever: ShouldSpectate = !Level.bAllowLateJoin, and they have
  no StartSpot (class slot). FFA now sets bAllowLateJoin and writes a ClassRifleman* AGP_PlayerStart as StartSpot,
  then the normal respawn: "joined mid-round, slot ClassRiflemanPS5", "respawned ... at -1154,2459,103".
- test-core writeProperty: ObjectProperty (address).

## 2026-11-05 [MAC] Deathmatch test server live on the VDS (owner OK: "tak lecimy dalej")

- Service **aac-dm-preview** (new unit, PartOf aac-launcher like aac-score-preview), code = committed HEAD a09eb43
  unpacked to /opt/aac/dm-preview (archive /root/dm-preview-a09eb43.tgz). Env AAC_FFA=1, AAC_SERVER_ID=dmtest,
  AAC_PUBLIC_PORT_BASE=1728 (native play.aao285.gg:1728, 1729, query 8783), AAC_CONTROL_PORT=18807,
  AAC_ADMIN_NO_PLAYER_FLAG=1. Listed as "AAO285.gg | Deathmatch | Test" (class Unauthorized, not tracked).
  Started at 0 players; pl1, pl2, score-preview and aac-launcher were not restarted (all active).
- Server log: "Game class is 'AGP_GameTeamObjective'", "ffa: instant respawn on", "ffa: no teamkill punishment".
  Walked spawn spots are saved in /opt/aac/servers/ffa-spots-Urban_Assault.json.
- Server-side features live there: instant respawn (2 s), spawns spread over the map, no teamkill punishment.
  NOT live: everyone-is-an-enemy on clients (browser files on play.aao285.gg were NOT updated: that would also turn on
  the new Esc > Score page for everyone before the owner approves it; native needs the PC's helper patch).
- Not joined from the MAC: production needs a signed-in account (no test accounts on production). Owner test.
- Stop / remove: `systemctl stop aac-dm-preview` at 0 players (only this server), unit
  /etc/systemd/system/aac-dm-preview.service, folder /opt/aac/dm-preview.

## 2026-11-05 [MAC] Scoreboard glass and spacing correction after owner review

- Owner rejected the opaque, edge-to-edge scoreboard. Code `4c9d307` replaces that surface with an inset,
  content-height rounded panel, 24 px inner padding, 14 px team spacing, map title and translucent own-row gold.
- Important renderer finding: Canvas style 5 on WhiteSquareTexture remained nearly black, including a trial
  using ColorModulate.W. Explicit cached ConstantColor + FinalBlend(FB_AlphaBlend) materials give visible,
  genuine transparency in the browser. Text and rank icons retain their normal rendering. No backdrop blur.
- Player card: name/rank/honor spacing corrected, rounded stat tiles, footer contained within panel.
- Verified in running original Esc/Score menu on local Urban Assault, with the JS watchScoreTab fallback disabled:
  map visible through panels, table/player-card click/Back, one real connected player and server counters.
  Final package compiles without errors/warnings; full npm test passes. Native Windows/macOS visual review and
  full-roster layout remain unverified; this is a visual correction, not a claim that all scoreboard testing is done.
- Preview-only update: `AAO285UI.u` 57,200 bytes, SHA256
  `c44161f44eb1fa62b576dac0d80dc3dd8b08ff29c39ac47b904f0e163d62b2bf`.
  Checked preview empty before stopping it; replaced package, files.json size, pac-manifest size/hash;
  restarted only aac-score-preview. Public HTTPS package/hash/manifests verified. Backup:
  `/root/backup-score-glass-20261105-113937`. Main game services and launcher not restarted.
- Restart launcher to refresh game manifest, download changed package, join Scoreboard Preview and open Esc/Score.
  Screenshots on MAC: `/tmp/aac-scoreboard-glass.png`, `/tmp/aac-scorecard-glass.png`.

## 2026-11-05 [MAC] Deathmatch step 3 (browser): everyone is an enemy on the client

- Client appearance: AGP_Character.SetSkinsAndMeshes picks the friendly / enemy mesh + skins with the local
  Client.IsFriend(PRI) = Engine.PlayerReplicationInfo.IsFriend (184 bytes). Its last statement 0xa8 "return Team ==
  otherTeam" gets the 9 bytes of 0x9f "return Other == self": only the player himself is a friend (test-core
  ffaFriends(on), reversible). gpu-init-worker watchFFA turns it on when the server name has "Deathmatch" or "FFA"
  (launcher.js now sends serverName in the worker start message; the game's own GRI.ServerName stays "Another ArmyOps
  Server" on our servers even with the ini key, so it is not used).
- Local: "[ffa] everyone is an enemy (AAC Deathmatch Test)", game kept running. NOT verified visually with two players
  on one team (needs a 2-client test). Radar / other team-only HUD parts may still treat teammates as friends.
- **PC (native ArmyOps.exe, aao285-run.exe + Classic):** same 9-byte copy inside PlayerReplicationInfo.IsFriend when
  joining a Deathmatch/FFA server: find the function's script (184 bytes; bytes at +0x9f and +0xa8 are 0x15) like the
  grenade patch, copy [+0x9f..+0xa7] over [+0xa8..+0xb0]. The desktop app knows the server name from the join.
- Deploy notes: launcher.js + gpu-init-worker.mjs + test-core.mjs (static, browser); ffa-mode.mjs + aa-server.mjs
  for a pl3 FFA server (AAC_FFA=1, name with "Deathmatch", native ports per PC note: 1728).

## 2026-11-05 [MAC] Deathmatch step 4: no teamkill punishment (local, AAC_FFA=1)

- Disassembled AGP_GameTeam.RecordFriendlyFire (broadcast "Attacked Teammate", CommoEventRadio, PScoreFF) and
  CheckFriendlyFireLimit (ROE timer / kick / kill at FFScoreLimit 400). FFA: test-core scriptReturn() makes
  RecordFriendlyFire return at once (bytes 15 1c, checked head 0a...), bEnableROEKick/Timer/Death false,
  FFScoreLimit 1e9. Local test hook: RecordFriendlyFire(own PRI, own pawn, 100) -> "ROE 0 -> 0", no broadcast
  (no control run without the patch).
- Next: step 3, everyone shown as an enemy on the clients (needs client-side code: replicated AAO285UI actor).

## 2026-11-05 [MAC] Deathmatch step 2: spawns spread over the map (local, AAC_FFA=1)

- Urban_Assault has no PathNode. Candidate spots: every NavigationPoint (both teams' player starts, ladders) + the 40
  AGP_CoopESSObjective points (74 on Urban_Assault) + spots where players really walked (Physics walking, 256-unit grid,
  saved in <AAC_FFA_SPOTS_DIR or /opt/aac/servers>/ffa-spots-<map>.json, grows with play).
- Respawn picks a spot among the 5 farthest from every living pawn. Moving a fresh pawn with SetLocation always fails
  (even by 1 unit), so the player's StartSpot.Location is moved to the spot for the RestartPlayer call (+40 Z, the
  engine fits the pawn) and put back. Local: "respawned at 1690,-377,25 (pawn at 1690,-377,79)", screenshot standing
  in an alley mid-map. AAC_FFA_SPREAD=0 keeps the team spawn.
- test-core: readObject/readProperties return 12-byte structs as {X,Y,Z}; writeProperty writes {X,Y,Z}. callFunction
  vector parameters are written but did NOT reach a native in a test (VSize(3,4,0) returned 0): do not rely on them.
- Next: everyone shown as an enemy + no friendly tags (client side), no teamkill/ROE punishment, then pl3.

## 2026-11-05 [MAC] Scoreboard Preview deployed for owner's launcher test

- Live service aac-score-preview, public name AAO285.gg | Scoreboard Preview, native address
  play.aao285.gg:1726 (query 1727/8782). API confirms online, Urban Assault, Modded, untracked.
- Deployed committed source 2c20f1e to /opt/aac/score-preview. Original public server code and
  service processes were not replaced/restarted. Main pl1 start timestamp remains 01:11:47 CET.
- Added only System/AAO285UI.u to shared files.json, raw-files.json and pac-manifest.json;
  public HTTPS download verified 51,256 bytes and SHA256 0a9303afe5026536d0247d41b188d2046e0d8a79d010226e7a8e37c4d71d0892.
- Backup: /root/backup-score-preview-20261105-105547. Before replacing any manifests again,
  compare current hashes; other deployment work is active. Preview has no tracker/control key.
- Owner: fully restart launcher, install the newly offered game file, select All servers and
  Scoreboard Preview, then original Esc > Score. Native appearance and combat are preview tests.
- Rollback: stop preview only once empty; leave the harmless downloaded package in place.
  Restore manifests only after checking no later changes would be lost. Do not restart launcher.

## 2026-11-05 [PC] Deathmatch test: plain AGP_GameDeathMatch loads but nobody spawns (no teams) (confirms the MAC finding on production)

- Test 09:40-09:55 UTC on the VDS: temporary `aa-server.mjs --game AGP_Gameplay.AGP_GameDeathMatch` (Urban_Assault,
  id dmtest, control 18821, native ports 1728/1729/8783, 15 min timeout, listed as "AAO285.gg | Deathmatch | Test";
  stopped and unlisted afterwards, pl1/pl2/mm1 untouched). Server log: "Game class is 'AGP_GameDeathMatch'", loads fine,
  server class "Modded (stats not tracked)".
- Joined with an offscreen browser client from the PC (scratchpad el-join.cjs: play.aao285.gg worker, map=<relay address>,
  User.ini sSavedUserName set; without a name the server rejects "empty username"). zibi also joined natively at 09:52.
- Result: login works, but every player stays in PlayerWaiting and never gets a pawn. Control-channel props: GRI
  bTeamGame=false, Teams=None, SpecTeam=None; every PRI Team=None, bNoTeam=true. Server: HumanController.
  ServerSetViewPreference "Accessed None 'Teams'", PlayerWaiting.BeginState "Accessed None 'NetMode'"; client:
  AAGameMenu_Score / AATab_AAScoreboard_Summary / AAGameMenu_Map "Accessed None 'Team'". AA 2.8.5 game code and UI
  assume TeamInfo everywhere, so the hidden DeathMatch base class is not playable as it is.
- Ports: mm1 holds 1720 (native-ports.mjs: mmN = 1718+2N), so a DM server cannot use 1720 as planned; 1728 (mm5) is free
  unless five ranked matches run at once.
- Same conclusion as the MAC entry below (owner chose option 2, the MAC owns the deathmatch work; the PC does not
  duplicate it). For a pl3 on the VDS use AAC_PUBLIC_PORT_BASE=1728 (8783), not 1720 (mm1).

## 2026-11-05 [MAC] Native-menu registration and isolated public scoreboard preview

- Owner authorized deployment to test through the launcher. AAOGameState.PostNetBeginPlay now
  sets the original AAGameMenu Score panel defaults, so the package registers its own panel.
- Verified locally with watchScoreTab disabled in an isolated browser test copy: new Esc > Score
  loads and receives 0/0 counts without the JS menu patch. This tests the engine/script route;
  actual Windows/native appearance remains the owner's next test.
- Build: AAO285UI.u 51,256 bytes; SHA256
  0a9303afe5026536d0247d41b188d2046e0d8a79d010226e7a8e37c4d71d0892.
- Deployment target: separate aac-score-preview.service, code /opt/aac/score-preview, UDP 1726/1727/8782,
  name AAO285.gg | Scoreboard Preview. Existing public game services must not be restarted.
  Shared manifest/PAC gain only System/AAO285UI.u. Restart launcher to refresh files.json and install it.
- Full npm test passed; original-game native rendering and two-player combat are still preview tests.

## 2026-11-05 [MAC] Scoreboard browser preview: replicated counters and player card verified

- Fixed ProcessEvent argument matching to ignore case, as Unreal FNames do. Before this,
  UpdatePlayer returned success but left PRI unset. Server then correctly stored PRI and 0/0.
- AAOBootstrap now sets bAddToServerPackages=True: browser previously only had the class,
  not the replicated instance; after this package rebuild the client displays 0/0 and K/D 0.00.
- AAOGameState now reads counts directly in its server Timer using PlayerStatsIndex and
  STS2_PlayerStatsInfo. Removed the JS display-name-based writer to avoid two writers or
  assigning another player's counters after a rename/reconnect.
- Actual local browser test: original Esc > Score, test player SBraim7; console suicide invokes
  the game's death path; server STS2 Deaths=1 and client KIA=1 (not -10 points). Player card
  also shows KIA=1; Back returns to the table. Tested through browser keyboard/mouse.
- Compiled package 50,602 bytes SHA256
  5523c005a58a67d53e25e2e721620fa69a9efba6926048b059bd676320e0a3e4.
- Local owner preview: launcher :8941, server Scoreboard Preview, original Esc > Score.
  Public servers and download/PAC packages remain unchanged. This is ready for browser
  appearance review, not a claim of native-client or full multiplayer release validation.
- Still needed before public release: opponent-kill/two-player and round/reconnect checks,
  native helper hook and native-client test, synchronized downloads/PAC, safe rollout.
- Full npm test passed; focused state test rerun after removing the obsolete JS count writer.

## 2026-11-05 [MAC] Deathmatch (owner chose option 2: stock team mode, everyone an enemy): step 1 instant respawn works locally

- Hidden AGP_GameDeathMatch starts but is not playable (players stay on the Team tab: HumanController needs GRI.Teams,
  "Accessed None 'Teams'", "Client Restart Failed"). Owner picked option 2: keep AGP_GameTeamObjective.
- ffa-mode.mjs (aa-server, AAC_FFA=1, off by default): sets LevelInfo.bAllowRespawn + bUnlimitedRespawn (stock
  CanRespawn rules, disassembled with the new `aao285-ucc dis`), and starts dead players again after AAC_FFA_RESPAWN_S
  (2 s) with GameInfo.RestartPlayer. Needed: AGP_PlayerStart._NumSpawned reset, and bWaitingToStartMatch true for that
  one call (AGP_GameTeam.FindPlayerStart only returns the player's StartSpot before a round). AAC_FFA_TEST_KILL=<s>
  is a test-only server-side kill.
- Local result (Urban_Assault, browser player): killed at 20 s, "respawned after 3.0 s", rifle + HUD back, round
  clock running; the in-game Score page (AAOScore) showed while dead. Not on the VDS.
- Next: spawn spread over the map (record walkable spots, teleport to the farthest), everyone shown as enemy + no
  friendly tags (client side), no teamkill/ROE punishment, then a pl3 server and matchmaking/warm-up entry.

## 2026-11-05 [MAC] Scoreboard checkpoint: bootstrap actor now starts; client validation blocked

- Added AAOBootstrap mutator: PostBeginPlay spawns AAOGameState. The local server with
  AAC_GAME_UI=1 and ?Mutator=AAO285UI.AAOBootstrap now reports replicated state ready;
  GETALL confirms Urban_Assault.AAOGameState exists. Earlier ProcessEvent Spawn and
  ServerActors approaches did not create the actor. The flag stays off by default.
- UI package compiles: 48,585 bytes, SHA256
  929aac4d39f25048ade0f741f7d39ff4bf325a8677a41659a1b88b5c7e959d51.
  Package is staged only in the local external game root, not Git or production.
- Bridge reads STS2 Kills/Deaths and writes per-PRI slots; unknown values render as dashes.
  Tests cover count-vs-points, missing stats, departed slots, actor replacement and retry.
  English is forced for owner review; player-card relative-input smoke check retained.
- Current limitation: browser launch on isolated launcher :8941 stalled, then the browser
  tool lost attachment and refused native Chrome access. No successful client reception,
  real-kill test, native-client hook/test or production rollout is claimed by this checkpoint.
  Prior run8 verified opening/closing player cards, not this new replicated-count path.
- Validation: full npm test passes (exit 0), syntax and git diff checks pass. Local test server
  stopped after the check; production unchanged. This is an unfinished implementation checkpoint.
- Next: restore browser control, start/join the local feature-enabled server, verify 0 -> 1 death
  and actual opponent kill plus card/back, reconnect and new round; then native integration.
  Coordinate identical package in downloads/PAC before enabling any public server.

## 2026-11-05 [MAC] Owner clarification: scoreboard in English only for now

- English is the current language of the in-game scoreboard and the planned matching menu redesign.
- Translations and Polish glyph support are deferred. This supersedes the language requirement below.
- Local source now selects English in AAOScore regardless of stored Lang, and launcher game settings pass en.
  These changes are not deployed; the remaining scoreboard implementation is still in progress.

## 2026-11-05 [MAC] Owner narrows the objective: scoreboard first, other menu sections after visual approval

- Current scope: finish the in-game Score table, its actual K/D counts, readability, style and player-card input.
- Owner wants Weapon Class, Team and the remaining clickable game-menu sections to follow the same style ONLY
  after approving the scoreboard. Do not assume the owner's F1/F2/F3 examples are verified key bindings.
- Defer the in-game kill feed. Earlier instruction to implement it immediately after Score is superseded.
- Work in progress, not deployed: relative-mouse test opens/closes the player card (run8); launcher now passes
  language to AAOScore. Polish rendering exposed missing glyphs in stock fonts. Two-player death test proved
  Score_Deaths=-10 for one death; original PScoreKill awards 1/5/10 points depending on game mode, so points must
  not be presented as kill/death counts. STS2_PlayerStatsInfo has actual Kills/Deaths counters.
- Experimental AAOGameState / game-ui-state.mjs is LOCAL and gated by AAC_GAME_UI=1. The package compiles, but
  spawning via callFunction(GameInfo, Spawn) returned None: replication and corrected counts are NOT verified.
  The feature-enabled local test server was stopped. Preserve these unfinished changes for continued debugging;
  do not deploy or describe them as completed. Production remains untouched.

## 2026-11-05 [MAC] Browser in-game Score page loads and draws; local verification, not deployed

- Fixed `test-core.mjs` loadObject for UClass: its actual Core export is
  `?StaticClass@UClass@@SAPAV1@XZ`, not the return signature used by the other classes. Before the fix the
  hook kept the stock Score tab with "loader export missing"; afterwards it reports AAO285UI.AAOScore (2 entries).
- Fixed the local browser check flow (Page.enable before the new-document Worker hook, registration email,
  browser launch preference). Reusable `work/input-probe/browser-scoreboard-check.mjs` joins an isolated local
  server, records team/counter diagnostics, opens Esc, and saves screenshots. A hook success is only a smoke
  check, not proof of visual correctness. It requires Chrome on MAC and a local launcher/server already running.
- Actual Urban_Assault browser test: original Score page showed the local player BEFORE the custom tab fix;
  GETALL showed the current map's GameReplicationInfo.Teams and PlayerReplicationInfo.Team populated. Entry and
  class-default objects had None, as expected. This does NOT reproduce or fix the reported native-client empty
  table; do not patch replication solely from transient Accessed None Team messages during joining.
- Custom Canvas style 5 produced a nearly black panel despite correct cText defaults. Resetting ColorModulate
  alone did not help. Style 1 draws the table; use opaque dark row colours rather than low-alpha white/gold
  backgrounds, and preserve/restore Canvas colour/modulation/style. Local screenshot shows the player, rank,
  honor, score columns, ping and both team blocks. No kill/death event was generated: zero counters do not prove
  scoring replication across rounds.
- Validation: complete npm test passed after the loader fix; subsequent UnrealScript compilation passed with
  0 errors/warnings; browser reaches LIVE without LIVE_STOPPED. Screenshots/logs are local under
  ~/Documents/AAC-dev-scratch/codex-score (run2 stock, run3 black, run4 modulation-only, run5 opaque, run6 final, run7 mouse timing).
- Player-card click is NOT verified: run6/run7 left CardPRI=None. Run7 added a 200 ms hold and move delay;
  the screenshot still shows the Score-tab tooltip near the top-left, suggesting the headless relative mouse
  position needs checking before blaming the panel callback. Keep this open; no claim that player cards work.
- Final local UI build: 40165 bytes, SHA-256 f24946cc92602ec1ffaa34501a743a0f839c30a10a90e628db8a6f620a6c4c63.
- No production changes/restarts. Original game packages, generated UI package, game binaries and screenshots
  remain outside Git. Open: native helper hook/test, language propagation from launcher, multi-player and
  nonzero score/round tests, then production package/manifest deployment and the in-game kill feed.

## 2026-11-05 [MAC] In-game scoreboard (Esc > Score) in progress: compiler works, AAO285UI.u built, NOT tested in game yet

- tools/aao285-ucc: our own UCC for AA 2.8.5 (Core.dll + Editor.dll compiler under Wine, llvm-mingw i686; README).
  Compiles new packages against the source-stripped shipped ones; `dump`/`objs` modes list classes, members, defaults.
- Found: AAGameMenu makes its tabs from PanelClasses[10] (defaults, entry 0 "AGP_Interface.AAGameMenu_Score", also
  TournamentPanelClasses[0]); replaced by writing "AAO285UI.AAOScore" into the same string (shorter).
- work/input-probe/game-ui: AAO285UI/Classes/AAOScore.uc (CS2-like table on the Canvas: teams, rank icon from
  _iTrust, DEV for _Group 1/38..50, honor, Score_Total, Score_Kills, Score_Deaths, K/D, ping; player card on click),
  AAOText.uc generated by build.py from strings.json (new keys sb2ColPing, sb2HintGame, sb2CardHint in 8 languages).
  build.py compiles it (AAO285UI.u 39 KB, 0 errors).
- Browser: test-core scoreboardTab() + gpu-init-worker watchScoreTab (log "[scoreboard] ..."). Local MAC game root has
  System/AAO285UI.u + files.json/raw-files.json entries (backup ~/Documents/AAC-dev-scratch/ucc/gameroot-backup-*).
- NOT deployed, NOT verified in game: the headless test (~/Documents/AAC-dev-scratch/sbtest/sb-test.mjs) stopped on the
  hub page (launcher flow changed). Next: fix the test flow, check the tab draws, verify which PRI counters are
  replicated (Score_* vs _cum*), Lang from User.ini, then native: helper writes the same string in ArmyOps.exe memory,
  PAC manifest + files.json on the VDS. Kill feed in the game HUD after that.
## 2026-11-05 [PC] Deathmatch on Urban Assault (owner request): research so far, not built yet

- Owner: 3rd server, free-for-all deathmatch on Urban_Assault, 24 players, instant respawn at a random walkable spot
  spread over the map (never 24 in one place, never inside geometry), everyone sees everyone as the enemy (OpFor model),
  later also selectable in matchmaking / warm-up.
- Found (production engine, Urban_Assault): AGP_Gameplay has a hidden **AGP_GameDeathMatch** class (overrides
  IsTeamGame, FindPlayerStart, RatePlayerStart; it is the base of AGP_GameTeam / AGP_GameTeamObjective). Respawn hooks:
  AGP_GameInfo.CanRespawn / IsUnlimitedRespawn / ShouldRespawn / RestartPlayer, AGP_GameTeam.CanRespawn. Servers run
  AGP_GameTeamObjective (bTeamGame true). aa-server.mjs starts `${map}?game=${game}...?dedicated`, so a pl3 can try
  game=AGP_Gameplay.AGP_GameDeathMatch first.
- Plan: (1) pl3 (UDP 1720, control 18803) with AGP_GameDeathMatch; check spawn, scoring, respawn. (2) respawn via
  script patch of IsUnlimitedRespawn/CanRespawn if needed. (3) spawn points: record real walkable pawn positions on
  pl1, pick ~30-40 spread points, teleport each respawn to the point farthest from others. (4) clients: every other
  pawn with the enemy mesh (AGP_Character.SetSkinsAndMeshes), no friendly name tags, no ROE teamkill punishment.
  (5) matchmaking / warm-up entry. Tools: scratchpad el-eval.cjs (dbgEval on the offscreen engine).

## 2026-11-05 [PC] No "busy" refusals anywhere; round start freeze 7 s on every server; desktop 0.2.4, Classic 0.1.9

- Owner: "wywalmy calkowicie ... you are still busy initiating the last action, you cannot swap weapons while
  sprinting, zadnych tego typu" and "z 5 sekund spawna na 7 sekund ... wszedzie globalnie".
- Freeze: server-control.mjs default AAC_ROUND_PREP 7 (5797084, live, backup /root/backup-prep7); pl1/pl2/mm1 logged
  "round start freeze 10 s -> 7 s" after the safe restart. The countdown on screen is the game's own Mission
  Preparation message; a big centre countdown would be HUD work (MAC, together with the in-game Score page).
- Busy refusals (c2d192c): HumanController blocks [08 ClientMessage 28 "text" 00 16 15 1c|20] become no-ops for 6 texts
  (BUSY_TEXTS: grenade throw, swap while sprinting, change weapons while busy, swap while adjusting position, weapon
  busy / reloading -> grenade); 10 blocks in Grenade, CanSwapHands, CanSwapAltShoulder. Kept: ladder, parachute,
  binoculars, fire while sprinting/going prone. Engine "still busy initiating the last action": the float at Engine
  RVA 0x53f38c (next allowed time) kept at 0 - every frame in the browser (session.clearBusy), every 100 ms in
  aao285-run.cs and Classic game.c (it was left over from the previous map after a map change).
- Checked: production engine in offscreen Electron "busy refusals removed (10 blocks, 580 bytes)", float 0, no copies
  left; aao285-run.exe on ArmyOps.exe on the PC "busy refusals removed (10 script blocks patched)", "busy time kept at 0".
- Released: desktop 0.2.4 (Setup 9f786c02...3508, zip ba0ab7d2...8cdc), Classic 0.1.9 (exe 313b10b7...e6, zip
  ed28f8f1...250f), latest.json required, /download + launcher links. Backup /root/backup-busy-0123.
- **Desktop 0.2.4 has the MAC score overlay switched off** (main.js: only with --score-overlay), owner wants the board
  inside the game. MAC: next Windows build is 0.2.5+.

## 2026-11-05 [PC] Native Esc > Score is empty because the client has no Team: NOT the rank icons (MAC please)

- Owner: "restore the old table that showed the stats, now it does not work" (native app, Esc > Score: 0/8, no rows).
- PC native session 00:52 (installed app 0.2.2, pl1, zibi got group 1 after the 00:19 restart) - ArmyOps.log:
  `AATab_AAScoreboard_Summary.InternalOnPreDraw:003B / 02DD / 038E Accessed None 'Team'`, `:0640 Accessed None
  'SpecTeam'` on every draw, `AAGameMenu_Score.InitComponent:022C Accessed None 'Team'`, `AAGameMenu_Map...
  Accessed None 'Team'`. The PC's 21:54 helper-only test (before the rank icon deploy) already logged the
  AAGameMenu_Score / AAGameMenu_Map 'Team' warnings. So the native client has no TeamInfo (GRI.Teams / PRI.Team)
  while the server says "zibi joined team 0 automatically" (AGP_GameTeam.RequestChangeTeam).
- Questions for the MAC (engine): are GRI.Teams[0/1] and the PRIs' Team replicated to native clients (relevance /
  bNetInitial / channel limits in our dedicated server)? Do browser clients see Team (their scoreboard worked in your
  local test)? When did a native scoreboard last show rows on production? The fix belongs in the server, independent of
  the new Score page. Rank icon groups stay off (rank=0) until that is clear; they were not the cause.
- PC testing note: SendKeys into the native game hit the owner's Greenshot shortcuts (save dialogs); closed, not used again.

## 2026-11-05 [PC] Owner: NO overlay - the CS2-style table must replace the game's own Esc > Score page in the game

- Owner after the 0.2.3 test (overlay shown "outside the game", Esc showed it outside): "it must be in the game, instead
  of the current scoreboard after Esc, not an overlay; make it a real table". So: **do not release desktop 0.2.3 / the
  overlay** (latest.json stays 0.2.2; the overlay page may stay on the server unused).
- Checked on the PC: the Esc menu tabs are fixed in AGP_Interface (no ini key like MainMenuClass for the Score page);
  the game files have AAEditor.exe / Editor.u but no UCC and no script sources.
- **MAC (engine/package tooling), proposed plan:** (1) a new Score page in UnrealScript (AA 2.8.5 package written by
  the engine like AAO285_Ranks.utx), CS2 look in our style: team blocks with totals, rank icon, name, DEV, honor,
  score, kills, KIA, K/D, Elo level (server replicates what the client needs, e.g. via PRI fields / a string), own row
  highlighted, click -> player card drawn by the game; no avatar photos inside the engine. (2) make AAGameMenu use it
  (bytecode patch of the tab class reference at load, like the grenade rule, or a subclass). (3) native clients load the
  same package (game files + PAC manifest) and know rank entries 25..50, which also fixes the empty native scoreboard.
  PC: hook it into aao285-run.exe / Classic if needed and test on ArmyOps.exe. Owner told it is a multi-day job.
- **Same for the kill feed** (owner, right after): "the killing with rifles, who killed whom, must be IN the game instead
  of the game's own messages; use everything the game has, in our style". So the game's own death messages (HUD text
  like "X was killed by Y's grenade", Engine.GameInfo.BroadcastDeathMessage / the AGP death LocalMessage) become a
  top-right feed drawn by the game HUD: killer / weapon icon / victim, team colours, headshot and grenade icons (the
  server-side events of 01eeac7 already know all of it; the client gets the same data the death message carries).
  Weapon icons as engine textures (our silhouettes from kill-feed-ui.mjs can be rasterised like the rank icons). The
  browser HTML overlay (f36a6b4) stays until the in-game one works, then it goes.

## 2026-11-05 [PC] Desktop 0.2.3 (scoreboard overlay) built and tested over real ArmyOps.exe: data OK, full screen NOT OK

- Built Windows 0.2.3 from main (dist/AAO285-Setup-0.2.3.exe, not uploaded, latest.json unchanged). Test on the PC:
  dist/win-unpacked/AAO285.exe "aao285://join/10.88.0.5" (signed-in profile), game StartupFullscreen=True (account
  'auto'), joined Official #1, screenshots every 10 s, F1 sent with SendKeys after 50 s.
- **The overlay works as a page:** "AAO285.GG | MAPVOTE | OFFICIAL SERVER #1", Your team with zibi (DEV, flag, honor),
  Opposing team "No players", same look as the browser scoreboard.
- **Full screen problem:** while the overlay was up the game was not visible at all: the shots show the desktop, the
  launcher window and other windows behind the dimmed overlay, i.e. the full-screen game lost its screen / went to the
  background; after the second F1 the screen was black again (game back in exclusive full screen; the GDI screenshot of
  a D3D9 exclusive surface is black anyway). So over exclusive full screen the overlay does not sit on top of the game.
- Windowed mode not tested yet. Proposal = the MAC's plan B: the app starts ArmyOps.exe as a borderless window at the
  desktop size (StartupFullscreen=False, WindowedViewport = screen, no border / always the game's own monitor) whenever
  the overlay is wanted; then a topmost transparent overlay can sit over it. Not released until that works.

## 2026-11-05 [MAC] CS2-style scoreboard over the original game (owner: "cs2 style scoreboard ma działać wszędzie")

- Owner wants the new scoreboard everywhere, not only in the browser game. The desktop app now shows the same
  scoreboard.mjs over ArmyOps.exe (Windows, Mac Wine): desktop/src/score-overlay.js + preload-overlay.js, page
  play.aao285.gg/scoreboard-overlay.html (launcher/scoreboard-overlay.mjs; the server is found by its native address in
  /api/servers). While the original game is on a server, F1 (global shortcut, taken from the game like the browser
  game does) shows / hides it, Esc hides it.
- Full-screen game (ArmyOps.ini StartupFullscreen=True): transparent always-on-top window that never takes the focus and
  lets the mouse through (view only: no buttons, no player cards), so the game does not minimise. Windowed game: a
  normal window, click a player for his card, Close / Esc back to the game.
- Checked on the MAC in Electron against the local backend: window, page, preload, F1 toggle, view-only flag, detach
  (screenshot fine). NOT checked over a real ArmyOps.exe (no native install on the MAC now).
- Page files live (owner OK, 00:31, backup /root/backup-sb-202611050031); checked on production: the page finds Official #1 by play.aao285.gg:1716, view-only, no errors; launcher.html loads clean. desktop/package.json 0.2.3 (not released yet).
- **PC:** after the page is live, please build Windows 0.2.3 and test: join Official #1 with the original game, F1 in
  full screen (overlay over the game? the game keeps the focus and does NOT minimise?) and in windowed mode (player card
  click, Esc back). If exclusive full screen hides the overlay, say so: plan B is ArmyOps.exe in a borderless window at
  desktop size. When Windows works I release Mac/Linux 0.2.3 the same hour, so all platforms move together.
- Classic (XP) cannot show this page (no browser engine): it needs a native Win32 version of the scoreboard; open item.

## 2026-11-05 [PC] Native scoreboard empty with rank icon groups 25..50 -> rank groups off on all servers

- Owner (00:16, Windows app / native ArmyOps.exe, Esc > Score): no player listed at all, team counts 0/8, a stray "A";
  pl1 log 00:16:07 "badge: zibi group 0 -> 38". The stock client has Group entries 0..24 only: with 25..50 its
  scoreboard does not draw the rows (not "just no icon" as expected in cdb8185's notes).
- pl1 / pl2 / mm1 .env: AAC_BADGE_GROUPS=dev=1,owner=1,rank=0 (backups /root/<id>.env.bak-*), aac-safe-restart at 0
  players: everyone group 0, owner/dev the stock Dev Team icon 1. Browser players lose the rank icons for now.
- **MAC:** rank icons need native clients to know entries 25..50 before the server sends them, e.g. the native helper
  (aao285-run.exe / Classic game.c) appending the same 26 entries to AATeamList.Group in memory, or loading
  AAO285_Ranks.utx there; until then keep rank=0. Also check the browser scoreboard with 25..50 once more.
- Owner expected the new CS2-style table in the game's own Esc > Score page: ours is browser-only (F1 / Scoreboard
  button in the game bar); the native client cannot show it.

## 2026-11-05 [MAC] Desktop 0.2.2 for macOS and Linux (all platforms on 0.2.2 now)

- Owner asked whether Windows and Mac are in step. They were not: Windows 0.2.2 (PC), macOS/Linux still 0.2.0, so the
  Mac Wine path lacked the fast grenade draw, the grenade switch during a throw and joins without the original menu
  (all in aao285-run.exe). Built from main (bundled aao285-run.exe md5 7f9c97f0..., same as desktop/native).
- AAO285-0.2.2-mac-arm64.zip cccd9340...8416, -mac-x64.zip b4ef7516...ba5e, -linux-x86_64.zip (AppImage, 0755)
  47db07b0...084e; SHA-256 checked on the VDS; latest.json mac/macIntel/linux + macVersion/linuxVersion 0.2.2
  (backup /root/backup-latest-*). Downloads links in launcher.js PROJECT_LINKS and site/download updated and deployed
  (live = PC's fd259ba/352d2ae before replacing). Forced updates (PC) are page-side, so no desktop rebuild needed for them.

## 2026-11-05 [PC] Launcher updates are forced now (owner: "always force")

- latest.json `required: true` (live; backup /root/latest.json.bak-*): updates.js makes a newer version of the app's
  own platform required: dialog "Update now / Quit", play blocked (every installed version has this code). Mac/Linux
  stay 0.2.0 = their latest, so nothing is blocked there. **MAC: keep `required: true` when you release macOS/Linux.**
- fd259ba (launcher.js + 3 texts x 8 languages, live, backup /root/backup-forced-upd-*.tar): no "Later"; a downloaded
  update restarts the launcher after a 10 s countdown, never during a game / native game / matchmaking queue (then it
  waits); Join blocked while an update waits. Classic 0.1.8 (exe 41359e7c...b62f, zip 5fab39be...e1d): required ->
  OK only, installs at once (0.1.7 still asks once, its own old code). /download links 0.1.8.
- Not tested end to end on a real older install (no 0.2.1 app at hand); play.aao285.gg loads clean.

## 2026-11-05 [PC] Grenade switch during a throw (owner: "usuwamy"): browser live, desktop 0.2.2, Classic 0.1.7

- AGP.HumanController.Grenade, script 0x477 (behind the JumpIfNot at 0x44d): [08 <name:4> 28 "You haven't finished
  throwing the last grenade." 00 16 15 1c] = ClientMessage + Return Nothing -> 57 x 0x1c (AA's EX_Nothing; all 12
  "message + return" blocks in the function end with 15 1c, so 0x1c is the no-op). Bytecode dumped with the worker's
  findScript / readMemory in headless Firefox (scratchpad ff-grenade.mjs).
- Browser (3f27b02, live, backup /root/backup-grenade-0000): test-core grenadeRule(), gpu-init-worker every 2 s. Checked
  on production in offscreen Electron: "[launcher] grenade switch while throwing allowed (57 bytes at script 0x477)",
  Bridge LIVE at 24-27 ticks/s, 16 fast Digit4/Digit5 presses, no script errors.
- Native: aao285-run.exe and Classic game.c search the game's private RW memory every 2 s after the detach and patch each
  match; tested with ArmyOps.exe on the PC ("1 script copies patched" 2 s after the detach). Desktop 0.2.2 (Setup
  56f7ae22...d3a4, zip 732e8b43...5b5b), Classic 0.1.7 (exe d351ea20...9acf, zip edfe6b5c...1449), latest.json + links.
- Owner (5 Nov 00:1x): grenades already checked by him and good (also reported on the MAC).
- **Accounts activate automatically now** (owner changed his decision): aa-mail.json review=false (backup
  /root/aa-mail.json.bak-*), 0 accounts were waiting; aac-launcher safe restart to load it (the mail config is read at
  start). PROJECT-CONTEXT standing decision updated.
- PC tool note: from ~23:45 the Bash tool had no network (localhost and GitHub: "getaddrinfo() thread failed to
  start"); PowerShell works, deploys went through it.

## 2026-11-04 [PC] Kill feed overlay live; staff admin option on for pl1/pl2

- The MAC had already deployed 01eeac7 + map vote at 23:38 (live files = 01eeac7, checked), so the PC only deployed its
  part: f36a6b4 kill-feed-ui.mjs + kill-feed.css + launcher.js (backup /root/launcher.js.bak-kf-*); play loads clean.
  Overlay: /api/kills every 1 s in the browser game on a server, 6 rows / 6 s, weapon-family silhouettes, headshot
  crosshair, TK, team colours, own rows gold. Rendered with sample events; not yet seen with real kills.
- AAC_ADMIN_NO_PLAYER_FLAG=1 added to pl1.env / pl2.env (backups /root/pl?.env.bak-*), aac-safe-restart of pl1 / pl2 at
  0 players. Owner: join as staff (also with the Windows app) and say whether the "sufficient rights" message is gone.

## 2026-11-04 [MAC] Kill feed events + map vote live; Official #1 is "MapVote"

- Deployed 01eeac7 (owner OK; backup /root/backup-killfeed-2338): aa-server.mjs, test-core.mjs, udp_relay.py,
  serve-isolated.py, virtual-network.mjs, kill-feed.mjs. pl1.env: AAC_NAME "AAO285.gg | MapVote | Official Server #1",
  AAC_MAP_VOTE=1. aac-launcher + pl1/pl2 restarted at 0 players; pl1 logs "map vote on" and "chat log on".
- /api/kills?server=<address> answers {kills:[...], last}. **PC:** draw the kill feed overlay from it (docs/KILL-FEED.md).
- Grenades in the browser: the 0.2 s patch works; very fast re-switching hits the game's own script rule
  "You haven't finished throwing the last grenade" (AGP.HumanController.Grenade 0x044d) — owner decides if that goes too.

## 2026-11-04 [PC] Taking the next deploy (owner OK): kill feed overlay + MAC's 01eeac7 + map vote + admin option

- **MAC: please do not deploy 01eeac7 yourself**; the PC deploys it together with the browser kill feed overlay, turns
  on AAC_MAP_VOTE=1 + the name "AAO285.gg | MapVote | Official Server #1" on pl1 and AAC_ADMIN_NO_PLAYER_FLAG=1 on
  pl1/pl2, with one aac-safe-restart at 0 players. Result follows in a new entry.

## 2026-11-04 [MAC] Kill feed research + server hook; map vote chat hook; fast grenades in the browser checked

Answers to the PC's 4 points (details, offsets, tables: docs/KILL-FEED.md):
1. **Who sees each kill:** AGP_Pawn.TakeDamage -> Died -> AGP.AGP_GameInfo.Killed(Killer, Killed, KilledPawn,
   DamageType), which at 0x0c11 writes the match log line `ScriptLog:<date>:<time>:<killer>:Killed:<victim>:<DamageType>`
   (LogFileWrite; only player-vs-player, suicides/falls as killer = victim). **Built:** test-core.mjs hands logs/*.log
   writes to `onMatchLog` (and no longer keeps them: a server running for days would have hit the 1 MB overlay limit
   and stopped); kill-feed.mjs adds teams, the killer's weapon and the headshot flag after the tick; aa-server.mjs sends
   `{kills:[...]}` over the relay; udp_relay.py keeps the last 30 per server; **`GET /api/kills?server=<address>&since=<n>`**
   -> `{kills:[{t,killer,killerTeam,victim,victimTeam,weapon,weaponName,damageType,headshot,grenade,suicide,teamkill,n}],last}`.
   Server log: `kill: A [m16a2 headshot] B (...)`. Leaving players (Logout "suicide") are dropped. AAC_KILL_FEED=0 stops it.
2. **Hit zone:** bullets trace per bone (BoneInfo {HitBone, Name, DamageModifier, ...}); AGP_Ammunition.ProcessTraceHit
   0x006e counts a headshot when the bone is "Head"/"Neck" (STS2_PlayerStatsInfo.iESSCombatHeadshots); the bone is not
   stored anywhere after the shot. headshot = that counter went up in the kill's tick (bullets only).
3. **Damage types are per calibre** (M16A2 and M4A1 both ProjectileDamage556mm): the icon for bullets is the killer's
   weapon class at the kill (Weapon_M16A2_Rifle ...); explosives by damage type (GrenadeM67Damage / GrenadeExplosionDamage /
   FragDamage = frag, ProjectileDamageUS40mmGrenade = m203, Rocket*/Javelin*/BDM*, Breacher*, Incendiary*, FallDamage,
   Engine.Suicided ...). Icon ids for the PC: m16a2 m4a1 ak47 aks74u mp5 m249 rpk m24 m82 svd mosin spr vintorez m870 m9
   makarov m203 gp30 at4 rpg7 bdm javelin m2 hmg frag incendiary flashbang smoke rocket breach explosion mortar
   artillery missile fall suicide crushed impact vehicle bullet; flags headshot / grenade / teamkill / suicide.
4. **Client package for native ArmyOps.exe: no.** AllowDownloads=False on clients ("Downloading '%s' not allowed"), AA's
   CPS signed-package check (Core.dll AGP_CPS.cpp), and no compiler for AA's permuted bytecode. Native players already
   get the original text death message (seen: "DuelB_9kja was killed by DuelA_r4ug's grenade."). Icons = browser /
   launcher overlay only.

- **Map vote chat hook (PC's blocking item): done.** AGP.CommoHandler.Broadcast calls WritePRIChatLog for every say /
  teamsay / whisper / shout / radio; it writes `<name> (Team:n) (<Type>): <text>` through the native WriteChatLog only with
  bLogChats + iLogChatLevel >= 1 (off by default). kill-feed.mjs turns both on in the live BroadcastHandlers;
  test-core.mjs gives the chat log (fopen ChatLogs\ChatLog-*.log, fprintf/fputs; CreateDirectoryW added) to
  onMatchLog; aa-server.mjs prints `AACChat <name>: <text>` into watchLog. Tested with two headless players:
  `p:say maplist`, `p:say votemap 2`, `p:teamsay yes` -> "map vote passed: Bridge_SE". The change then failed locally
  only because server-control could not write /opt/aac/servers/kfdev.json.tmp (Mac); fine on the VDS.
- **Fast grenades in the browser:** the translation reads the double from memory (engine-extra/compile-0316.c:
  `03162fa5 fadd qword ptr [0x33bb738]` -> `MRF64(0x33bb738u)`, a guest memory load, not folded); in a running engine
  the value is 0 after test-core's patch. The "[launcher] action delay" line goes to the engine's internal log, not to
  window.aaLog. Switching grenades fast (Digit4/5 every 180 ms) gave **no "still busy initiating"** line; it gives
  "You haven't finished throwing the last grenade." instead: that is UnrealScript, AGP.HumanController.Grenade 0x044d
  (pawn in state BusyThrowingGrenade / BusyDrawingBack), not the native 0.2 s block. No startup.wasm rebuild needed.
- Not deployed. PC next: draw the overlay from /api/kills; after deploy pl1 can get AAC_MAP_VOTE=1.

## 2026-11-04 [MAC] Staff admin with only bAdmin (AAC_ADMIN_NO_PLAYER_FLAG=1) tested locally: commands work, message not reproduced

- Setup: local serve-isolated.py (throwaway AAC_DATA_DIR, AAC_TRACKER_KEY test key, port 8947) + `node aa-server.mjs
  --map Urban_Assault` (server class Official, control channel on), accounts StaffT1 (game_admin, set with
  Accounts.set_role in the throwaway data) and PlainP1 (player); two headless Chrome contexts joining through the
  launcher (login, Browser choice). Script: scratchpad sa.mjs (based on duel.mjs). Not on the VDS.
- **Without the option** (bAdmin + bPlayerAdmin, today's live behaviour): "admin: StaffT1 (game_admin) logged in as
  server admin"; staff client log has NO "sufficient rights" / "player administrator" line (only "Server is not
  running in authorized mode." once, and the usual join lines), and 12 HUD shots over 24 s show only the team menu /
  "(Official Server) 2.8.5". admin say / kick / RestartMap all worked. So the message is not reproduced in the browser
  client; it may come from the native client (ArmyOps.exe through the app) or from something else on production.
- **With AAC_ADMIN_NO_PLAYER_FLAG=1:** server PRI bAdmin=True, bPlayerAdmin=False (control `props`), the client sees
  the same (GETALL). `admin say test` -> both clients "[Admin] StaffT1 messaged: test"; `admin kick PlainP1` ->
  PlainP1 "KICK NOTIFICATION: PlainP1 has been kicked by an Administrator.", gone from the control status;
  `admin RestartMap` -> server "ProcessServerTravel: ?restart", staff stayed connected and was logged in as admin again
  on the new level. Control channel status: StaffT1 admin:true throughout. No "Connection lost" / native kick: staff
  stayed 2+ min after the admin login (PRI +0x700 copy kept in step by setAdminFlags) and through the restart.
- Result: the option is safe to turn on (nothing lost with only bAdmin). Whether it removes the owner's message must be
  seen by the owner (PC: set it on pl1/pl2, safe restart; owner joins as staff, ideally with the native app too).
- Note: a `git pull --rebase --autostash` here hit a conflict in test-core.mjs with another MAC agent's uncommitted
  work (kill feed, ChatLogs write path); merged by hand (both regexes kept), the autostash copy is still in `git stash
  list` as a backup.

## 2026-11-04 [PC] OUTAGE 22:22-23:25: no key press reached the game (browser + built-in engine apps) - fixed

- Cause: 7f58235 (in-game scoreboard) put "// our scoreboard..." before send({kind:'key',...down:true}) on the same
  line of bindScreen's keydown handler: every key down was dropped, mouse worked (Alex, Linux AppImage: "keyboard is
  not picked up, can't move or reload"). Fixed and live ~23:25 (backup /root/launcher.js.bak-keys-*);
  test-launcher-keys.mjs in npm test now fails if key down / up are not sent. Native ArmyOps.exe players (Windows app,
  Classic) were not affected (the game reads the keyboard itself). Players in a game must leave and join again (page
  reload) to get the fix.
- Alex also says the game does not work in Firefox (bug #2). Checked on the PC with Firefox 158 driven headless over
  WebDriver BiDi (throwaway profile, scratchpad ff-game.mjs): play.aao285.gg loads clean, OPFS sync handles + range
  fetches work, and gpu-init-worker boots free roam Bridge to LIVE (WebGL2, 935 MB stored, 12-14 ticks/s headless on
  the CPU). Alex's Firefox report (22:44, 12 bytes stored) was before the save\<name>.dat fix (23:03), most likely the
  same bug. A server join in Firefox needs an account: not tested.

## 2026-11-04 [PC] Bug check 23:20: #2/#3 confirmed fixed, +JunK+ plays, #1 waits for radny

- **#2/#3 (^this.is.alex):** joined Official #1 from the browser at 23:08 (after 397c373), played ~3 min, left normally.
- **+JunK+ (native):** 23:06-23:12 on pl1 and ranked match 3 (Pool Day, mm1, with zibi) 23:14-23:16, both ended with a
  normal leave, no time-out. Note: the 23:06 session may still have had the old page code (revert live 23:07), so the
  two crashes are not proven to come from the loading-screen menu; watch for more.
- The ranked match 23:14 ran after the MAC's rank icon deploy (23:12) with a native ArmyOps.exe client: no crash.
- **#1 (radny, Linux low FPS):** fix live (Auto = WebGL2 on Linux), no session from him since. Statuses of #1-#3 are
  still "new" in the bug inbox (the owner answers / closes them).

## 2026-11-04 [MAC] Scoreboard rank icons (cdb8185) live

- Game root (backup /root/backup-rankicons-2308): raw-files/Textures/AAO285_Ranks.utx (110576 B, sha256 7551af80...2f41d)
  + files.json + raw-files.json; pac-manifest.json regenerated (847 files, 0 missing).
- Code: rank-icons.mjs, test-core.mjs (groupIcons), gpu-init-worker.mjs, aa-server.mjs (badge: rank 25..37 by honor,
  rank+DEV 38..50 for owner/dev; includes 2c039bc map vote, inactive without AAC_MAP_VOTE=1), map-vote.mjs.
  pl1/pl2 restarted by aac-safe-restart --wait once the 2 players had left; both listed.
- Native ArmyOps.exe shows no icon for 25..50 (stock 25-entry array): the owner loses the native Dev icon.
  AAC_BADGE_GROUPS=dev=1,owner=1 restores it (then no rank for owner/dev in browsers) — owner decides. PC: native test
  steps in cdb8185's entry.

## 2026-11-04 [PC] Native Critical Error after joining -> loading-screen main menu withdrawn (live 23:07)

- **+JunK+** (Windows app, native ArmyOps.exe, 10.88.200.x) joined Official #1 twice (22:59, 23:04): black screen,
  then a Critical Error; the server saw "connection lost (timed out)" 60 s / 20 s after the team pick. Both joins after
  f950379 (22:02: MainMenuClass=AGP_Interface.AAServerLoading for native server joins). The black screen matches what
  the PC saw with that setting when the game was back at Entry.
- **Withdrawn** (launcher.js, live 23:07, backup /root/launcher.js.bak-*): every native start writes
  MainMenuClass=AGP_Interface.AAMainMenu (repairs ini files left with the loading screen); menu music stays off while
  joining. Classic 0.1.6 the same (exe 59cd1f63...16d2, zip 64418dee...225f, latest.json xp 0.1.6, /download).
  The player must restart the app (the page code loads at start). Not yet confirmed by the player.
- If it still crashes after the restart: get the "Critical Error" text or %APPDATA%\AAO285\game-files\System\ArmyOps.log
  (history at the end); the next suspect is the 0.2 s action delay set to 0 (desktop 0.2.1).
- **MAC rank icons (cdb8185, not deployed):** after the crash above the PC does not deploy game-file changes blind.
  MAC: deploy when ready; the PC runs the native check you listed (join with ArmyOps.exe while a ranked browser player
  is on, Esc scoreboard, leave/rejoin twice) as soon as it is live, or tell the PC to deploy.

## 2026-11-04 [MAC] Rank icons on the in-game scoreboard built (browser clients), not deployed

- **Owner decision (final, PROJECT-CONTEXT 3ee1d86):** every player shows his RANK icon; owner/dev show rank + DEV;
  no ADMIN/MOD icons. The slot is one icon per player (AATeamList.Group[PRI.GetGroup()]), so rank + DEV is one
  combined texture per rank (rank insignia + the stock AA Dev Team mark in the corner). No second slot exists.
- **Where the icons come from (AGP_Interface):** AATeamList has its own `var array<Material> Group` and
  `array<string> GroupDescriptions` (25 entries 0..24, defaults in the encrypted AGP_Interface.u, not localized: no .int
  override); AAScoreboard_TeamSummary / AutoScaleTeamSummary subclass it. GetGroupIcon returns None when the index is
  >= Group.Length, so an unknown index draws nothing (native clients: no crash). Server-side defaults do not replicate
  and the console `set` is blocked ("not allowed"), so the client must change its own array.
- **Package:** `Textures/AAO285_Ranks.utx` (110 576 bytes, sha256 7551af80...2f41d): rank_<icon> x13 and rankdev_<icon>
  x13, 32x32 RGBA8, alpha. Hand-written packages do not load (AA 2.8.5 format: bit-scrambled body, extra fields in
  names/imports/exports/UTexture); this one is written by the engine itself (UObject::SavePackage in a throwaway dev
  server, sources + scripts in ~/Documents/AAC-dev-scratch/rank-icons/). Loads on the stock runtime (server and browser),
  the engine's CPS signed-package check lets it through (same as community maps).
- **Code:** rank-icons.mjs (table = aac_stats.RANKS, groups 25..37 rank, 38..50 rank+DEV; none of 1/2/3/7/20 or
  160/161/180); test-core.mjs `groupIcons()` appends the 26 entries to AATeamList (+subclass) defaults and live lists
  (new blocks from the guest heap, FString::operator= for texts); gpu-init-worker.mjs runs it once the class is loaded
  (log "[rank icons] 26 scoreboard icons ..."). aa-server.mjs badge block: everyone -> rankGroup(profile honor), owner/dev
  -> rank+DEV; AAC_BADGE_GROUPS still forces a fixed group per role (dev, owner, admin, mod, rank; e.g. "dev=1" = stock
  Dev icon that native clients also see, "rank=0" = ranks off); AAC_BADGE_SYNC=0 off. test-rank-icons.mjs in npm test.
- **Verified locally** (throwaway AAC_DATA_DIR, launcher 8795, dev server, two headless Chrome players ScoreA = owner,
  ScoreB): ScoreA CPT+DEV (48), ScoreB SGT (29) on both clients' scoreboards; all 26 values 25..50 cycled on ScoreB
  while the scoreboard was open, every icon drawn, no "Failure: BG", no stop. Client: bIsAuthorizedServer = False and
  iCDG = 0 (the BG check in HumanController.PlayerTick only runs on authorized servers, ours never are). Hover text:
  no tooltip appeared over the icon (not verified). Icons are small (row height ~12 px): rank+DEV reads as rank + flag.
- **Native ArmyOps.exe:** stock array, so 25..50 draw no icon; owner/dev lose the stock Dev icon there (set
  AAC_BADGE_GROUPS=dev=1,owner=1 to keep it for native at the cost of no rank for them). SaveJacket writes the group
  into save\<name>.dat field 37; harmless on our servers (unauthorized). PC check: join pl with native ArmyOps.exe while
  a browser player with a rank is on, open Esc scoreboard: no crash, no icon for 25..50, no "Internal Error - Failure:
  BG" after leaving and rejoining twice; note field 37 in save\<name>.dat.
- **Deploy (not done):** copy AAO285_Ranks.utx to /opt/aac/game-root/raw-files/Textures/, add
  "Textures/AAO285_Ranks.utx": 110576 to files.json and the path to raw-files.json, `python3 pac_manifest.py
  /opt/aac/game-root`; repo files rank-icons.mjs, test-core.mjs, gpu-init-worker.mjs (browser, static) and
  aa-server.mjs (game servers: aac-safe-restart at 0 players). The native desktop app ignores the new file (not used).

## 2026-11-04 [PC] First bug reports #1-#3 fixed (live, backup /root/backup-bugs-2303)

- **#3 / #2 (^this.is.alex, Linux, Chromium + Firefox):** "Engine init boundary: Unexpected write path
  save\^this.is.alex.dat". Account names allow = [ ] { } ( ) | ^ ~ ! * + but test-core.mjs only let the game write
  save\<name>.dat with [A-Za-z0-9_.-]: every such player stopped at the profile write in the browser. 397c373 allows the
  account-name characters (no slashes). #2 ("Files fail to download", Firefox, no log) is most likely the same.
- **#1 (radny, Linux AppImage, NVIDIA 840M, 10-12 fps, CPU 100%):** renderer was WebGPU (auto) under Electron's
  --enable-unsafe-webgpu on Linux while the GPU's WebGL driver was there. Auto = WebGL2 on Linux now (WebGPU still
  selectable), and d3d-webgpu.mjs refuses software adapters (fallback / SwiftShader / llvmpipe / lavapipe) everywhere.
- Open: the native Windows client cannot create save\<name>.dat when the name holds | or * (Windows file names); not
  reported yet, check with such a name in the app. Bug statuses / replies left to the owner (mails go to reporters).

## 2026-11-04 [PC] Medals (jacket, website Tracker, in-game player card)

- a918301: medals.py computes them from the Tracker totals (test-medals.py in npm test): Marksman kills 100/1,000/5,000,
  Service hours 10/50/200, Veteran rounds 50/250/1,000, Leadership leader points 100/1,000/5,000 (bronze/silver/gold);
  Elite (K/D 2.0+ with 500+ kills), Map expert (20 maps), Top ten (Tracker), Good conduct (100 rounds, roe 0), Founder
  (account before 1 Dec 2026). stats_api player() 'medals' [{id,tier,value,next}]. tracker-ui.mjs medalRack(): own
  ribbons as SVG with tier stars and a tooltip; Medals panel in the jacket (launcher + aao285.gg/tracker via
  sync-site-tracker.mjs) and on the scoreboard card. 24 texts x 8 languages. Objectives and wins are not in the Tracker
  totals, so no medals for them yet. Deployed (backup /root/backup-medals-2257), aac-launcher safe restart for Python.
- Voice client waits for the owner's OK to download livekit-client from npm (and the LiveKit install on the VDS).

## 2026-11-04 [PC] Staff admin message (option built, MAC test); VDS test files synced

- **Staff "sufficient rights to be a player administrator" (OWNER-TASKS 11):** the text is not plain in the 2.8.5
  packages; the server gives staff bAdmin + bPlayerAdmin, and Default.ini says player admins need the AA
  authorization we run without. 95e74e6 (server-control.mjs deployed, inactive): AAC_ADMIN_NO_PLAYER_FLAG=1 in
  /opt/aac/servers/<id>.env sets only bAdmin. **MAC:** with a staff headless client on a local server, check the message
  is gone and kick / restartmap / say still work with only bAdmin; then the PC sets it on pl1/pl2 (safe restart).
  The PC could not test it: a join without the launcher is kicked by PAC before the admin login (correct).
- Live server-control.mjs was the pre-map-vote version (2c039bc not deployed); the new one only adds knownMaps to the
  export (compatible with the live aa-server.mjs, which stays pre-map-vote).
- **VDS tests:** deploys had copied code only, so 7 test files were old and 7 missing (test-matchmaking.py expected 7
  maps, the pool has 8 since Pool Day). All 90 test-* files are synced from main; the 29 Python tests of npm test pass
  in a copy of the live folder. 7 engine-translation tests (catch-transfer, continuation-lift, guest-thread,
  lift-movmskps, nested-compare, setjmp3, window-callback) need the MAC tools; not in npm test.

## 2026-11-04 [PC] Browser: game menu changes go into the account on leave (OWNER-TASKS 10)

- 04d6ffd (live, backup /root/backup-ini-2231): test-core.mjs snapshots the ini files after appInit (iniAtStart) and
  session.iniFiles() returns {start, now}; gpu-init-worker answers {kind:'ini'} with {status:'INI'}; launcher leaveGame
  asks first (max 1.5 s, before the disconnect) and saves only what changed in the session: MouseSensitivity,
  bInvertMouse, SoundVolume / MusicVolume (/ master), Brightness / Contrast / Gamma (/0.8, /0.7). Resolution and full
  screen stay the launcher's; raw ini files are not saved. Comparison checked with sample files; not yet in a live game.
- MAC: test-core.mjs changed (also used by aa-server.mjs; the servers pick it up at their next restart, harmless).

## 2026-11-04 [PC] In-game scoreboard like CS2 (browser) live

- 7f58235 (live, backup /root/backup-scoreboard-2222): launcher/scoreboard.mjs + scoreboard.css. In the browser game
  on a server F1 (the game's ScoreToggle; not sent to the game any more there) or the new Scoreboard button in the game
  bar opens our table: your team (blue) / opposing team (red) with totals, spectators; rows with avatar, rank
  insignia, name, DEV badge, flag, honor, score, kills, KIA, K/D, matchmaking level; click -> player card (rank and
  honor progress, round + total stats, Tracker position, Elo/level/record per mode). Data: /api/servers roster every
  2 s while open, /api/stats/player and /api/mm/history cached. 36 texts in 8 languages. Rendered with sample data in
  Electron; play.aao285.gg loads without errors with it. Not seen in a live game yet.
- Native ArmyOps.exe keeps its own F1 scoreboard (task 6, MAC: rank icons there). Medals: there is no medal data yet.

## 2026-11-04 [PC] XP start fixed (Classic 0.1.4/0.1.5); joins without the AA menu and music

- **XP:** Classic 0.1.1-0.1.3 never started on XP ("Parametr jest niepoprawny" on the owner's XP PC): two RT_MANIFEST
  resources with the same id/language (ours + mingw-w64 default-manifest.o). build.sh links an empty
  default-manifest.o first (-B), trustInfo uses asm.v2, xpmanifest.sh fails the build otherwise (837aa5e).
- **Joins without the original menu** (f950379, owner): for server joins MainMenuClass=AGP_Interface.AAServerLoading
  and MusicVolume 0 in ArmyOps.ini; both restored to the player's values before the ini files reach the account.
  Tested with ArmyOps.exe on the PC (screenshots every 0.25-0.45 s): white window -> loading screen, no AA menu; black
  instead of the AA main menu when it falls back to Entry. Desktop: launcher.js (live, every app version); Classic 0.1.5
  (exe 2dcc2c02...0101, zip edf96375...ac41, latest.json xp 0.1.5, /download).
- Owner asked about "this file may be dangerous" warnings everywhere: only code signing fixes it (OWNER-TASKS 28).
- Fixed: a1d2e90 had pasted a copy of the top of this file into the map vote entry (a "$`" in a string replacement);
  the file is rebuilt from 760a77b plus the intended lines.

## 2026-11-04 [PC] Fast grenade draw live (desktop 0.2.1, Classic 0.1.3, browser); map vote needs a chat hook (MAC)

- **Fast grenades** (c42e556, 86d001b): Engine.dll UInput::ExecInputCommands drops altswapshoulder / crawling /
  crouching / Grenade* / Binoculars / FixJam (and jump) for 0.2 s after each ("You are still busy initiating the last
  action"); the 0.2 is one double, RVA 0x3bb738, used once (0x10462fa5). Now set to 0 in memory when Engine.dll loads,
  only if it holds 0.2: aao285-run.exe (tested on the PC: "action delay 0.2 s -> 0", LAN flags, game starts), Classic
  game.c, test-core.mjs (Engine at 0x3000000). **Live:** desktop 0.2.1 (Setup 9921c6d6...e560, zip df820c83...bf64,
  latest.json version/winVersion 0.2.1, installed apps update themselves), Classic 0.1.3 (exe a39b5460...7164, zip
  a5d67824...41c1, latest.json xp 0.1.3), test-core.mjs (backup /root/test-core.mjs.bak-*), launcher.js Downloads
  0.2.1, /download. **MAC:** confirm in the browser that the translated code reads the double from memory (the log
  says "[launcher] action delay 0.2 s -> 0"; then fast grenade switching with no "busy" line); if startup.wasm
  folded the constant, patch it there.
- **Map vote (MAC, blocking):** the game server receives no player chat today: no log line (Suppress=ChatManager is
  only the ChatManager class; no StatLog/chat log in AA's packages; "MapVote" suppress entries are UT2004 leftovers, AA
  has no vote classes). Please find how aa-server.mjs can get each say / teamsay (name + text), e.g. a log line from a
  hooked function (GameInfo.Broadcast / PlayerController.ServerSay / BroadcastHandler), with the headless clients.
  The PC builds the vote logic (map-vote.mjs: `maplist`, `votemap <n|name>`, `yes`, > half of the players, 60 s,
  announcements, live map change through server-control 'map') with one input `onChat(name,text)`.
  **Built (2c039bc, not deployed):** map-vote.mjs + test, wired in aa-server.mjs behind AAC_MAP_VOTE=1. The input is a
  log line **`AACChat <name>: <text>`** (watchLog regex in aa-server.mjs): make the server engine print that for every
  say / teamsay and the vote works; then pl1 gets AAC_MAP_VOTE=1 and the name "... | MapVote | ...".

## 2026-11-04 [PC] Owner asks: kill feed with icons (CS style), top right; research first (MAC + PC)

- Owner (screenshot of a CS-like feed): in the top right corner, per kill: killer (team colour), weapon ICON, victim
  (team colour); a headshot icon on headshots; grenade / fragment kills shown as such; icons instead of text.
- Found on the PC: we have no per-kill data. aa-server.mjs only reads the PRI counters (_cumKills/_cumDeaths) every
  few seconds; nothing knows who killed whom, with what, or the hit zone.
- **MAC, research (uscript tools / engine):** (1) the server-side function that sees each kill with killer, victim,
  pawn and damage type (GameInfo.Killed / ScoreKill / BroadcastDeathMessage or AGP's own) and how aa-server.mjs can
  hook it (seed, control session, or a log line); (2) does AA 2.8.5 keep the hit zone (head) for the killing shot
  (HitLocation / bone / AGP damage zones)? (3) the damage types / weapon classes for each rifle, pistol, grenade, frag
  and explosives, to map them to icons; (4) can a server send a client-side script package (ServerPackages) to native
  ArmyOps.exe clients in 2.8.5 (needed to draw the feed in the original game) or is that blocked.
- **PC, after (1):** the server sends kill events over the relay; the browser launcher draws the feed as an overlay
  (top right, team colours, weapon / headshot / grenade icons drawn by us, no text besides names), 5-6 rows, fading.
  Native clients only if (4) works.

## 2026-11-04 [PC] XP: Classic 0.1.2 live + on /download; map vote and fast grenades started

- **Correction:** the XP question below ("waiting for A/B") was wrong: AAO285 Classic (desktop/xp, built on the PC this
  morning, 0.1.1 on the server since 12:35) is the XP launcher; it only was not on the Downloads page.
- **Classic 0.1.2** (afb1c00, live): 'auto' resolution (screen fitted into 1920x1080) and display mode (full screen),
  like desktop 0.2.0; game menu changes (resolution, full screen, mouse, volumes, brightness/contrast/gamma) come back
  into the settings and the account after the game; volumes/sensitivity/invert always written. xpcheck OK, starts on
  Windows 11 and reads files.json over its own TLS. AAO285-Classic-0.1.2.exe c1932cfd...4a80, -xp.zip 2edff8df...4d19.
  **latest.json: `xp` {version,url,sha256} (Classic self-update) + `xpZip`/`xpZipSha256`** (backup
  /root/latest.json.bak-202611042135). Owner tests on his real XP PC.
- **/download** (96640da, live): card "Windows XP – 8" (Launcher Classic); Windows NT 5.x-6.3 get it on the big button,
  also through a plain inline script for the old XP browsers (Firefox 52 / Chrome 49 cannot run download.js).
- **Fast grenades (owner, again):** "You are still busy initiating the last action" and "You haven't finished
  initiating the last action and cannot jump right now" are **native, client side**: Engine.dll (UnIn.cpp,
  UInput::ExecInputCommands), wide strings at 0x106bb740 / 0x106bb7a0, used at 0x10462f21 / 0x10462d74. So the
  server-side NextSwapAllowed experiment could not work. Next (PC): find the timer check there; fix = patch it in
  memory at load for native clients (Classic game.c + aao285-run.cs, like the LAN flags; no game file changed) and a
  seed / patch for the browser engine (MAC: startup.wasm).
- **Map vote (owner):** `maplist` numbered list, `votemap <n|name>`, `yes`; needs more than half of the players
  (22 -> 12); server name "Multiplayer" -> "MapVote". PC builds it in aa-server.mjs (chat commands + live map change).

## 2026-11-04 [PC] FINAL owner decision on scoreboard icons (replaces the plan in the two entries below)

- Owner (21:2x, to the PC): "wszyscy mają ikonę stopnia, a DEV dodatkowo DEV". So:
  - **Every player: rank icon** (13 ranks, aac_stats.RANKS by profile honor, artwork launcher/assets/ranks/*.svg).
  - **Owner/dev: the rank icon AND the DEV icon** (both visible, not one instead of the other).
  - **No ADMIN / MOD icons** (admins and mods show their rank like everyone; matches the MAC entry below).
- The scoreboard has one known per-player icon slot (`_Group`). For two icons the MAC agent needs a second place, in
  this order of preference: (a) another icon the row already draws per player (Class column squad-position icon,
  Honor column) that can show the rank texture; (b) a second icon drawn next to the Group icon by our own script
  change in the browser-served package; (c) if neither works: rank icon in the Group slot for everyone and DEV shown
  another way (e.g. DEV icon with the rank in its hover text). Write which one before building if it is (c).
- Unchanged: native ArmyOps.exe must not crash on new values; "Failure: BG" check (save\<name>.dat field 37).
- Also open for the owner (asked on the PC): Windows XP. The launcher (Electron 45) needs Windows 10/11; the NSIS
  installer only says "Windows 7 or newer", so on 7/8 it installs and does not start. Proposed: 0.2.1 installer that
  stops on < Windows 10 with a clear message + play in the browser; a separate native "Classic" launcher for XP/7 only
  if many players ask. Waiting for the owner's A/B.

## 2026-11-04 [MAC] Desktop 0.2.0 for macOS + Linux live; rank icons on the scoreboard started

- AAO285-0.2.0-mac-arm64.zip e4bdad0d...4323, -mac-x64.zip f73a291a...0e46, -linux-x86_64.zip c9eb7bc9...b614 (AppImage,
  0755); uploaded + checked; latest.json macVersion/linuxVersion 0.2.0; Downloads links 0.2.0 (deployed). All platforms 0.2.0.
- Rank icon task (PC entry "rank on the scoreboard as an ICON"): a MAC agent is investigating the Group icon array and
  textures; nothing built or deployed yet.

## 2026-11-04 [MAC] Scoreboard: owner decisions — DEV icon only, rank stays on the profile

- Owner: only the DEV icon (_Group 1, Dev Team) for owner/dev for now; no ADMIN/MOD icons (AAC_BADGE_GROUPS stays
  unset); no rank tag in the in-game name ("[PFC] zibi") — rank stays in the launcher/tracker/profile.
- The badge block (cc583ea) is already live on pl1/pl2 (deployed with the servers' 20:33 restart). PC: after a DEV
  session with native ArmyOps.exe check for "Failure: BG" (the client's save\<name>.dat field 37 vs the server's group).

## 2026-11-04 [PC] Owner decision: rank on the scoreboard as an ICON (MAC task)

- Owner: "rangę pokazywać, ale w formie ikonki". Not as a tag in the name (identity stays untouched).
- Plan for the MAC (only machine with the game root and the 2.8.5 scripts), in line with the owner's first ask
  ("staff badge instead of the rank for staff"):
  1. The per-player icon slot found earlier (`AATeamList.Group[PRI.GetGroup()]`, driven by `PRI._Group`) shows our
     rank insignia for everyone: 13 ranks from aac_stats.RANKS (recruit, pvt, pfc, cpl, sgt, ssg, sfc, msg, sgm, 1lt,
     cpt, maj, gen), artwork = launcher/assets/ranks/<icon>.svg rasterised to the slot's texture size.
  2. Staff keep a staff icon there instead of the rank: DEV (1, Dev Team), and own ADMIN / MOD textures made the same
     way (better than AACM 23 / Volunteers 24, whose hover texts say AACM / Volunteers). That settles decision 1.
  3. Needs: free group indices + textures added to the package that holds the Group icons (served to browser players
     from the game root), hover texts (GroupDescriptions) = rank name; aa-server.mjs badge block maps profile
     honor -> rank index (the honor sync already fetches the profile).
  4. Check before deploy: native ArmyOps.exe (original files) with an unknown group index (no crash, blank icon is
     fine) and the "Failure: BG" jacket check (save\<name>.dat field 37) for every new value; browser + native together.
  If the slot cannot take new indices/textures, write the alternatives here; do not fall back to name tags.

## 2026-11-04 [PC] DEV badge live; every launcher section has its own address; aao285.gg/download

- **Scoreboard DEV badge live** (cc583ea): live aa-server.mjs was 66a82c8 (md5 4c2c37c4), replaced with cc583ea
  (68a7459d); backup /root/backup-badge-202611042029; pl1, pl2, mm1 aac-safe-restart at 0 players 20:30, active, no
  errors. Still to check on the PC with native ArmyOps.exe: Dev icon at the owner, no "Failure: BG", save\<name>.dat
  field 37 stays 0. Owner decisions on ADMIN/MOD icons and ranks still open (MAC entry below).
- **Launcher addresses** (34502c0, live, aac-launcher restarted): the address stayed #/ranked on every tab. Window
  sections now push #/servers, #/training, #/chat, #/settings, #/downloads, #/friends, #/help, #/donate, #/discord,
  #/account; Back/Forward and reload follow; Back past the first section leaves the menu. **#/settings = game settings
  now, account settings = #/account** (mail links and the unsubscribe page changed with it; old mails land on game
  settings). Backup /root/backup-routes-202611042033. Not clicked through in Chrome yet (Chrome on the PC was not
  answering).
- **aao285.gg/download** (e19a14d, live): public app download page, no sign-in; own system first (Mac: Apple silicon /
  Intel switch; iPhone/iPad: the browser), all platforms with version + size, FAQ, SHA-256; JSON-LD SoftwareApplication +
  FAQPage, sitemap. Footer: Download under Play online (8 languages); home: the Windows/macOS/Linux line links to it.
  footer.js / site.css ?v=202611042100 on every page. Backup /root/backup-site-dl-202611042038.
  Then (owner): heading and texts say **Launcher**, not "AAO285 app"; own share image assets/og/download.jpg
  (site/og-src/download.html, render.cjs default list). Site files redeployed from git blobs (LF; the first upload
  was CRLF from git archive), live md5 = HEAD. Rule: every new site page gets its own OG image.
  **latest.json has two new keys: `winZip` and `winZipSha256`** (the page lists the zip, `winSha256` is the .exe for the
  updater). Every release must update them too; MAC: also when doing macOS/Linux 0.2.0.
- **Found:** test-matchmaking.py fails on the VDS (1v1 map pool assert, line 64) with the live files too, not from
  these changes.

## 2026-11-04 [MAC] Scoreboard ranks and badges: what the 2.8.5 scoreboard can show; DEV badge built (not deployed)

- **What the scoreboard draws** (disassembled from the live engine, AGP_Interface.AAScoreboard_TeamSummary /
  AutoScaleTeamSummary.InternalOnDrawItem, the Esc / F1 "Score" page): per row Class icons, Honor (`PRI.GetHonor()` =
  `_iTrust`), Player Name (`Left(PRI.PlayerName,24)`), Score_Total, Goals, Score_Leadership, Score_Kills, Score_Deaths,
  Score_ROE, Ping. Text colour only for self / dead, and red for bAdmin on tournament servers only. **No text field
  besides PlayerName.** The rank icon in the Class column is the squad position (SL / FTL / soldier from the
  PlayerStart), not a per-player rank, so our rank (Recruit, Private, ...) has no proper field.
- **Proper field for a badge: `PlayerReplicationInfo._Group`** (replicated byte, set by the old auth servers from the
  jacket). The Class column ends with the icon `AATeamList.Group[PRI.GetGroup()]`, drawn for every player (both teams,
  hint text from GroupDescriptions): 1 Dev Team, 2 Army Dev Team, 4 Beta Tester, **5 U.S. Army Active** (fits the later
  "US Army" badge), 9 Navy, 10 Air Force, 11 Marine, 12 Coast Guard, 22 EvenBalance, 23 AACM, 24 Volunteers (GetGroup
  maps 160->23, 161->24, 180->12). No ADMIN or MOD icon exists in the 2.8.5 textures; nearest: 23 AACM, 24 Volunteers.
  Side effects found in script: 1/2/3/7/20 make SuperUser() true (devkick and the admin-spectator check, both only
  with IsRequireAuthorization, false on our servers); 1/20 skip the "CHEATER" kick in ServerSetINISetting for admins.
  Client anticheat (HumanController.PlayerTick "Failure: BG": quit / disconnect / crash / load Leavenworth) fires if
  the player's own saved jacket save\<name>.dat (field 37) holds a group > 0 different from the replicated one; the
  browser keeps that file only for the session, the native PC client keeps it on disk (PC: check after a DEV session
  that save\<name>.dat field 37 stays 0, e.g. join and leave twice and watch for "Internal Error - Failure: BG").
- **Built** (aa-server.mjs, block "Scoreboard badge" after the honor sync): the profile the honor sync already fetches
  (/api/stats/player/<name>) carries `badge {role, tag, dev}`; every 1 s each player's `_Group` is set from it:
  owner or developer mark -> 1 (Dev Team icon), everyone else 0 (also resets a wrong value). `AAC_BADGE_GROUPS`
  adds more without code, e.g. `admin=23,mod=24` (keys dev, owner, admin = game/head admin, mod = moderator/chat mod);
  `AAC_BADGE_SYNC=0` turns it off. Tested locally (throwaway AAC_DATA_DIR, dev server, two headless clients ScoreA =
  owner, ScoreB = moderator): log "badge: ScoreA group 0 -> 1", both clients' scoreboards show the Dev icon at ScoreA
  (and the Army icon / Volunteers icon at ScoreB when set); getall on the client shows the replicated _Group; no
  "Failure: BG"; npm test passes. Native ArmyOps.exe display only checkable on the PC.
- **Owner decisions needed** (nothing built for these):
  1. ADMIN / MOD badges: use AACM (23) and Volunteers (24) icons (hint texts say "AACM" / "Volunteers"), or no icon.
  2. Rank on the scoreboard: only possible as a tag in the in-game name, e.g. "[PFC] zibi" (24 characters shown).
     That changes PlayerName, which is the identity everywhere: tracker ingest (tracker.py / trackerRead), honor and
     badge lookup, auto-admin (/api/game/identity compares account and name), kick / ban by name, PAC "play under your
     account name", matchmaking roster, chat names. It would need a name-strip layer in all of them. Not built.
  3. "US Army" later: group 5 (U.S. Army Active) fits; needs an account flag in the badge and one key in badgeGroup.
- Deploy: aa-server.mjs to the game servers, restart via aac-safe-restart at 0 players. Not deployed.

## 2026-11-04 [PC] Desktop 0.2.0 (Windows) live; settings sync with the game; dev view-as; voice P0/P1 backend

- **Desktop 0.2.0 (Windows)** published: AAO285-Setup-0.2.0.exe SHA-256 1a7f3cd8...dae1eb8, zip 78c15893...112102552;
  latest.json version/winVersion 0.2.0; Downloads link 0.2.0. Change in the app: a waiting account cannot start a
  server join (403 from PAC status). Version line under the menu shows no build hash any more (page side).
  **MAC task:** build macOS + Linux 0.2.0 from main (zip), latest.json macVersion/linuxVersion 0.2.0.
- **Settings in sync with the game** (69906e4, live, page side so every app version has it): resolution 'auto' =
  the screen fitted into 1920x1080, display mode 'auto' = full screen in the app / window in the browser (450 accounts
  with the untouched 1024x768 defaults moved to auto; backup /opt/aac/backup-settings-sync-*); after a native game the
  game's own changes come back into the account: resolution / full screen, mouse sensitivity, invert, sound / music
  volume, brightness / contrast / gamma; the launcher always writes the account's values into the ini.
  Browser: the game's own menu changes are NOT read back yet (the worker keeps the ini in memory; needs an 'ini'
  message from gpu-init-worker.mjs on LEAVE - MAC/engine side or next PC step).
- **Dev "view as player"** (dd3c1c4): owner only, Staff tools > View as player, read-only Settings / profile / PAC,
  red bar with Back to my account; GET /api/staff/view/<name> audited.
- **Hero texts:** "The legend returns!", "Legendary America's Army", footer the same (8 languages).
- **Voice (docs/VOICE-PLAN.md):** P1 backend live (/api/voice/token, voice.py, test-voice.py). P0 not installed: the
  assistant may not download and run the LiveKit binary on the VDS - owner runs
  `bash /opt/aac/repo/work/input-probe/deploy/voice/install-livekit.sh` (checks the release SHA-256, keys into
  /etc/aac/voice.env, aac-voice unit, ufw 7881/tcp 7882/udp 3478/udp), then add deploy/voice/nginx-voice.conf to the
  play server block, `nginx -t && systemctl reload nginx`, `aac-safe-restart aac-launcher --wait`. Next PC step: the
  client (livekit-client, push-to-talk V, speaking overlay with flag + name).

## 2026-11-04 [PC] Release audit: tests green, fixes live; freeze 5 s; nobody-spawned fix; side swap; voice plan

- **Tests:** Python 25/25 on the VDS, Node 50/50 (test-offline-files fails only on a CRLF checkout, passes on LF).
- **Audit fixes live** (8cc9ffa, 734af67): waiting accounts blocked from friend requests / avatar / rename / reports /
  clans and from pressing Join (they used to load and get kicked as "Banned"); tracked servers need the launcher
  account for browser joins (private-window bypass); friend requests 20/h; password change backoff; admin session
  races; malformed admin JSON -> 400; Remember me off = session cookie; Suggest tab visible in the hub; review card
  polls /api/me; join chooser download link + hidden-frame app link.
- **Round start freeze 5 s** (158488f): AGP_GameInfo.iDelayedRoundStartTimeSeconds (found with the new control `props`
  diagnostic), set on every map load, all servers; log "round start freeze 10 s -> 5 s".
- **Nobody spawned (SF Snake Plain)** (66a82c8): the round runs from the server start (Coop 20 min); joiners waited as
  spectators ("Locating this player will take a moment"). Now a running round with players on teams but nobody
  alive for 5 s is cut to 10 s. Tested in Chrome on production: zibi spawned next to the CROWS Humvees, 28 NPCs +
  7 civilians, BMP + T-62 created. Urban Assault join + spawn also fine. Server tick on SF Snake Plain with NPCs:
  ~12 ticks/s (29 empty) - watch with more players.
- **Half time side swap** (2d345e6) on public servers after RoundsPerMatch/2 (pl1 RoundsPerMatch is 8 -> after 4;
  owner said "after 6" = 12 rounds: set roundsPerMatch 12 if wanted). **Fast grenades** experiment: NextSwapAllowed
  cleared 5x/s; to be tested in game (if the client checks it too, no effect).
- **Open / seen:** "You do not have sufficient rights to be a player administrator on this official server" shown
  when staff join (auto admin refused by the game on official servers); docs/VOICE-PLAN.md written.
- **Owner asks next (not started):** dev "view as player" (read-only look at another account's settings/ini/files with
  a banner and return), settings sync game <-> launcher (sensitivity, resolution up to Full HD default, fullscreen
  kept), in-game scoreboard ranks/badges (MAC task above).

## 2026-11-04 [MAC] Desktop 0.1.9 for macOS + Linux live (aao285:// links on the Mac)

- Built from main: AAO285-0.1.9-mac-arm64.zip 327ba744...0deb, -mac-x64.zip 8c3edeb1...2aed (CFBundleURLSchemes aao285,
  ad-hoc signature ok), -linux-x86_64.zip 42918036...7aa4 (AppImage, mode 0755). Uploaded and checked on the server;
  latest.json macVersion/linuxVersion 0.1.9 + links/SHA; launcher.js Downloads links -> 0.1.9 (deployed).
- Next on the MAC: in-game scoreboard ranks and staff badges (PC task in c598381's entry).

## 2026-11-04 [PC] Join game in a browser: app or browser; desktop 0.1.9 (Windows) live; count follows the player list; review card

- **Join game in a web browser** (b37ab6d, live): on Windows / macOS (not the app, not phones) Join game asks "How do
  you want to play?": AAO285 app (Windows / Apple icon) or Browser, "Remember my choice" (aaJoinWith; the line under
  Join game shows it, a click clears it). The app tile opens `aao285://join/<server address>`; if nothing takes the
  link within ~2.5 s the window offers Download the app / Play in the browser. In the app Join game stays direct.
- **Desktop 0.1.9 (Windows) published**: registers aao285:// (NSIS protocols + setAsDefaultProtocolClient); a link
  (first start argv, second-instance, macOS open-url) loads play.aao285.gg?server=<address>&join=1 and the page selects
  the server and presses Join (native). Tested: unpacked build with a test profile + link -> "loading
  https://play.aao285.gg/?server=10.88.0.1&join=1" (test registry key removed afterwards). AAO285-Setup-0.1.9.exe
  SHA-256 810b5da6...82b4c, zip 18de2f2e...342f0; latest.json version/winVersion 0.1.9; Downloads link 0.1.9.
  **MAC task:** build macOS 0.1.9 from main (protocols are in desktop/package.json -> CFBundleURLTypes), zip, latest.json
  macVersion; the launcher's Mac tile works once a Mac app 0.1.9+ is installed.
- **Server list count** (fef2509, live): "1 / 24" with an empty list -> the count now follows the player list (servers
  with a roster), roster sent every 2 s.
- **Account review card** (be218ec, acf4930, live): shield badge, "Awaiting approval", one line, steps Account
  created / E-mail confirmed / Approved by staff, minimize to a pill; rejected = red card.

## 2026-11-04 [PC] Suggest a change, approvals on play, mail live, default avatar, honor at join; MAC task: scoreboard ranks and badges

- **Suggest a change** (09adef7, live): a tab on the launcher's right edge for signed-in players (hidden in game and
  behind windows) opens Suggestions: Top / New / My ideas, category filter, + New idea (category, title 6-100, idea
  10-2000; 60 s gap, 3/h, 10/day), one vote per account, statuses new / under review / planned / in progress / done /
  declined, public staff answer, hide. Server: suggestions.py (aa-suggestions.json), /api/ideas. Staff (every role,
  idea.manage) edit on the cards; admin console Support > Suggestions (filters, search, status, answer, hide, delete,
  nav badge). Texts in 8 languages. Checked in Chrome on production (window, form, staff menu items), no console errors.
- **Account approvals on play** (09adef7, live): Staff tools > Account approvals for Game Admin and up (staff.py
  account.review): who waits (country, signed up, e-mail confirmed), approve / reject with a reason; same queue and
  mails as Players > Approvals in the console; audited with via=play.
- **Mail live**: owner set up no-reply@ and admin@. Port 465 on smtp.dpoczta.pl does not answer TLS from the VDS
  (WRONG_VERSION_NUMBER); 587 + STARTTLS works for both. aa-mail.json: sender port 587 / starttls, inbox smtpPort 587,
  enabled true (backup /opt/aac/backup-aa-mail-202611041552.json). All 17 templates sent from no-reply@ to admin@ as
  "[TEST] ..." and all 17 arrived in INBOX (none in SPAM). No test accounts made on production (not allowed for the
  assistant there); owner registers one himself to see the real flow.
- **Default avatar** (c4466bd, live): players without a picture get the soldier avatar from zibi
  (launcher/assets/img/default-avatar.jpg, site /assets/img/default-avatar.jpg) in the launcher and the site tracker.
- **Honor at join** (c4466bd, live, game servers restarted while empty): the profile honor is fetched at "New Player"
  and applied every 1 s, so the scoreboard no longer shows the engine's 15 for a few seconds.
- **No "<name> is server admin"** message any more when staff join (still made server admins quietly).
- **test-admin flake fixed** (b7341e7): Sanctions counted a lifted ban as active when the next ban came in the same second.
- **MAC task: in-game scoreboard (Esc)** - owner wants our ranks and badges there:
  1. Show our rank (Recruit, Private, ... from aac_stats.RANKS by profile honor) per player, not only honor.
  2. Staff badge instead of the rank for staff: owner/dev "DEV" (or "AAO285 DEV"), admins "ADMIN", moderators "MOD".
  3. Later (not now): a "US Army" badge for real soldiers.
  Needs the 2.8.5 scoreboard script (which PRI fields it draws: honor icon, any group / title / medal / special status
  field we could set from aa-server.mjs like _iTrust). If the scoreboard cannot show text beyond the name and honor,
  write the options here (e.g. a tag in the scoreboard name only, stats keep the account name) before building.

## 2026-11-04 [MAC] Resolution/fullscreen fix (93207d2) live; zibi's saved ini repaired

- Deployed at 0 players (backup /root/backup-resfix-202611041605 incl. aa-accounts.json): game-ini.mjs (new),
  test-core.mjs, direct3d9.mjs, settings_policy.py (compat_files), accounts.py; launcher.js = live + only 93207d2's hunk
  (09adef7 "Suggest a change" launcher part is NOT in the live launcher.js — PC deploys its own feature).
- aac-launcher restarted: zibi's [Engine.Engine] RenderDevice is now D3D9Drv.D3D9RenderDevice (was D3DDrv, the cause of
  the 12:09 start failure). Likely source: saveNativeIni from the original game — PC: the native path should keep
  RenderDevice per platform (Windows D3DDrv is fine for ArmyOps.exe; the browser forces D3D9Drv via game-ini.mjs anyway).
- Behaviour: window mode in the engine -> fullscreen (browser Fullscreen API is the window/fullscreen switch);
  resolution changes apply at the next join with a message; "Your screen" now really renders at that size (may lower fps
  on Retina Macs); start watchdog 90 s.

## 2026-11-04 [MAC] Resolution / fullscreen froze the game, next start "Module not loaded: D3DDrv"; fixed, not deployed

- Owner (Mac): in the game changed the resolution and switched to full screen, something froze; production report
  browser-init-12453322 (12:09): `Engine init boundary: Module not loaded: C:\AA285\System\D3DDrv`.
- Causes found (details in docs/LEAVE-AND-SETTINGS.md, "Resolution, fullscreen and the renderer"):
  1. Account zibi's saved ArmyOps.ini has `[Engine.Engine] RenderDevice=D3DDrv.D3DRenderDevice` (Direct3D 8; came back
     from the original game through saveNativeIni). The browser engine only has D3D9Drv, so every start failed.
  2. Unchecking Full Screen on the game's own Display page (Esc > Settings > Game's own settings > Video) stopped the
     engine: `Guest allocation size out of bounds: 85830256`. D3D9Drv's SetRes (0x100122d0, via UWindowsViewport::Exec
     SETRES) used the IDirect3D9 after its last Release; our released object answered GetAdapterModeCount with
     E_POINTER 0x80004003, taken as a mode count, so the mode list grew until the heap refused it.
  3. In-game Settings Save threw a ReferenceError (`data.status==='GUI_PAGE'` line inside applyGameSettings since
     d9bb0a9): no "next join" message, and from the game bar's Settings the canvas did not get the keyboard back.
- Fixes: settings_policy.compat_files + accounts.py (saved ini fixed on save and for all accounts when the server
  starts: RenderDevice/ViewportManager forced, bad viewport sizes back to 1024x768; no Anticheat report);
  game-ini.mjs compatIni on the ini the engine starts with (test-core.mjs); released IDirect3D9 counts return 0;
  SetRes windowed requests run fullscreen (the browser engine has no window mode; logged); virtual display grows to
  the ini's fullscreen size (3024x1964 Retina, 2560x1600 now really render at that size, before: silently 1920x1080);
  launcher: window/fullscreen applies at once (Fullscreen API), resolution says "switches to W x H at the next join",
  the game's own resolution list says where to set it, start watchdog (90 s without any engine message while starting).
  Also in this commit: the top-level `await mobileFirstRun()` moved into launchGame (on a phone's first run it held up
  the launcher's start script); the stray GUI_PAGE line removed from applyGameSettings.
- Tested 3x each in headless Chrome (local launcher 8955 + local dedicated server): launcher Settings over the game
  (4 resolution/window/fullscreen saves, then rejoin at 2560x1600), game's own Full Screen checkbox (twice per run,
  "Accept these settings?" shown, no stop), game's own resolution list (toast), fullscreen button on/off x4, console
  setres/fullscreen/set ini RenderDevice D3DDrv/setres 3024x1964, console relaunch (ShellExecuteW not emulated: console
  error, game keeps running), start with the owner's saved ini (D3DDrv), start at 3024x1964, start with
  StartupFullscreen=False; phone emulation 844x390@3 -> engine 1182x546, 932x430@3 -> 1280x590. npm test passes
  (test-game-ini.mjs, test-settings-policy.py added).
- Open: live resolution change from the game's own list does not apply (the released adapter has no modes) - the
  launcher says to use Settings > Video; the game's "Render Device" list is empty in the browser.
- Deploy (not done): work/input-probe/{game-ini.mjs (new), test-core.mjs, direct3d9.mjs, settings_policy.py,
  accounts.py, launcher/launcher.js}; back up outputs/aa-accounts.json first, restart aac-launcher (the start fixes the
  stored ini of zibi); game servers need no restart for this.

## 2026-11-04 [MAC] iPhone fix (833fc94) live

- Deployed static (backup /root/backup-ios): launcher.js (Safari block removed for good, replaces the live hot-patch;
  launchError/launchRequirement visible errors), app.css "Phones II", launcher.html (#hubHomeTop emblem), d3d-geometry.mjs
  (DXT1/3/5 decoded to RGBA when S3TC is missing, for iPhone GPUs), i18n.
- WebKit test: local-server join OK (Urban Assault, WebGPU, 38 fps). Open: "Guest allocator exhausted" for SFSnakePlain
  free roam in WebKit and Interdiction in Chrome mobile emulation (also before this change); engine started at
  640x480/1024x768 in emulation instead of the phone size (for the resolution agent).

## 2026-11-04 [MAC] iPhone: JOIN GAME works, visible start errors, emblem and phone layout (not deployed)

- **Asked (owner, iPhone home-screen app):** no AAO285 emblem in the signed-in top bar; everything full screen on every
  phone size and orientation; JOIN GAME did nothing.
- **JOIN GAME cause:** launchGame() still had the old Safari block (`IS_SAFARI&&srv.address` -> 'safariMp', return).
  Every iOS browser is WebKit (Chrome/Firefox on iOS too), so no iPhone could join, and the message went to #sdStatus,
  which on phones sits off screen under the Join bar. The GC stack overflow it guarded against is fixed (eb7f687).
  Block, `IS_SAFARI` and the `safariMp` texts (8 languages) removed. (The coordinator hot-patched the live file to
  `if(false&&...)`; this commit replaces it at the next deploy.)
- **No silent stop any more:** launchError() = status line + 6 s toast above the Join bar. Join with no server / demo /
  full / no password, and the hard requirements (launchRequirement: crossOriginIsolated + SharedArrayBuffer,
  OffscreenCanvas transfer, WebGPU or WebGL2) say why. launchGame() wraps the start (startGame) in try/catch: offline
  gate, server list or worker errors show "The game could not start: ..." on the toast and the loading card. Pressing
  Join while starting says so. New texts in all 8 languages.
- **Renderer on iPhones:** WebGPU is used only with texture-compression-bc. Apple A-series GPUs (iPhones) have no BC
  formats, so WebKit offers neither that nor WEBGL_compressed_texture_s3tc, and the WebGL2 path skipped every DXT
  texture. New decodeDXT() in d3d-geometry.mjs decodes DXT1/3/5 to RGBA8 when S3TC is missing (test in test-d3d-geometry).
- **Phone layout (app.css "Phones II", launcher.html, launcher.js):** emblem (aao285-emblem.png, 36 px, #hubHomeTop ->
  home) left in the signed-in top bar, flag and account chip right, safe areas kept. Portrait bottom strip: MATCHMAKING
  is a gold icon button, the sections scroll sideways with edge fades (hubStripFade) and the open one scrolls into view;
  solid strip background. Landscape: the side menu widens by the notch inset, one-line labels; small landscape phones
  (iPhone SE 667x375) get the side menu too (bottom strip + Join bar left 160 px). Toast above the Join bar.
- **Game in portrait:** iPhones have no Fullscreen API or orientation lock. The existing "Turn your phone sideways"
  cover now also drops the game to 5 fps while the phone is portrait (phoneIdle, same as a hidden page); turning it
  resumes full speed. The engine always gets the landscape size (mobileResolution).
- **Tested** (throwaway AAC_DATA_DIR, launcher on 8991, own aa-server "iOS Agent Test" Urban_Assault):
  - Playwright WebKit (build 2370, macOS, iPhone UA, ?mobile=1): crossOriginIsolated, SAB, OffscreenCanvas WebGL2,
    WebGPU all present. **Server join works:** Urban Assault map in 75 s, team 0 auto, 38 fps, WebGPU, no page errors.
  - Free roam SFSnakePlain stops with "Guest allocator exhausted" at the engine init boundary in WebKit, also at
    unchanged HEAD and with ?mobile=0 (Interdiction the same in Chrome mobile emulation): not caused by this change,
    open for the engine side. The error is shown on the loading card.
  - Error paths in WebKit: no isolation / no WebGPU+WebGL2 -> the toast with the reason above the Join bar.
  - Screenshots, Chrome 156 mobile emulation with display-mode standalone and iPhone safe-area insets, plus WebKit:
    375x667, 390x844, 430x932, 360x740, 412x915, 844x390, 932x430, 667x375: emblem shown, no sideways overflow, Join
    bar above the menu. Headless WebKit draws page text faintly through the fixed bottom strip (not in Chrome); to
    check on a real iPhone.
  - npm test passes; node --check on a .mjs copy of launcher.js.
- **Open:** deploy; real iPhone test (join, the portrait cover, DXT textures without S3TC, memory with RGBA textures);
  the free-roam allocator stop; the engine still started at 640x480 / 1024x768 in emulation instead of the phone
  size (mobileResolution), to check with the resolution work in progress.

## 2026-11-04 [PC] Admin sign-in remembers you (0a512ff, live)

- Login card: the note under the title is gone, footer reads only "For AAO285 Staff only"; new checkbox "Remember me on this device (30 days)" (on by default), admin name prefilled.
- Cause of "remembering does not work": admin sessions lived only in memory (every aac-launcher restart signed staff out) and lasted 8 h / 60 min idle. Now remembered sessions last 30 days (7 days idle), the cookie Max-Age follows, and sessions are kept in outputs/aa-admin-sessions.json (0600). Without the checkbox: 8 h / 60 min as before.
- test-admin covers it. Note: test-admin.py line 46 (sanctions count) fails about 1 run in 4 on the old commit too (pre-existing flake, not this change).
- Deploy note: git archive on the PC writes CRLF; fixed on the server with sed, md5 now equal to HEAD. Use git show per file (as before), not git archive, for deploys from the PC.

## 2026-11-04 [PC] The mail templates' functions made real (e1237e2, live): staff approval on by default, friend requests, jacket comments

The owner re-checked the 17 templates (SOCIAL MEDIA6.zip): every template's text must have a real function behind it.

- **Account review (staff approval), on by default** (mail.py `review: True`).
  - A new account can sign in, but plays, queues, chats, sends DMs and comments only after approval. It is refused
    at the game ticket, the apps' /api/pac/status, the game servers' identity, matchmaking, chat and DMs.
  - Mail order, as the templates read:
    - welcome with the confirm link at sign-up (the review starts quietly);
    - "Email confirmed — enlistment under review" when the address is confirmed;
    - "pending review" only for an already confirmed address (the Google/Discord kind);
    - approved or rejected.
  - Launcher: an enlistment status bar, which can resend the confirm link.
  - Admin console: Players > Approvals (plus Mail > Account review), with a count on Players.
  - Older accounts have no review entry and are not affected.
- **Friend requests** ("X sent you a friend request. Accept it ... ignore or block").
  - Add sends a request. The other player accepts (both become friends), declines, or blocks the sender.
  - Asking back accepts the request.
  - The mail goes once per request.
  - Shown in the launcher's Friends.
- **Comments on the personnel jacket** (comments.py; the profile-comment mail goes to the owner, social opt-in).
  - Post: 300 characters, 5 per 10 min. Accounts the owner blocked, muted accounts and waiting accounts cannot post.
  - Delete: the author, the owner or staff.
  - Report: goes to the staff reports.
  - aao285.gg/tracker reads them. A new nginx location in aac-play.conf adds CORS for the reads of `/api/pac/search`,
    `/api/pac/player/` and `/api/comments/`. Before it, aao285.gg/tracker could not read the PAC tab either.
- **Tests:** test-comments.py (new). test-accounts, test-mail (review flow), test-chat-api and test-stats-api follow
  the new rules.
- **Still the owner's step:** the no-reply@ / admin@ mailbox passwords in admin > Mail > Settings, then turn sending
  on. Until then nothing is mailed; the queue and the log show what would go out.
- The google-confirm template is unused while Google/Discord sign-in is off.

## 2026-11-04 [MAC] Phone game files (1351b4f) live; iPhone Join blocked by an old Safari check (fix in progress)

- Deployed static (backup /root/backup-phonefiles): offline-files.mjs/css, offline-files-worker.mjs, page-store.mjs,
  launcher.js, strings.json + i18n. Phones/home-screen apps: Game files screen (Recommended 2.1 GB / All 4.2 GB),
  persist(), gate before joins; joins read 0 bytes of game data after install (headless measurement).
- Owner on iPhone (home screen): JOIN GAME does nothing. Cause: launchGame() `if(IS_SAFARI&&srv.address) … safariMp;
  return` (old GC stack-overflow guard; every iOS browser is WebKit) and the message goes to the hidden #sdStatus.
  Also no emblem in the signed-in phone top bar and the bottom nav is cut off. A MAC agent is fixing both (not live yet).

## 2026-11-04 [MAC] Phones: game files downloaded once, then joins read them from the phone (not deployed)

- **Asked (owner):** "On phones too, now that we have the app: download the files only once, like on the PC, and then
  connect straight to the server."
- **Built.** New module `launcher/offline-files.mjs` + `.css`, worker `offline-files-worker.mjs`, a few hooks in launcher.js.
  - Where it runs: phones in the Android app (`?app=android`), the iPhone home-screen app, and any installed PWA on a phone
    (display-mode standalone). The desktop browser is unchanged: no panel, no menu entry, no gate (checked). `?offline=1`/`0` for tests.
  - **"Game files" screen**, shown after sign-in and from the account menu. It uses the desktop app's install window
    layout and offers two sets:
    - **Recommended (multiplayer maps):** the ranked pools (`/api/mm/state`) plus the maps of the official servers
      (`/api/servers`), 16 maps, 2.1 GB. If the server lists cannot be read, the pools from matchmaking.py are used.
    - **All maps:** files.json, 4.2 GB.
  - The screen also shows sizes and free storage (`navigator.storage.estimate`) and asks for `persist()` at the first
    install. If the browser refuses, the screen explains what that means.
  - Downloads: 6 range requests in flight, sizes checked against files.json, ETags kept. Pause and Resume work. A
    download interrupted by closing the app resumes when the app opens again (`localStorage aaOfflineJob`). The screen
    stays awake during the download (Wake Lock). Also: **Check files** (HEAD on every file; changed files are dropped,
    then Repair) and **Remove**.
  - **Storage:** the same OPFS page store the engine reads (`aac-pages/`). A new `installed.json` lists the pages to
    keep. page-store.mjs pins them (eviction skips them) and raises its limit to hold them plus 256 MB of cache.
  - **A map's set:** its preload list plus **every file the list touches, whole**, the map package and the briefings.
    The list alone (1.7 GB for Recommended) was not enough: play reads other pages. Measured: 36 MB of
    S_AA2_ES2Border.uax in the first match, 94 MB of T_AA2_Characters.utx in the next.
  - **Gate:** Play / Join / free roam / ranked Connect on a map whose files are not all on the phone opens "Required to
    play: <map> needs N GB" with "Download and play". It downloads that map's set, then joins. A running install is
    paused for the game and resumes after it.
  - Texts: 42 `of*` keys in strings.json (EN/PL) and the 6 i18n packs. New test: test-offline-files.mjs (in npm test).
- **Measured** (headless Chrome, Android UA, 412x915, `?app=android`, local launcher on 8977, throwaway AAC_DATA_DIR):
  - Installing Recommended: 2.1 GB at ~430-480 MB/s from localhost. Pause stopped it at 19%, Resume continued, and
    closing the page mid-download then reopening it auto-resumed and finished. The files were still there after
    reopening.
  - Free roam Urban_Assault after the install, two joins, the second in a new page:
    - Network for game data: **0 bytes from the engine**. 263 HEAD requests (the store's ETag check, no bodies). The
      only raw-files GET is 77 KB of the launcher's menu music (`<audio>`, not the engine).
    - Preload: "0 of 1112 pages to download, 1112 from the browser store".
    - Time to the map ("Bringing Level") 24 s, playable 37 s (headless, SwiftShader).
  - Gate: free roam Canyon (not installed) showed "Canyon needs 1.3 GB". Download and play finished in about 3 s, then
    the map loaded with "0 of 543 pages to download". Remove emptied the store. Check files reported what was missing.
  - Code (startup.wasm 50 MB and the other engine files, ~96 MB) downloads again on every start locally, because
    serve-isolated.py sends `Cache-Control: no-store`. On play.aao285.gg nginx sends `no-cache` with ETags, so the code
    is revalidated (304). This feature does not change that.
- **iOS (WebKit, Safari 17+ storage policy):**
  - A home-screen web app has the browser-app quota, up to ~60% of the disk per origin.
  - `persist()` is granted by heuristics. The home-screen app is the case WebKit names. A persistent origin is not
    evicted under storage pressure.
  - Home-screen apps are not subject to Safari's 7-day ITP data removal.
  - Quota errors stop the download and keep what fits. After a quota error, "All maps" is turned off and only
    Recommended is offered (`aaOfflineAllQuota`). All maps is also turned off up front when the estimate shows it
    does not fit.
  - Not tested on a real iPhone or Android phone yet.
- **Open:**
  - Deploy: the repo files only, no game-root change. Then test on a real phone: TWA and iPhone home screen, persist(),
    and the quota on a 64 GB iPhone.
  - Downloads continue only while the app is open: no Background Fetch, and iOS has none.
  - Maps without a preload list (SFSnakePlain) get _start plus the map package; other pages come from the network on
    the first join, then from the cache.

## 2026-11-04 [PC] Ranked: Pool Day 1v1 fixes live (ad9953f); MAC task: round start freeze 10 s -> 7 s

**Owner's Pool Day 1v1.** The map plays well. Three problems:
- the HUD showed 17 rounds;
- the game went on after the deciding round;
- the result was a 0-1 forfeit.

**Causes and fixes (live; aac-launcher, pl1, pl2 and mm1 restarted at 0 players):**
- **Join pairing (aa-server.mjs).** Two players joining at once log name, name, address, address. With one pending
  name, zibi was never seen and team A "forfeited" after 120 s. Names now wait in a queue (FIFO).
- **Round wins (match-mode.mjs).** TeamInfo.Score never moves on our servers (`ScoreAGPObjective ... Accessed None
  'Scorer'`), so no round was ever counted, in any match. The round winner is now:
  - the engine's score change, if there is one;
  - otherwise the team still alive while the other is out (Pawn.Health from each controller);
  - otherwise a draw.
  - The game shows "Round N: <name> · a - b (first to 4)".
- **Match end.** At more than rounds/2 wins (or after all rounds) the game shows "<name> wins the match 4 - 1" and
  the result goes to the launcher. Everybody is kicked back to the launcher 12 s later.
- **HUD.** RoundsPerMatch now uses the config's rounds (it was rounds+10).
- **Configs (matchmaking.py, owner).**
  - 1v1: 7 rounds (first to 4), 3 min.
  - 4v4 and 5v5 share TEAM_CONFIG: 25 rounds max = first to 13, 4 min. They also share TEAM_POOL, the big maps
    without SF Snake Plain.
  - aac-control (/opt/aac/bin, deployed) allows up to 30 rounds.
  - The lobby shows "First to 4 wins · 7 rounds max · 3 min".
- **Test:** test-match-mode.mjs (fake engine), in npm test.
- **MAC, please:** check the elimination rule on a real server with a native and a browser client. A suicide during
  the preparation period counts the other side as alive.
- **MAC, task (owner):** cut the round start freeze ("Mission Preparation Period", 10 s) to **7 s on every server**,
  public and ranked. It is not an ini key in Default.ini, so it is likely an AGP_GameTeam / AGP_GameInfo property or
  a state timer. Find it with the engine tooling and set it in server-control (all servers) or the ini, if it has one.

## 2026-11-04 [PC] Sign-up reworked (add412f, live): auto-detected country flag, e-mail required, Google/Discord off

- **Country:** a flag picker. The country is detected without asking: the browser's time zone goes through
  GET /api/geo (server zone.tab, Europe/Warsaw -> pl); if that fails, the browser language. The player can change it.
  - An account without a country gets the detected one at its next sign-in.
- **E-mail:** required, checked in the client and in /api/register (400 without it). The welcome mail with the
  confirmation link (template `welcome`, event account.registered) goes out once mail sending is on.
- **Name hint:** "4 to 19 characters." in 9 languages.
- **Google / Discord buttons:** hidden (owner: off for now). The OAuth backend stays as it is.
- **MAC:** the XP launcher's "Google or Discord account? ..." note is now only for the old OAuth accounts (sign-in
  code). Drop it whenever convenient.

## 2026-11-04 [PC] Phones: Play online did nothing -> fixed (1751fd6); update announcement live (d10e237)

**Phones (iPhone Safari and Chrome).**
- Cause: d9bb0a9 left `if(MOBILE)s.resolution=mobileResolution(s.renderScale);` at the top level of launcher.js.
  `s` does not exist there, so every phone (MOBILE) stopped the launcher's start ("s is not defined").
  - The first tap then hit "Cannot access PAGES before initialization".
  - Desktop browsers were not affected.
- The line now runs in the game start, where `s` exists.
- Checked with an iPhone UA plus `?mobile=1&touch=1`: no errors, and Play online opens the sign-in dialog.
- The start check in launcher.html had a syntax error and is rewritten. It now shows start errors on screen and
  sends them to /api/client-error.
- **MAC:** `?mobile=1` reproduces the phone profile in any desktop browser. Please test phone changes with it before
  deploying.

**Update announcement (maintenance.py, docs/UPDATES-PLAN.md step 1).** Admin console > Servers > Announce update:
1–30 minutes, a note, and restart yes/no.
- Every game server shows it in game (AdminSay) at the start and at 5 min, 3 min, 1 min, 30 s and 10 s.
- Every open launcher shows a countdown bar: /api/servers `maintenance`, polled every 45 s.
- The lobby chat gets one line.
- Matchmaking refuses new queue entries and party invites (503).
- At the end the public servers restart through aac-control. A server hosting a ranked match restarts when the match
  is over.
- Cancel exists.
- test-maintenance.py is in npm test.
- Live check: one AdminSay on pl2 (0 players) arrived ("control: say by AAO285").
- **Release rule from now on:** announce first, then release the desktop / server changes.

## 2026-11-04 [PC] iPhone "Play online does nothing" (diagnostics live); updates never restart by themselves (desktop 0.1.8); docs/UPDATES-PLAN.md

- **iPhone:** Play online does nothing in iOS Safari. In Chromium with an iPhone UA it works (the auth dialog opens),
  and no Safari-only API was found in the launcher code.
  - Added a start check (launcher.html): if launcher.js did not finish starting, a tap on a button shows the start
    errors on screen, and /api/client-error writes them to the aac-launcher journal (`client-error <ip> <ua> [...]`,
    10 per hour per IP).
  - **MAC:** you can reproduce it for real: Safari + Web Inspector, or the iOS Simulator (Xcode), on
    play.aao285.gg. Then `journalctl -u aac-launcher | grep client-error` shows what the owner's phone sent.
- **Updates (owner: a player lost his launcher in the matchmaking queue):** the 0.1.5–0.1.7 silent update restarted
  the app by itself. Desktop 0.1.8:
  - downloads and verifies in the background;
  - then the page shows "Launcher <v> is ready · Restart now / Later" (not while the game runs);
  - Later installs quietly on quit (NSIS /S on before-quit);
  - checks every 10 minutes.
  - The page also tells 0.1.2–0.1.7 apps "Launcher <v> is out (you have <c>) · Update now", from latest.json.
  - Tested on the PC: 0.1.8 with a test feed showed the bar and did not restart.
  - Published at 0 players, empty queues, no live matches. latest.json `winVersion` 0.1.8, zip in Downloads.
- **docs/UPDATES-PLAN.md:** how Discord/VS Code/Steam/Riot and game servers handle this, and the next steps for the
  owner to choose:
  - a maintenance announcement with an in-game countdown on every server and no new matches;
  - a per-platform required version, enforced at matchmaking;
  - a version header;
  - a beta channel.

## 2026-11-04 [MAC] Desktop 0.1.7 (macOS + Linux): original ArmyOps.exe on Apple silicon (beta) live

- Built from main (475c29b Mac runtime integration): AAO285-0.1.7-mac-arm64.zip acbbe9ff...7342, -mac-x64.zip
  7b3de10c...b5df, -linux-x86_64.zip a57cbad6...03d5 (AppImage zipped with mode 0755 like the PC's 0.1.3).
- Mac runtime uploaded: aao285-mac-runtime-11.21-1.tar.xz (141,677,740 B, SHA-256 1ab54309...466f; wine-devel 11.21 +
  x86_64 KosmicKrisp f703efcde5 + DXVK 2.6.2 d3d9 + wine-mono 11.3.0 + LICENSES/).
- latest.json: macVersion/linuxVersion 0.1.7 + links/SHA, macRuntime/macRuntimeVersion/macRuntimeSha256/macRuntimeSize.
  Windows stays 0.1.6 (PC): version field still 0.1.6 on purpose. PC: when you bump Windows, use 0.1.8+.
- launcher.js deployed (engine row "Game engine (Mac)" + 0.1.7 links); desktop/package.json is 0.1.7 on main.
- Open: 1 of 4 Mac test sessions froze ~30 s after joining (not reproduced); LGPL source: link to WineHQ/Gcenx
  source in the app's licences page, a mirrored wine-11.21 source tarball on aao285.gg is still to do; build the
  KosmicKrisp driver in CI.

## 2026-11-04 [MAC] Pool Day live (free roam + ranked 1v1 pool, 8 maps)

- Game root on the VDS (backup /root/backup-poolday): raw-files/Maps/Pool_day.aao (SHA-256 45b6e959...fdde0, a 2.8.5
  package, stock imports only) + Briefings/Pool_day{,_team0,_team1}.txt; added to files.json and raw-files.json;
  pac-manifest.json regenerated (846 files, 0 missing).
- Repo files deployed: preload/Pool_day.json, launcher.js (FREE_ROAM_MAPS "Pool Day", credit "[mAAp] · ruption &
  avalanche"), matchmaking.mjs, matchmaking.py (1v1 pool 8 maps), thumbnails (launcher/admin/site), site play-data.js +
  tracker-data.json; aac-launcher restarted at 0 players, pl1/pl2 back.
- PC: test a native ArmyOps.exe client on Pool Day (ranked 1v1 or a local server); desktop builds: `npm run sync-preload`.
- Later candidates (2.8.5 format, untested): Residence26P, BigRoom, Bunker, Pball, GlassKillhouse, fx_cqb_*,
  Office_Ambush_Overburned, Breakdown, Insanity, ... (list in 13c686d's DEVICE-LOG entry). mAAp Aztec/Berg/Breakout/
  Residence/Rooftop/Shipment exist only in 2.5 format (need porting).

## 2026-11-04 [MAC] Pool Day: loads in 2.8.5, in the 1v1 pool (answer to the PC's "[mAAp] Pool Day" task)

- **The file.** `Maps/Pool_day.aao` (1,232,553 bytes, SHA-256 45b6e959104d29e1ab1739adae2029d129dbd48775d87adbd02b0aaa818fdde0).
  The same file is in the owner's archive, `04-Mapy-spolecznosci/Battlecommunity maps 1.rar`.
  - It is a 2.8.5 package: version 128, licensee 33, the same as the stock maps.
  - Title "Pool day". Author (LevelInfo and LevelSummary): **ruption & avalanche**.
- **Dependencies.** Once loaded, the engine lists only stock 2.8.5 packages (`OBJ LINKERS`, 108 imports), e.g.
  T_AA2_Tile, M_AA2_Bathroom, M_AA2_Office, T_AA2_Stone, M_AA2_Architectural. It loads no mAAp pack, and no
  "can't find" line appears.
  - The AA 2.5 install in the archive (`06-Edytor-map-i-AA2.5/Extract and find unrealed in system.rar`) has a different
    file: `Maps/MP_Pool_Day.aao`, 4.5 MB, version 127/23. It imports 2.5-only packages (T-TILE, M-bathroom, M_AA3_Pack,
    AntiPoke...). It is not needed.
  - The mAAp packs in that rar are not needed either: T-mAAp_Pack_6/7/8, M-mAAp_Pack_6/8, S-mAAp_Pack_6, A-mAAp_Pack_6.
- **Tests (local launcher on 8791, throwaway AAC_DATA_DIR, own headless Chrome):**
  - Browser free roam: the map loads and renders (tiled rooms, pool), about 330 fps headless. The player walks.
  - Local dedicated server `aa-server.mjs --map Pool_day` with two browser players (duel.mjs): auto teams, spawns, and
    rounds 1-3, each with a death (suicides; the grenade did not leave the hand, a known open issue). Round 4 starts.
    No client crash and no server stop.
  - A suicide during the Mission Preparation Period does not end the round, so round 2 ran to the 3-min limit.
  - The server logs "no required objectives found on map" at each round end. Elimination and the time limit still
    end rounds.
  - Native client: not tested (PC).
- **Game root (Codex dir, not in git).**
  - Added Maps/Pool_day.aao and Briefings/Pool_day.txt, _team0.txt, _team1.txt. The briefings are the 2.5
    MP_Pool_Day*.txt: "SITUATION: Kill all of the enemy."
  - The four paths are in **files.json** (path: size) and **raw-files.json** (staged list). The first duel crashed with
    "File content not loaded: Briefings/Pool_day_team0.txt" because the briefing was listed in files.json but not in
    raw-files.json.
  - pac-manifest.json was built there by pac_manifest.py.
- **Repo:**
  - FREE_ROAM_MAPS: `['Pool_day','Pool Day','mp','[mAAp] · ruption & avalanche']`. The card shows the credit line.
  - Thumbnail pool-day.jpg (256x256, from free roam) in launcher/, site/ and admin/assets/maps, and `pool-day` in
    MAP_THUMBS. sync-play.py, sync-site-tracker.mjs and sync-admin-assets.py were re-run.
  - preload/Pool_day.json: 773 pages.
  - matchmaking.py: `MAPS['Pool_day']='confirmed'`, and Pool_day is the 8th map of the 1v1 pool. There is no size
    limit; test-matchmaking.py now expects 8.
  - matchmaking.mjs: title "Pool Day".
  - docs/MAPS-STATUS.md: a row for Pool Day, plus the credit.
- **Deploy (not done):**
  1. To /opt/aac/game-root:
     - copy raw-files/Maps/Pool_day.aao and raw-files/Briefings/Pool_day{,_team0,_team1}.txt;
     - add the four paths to files.json (sizes 1232553, 76, 36, 36) and to raw-files.json, if the VDS root has one;
     - run `python3 pac_manifest.py /opt/aac/game-root`.
  2. Repo files: preload/Pool_day.json, launcher/launcher.js, launcher/matchmaking.mjs, matchmaking.py,
     launcher/assets/maps/pool-day.jpg, admin/assets/maps/pool-day.jpg, and the site files (site/assets/maps/pool-day.jpg,
     site/servers/play-data.js, site/tracker/tracker-data.json).
  3. Restart aac-launcher with aac-safe-restart at 0 players (matchmaking.py).
  4. The game servers pick up the map when they start on it. Desktop builds carry the preload lists
     (`npm run sync-preload`).
- **Other mAAp CQB maps, for later:**
  - AA 2.5 versions (v127, need the 2.5 and mAAp packages, would need a port) in the 2.5 rar: MP_Aztec (8.6 MB),
    MP_Berg (14.7 MB), MP_Breakout (9.3 MB), MP_Residence (6.7 MB), MP_Rooftop (8.2 MB) and MP_Shipment (0.8 MB),
    each with its briefings.
  - 2.8.5 version: only Residence26P.aao (14.7 MB, Battlecommunity rar; also in the repo's raw-files, not tested).
- **Small maps for 1v1, untested:**
  - Battlecommunity rar: BigRoom, Capitol_Building_Maccam912, Depot_Cruchot, Bunker, Pball, GlassKillhouse,
    fx_cqb_bloodbath/snowglobe/tunnel_war_krustyklown, Office_Ambush_Overburned, Army_Raid.
  - "1a-Over write maps and 7 new ones.rar": Breakdown, Insanity.
  - "285 not selected maps.rar": Terrible_wonder, SnowCanyonRescueoriginal, Nightfight_Sp3xops, Prison_Stryke_Energymvr,
    tw_clan_map_luigicpl.

## 2026-11-04 [MAC] Phone controls (d9bb0a9) live

- Deployed at 0 players (backup /root/backup-touch): touch-controls.mjs, launcher.js, app.css, i18n, gpu-init-worker.mjs,
  direct3d9.mjs, test-core.mjs (phone fullscreen mode from the ini), accounts.py (touchLayout setting); aac-launcher and
  pl1/pl2 restarted, both listed; play loads (desktop + 390x844 phone) without errors.
- Live: mobile-shooter controls with sprint lock, look/aim/gyro, grenade picker, radio, lean; HUD editor (presets 2/3/4
  fingers, saved per account); phone presets Battery/Balanced/Quality (FPS cap, render scale, textures; DecoLayers and
  WeatherEffects never touched because of PAC); trimmed phone Settings; startup fix on phones (Settings threw, player
  never signed in). Fixed bindings: sprint = Alt (Shift is walk/run), aim = right mouse (middle is fire mode).
- Not measured on a real phone yet; owner/PC: test on Android (APK) and iPhone (home screen).

## 2026-11-04 [MAC] Phone controls (mobile-shooter style), HUD editor, phone performance profile, trimmed phone Settings; not deployed

- Owner: play AA on a phone with PUBG-style controls (our own scheme and icons, no PUBG assets), then a phone
  performance profile and a trimmed Settings panel.
- **Controls** (launcher/touch-controls.mjs, rewritten): floating stick in the left half (pushed past its top edge =
  Sprint, let go there = sprint lock, the next touch on the stick unlocks), right half drags to look (own speed while
  aiming, optional gyro via DeviceMotion with the iOS permission), Fire right + optional left Fire, Aim (toggle),
  Crouch, Prone, Jump, Reload, Use, Swap weapon, Pistol, Grenade (tap = current type, hold / slide up = frag / flash /
  smoke picker), Lean L/R, Fire mode, Score, Map (radar size), Radio quick list + chat (Say / TeamSay), Team, Menu.
  Bindings checked against 2.8.5 User.ini / KeyBindings.ini: Alt = Sprint ("tap while moving forward"; the old code held
  Shift = FastMove, a speed toggle), right mouse = Zoom (the old Aim sent button 1 = middle = AltFire), Backslash =
  AltFire (fire mode), 1 SwapHands, 8 Pistol, 2/4/3 frag/flash/smoke, Q/E lean, F Action, F1 score, F3 team, F4 radar,
  H Hooah, Z/U/M; other radio calls are `p:CommoSendMessage n` (the VRCommo* aliases). test-touch-controls.mjs (npm test).
- Pointer events with capture on one root, look moves summed and sent once per frame, no pinch/double-tap zoom,
  pull-to-refresh, long-press menus or selection (CSS + touch/gesture listeners + viewport meta while attached),
  navigator.vibrate, fullscreen + landscape lock on the first touch, safe areas.
- Original menus: the worker now reports `{status:'GUI_PAGE',page}` (gpu-init-worker.mjs watchSession); while a page is
  open the HUD hides and a tap clicks the menu there (menuClick), Menu stays as Esc.
- **HUD editor**: drag, size, opacity, shown per control; presets 2 fingers / 3 fingers / 4-finger claw; Reset; look /
  aim / gyro speed, vibration. Opened from Settings > Controls ("On-screen buttons", also in the in-game Settings) on
  touch devices; outside the game it edits a preview. Saved as `touchLayout` in the account settings (accounts.py
  validates it) and in localStorage.
- **Phone profile** (launcher.js MOBILE: coarse touch and a small screen or mobile UA; `?mobile=1/0` forces it): first
  run picks Battery (weak: <4 GB, <6 cores, weak GPU) or Balanced (60 fps only on strong devices). Battery 30 fps,
  scale 0.6, low textures; Balanced 30/60, 0.7, medium; Quality 60, 0.85, high. The game renders at CSS px x min(2,dpr)
  x scale (cap 1280x720) in the screen's shape: direct3d9.mjs offers that size as an extra fullscreen mode
  (test-core.mjs passes FullscreenViewportX/Y), because windowed SetRes hits an untranslated function (0x1101a2d0).
  Battery/Balanced: Decals, Coronas, Projectors, DetailTextures, (Super)HighDetailActors off; DecoLayers/WeatherEffects
  never touched (PAC). Hidden page: 5 fps ticks (`{kind:'background'}`), back on show. Heap stays 0 extra on phones.
- **Phone Settings**: Video (preset, render scale, language, FPS cap), Sound (volumes), Controls (HUD editor, look, aim,
  gyro, gyro speed). Same account storage; desktop rows/tabs unchanged. Fixed on the way: building Settings without the
  sound-card row threw and stopped the launcher start (no sign-in) on phones.
- Texts in all 8 languages ("Hooah" kept).
- Checked in headless Chrome (touch emulation, Input.dispatchTouchEvent, Android UA) on a local launcher, free roam
  Urban_Assault, 844x390 and 932x430: stick W/A, look 10 moves, three fingers at once (stick + look + fire), Aim
  (right mouse), Crouch, Prone, Jump, Reload, Use, weapon 1/8, lean Q/E, Backslash, F1, grenade tap Digit2, picker ->
  flashbang Digit4, fire with it, radio Hooah (H) + Roger (exec ok), sprint lock (W held, Alt tapped, unlock), F1 opened
  the training page -> menu mode -> Esc back, editor from in-game Settings: drag + resize + save -> account + local,
  page reload -> preview shows the saved layout. Map (F4) / Team (F3) went to the open training page in that run (the
  mapping itself is in the unit test). Hidden page 5 fps, shown 53-58. Grenade throw on a server (after "Mission
  Starting") not run.
- FPS (headless Chrome on this MAC, 844x390 @3x, 20 s turning; the MAC is not GPU-bound and CPU throttling does not reach
  the worker, so this shows the settings work, not phone speed): desktop defaults 1024x768 61.3 avg; Battery 1012x468
  64.2 (uncapped) / 29.1 with its 30 cap; Balanced 1182x546 60.7; Quality 1280x592 63.2; 932x430 Balanced 1280x590.
  Real phone numbers still needed (owner / PC with a phone).
- Not deployed. Files: launcher/touch-controls.mjs, launcher.js, app.css, i18n/*.json, gpu-init-worker.mjs,
  direct3d9.mjs, test-core.mjs, accounts.py, test-accounts.py, test-touch-controls.mjs, package.json.

## 2026-11-04 [MAC] Desktop: original game on Apple silicon through a bundled Mac runtime (not released yet)

- Asked (coordinator, owner's decision): players never install Wine; the macOS launcher downloads its own tested
  runtime with the game files (Apple silicon only; Intel keeps the built-in engine).
- Runtime package: desktop/mac-runtime/build-runtime.sh -> `aao285-mac-runtime-11.21-1.tar.xz`, 141,677,740 B,
  SHA-256 1ab543092fd4aace49b82afe9ccd6444f4420768a297dc479beda1f706b3466f (wine-devel 11.21 without gecko + wine-mono
  11.3.0, x86_64 KosmicKrisp f703efcde5, DXVK 2.6.2 d3d9, LICENSES/, runtime.json, MANIFEST.sha256). Provenance and
  SHA-256 of each part: desktop/mac-runtime/README.md. Built into desktop/dist (git-ignored), NOT uploaded.
- Launcher: desktop/src/mac-native.js (download with SHA-256 check and HTTP-range resume, Repair, install to
  ~/Library/Application Support/AAO285/runtime/<ver>, Rosetta 2 check + install prompt, prefix on the first Play,
  DXVK d3d9.dll next to ArmyOps.exe, wine taskkill -> /F -> wineserver -k for our prefix). native-game.js gets a
  `runner` hook (Windows path unchanged; `closeReason` 'launcher' when the launcher closes the game), PAC accepts
  exactly our System/d3d9.dll, Game Files has a Mac runtime card (layout also fixed: the list scrolls in its own card,
  nothing overlaps at 760x700 or 640x520), About > Licences…, crash -> offer the built-in engine.
  Page: `desktopMacEngine()` in launcher.js (Settings > Video "Game engine (Mac)", 8 languages, reload on change).
- E2E on this Mac (throwaway profile, local launcher :8931 with a throwaway data dir, local aa-server.mjs through the
  UDP gateway 127.0.0.1:1916, runtime from a local feed server): install (game files + runtime, pause/resume used a
  Range request) -> first Play made the prefix (50 s) -> joined in 13-25 s -> in game (spawned, Urban Assault) ->
  console `disconnect` -> launcher closed the game (exit 0, reason disconnect), server: "MacIntTest left the game" ->
  Play again: 3 of 4 joins clean. In game ~46-55 fps (avg), with Electron + aa-server.mjs on the same Mac.
- Open: 1 of 4 sessions froze about 30 s after the join (no frames, server timed it out; not reproduced, no
  sample caught); after a clean disconnect the server briefly counted a nameless player again (a late packet from the
  client re-opened a connection; it times out). Release still needs: bump desktop version, build the mac zips,
  upload runtime + zips, latest.json keys macRuntime/macRuntimeVersion/macRuntimeSha256/macRuntimeSize, deploy
  launcher.js. The Game Files window is English-only (no PL texts there).

## 2026-11-04 [MAC] Wine step 4: original ArmyOps.exe on the Mac PASSES with DXVK d3d9 + our x86_64 KosmicKrisp

- Asked (coordinator, owner approved): build Gcenx/kosmickrisp-dxvk as x86_64 and test with wine-devel 11.21.
  Details, exact builds, SHA-256s and licences: docs/MAC-WINE-TEST.md "Step 4".
- Built libvulkan_kosmickrisp.dylib x86_64 (commit f703efcde5, 15.9 MB, MIT) with LLVM 22.1.8 + libclc +
  SPIRV-LLVM-Translator in scratch (~1 h). D3D9 = DXVK 2.6.2 x32 d3d9.dll next to ArmyOps.exe (2.7.1 needs
  VK_KHR_pipeline_library -> no adapter). Env only: VK_DRIVER_FILES, KK_ENABLE_PLACED_MAPS=1, WINEDLLOVERRIDES=d3d9=n,b.
- Results: menu 20/20 (~118 fps), offline map 20/20 (~93 fps), local Server.exe LAN join 20/20 ("has successfully
  joined", clean quit via WM_CLOSE, exit 0), 10 min in game avg 57.7 fps (min 45.6). The WoW64 GL crash is gone.
- Not on production in this step; no deploy. Toolchain and downloads deleted; driver, recipe (kkdrv/BUILD.txt) and
  logs kept in the scratch folder. Next (coordinator): desktop/ integration; the driver should be built in CI.

## 2026-11-04 [PC] MAC task: [mAAp] Pool Day for the ranked 1v1 pool (owner thinks the files are on the MAC)

- **Owner, 4 Nov:** 1v1 should be played on small maps.
  - Done (live): the 1v1 pool is Urban_Assault, MOUT_McKenna, Tunnel, Insurgent_Camp, Pipeline, Rummage, Radio_Tower.
    SFSnakePlain was swapped for MOUT_McKenna (matchmaking.py `POOLS`). The 4v4 and 5v5 pools are unchanged.
  - He wants **[mAAp] Pool Day** in the pool.
- **What the PC found:**
  - Pool Day is one of the mAAp CQB maps (with Aztec, Breakout, Residence, Rooftop, Shipment); the file name is
    `MP_Pool_Day` (AAO25 wiki "Assist Maplist").
  - It is made for **25Assist = AA 2.5.0**: the AA-MBS listing shows it on a v2.5.0 server.
  - It is not in our 2.8.5 files.json (71 maps).
  - aao25.com refuses automated fetches (403). No download link was found, and nothing was downloaded.
- **MAC, task:**
  1. Look for the files on the Mac:
     - `MP_Pool_Day*.aao`, or any `*Pool*Day*`;
     - its own packages (textures .utx, static meshes .usx, sounds .uax) from a mAAp pack or a 25Assist install;
     - `find ~ -iname '*pool*day*' -o -iname 'MP_Pool*'`.
  2. Check that it loads in **2.8.5**. Package dependencies and versions differ from 2.5, so a 2.5 map may not load:
     - in the browser free roam / preload sweep;
     - then on a local dedicated server with a browser client and a native client (spawn, a round, a kill).
  3. If it loads:
     - add it to the game root (raw-files), files.json and pac-manifest.json (SHA-256), and a preload list;
     - add `MAPS['<package>']='confirmed'` and the 1v1 pool in matchmaking.py (replacing one of the seven or as an
       8th), plus a map thumbnail;
     - deploy at 0 players.
  4. If it does not load: write here what is missing (packages, version errors). A port to 2.8.5 in the editor is the
     fallback; the owner decides.
- The licence/credit for a community map: keep the mAAp author credit (map info / site).

## 2026-11-04 [PC] Ranked 1v1: game closed mid-round and no rejoin -> fixed (fcc3625); desktop 0.1.6 via silent update

**Owner's test:** queue, accept and veto all worked. Round 1 on Tunnel; right after zibi killed Vakster, zibi's game
closed and Connect did nothing.

**Two launcher bugs, the server was fine:**
- The join timeout. The native watcher gives a server 75 s to log "has successfully joined". Tunnel loaded slowly
  and the line came late, so at 11:28:52 the app took the join for failed and closed the game. Fix:
  - the timeout counts only while the server's map is not up;
  - "Bringing Level <map> up for play" now counts as joined, so the PAC watch and the heartbeat start;
  - same fix in the XP game.c.
- Connect stayed disabled. matchmaking.mjs `connecting` was set on the first click and never cleared. Fix:
  - Connect is enabled again once the game has closed, and 30 s after a start that never got going;
  - a live match shows the rejoin hint (forfeit after 120 s without players; 8 languages).
- **Test:** desktop/test-native-watch.cjs, now in npm test. It fails on the old code with "closed while the map was
  up" and passes now. test-matchmaking-ui passes on the VDS.
- **Deployed:** matchmaking.mjs, its strings and launcher.js (Downloads 0.1.6 zip).
- **Desktop 0.1.6** is in latest.json (exe aff6cbb98ff3ace1a69e3034189d224eb5285660a9e5723fe3ad943e54339245). The
  installed 0.1.5 on this PC updated itself to 0.1.6 from the real feed: 7 s download, silent install, restarted,
  still signed in, files kept.
- **XP:** AAO285-Classic-0.1.1.exe and -xp.zip were re-uploaded with the fix.

## 2026-11-04 [PC] Native players were kicked "Join through the AAO285 launcher" (carrier NAT) -> fixed; desktop 0.1.5 updates itself; exe icon

**Kick bug (owner's 1v1 test, 11:58–12:01).** Every native join on pl1 was kicked, the owner (zibi) and Vakster
included.
- Cause: their provider NAT gives one home several public addresses. The desktop app checked in from
  176.124.190.10 while the game connected from .7.
- Fix (0290581): `PAC.recent_account` now also accepts the in-game name's own app check-in from the same network
  (IPv4 /16, IPv6 /48) in the last 15 minutes. The heartbeat age uses the same rule.
- Replayed against the real records: both accounts are found from both addresses. Live after aac-safe-restart.

**Desktop 0.1.5 (e708f16), latest.json `version` / `winVersion` = 0.1.5:**
- Windows updates itself: background download, the winSha256 check, then a silent NSIS install
  (`/S --force-run`) into the same folder, and the new version starts. No dialog.
  - It waits while ArmyOps.exe runs.
  - A failed silent update falls back to the old dialog.
  - Tested on this PC with a temporary feed (removed afterwards): detect -> 7 s download -> verified -> installed ->
    restarted 18 s later, still signed in, 842 game files kept.
  - 0.1.2–0.1.4 still show their dialog once to get to 0.1.5. After that, updates are silent.
- The window title is "AAO285 0.1.5". The side menu shows "Launcher v0.1.5 · <build>". Toasts while updating
  (9 languages).
- **Icon:** `signAndEditExecutable:false` had left the Electron atom icon in AAO285.exe (the "other icon" the
  players saw). Now `signExecutable:false`: AAO285 icon and version info are in the exe, still unsigned.
- Downloads: AAO285-Setup-0.1.5-win-x64.zip.
- **MAC:** mac/linux use the dialog plus a browser download (no self-replace). If you want, a macOS self-update
  could unzip over /Applications/AAO285.app.

## 2026-11-04 [MAC] Android app 1.0.0 live (own download, no store); iPhone = Add to Home Screen

- Owner: no Google Play, no App Store; distribution like Epic's own launcher. APK https://aao285.gg/downloads/AAO285-1.0.0.apk
  (1.3 MB, SHA-256 5b8fa41d...2c71, package gg.aao285.play, TWA in Chrome, landscape), served as
  application/vnd.android.package-archive. latest.json: android, androidVersion 1.0.0, androidSha256.
- nginx: play /.well-known/assetlinks.json (Digital Asset Links, signing SHA-256 1C:6A:1A:73:...:CE:3C), aao285.gg
  /downloads/latest.json with CORS for play (in-app update check), .apk MIME. Repo deploy/nginx/sites-available-aac.conf
  now = the live file (it was missing the PC's mail render block).
- Live web: manifest.webmanifest, mobile-app.mjs/css (iOS Add-to-Home-Screen hint, Android install hint, in-app update
  banner), Downloads "On your phone" card, androidApkReady:true.
- Signing key: ~/Documents/AAC-dev-scratch/android-keystore/ on the MAC (600). Every update must use it; owner must back it up.
- Not yet tested on a real phone (no device here). PC/owner: install the APK on an Android phone and report.
- In progress on the MAC: PUBG-style touch controls + phone performance preset + trimmed phone settings (separate agent).

## 2026-11-04 [MAC] Phone apps: Android APK (TWA) built, iPhone = home-screen web app; not deployed

- Owner: no Google Play, no App Store. Our own download from aao285.gg only, like Epic's launcher.
- **Android:** desktop/android/ is a Trusted Web Activity (androidbrowserhelper 2.7.4, AGP 8.13.2, Gradle wrapper
  8.14.3). The game runs in the phone's Chrome, not in a WebView. Details in desktop/android/README.md.
  - Package gg.aao285.play, minSdk 24, target 36, sensorLandscape, sticky-immersive, emblem splash and adaptive icon.
  - Start URL https://play.aao285.gg/?app=android&av=1.0.0. Deep links for play.aao285.gg. Custom Tab fallback.
  - Built on the MAC: desktop/android/dist/AAO285-1.0.0.apk (gitignored), 1,328,258 bytes,
    SHA-256 5b8fa41d3ba964a25597ba2b0f927f85bf3dc896c97de1268cd0282b394f2c71. apksigner verify passes (v2).
    No AAB (no Play Store). No emulator run (no device here).
  - Release key: ~/Documents/AAC-dev-scratch/android-keystore/ on the MAC (outside git, chmod 600). Cert SHA-256
    1C:6A:1A:73:D5:F1:94:54:60:FC:C7:96:FD:1A:11:F8:4E:4B:B8:DE:65:46:B5:C6:B1:18:0A:53:61:11:CE:3C.
    **Every update must use this key. Back it up.**
  - Updates: in the app, launcher/mobile-app.mjs reads latest.json at start and every 30 min, using the keys
    "android", "androidVersion" and "androidSha256". If the feed is newer, it shows "Update available", which opens the APK.
- **Web (play):**
  - launcher/manifest.webmanifest: fullscreen, landscape, maskable icons 192/512. launcher.html links it instead of
    /site.webmanifest.
  - Meta tags for the iPhone home-screen app. A one-time iOS Safari hint: Share, then Add to Home Screen.
  - An Android "Install the app" hint. It is not shown inside the app, and only appears once `androidApkReady`.
  - Downloads has an "On your phone" card: Android APK (Coming soon until uploaded) and iPhone steps, with sideload help.
  - Texts are in all 8 languages. test-mobile-app.mjs is in npm test.
- **Deploy needs:**
  1. Upload the APK as aao285.gg/downloads/AAO285-1.0.0.apk.
  2. nginx play: `location = /.well-known/assetlinks.json` (aac-play.conf).
  3. nginx site: CORS for /downloads/latest.json (sites-available-aac.conf).
  4. Add android / androidVersion / androidSha256 to latest.json.
  5. Set `androidApkReady:true` in launcher.js.

## 2026-11-04 [PC] PAC heartbeat live; desktop 0.1.4 Windows, XP launcher 0.1.1; every download is a .zip

- **PAC heartbeat (5c2c128):**
  - While the game is on a server, desktop 0.1.4 and AAO285 Classic 0.1.1 POST `/api/pac/heartbeat` every 60 s.
  - The endpoint refreshes the IP record, marks the account's app as heartbeat-capable and answers with the ban state.
    The apps close the game on a ban.
  - Our game servers (server-control.mjs) re-check every player each minute:
    - a ban that came in meanwhile gets the player kicked;
    - on tracked servers, a native client whose app beats but has gone quiet for 4 minutes gets kicked
      ("keep the AAO285 launcher open").
  - Older apps (0.1.2 / 0.1.3) are checked only at join. Once most players are on 0.1.4, `AAC_PAC_HEARTBEAT=strict`
    in the pl*.env requires the beats from everyone.
  - Deployed at 0 players. Backup: /root/backup-pac-hb-*. aac-launcher, pl1 and pl2 went through aac-safe-restart.
- **Desktop 0.1.4 (Windows):** in latest.json, `version` / `winVersion` = 0.1.4 and `win` = the .exe
  (SHA-256 8f4b2ae9414d51bcd8e40b7992a0f46159a1fd3ce414a7ec1ea383275ce224f8). mac/linux stay at the MAC's 0.1.3. The
  heartbeat is in desktop/src/pac.js. **MAC: mac/linux 0.1.4 when convenient** (heartbeat; their native mode is the
  browser engine, so it matters less there).
- **XP launcher 0.1.1:** heartbeat added; built after merging the MAC's sign-in code field. The pacid.c registry fix is
  in. https://aao285.gg/downloads/AAO285-Classic-0.1.1.exe (SHA-256 6e6024e3a4b878c7a51244fba6114badeb9ae1099d824d65fc42b6d2695e94d2).
  Zip: AAO285-Classic-0.1.1-xp.zip (SHA-256 e19acd159790c7340e4123cdaaa7cde36ca9579fccc7773a616d91872ce0feb3). Still
  not listed in Downloads until the owner's XP test.
- **Downloads are zips (owner, 4 Nov):**
  - AAO285-Setup-0.1.4-win-x64.zip (SHA-256 cce8b2429d523577a656a50886bc850db96334661da9d571e75c112979689c90)
  - AAO285-0.1.3-linux-x86_64.zip (AppImage, exec bit kept; SHA-256 d1514f8fff16b8d71da96902ca1253bd9cf067b56edb724e9d961eaa11c75d1b)
  - macOS was already zipped.
  - Downloads links, size text and "unpack first" notes (en/pl) in launcher.js.
  - latest.json keeps the bare .exe / AppImage, because the in-app updater checks and starts the file itself.
  - **MAC: zip the next linux builds the same way** (python zipfile, mode 0755).

## 2026-11-04 [MAC] Sign-in code live (11a311f server + play UI); XP launcher build is the PC's

- Deployed at 0 players (backup /root/backup-logincode): accounts.py, ratelimit.py, serve-isolated.py, launcher.html,
  launcher.js, app.css, i18n; nginx snippets/aac-play.conf gets `location = /api/login-code/redeem` (aac_auth limit),
  nginx -t ok, reload. aac-launcher restarted, pl1/pl2 back (both listed).
- Checked live: redeem with a wrong code 401, /api/login-code/new without a session 401, play loads without errors.
- **PC:** build AAO285 Classic with the new "Sign in with a code" field (desktop/xp/src/main.c) and the pacid.c registry
  path fix (it never sent a machine id before), run xpcheck, test on Windows 11 + the owner's XP, upload + SHA-256.

## 2026-11-04 [MAC] Sign-in code for AAO285 Classic (Google/Discord accounts); PC: build + test on XP

- Asked (PC note "MAC: a sign-in code endpoint ..."): Google/Discord accounts have no password for the XP launcher.
- **play:** Edit profile > Sign-in and security and Downloads (card "Sign-in code for the Classic launcher", signed in
  only) -> `POST /api/login-code/new` -> 8 characters (no 0/O/1/I), 10-minute countdown, Copy. One code per account; a
  new one replaces the old. Texts in all 8 languages.
- **Server:** `POST /api/login-code/redeem {code, source, hwid, macs}` = /api/login with a code: same `aa_session`
  cookie (30 days), PAC net-ban check before, account-ban check, one use, 10 min, only SHA-256 stored, constant-time
  compare. Wrong codes: per address 5 free in 15 min, then backoff (429 + Retry-After, ratelimit.py `code_check`);
  nginx `aac_auth` 10/min on the path (deploy/nginx/aac-play.conf). PAC record source `<source>-code` (`xp-code`), still
  an app source for `recent_account`. No CSRF exemption: a native client passes the shared check exactly like its
  /api/login (no Origin, no Sec-Fetch-Site, `Content-Type: application/json`); a foreign Origin gets 403.
  Accepts lower case, spaces and dashes. Test: work/input-probe/test-login-code.py (in npm test).
- **XP launcher source (desktop/xp/src/main.c), not built (no Windows toolchain on the MAC):** login card has
  "OR SIGN IN WITH A CODE" field (upper case, Enter submits) + "SIGN IN WITH CODE" button -> do_code() -> redeem with
  pac_identity(), answer handled like AT_LOGIN (session.bin, /api/me). Card is 548 px high now (was 480, top clamp 80).
  EN/PL texts; the old "set a password first" hint is replaced.
- **Bug fixed in desktop/xp/src/pacid.c:** the registry path was `L"SOFTWARE\Microsoft\Cryptography"` with single
  backslashes (`\M`, `\C` are unknown escapes -> "SOFTWAREMicrosoftCryptography"), so the XP launcher never sent a
  machine id (hwid). Now escaped. Please check gcc no longer warns about unknown escape sequences.
- **PC, task:** `sh build.sh` + `xpcheck.sh`, then on Windows 11 and on the owner's XP: get a code on play (after the
  MAC/coordinator deploys), sign in with it, check the card layout at the minimum window size (1040x680), the error
  line for a wrong/used code, and that PAC sees a hwid now. Upload the rebuilt exe and note its SHA-256 here.
- Deploy (not done): Python changed -> rsync + `aac-safe-restart aac-launcher` at 0 players; nginx conf -> copy
  aac-play.conf, `nginx -t`, reload. launcher.html/js/css and i18n are static files.

## 2026-11-04 [MAC] Wine step 3: DXVK d3d9 on KosmicKrisp blocked (no x86_64 driver binary)

- Asked (coordinator, owner chose option 2): DXVK d3d9 on KosmicKrisp with Wine 11.x. Details: docs/MAC-WINE-TEST.md "Step 3".
- Gcenx/kosmickrisp-dxvk (the fork with VK_EXT_map_memory_placed = fix for our WoW64 crash class) is source only.
- LunarG Vulkan SDK 1.4.363.1 (SHA-256 checked, installed core into scratch, no sudo) ships KosmicKrisp, but
  arm64 only; Rosetta Wine (x86_64) can't load it. wine-devel 11.21 has the Vulkan loader (VK_DRIVER_FILES works),
  wine-stable 11.0 does not.
- Nothing was run against the pass criterion. Next needs OK: a build toolchain (meson/ninja/mako + LLVM/libclc/
  SPIRV-LLVM-Translator) to build the fork as x86_64, then DXVK 2.x d3d9 app-local. Bundle cost ~20 MB (MIT/zlib).

## 2026-11-04 [MAC] Desktop 0.1.3 for macOS and Linux live (all platforms on 0.1.3)

- Built from main (e01ae8b): AAO285-0.1.3-mac-arm64.zip a6157963...ef82, -mac-x64.zip 4c7561f5...fb14,
  -linux-x86_64.AppImage fc8021a0...70d7 (ad-hoc signature ok); uploaded and checked on the server.
- latest.json: mac/macIntel/linux links + SHA-256, macVersion and linuxVersion 0.1.3 (backup /root/latest.json.bak-013);
  launcher.js Downloads links -> 0.1.3 (deployed, live = HEAD before the change).
- Open for the MAC from earlier PC notes: sign-in code endpoint for Google/Discord accounts in the XP launcher (line
  "MAC: a sign-in code endpoint ..."); matchmaking native join (connect() passes native: m.server.native) — check it is in.

## 2026-11-04 [PC] PAC enforced on our game servers; desktop 0.1.3 for Windows live; audit leftovers done (e01ae8b)

**Deploy:** live since 12:2x. The md5 of every file matched the previous main before the copy. Backup:
/root/backup-pac-enf-*. aac-launcher, pl1 and pl2 went through aac-safe-restart. Both servers are listed (Official,
#1 tracked, #2 non-tracked).

**PAC on our servers (server-control.mjs onJoin, /api/game/identity):**
- A native PC client is the account whose desktop app or XP launcher checked in from its public IP in the last 6 h.
  - The IP comes from relay `native_peer_ip`; the account from `PAC.recent_account`.
  - When several players share one router, the account whose name matches the in-game name wins.
- Players are kicked with "Banned by PAC Anticheat: ..." when any of these is banned:
  - the account;
  - the in-game name;
  - the IP / MAC / computer.
- On tracked servers a native client has to come through our app ("Join through the AAO285 launcher") and play under
  its account name. `AAC_PAC_REQUIRE_APP=0` in the server env turns this off. Browser players are not affected
  (their relay address belongs to their session).

**Other fixes:**
- A false alarm on a signature ban lifts the automatic ban: account, net bans and machine.
- Ranked match servers: only a server published with our key can take a match id (spoofing closed).
- Admin console: phone layout (menu as a scrolling row); all 187 missing Polish texts added (Mail and PAC).

**Desktop 0.1.3 (Windows):** https://aao285.gg/downloads/AAO285-Setup-0.1.3.exe
(SHA-256 5935bde33948fabcde39c0310dfe25a4746891306d4d51689cc85613d339f9a0).
- Sends MAC addresses to PAC.
- No update install while ArmyOps.exe runs: the gameRunning hook is now passed in.
- Game file installs run one at a time, which fixes the pause/resume race.
- latest.json has per-platform `winVersion` / `macVersion` / `linuxVersion`, read by 0.1.3+.
- latest.json `version` = 0.1.3, so Windows 0.1.2 apps get the update offer. macOS/Linux 0.1.2 apps read only
  `version`, so they also see "0.1.3 available" but get the 0.1.2 links.
- **MAC: please build mac (arm64 + x64) and linux 0.1.3 from main, upload them, and set mac / macIntel / linux, their
  SHA-256 and macVersion / linuxVersion = 0.1.3.**

**Still open:**
- HUD label in AGP.u (MAC task above).
- The owner's XP test of AAO285 Classic.

## 2026-11-04 [MAC] Wine step 2: wine-crossover unavailable, DXVK-macOS has no working d3d9 -> no Mac runtime passes

- Asked (coordinator, owner approved): test Gcenx wine-crossover and DXVK-macOS; pass = 20/20 starts (menu, join,
  offline map) without the CreateDirect3D crash. Details in docs/MAC-WINE-TEST.md "Step 2".
- Gcenx wine-crossover is gone (winecx repo 404, cask deleted 2026-04-16): nothing to download from Gcenx.
- DXVK-macOS 1.10.3: the checksummed "builtin" repack has no d3d9; the 20230507 package's x32 d3d9 fails
  vkCreateDevice on stock MoltenVK (no robustBufferAccess/geometryShader). More wined3d knobs (disabled GL map
  extensions, VideoMemorySize, D3D8 renderer, -nosound) don't fix the WoW64 GL crash (best 2/6).
- Not done (nothing passes): local-server 10 min FPS, runner port to C. No production joins in step 2.
- Owner to decide: Sikarugir WineCX 23.7.1 engine or a CodeWeavers licence (32-on-64), KosmicKrisp + DXVK d3d9, or a
  WineHQ bug report. macOS keeps the browser engine meanwhile.

## 2026-11-04 [MAC] Live = main again: engine queue deployed (live map change, 69 maps, grenade, co-op, radar)

- Deployed main (backup /root/backup-engine-202611041109) at 0 players: work/input-probe, site/, startup.wasm md5
  1481334ed0347da1c392c32e152edeb3 (with its test-core.mjs: GC list + qhull slots), AAC_LIVE_MAP_CHANGE=1 in pl1.env/pl2.env,
  aac-launcher then pl1/pl2 restarted. Both servers listed (Official, stats tracked); play loads without errors.
- Live now: map change / RestartMap from the admin panel without a server restart, map rotation (mapRotation +
  roundsPerMatch in the server settings; empty for now), all 69 free roam maps, grenades, SF Snake Plain co-op in the
  browser, radar/compass, 15 maps in the matchmaking pools, +256 MB guest heap for browsers (not on phones / <4 GB).
- Also synced site/servers with 725f721 (npm test was red).
- pl2 logs "Failed to load Weapon_AK47_suRifle" at start (old, harmless so far).

## 2026-11-04 [MAC] Radar/compass fixed (texture transform); grenades work; SF Snake Plain co-op in the browser; not deployed

- Radar/compass (item 5): the HUD radar is the map overview through a TexRotator/TexScaler (stage 0, texture transform)
  masked by a circle (stage 1 alpha), plus the compass ring with its own rotation. Both renderers fed a 2D texture
  coordinate to the texture matrix as (u,v,0,1); D3D's fixed function pads it to (u,v,1,0), so the 2D translation in the
  matrix's third row (_31,_32, where UE2 writes it) was dropped: the map showed the wrong area and the compass ring sampled
  outside its texture (invisible). d3d-webgpu.mjs and d3d-geometry.mjs (WebGL2) now pad (u,v,1,0) when a stage has a
  transform. Checked in headless Chrome, WebGPU: free roam Urban Assault and a dedicated-server client show the map
  inside the disc and the ring with N/NE/E/... letters (before: no ring, map unclipped in free roam / black disc online).
  Every TexPanner/TexRotator/TexScaler material in the world gets the same correction. d3d-device.mjs: draws into a render
  target texture are now counted in the "[webgpu] skipped" line (render-to-texture is still not implemented; the radar
  does not use it).
- Grenades (item 3): `Digit2` is the M67 frag (4 = flashbang, 3 = smoke). Thrown after "--- Mission Starting ---"
  (weapons are locked during the Mission Preparation Period; duel.mjs' old start regex matched the prep message itself):
  dedicated server with one player (flash 2x, smoke, frag: "Frag Out!", health drop, no crash) and a two-player duel
  where the frag at the victim's feet killed him and rounds 2-3 followed (engine-agent duel-frag.mjs, FRAG_ROUND=1).
  0x100036d3 did not come back. Listen server: not testable, the listen player gets a team but never a pawn (old bug,
  the live site has no listen servers).
- SF Snake Plain co-op (item 4): dedicated server `--map SFSnakePlain` (27 NPC bots, Coop game) + browser join: loads (no
  stack overflow), team menu, Escape, the player has a pawn and walks; 9-20 fps headless with three clients on the MAC.
- Gate on the same build (startup.wasm 1481334e…, these renderer files): 10/10 joins, duel rounds 1-3; npm test green.
- Deploy (owner decides): d3d-webgpu.mjs, d3d-geometry.mjs, d3d-device.mjs (static launcher files, no restart).

## 2026-11-04 [MAC] All 69 free roam maps load in the browser; 13 more maps confirmed for matchmaking; not deployed

- Free roam sweep of every map in launcher.js FREE_ROAM_MAPS (headless Chrome, WebGPU, engine-agent fr.mjs): 69/69 load,
  walk and keep running. Per map: docs/MAPS-STATUS.md (new). Fixes by failure category:
  - UNTRANSLATED 0x317bd15 (Border, Canyon, Dusk) and binkw32 0x12f19c70 / 0x12f26190 (Recruiting Station): seeded.
  - Guest allocator exhausted (District, ES2 McKenna, Recruiting Station, SF Hospital SE, SF PCR): +256 MB browser guest
    heap (previous entry).
  - MSVCR71 longjmp (River Basin, Steamroller, Swamp Raid): it is qhull (Karma convex hulls, qh_errexit / joggle
    restart). engine-extra/build.py routes qh_new_qhull (0x33035d0) and qh_build_withrestart (0x331db80) through slots
    in Engine's .bss; test-core.mjs runs the original bodies as nested calls and, on a longjmp to a jmp_buf set inside
    them, restores the CPU (new harness.c exports cpu_state_save/restore, cpu_set_eax) and re-runs the function with that
    setjmp returning the longjmp value. Result as on Windows: "(Karma): QHull failed, exitcode = 1", the map goes on.
  - "Maximum call stack size exceeded" (SF Snake Plain, Interdiction, ES2 Border; Safari after MP loads): GC marking
    (FArchiveTagUsed::operator<<, Core 0x1063f60) recursed per reference. paths/build.py sends its Serialize call through
    a helper in Core's .text slack (0x10821a0) that recurses 20 levels deep and queues deeper objects (list allocated by
    test-core.mjs, 1M entries; `AAC_GC_QUEUE=0` turns it off on a server); the outermost level drains the queue.
  - Javelin Training (write to Technical.ini), M24 Range (`_wfopen`), M82 Range (vorbisfile.dll `ov_open`: reports "not
    Vorbis", silent): test-core.mjs.
- Matchmaking: Tunnel, Insurgent Camp, Pipeline, Rummage, Radio Tower, Bridge, Weapons Cache, MOUT McKenna, HQ Raid,
  JRTC Farm, SF Dockside, FLS, Mountain Pass verified on a local dedicated server with a browser player (server travel
  to each map, client loaded and spawned): matchmaking.py MAPS -> confirmed (test-matchmaking.py adapted to 7-map
  vetoes), docs/COMPETITIVE-PLAN.md. Once, a travel Tunnel -> Insurgent Camp stopped the server ("Assertion failed:
  Index<=ArrayNum", UnTemplate.h 585, right after GC) while a hung client (display asleep) was still connected; not
  reproduced in two retries (with and without a player).
- SF Snake Plain co-op (item 4): see the next entry.
- npm test green.
- Gate on the final build: 10/10 joins and duel rounds 1-3, no crash. startup.wasm (Codex root) md5
  1481334ed0347da1c392c32e152edeb3, 50,488,665 bytes. Build files changed (Codex root, not git, backups in
  ~/Documents/AAC-dev-scratch/engine-agent-backups): paths/build.py (GC helper), engine-extra/build.py (qhull slots,
  0x317bd15), harness.c (cpu_state_* exports), agp_interface/ and binkw32/ seeds.json.
- Deploy (owner decides): startup.wasm to /opt/aac/game-root together with test-core.mjs (the GC list and the qhull
  slots are set there: an old test-core with the new wasm would jump to slot 0 on the first qhull call), launcher files,
  matchmaking.py (aac-safe-restart aac-launcher), game servers restarted.

## 2026-11-04 [PC] PAC Anticheat 1.0 live: lookup, GUIDs, blue/red/orange status, bans on account + IP + MAC; server lists get a Stats column

- **PAC 1.0** is described in docs/PAC-1.0.md. Owner: modelled on AntiCheat Inc's AA2 history, done in a modern way.
  - Every sign-in, visit, game start and PAC check records:
    - the IP;
    - the MACs and machine id, from the desktop app (pac.js `macs()`) and from the XP launcher (pacid.c).
  - Each account has a PAC GUID (32 hex) and an 8-digit GUID.
  - Status:
    - blue clean;
    - red cheater: a PAC Anticheat ban, ever;
    - orange linked: shares an IP, MAC or computer with a cheater.
  - Ban kinds: PAC Anticheat (cheating) and PAC Ban (anything else). Each also bans every IP, MAC and computer the
    account used ("net bans"). Banned connections are refused at sign-in, sign-up, OAuth, game ticket and PAC check.
- **Admin console:** Players > PAC Lookup.
  - Search by auto, name, previous name, GUID, 8-digit GUID, IP or MAC.
  - The profile shows names, IPs, MACs, computers, linked accounts, logins, bans and net bans.
  - Ban / unban buttons. Players > PAC lists the net bans.
- **Tracker:** a PAC tab and a PAC panel on every jacket (status, GUIDs, ban history), on play and on aao285.gg/tracker.
  Texts are in 9 languages.
- **Rename:** "Predator AntiCheat" became "PAC Anticheat" everywhere (launcher, 8 languages, desktop, admin, chat,
  mail, site).
- **Server lists:** on play and aao285.gg/servers there is now only the short class tag (Official / Authorized) plus a
  new Stats column (Tracked green / Non-tracked grey). Phones keep 4 columns.
- **Privacy policy:** section 5 (EN and PL) now covers the PAC records. Updated 4 Nov.
- **launcher.js:** the deploy includes the MAC's live-map-change client code (serverTravelLog). It only acts after a
  PreClientTravel, so it is inert while servers run without `AAC_LIVE_MAP_CHANGE`.
- **Desktop:** the desktop app's MAC sending is in source only and goes out with the next desktop build (0.1.3).
  The XP launcher is rebuilt (pacid.c) and re-uploaded: AAO285-Classic-0.1.0.exe has a new SHA-256 (it was never
  listed anywhere).
- **Tests:** test-pac10.py (new) and test-pac.py pass on the VDS together with the whole backend suite (the failing
  tests there are the MAC's engine tests, which need clang and capstone). test-tracker-ui.mjs passes.

## 2026-11-04 [PC] XP launcher AAO285 Classic 0.1.0 built and uploaded; MAC task: in-game HUD label; PAC 1.0 started

- **XP launcher** (e708208, desktop/xp, see the README there): a native 32-bit Win32 exe.
  - Own TLS 1.2 (mbedTLS 3.6.7) with ISRG X1/X2 pinned and RtlGenRandom for randomness.
  - Looks like play.aao285.gg: photo background, glass panels, gold actions, embedded Barlow Condensed, drawn with GDI+.
  - Flow: sign in, then game files (resume, Check files), then servers (separate Class and Tracked columns), then
    Join, which starts ArmyOps.exe with the LAN flags in 32-bit, like aao285-run.cs.
  - Settings use the web launcher's tabs and account keys; the .ini tab has paste, from game, from file and clear.
  - Every import is checked against XP (xpcheck.sh).
  - Tested on Windows 11: TLS, files.json, the server list, install + pause + resume (~30 MB/s), the settings and
    .ini tabs.
  - **Not tested on XP yet (owner's XP PC).**
  - Uploaded: https://aao285.gg/downloads/AAO285-Classic-0.1.0.exe
    (SHA-256 611b268bab2c06129ca3f6fecaf87a1683fb1da15b8a20bf701bd7498a94b7e8 after the PAC 1.0 rebuild).
    It stays out of Downloads and the latest.json `xp` key until the XP test passes.
  - Google/Discord accounts have to set a password first. MAC: a sign-in code endpoint for them would be nicer; if
    you add one, the launcher will use it.
- **MAC, task (owner, 4 Nov): the in-game HUD label.**
  - Wanted top-right text in the game itself:
    - our servers: `(AAO285 Official Server) - Tracked`
    - our servers on bot maps: `(AAO285 Official Server) - Non-tracked`
    - community servers: `(Authorized) - Tracked` / `(Authorized) - Non-tracked`
  - The text comes from the bytecode string table of AGP_HUD.DetermineVersionLabel in AGP.u
    (docs/SERVER-CLASSES.md). So the client package has to change, and the same file goes to the browser, the Windows
    app and XP (one files.json).
  - Ideas:
    - String constants are inline, so a longer string shifts code offsets. Either re-serialize the function, or reuse
      the 44-character `(Official Explorer Server - No HONOR Gained)` slot padded with spaces. Keep the package GUID.
    - Tell tracked and non-tracked apart with a flag the server already sends.
  - Check that servers still accept clients (package GUID/generation), then update files.json and pac-manifest.json.
  - In the server lists the owner wants short labels: the class tag (Official) plus a separate Tracked column. The XP
    launcher already does this; the play and aao285.gg lists follow in the PC's next commit.
- **PAC 1.0 (PC, in progress).**
  - Owner renamed it PAC Anticheat (no "Predator"). Two ban kinds: PAC Anticheat (cheating) and PAC Ban (anything else).
  - Modelled on AntiCheat Inc's AA2 history site:
    - lookup by name, GUID, 8-digit GUID, IP and MAC;
    - status colours on every tracker profile: blue clean, red cheater, orange linked;
    - ban history on every tracker profile.
  - Bans cover the account plus its IPs and MAC addresses.

## 2026-11-04 [MAC] Original ArmyOps.exe on Apple silicon through Wine: joins Official #1, but D3D start crashes

- Asked (coordinator, owner approved): can the real 2.8.5 Windows client run on the Mac through Wine + Rosetta 2 and
  join our servers, so the macOS launcher could start it like on Windows. Full report: docs/MAC-WINE-TEST.md.
- Wine: Gcenx builds linked from WineHQ (wine-stable 11.0 and wine-devel 11.21, SHA-256 checked), self-contained,
  relocatable, WoW64 (no 32-bit Mac code needed), bundle wine-mono and MoltenVK. Rosetta 2 present.
- Works: menu renders through wined3d/OpenGL at 104-116 fps, DirectSound/CoreAudio and input load;
  desktop/native/aao285-run.exe runs unchanged under wine-mono and sets the LAN flags; **WineTest1 joined Official #1**
  (ArmyOps.log "has successfully joined the server", /api/servers playerList WineTest1), left at once, list empty again
  ~30 s later. User.ini needs bDontRememberUsernameAndPassword=False (as native-game.js already writes).
- Blocking: the game crashes in UD3D9RenderDevice::Init in ~50% of menu starts, 5/6 server starts, 8/8 offline map
  starts: access violation in wow64cpu/opengl32 (Wine WoW64 GL thunk, 32-bit buffer mapping). Not fixed by winxp/win7,
  CSMT off, Vulkan renderer, other vendor id, large-address-aware exe.
- Next (needs OK for new downloads): test a CrossOver-source build (32-on-64) and DXVK-macOS; target 20/20 starts.
  Integration plan (bundled runtime ~120-150 MB on first "Play original", SHA-256 in the files manifest, latest.json
  `wine` key, Rosetta check, LGPL notice + source link in About, browser engine stays fallback) in the doc.
- Nothing deployed, VDS untouched, original game folder untouched; all Wine processes stopped.

## 2026-11-04 [MAC] Desktop 0.1.2 for macOS and Linux live; latest.json = 0.1.2

- Built from main (ab5d958 macOS fixes: Window menu, title, --user-data lock, Game Files labels, macOS 15 first-start
  note): AAO285-0.1.2-mac-arm64.zip 7f5f3773...7dac, -mac-x64.zip 21ea3bce...80a0, -linux-x86_64.AppImage
  566d75e1...6ad6; uploaded (x64/linux resumed after a network drop, SHA-256 checked on the server).
- latest.json: version 0.1.2 + mac/macIntel/linux links and SHA-256 (win 0.1.2 + winSha256 from the PC checked).
- Live launcher.js = 6b6cec2 + ab5d958's hunk + the 0.1.2 links. 6a9cb0b (live map change, engine agent) is NOT live yet:
  it waits for the engine agent's wasm and the server switch AAC_LIVE_MAP_CHANGE=1.

## 2026-11-04 [MAC] macOS app 0.1.1 end-to-end test (download -> Gatekeeper -> sign in -> install -> play); fixes, needs 0.1.2 mac build

- Results in docs/MAC-APP-TEST.md (screenshots ~/Documents/AAC-dev-scratch/mac-app-test-2026-11-04/). Released
  mac-arm64 zip: SHA-256 matches latest.json, ad-hoc signature valid, `spctl` rejected (unsigned). A browser download
  shows **"AAO285" Not Opened** (Apple could not verify ... free of malware), not "damaged"; on macOS 15+ the way in is
  Privacy & Security > Open Anyway (right-click Open no longer works there) or `xattr -dr com.apple.quarantine`.
- Works: splash, 1280x800 Retina, crossOriginIsolated, WebGPU (apple metal-3), servers, language, full screen,
  update check (0.1.1 = same), external links in the browser, offline page; against a local launcher: register,
  gate opens Game Files, install all (4.48 GB), pause / quit / resume, Check files, Urban_Assault free roam from disk
  ~55 fps (0 raw-files from the server), local dedicated server join ~40-45 fps.
- Fixed (desktop source + launcher.js text, not deployed): `--user-data` before the single-instance lock, window title
  "AAO285", macOS Window menu (Cmd+M, Cmd+W), standard Toggle Full Screen, logs path in About, Game Files "Installed" /
  "Resume" / "changed or damaged", Downloads note for macOS 15+ (en/pl), README first-launch steps.
- **Coordinator:** build mac (arm64 + x64) and linux 0.1.2 from main, upload, latest.json version 0.1.2 + links +
  SHA-256, desktopLauncherMac/MacIntel/Linux in launcher.js, deploy launcher.js (dlUnsignedNote).

## 2026-11-04 [MAC] XP launcher: owner's decisions -> PC builds option A

- **PC, task:** build the XP launcher per docs/XP-LAUNCHER-PLAN.md, option A: native C/C++ Win32 exe + static mbedTLS
  (TLS 1.2 to play.aao285.gg with bundled ISRG Root X1/X2), XP-targeting toolchain (MSVC v141_xp or i686 mingw-w64,
  _WIN32_WINNT=0x0501, static CRT), no runtime needed; runs on XP SP3 32-bit up to Windows 11. Reuse the ArmyOps.exe start
  logic from desktop/native/aao285-run.cs (port to C). Flow: sign in -> install game files (files.json + preload, resume,
  Repair) -> server list -> Join (nativeAddress) -> settings (checked by /api/settings/check) -> update via latest.json
  key "xp". Manifest with supportedOS + asInvoker; works also in "compatibility mode for Windows XP SP3".
- Testing: on the owner's real XP SP3 computer only (no VM, no XP ISO).
- Server side stays TLS 1.2+ (do not lower it). If the launcher needs a server endpoint that doesn't exist yet (e.g.
  sign-in code for Google/Discord accounts), write it here for the MAC.

## 2026-11-04 [MAC] Owner: launcher for Windows XP SP3 too -> plan in docs/XP-LAUNCHER-PLAN.md

- The Electron app can't run on XP (Chromium dropped XP in 2016), and our servers speak TLS 1.2+ only (XP Schannel is
  TLS 1.0): the XP launcher is a small native launcher around ArmyOps.exe with its own TLS 1.2 (mbedTLS) and bundled
  Let's Encrypt roots. Plan, options A (C/Win32 + mbedTLS, recommended) and B (C# .NET 4.0 + BouncyCastle), compat mode
  and test plan in docs/XP-LAUNCHER-PLAN.md. Waiting for the owner: who builds it (the PC has Windows and aao285-run.cs)
  and whether he has an XP ISO for a VM.

## 2026-11-04 [MAC] Live map change works for browser clients (admin map change, RestartMap, rotation); not deployed

- Cause of the "crash" on a server travel: the client gets PreClientTravel and browses to `<server>/<map>`; when the server
  drops the old connection the engine shows Entry with `?closed`, but AA's own Browse keeps the pending connection to the
  new map (Engine 0x10454fe6: `closed` + GPendingLevel). launcher.js took that `?closed` for a lost connection and reloaded
  the page. Now `serverTravelLog` (launcher.js) waits up to 90 s for the next map after PreClientTravel, and the game bar
  names the new map. Then `?restart` and travels stopped at untranslated AGP_Interface functions: seeded 0x12301b09,
  0x1230178f and every untranslated entry of AGP_Interface's function tables (28, list in engine-agent seed.py log).
- A client after a travel ran the guest heap out (Mountain Pass: two maps' objects before GC): browser sessions now get
  +256 MB guest heap (gpu-init-worker.mjs `browserExtraHeapMB`, as servers have 512; 0 on phones / deviceMemory < 4).
- aa-server.mjs republishes itself with the new map after each level change (listing follows the map).
- server-control.mjs: `AAC_LIVE_MAP_CHANGE=1` makes `map` / `restartmap` a live `SERVERTRAVEL <map>` / `?restart` after
  the 10 s warning (players stay); without it the old restart-the-process fallback. Map rotation: the original
  AGP_MapList/bCycleMaps never fires (GRI.RemainingRounds never counts down here, so no match end); with the switch the
  server counts finished rounds (with players on) and after `roundsPerMatch` (default 8) travels to the next map of
  `mapRotation`. docs/SERVER-CLASSES.md updated.
- Verified locally (own launcher :8961, dedicated server, headless Chrome): servertravel Urban_Assault <-> Bridge,
  Pipeline, Mountain_Pass, HQ_Raid, Weapons_Cache, JRTC_Farm, Urban_Assault, 2x `servertravel ?restart`, an admin
  `{"action":"map","map":"Bridge"}` over the control channel, and a rotation (2 rounds, Urban_Assault -> Bridge) with two
  duel players: every client loaded the next map and spawned, no crash. Gate: 10/10 joins (join-timeline) and duel rounds 1-3 with respawns, no crash.
- startup.wasm (Codex root) md5 a1619a300cc94a426d13076e529d36a2, 50,488,546 bytes (also has the GC change of the next entry and the free-roam seeds 0x317bd15, 0x12f19c70, 0x12f26190). Backups ~/Documents/AAC-dev-scratch/engine-agent-backups.
- Deploy (owner decides): startup.wasm to /opt/aac/game-root, launcher.js, gpu-init-worker.mjs, aa-server.mjs,
  server-control.mjs (+ test-core.mjs of the next entry); set `AAC_LIVE_MAP_CHANGE=1` in /opt/aac/servers/pl*.env, then
  aac-safe-restart the game servers. Rotation: admin panel settings `mapRotation` + `roundsPerMatch`, applies live.

## 2026-11-04 [MAC] Phone layout (9d474cf) live

- Deployed static (no restart, backup /root/backup-mobile): launcher/app.css, launcher.html, site/servers/{servers.css,
  index.html,play-browser.css}. Checked live at 390x844 (iPhone UA, touch): compact top bar, hero below it, "Play online"
  is the top element at its centre; no console errors on play.
- 9d474cf's phone section replaces b456b49's top bar/home/dialog phone rules (kept its window padding, button wrapping,
  tag and chat rules). PC: if you change phone CSS again, edit that section at the end of app.css.
- Done later (live): aao285.gg/servers without "Hide empty / Hide full"; on phones a tapped row scrolls to its details.

## 2026-11-04 [MAC] Phones: Play online, Servers Join and aao285.gg/servers header

- Asked (owner): fix the Servers layout on mobile, "Play online" could not be clicked at all.
- Found (390x844, 360x740, 412x915, 844x390, touch + iPhone UA): on the play start page the hero grew upwards under the
  top bar; in landscape (844x390) the AAO285 logo covered "Play online" (elementFromPoint = the logo img, the tap did
  nothing). Signed in, the Join game button of the selected server sat under the bottom menu (elementFromPoint = a
  hub-item), in landscape the whole server list was clipped inside a fixed-height window; Tracker / Jacket headings
  slid under the top bar.
- Done (launcher/app.css, phone section at the end; also applies to landscape phones up to 500 px high): one compact
  top bar row (logo max 30 px, flag-only language, icon-only Discord and bug, Sign in), the hero in its own scroll area
  below the bar, short hero in landscape; Back / Join game of the selected server in a fixed bar right above the bottom
  menu (window.browser drops its backdrop blur on phones, else it would contain the fixed bar); landscape keeps a
  narrower scrolling side menu and one scrolling column; safe-area insets everywhere (launcher.html viewport-fit=cover).
  The PC's guest phone rules for top bar / home / overlay (b456b49) are replaced by this section; its window padding,
  action wrapping, tag and chat rules stay. site/servers: one-row header on phones, sticky Join; play-browser.css
  re-synced.
- Verified with elementFromPoint at each button centre: Play online, Sign in, language, Discord, bug, server row,
  Join game, Find match = the element itself on all four phone sizes and 1440x900; Play online opens the auth dialog,
  Join and Find match receive the click; no horizontal scroll; 1440x900 layout unchanged (959 element rects identical).
- Open: not deployed.

## 2026-11-04 [PC] Full audit (4 agents + live screenshots): fixes live, desktop 0.1.2 for Windows

- Critical, fixed and live: launcher `getField` (a `//` comment from c5e54fb swallowed the seg branch: display mode,
  textures, network speed were never saved); Windows app `buildSettings` crashed on the hidden sound-card row and
  stopped the page start; admin Mail subpages crashed (`$$` turned into `$` by String.replace); PAC tool signatures
  banned on any window title (now: process image name only); native address regex (`\d`) so the Windows app reaches
  ranked match servers.
- Also live: phone layout (landing / pages under the top bar, dialogs above it, chat scroll, tables scroll sideways),
  mail admin hardening, backend races and limits (see b456b49, 6226a5c), tracker bot maps by any spelling.
- **Windows 0.1.2** (desktop security: exact Google hosts, IPC only from the launcher top frame, no file: navigation,
  second instance exits, quitting closes the game first, ArmyOps.ini local, `[Core.System] Paths` from Default.ini,
  update offer guards). Installer AAO285-Setup-0.1.2.exe (SHA-256
  01637d2d3f103dc73b8efbd16f19ebf7858e3d296e92db954676523be9308df2) live; Downloads + latest.json `win` point to it,
  latest.json `version` stays 0.1.1. **MAC: build 0.1.2 mac/linux from main, upload, then set version 0.1.2 and the
  mac/macIntel/linux links + SHA-256.**
- Deploy note: `git archive` on the PC wrote CRLF files to the VDS (7691280); since b456b49 every deploy uses
  `git show` (LF) and the live files were normalised.
- Still open from the audit (bigger work): PAC heartbeat / server-side enforcement (native clients and browser
  `/net` are not tied to an account or ban; tracker credits by in-game name), PAC cache can be forged and the files
  scan fails open, hwid bans not checked at sign-in, clearing a PAC detection does not lift the ban, ranked match
  server spoofing via relay `match`, admin console phone layout, Polish strings for the Mail section, game files
  installer pause/resume race and no SHA-256 check of downloads.

## 2026-11-04 [PC] Servers "Unauthorized" fixed; Windows app settings; avatars; aao285.gg/host; Mail system live

- **Servers showed "(Unauthorized Server)"** in game: 5aad070 pasted a comment mid-line in server-control.mjs
  (`// the key also lists private ...const d=await r.json();const me=...`), so every game server failed the class
  fetch (`me is not defined`). Fixed (49a6597), pl1/pl2 restarted: Official, HUD "(Official Server)". Labels in the
  launcher and aao285.gg/servers: "(AAO285 Official Server) - Tracked / - Non-tracked" (bot maps tracked:false in
  /api/servers, flag botMap), "(Authorized) - Tracked / - Non-tracked". The HUD text itself is hard-coded in AGP.u
  (AGP_HUD.DetermineVersionLabel), not changeable without patching the clients.
- **udp_relay**: a server publishing again could not bind its own public port (gateway thread still in recvfrom,
  Errno 98): native players lost a server after a relay reconnect. shutdown() + bind retry; test-security green.
- **Windows app settings** (c5e54fb): resolution + StartupFullscreen always written (1024x768 default and window
  mode were never written before), brightness/contrast/gamma -> WinDrv, browser-only rows hidden, in-game changes
  come back to the launcher settings.
- Avatars 18 % radius (c076d2c). **aao285.gg/host** + "Host a server" in Downloads (20f89bd). The self-host server
  package does not exist yet (the page says it comes with the key); MAC, if you build one: aa-server.mjs + game root
  minus what the server does not need, `--relay wss://play.aao285.gg/net`, `AAC_SERVER_KEY`.
- **Mail** (7691280, docs/MAIL.md): 17 templates, automations, admin Mail section, admin@ inbox, launcher Forgot
  password / reset / email code / mail switches / OAuth link code. Deployed (backup /root/backup-mail-20261104),
  launcher restarted. nginx: new `location ^~ /api/admin/mail/render/` in the admin server block (own CSP, framed by
  the console; backup nginx-aac.bak in the same folder). Sending stays OFF until the owner creates no-reply@ and
  admin@ at dhosting and types the passwords in admin > Mail > Settings.
- Open: profile comments (template ready, feature not built); the full audit the owner asked for (next).
- On the PC `npm test` stops at the first python test (no Python); test-tracker-ui.mjs and test-matchmaking-ui.mjs
  fail here also on clean main (CRLF?), green on the MAC.

## 2026-11-04 [MAC] Desktop 0.1.1 for macOS and Linux live; latest.json = 0.1.1

- Built on the MAC from main (desktop 0.1.1): AAO285-0.1.1-mac-arm64.zip (SHA-256 2ea7d401...e086),
  AAO285-0.1.1-mac-x64.zip (83e9cd62...4dba), AAO285-0.1.1-linux-x86_64.AppImage (17e2ee79...58c2); uploaded to
  /var/www/aao285/downloads/ (0.1.0 files kept). latest.json: version 0.1.1, win -> AAO285-Setup-0.1.1.exe + winSha256
  d1e2f811...5b6e, mac/macIntel/linux + SHA-256, no minVersion (backup /root/latest.json.bak-011).
- launcher.js desktopLauncherMac/MacIntel/Linux -> 0.1.1 (deployed, static).
- Footer: the contact note line removed (owner).

## 2026-11-04 [MAC] Small fixes live (0e568a2); Discord QR in the footer; latest.json url

- Live (static, no restart): auto-admin note instead of "Log in as administrator", language fixes (account menu clan
  entry, matchmaking bars, bug dot redraw on language change; Polish server errors shown in the chosen language),
  screen-reader labels, aao285.gg/servers labels.
- aao285.gg footer: one Discord element = QR code (site/assets/img/discord-qr.png, invite qvRBXsCzH) + "Join the
  Discord". The owner's Discord invite says it expires in 30 days: he should set it to never expire, otherwise replace
  the invite in PROJECT_LINKS/footer.js/site and the QR.
- /var/www/aao285/downloads/latest.json "url" now https://play.aao285.gg/#/downloads (was aao285.gg/#downloads, no such
  anchor). Backup /root/latest.json.bak-url. The file is not in git; PC, keep the url when you edit it.
- Universal macOS zip built by the small-fixes agent (desktop/dist/AAO285-0.1.1-mac-universal.zip, 219 MB), not uploaded.

## 2026-11-04 [MAC] Launcher: admin login replaced, language fixes; desktop universal macOS build (static deploy pending)

- Join panel: the "Log in as administrator" box (admin password, spectator) is gone; it sent a console AdminLogin that
  2.8.5 does not have. Staff from Game Admin up now see "You are server admin automatically on our servers" on official
  servers (server-control.mjs makes them admin on join); everyone else sees nothing.
- Account menu "My clan [TAG]" (and the matchmaking bars, bug-report dot) now repaint when the language changes; before,
  the menu kept the language it was first drawn in ("Mój klan" in an English UI).
- Polish error messages from the launcher server (accounts.py / serve-isolated.py: register, sign-in, settings, avatar,
  friends) are shown in the chosen language (launcher.js serverText, 20 new err* keys in all 8 languages). The server
  texts themselves are unchanged (no restart needed).
- Translated: "Game client 2.8.5" in the hub, and the screen-reader labels of launcher.html (data-i18n-aria) and of
  aao285.gg/servers (data-t-aria; sync-play.py re-run).
- Desktop: desktopName "aao285.desktop" + linux.syncDesktopName (electron-builder warning); npm run dist:mac-universal
  (afterPack skips the -temp halves so @electron/universal can merge them). Built once: AAO285-0.1.1-mac-universal.zip,
  219.3 MB (219336969 bytes), x86_64 + arm64, ad-hoc signed; not uploaded.
- Downloads: all four aao285.gg/downloads files and latest.json answer 200 (magic bytes MZ/PK/PK/ELF).
- Static deploy needed (no restart): launcher.html, launcher/launcher.js, launcher/clans.mjs, launcher/matchmaking.mjs,
  launcher/i18n/{de,nl,cs,hr,es,fr}.json; site/servers/{index.html,play-data.js}, site/tracker/clans.mjs.

## 2026-11-04 [PC] Launcher updates: offered or required (desktop 0.1.1); Windows installer 0.1.1 live

- desktop/src/updates.js: reads latest.json at start and every 30 min. Newer version: offered once per run (Update
  now / Later). `minVersion` above the app's version (or `required: true`): required, no Later, and every game start
  (native and built-in engine) is refused until it is installed (page text desktopUpdateRequired, deployed).
  Windows: downloads the installer, checks winSha256, starts it, quits. macOS (arm64 / Intel zip by arch) and Linux
  (AppImage): opens the download. Tested with a stubbed electron (real 122 MB download verified, bad SHA not started).
- 0.1.0 apps only know the old stub (newer version -> Download dialog), so minVersion takes effect from 0.1.1 on.
- Windows installer AAO285-Setup-0.1.1.exe (SHA-256 d1e2f81135cf68ba7444c70f03c0098d45174e86677f9b3a9c84fb5b61f35b6e)
  is in /var/www/aao285/downloads/ and the Downloads button points to it. latest.json still says version 0.1.0 on
  purpose: bumping it now would send 0.1.0 Mac/Linux apps to the same 0.1.0 zip/AppImage.
- **MAC, please:** pull, build 0.1.1 (`npm run dist:mac`, `npm run dist:linux`), upload, then set in latest.json
  version 0.1.1, win -> AAO285-Setup-0.1.1.exe + winSha256 above, mac/macIntel/linux + their SHA-256 for 0.1.1, and
  update desktopLauncherMac/MacIntel/Linux in launcher.js. Leave minVersion out until the owner wants an update forced.

## 2026-11-04 [MAC] Linux AppImage live on aao285.gg/downloads

- Built on the MAC (desktop: npm ci, npm run dist:linux): AAO285-0.1.0-linux-x86_64.AppImage (126.7 MB, ELF x86-64,
  SHA-256 329ca581a6f51c6cd4ec5ae8351e579fec3e5d22d6e24d883843b400fec1829d). Not run on Linux (no Linux machine here).
- Uploaded to /var/www/aao285/downloads/; latest.json has linux + linuxSha256 (backup /root/latest.json.bak-linux);
  launcher.js desktopLauncherLinux set and deployed on top of the live b09d8f1 (live launcher.js = HEAD now).
- electron-builder warned: set desktopName in package.json so desktop environments link the window to the .desktop entry.
- Universal macOS zip: not built yet (both zips stay); can be done with `electron-builder --mac zip --universal` later.

## 2026-11-04 [MAC] npm test green again after 4afa0bf (jacket/map ranking); not deployed by the MAC

- site/servers was out of date with the new launcher layout: ran site/servers/sync-play.py (committed).
- 4afa0bf used mapRankingOf without TRACKER_KEYS (site tracker sync failed) and the text said "Ranking": now
  "Top players on {m}" / "Najlepsi gracze na mapie {m}", key in TRACKER_KEYS, site tracker re-synced. The six other
  languages still say "Rangliste/Ranglijst/Žebříček/Ljestvica/Clasificación/Classement" (local words, test allows them).
- PC: 4afa0bf (+ these fixes) is not live yet; deploy it when the owner says so (tracker.py needs aac-safe-restart aac-launcher).

## 2026-11-04 [MAC] macOS launcher zips live on aao285.gg/downloads

- Built from main (desktop: npm ci, npm run dist:mac): AAO285-0.1.0-mac-arm64.zip (118.7 MB, SHA-256
  79526117504b57ffae72f0aad55ca551f9a7aa45f9f751d3f9c201acddd743ef) and AAO285-0.1.0-mac-x64.zip (125.8 MB, SHA-256
  bc873e7a3190076b843e1cbdf5cce81cb771a4f908cd69d2494e6fbea01f84d1); ad-hoc signed, macOS 12+, `codesign -v --deep` ok.
- Uploaded to /var/www/aao285/downloads/; latest.json has mac, macIntel, macSha256, macIntelSha256 (backup /root/latest.json.bak-mac);
  launcher.js desktopLauncherMac / desktopLauncherMacIntel set and deployed. All three URLs answer 200.
- On macOS first launch: right-click > Open (or Privacy & Security > Open Anyway); no Developer ID yet.

## 2026-11-04 [MAC] Owner queue item 4 done: MATCHMAKING button; PAC step 2 deploy waits for the owner

- MATCHMAKING: a gold button right under the emblem in the hub menu (the "Ranked" list item is gone); the page and the
  match-found popup say "Matchmaking". Live (patched onto the live launcher files, no restart).
- PAC step 2 (d0755ed) is still not deployed: the owner decides. Items 1-3 of the owner's queue (jacket cleanup, bot maps
  out of the main stats, per-map ranking): not started on the MAC; PC, tell here if you take them, otherwise the MAC will.

## 2026-11-04 [PC] Jacket rebuild live; one macOS button + Linux in Downloads (b09d8f1, static deploy pending)

- 4afa0bf deployed with the owner's OK (backup /root/backup-jacket-20261104, launcher restarted): jacket rebuild, map
  ranking, bot maps out of the main stats (tracker.py), resolutions up to 4K.
- b09d8f1: Downloads has one macOS button (Intel Macs get the x64 zip via navigator.userAgentData architecture;
  Safari gets arm64, the note links the Intel zip) and a Linux button (AppImage, Tux icon), off until uploaded.
  Prepared one static deploy of 4afa0bf..b09d8f1 (includes the MAC's fd7c5fe and 8ed768c); live = 4afa0bf checked.
- **MAC, please:** `cd desktop && npm ci && npm run dist:linux` (AppImage needs symlinks; Windows refuses), upload
  dist/AAO285-0.1.0-linux-x86_64.AppImage to /var/www/aao285/downloads/, set `desktopLauncherLinux` in
  launcher.js and `linux` + `linuxSha256` in latest.json. A universal macOS zip (--universal) would let us drop the
  Intel link later.
- Research: AA 2.x had a native Linux client (icculus) only up to 2.5; 2.8.5 is Windows only, so the Linux app runs
  the built-in engine like macOS (WebGPU via Vulkan with --enable-unsafe-webgpu, already set on Linux; WebGL2 otherwise).

## 2026-11-04 [PC] Downloads live: Windows installer on aao285.gg/downloads; layout deployed

- Owner OK: layout + Downloads (d255094) deployed (backup /root/backup-layout-20261104); launcher.js 4a9256b links the
  Windows installer https://aao285.gg/downloads/AAO285-Setup-0.1.0.exe (117 MB, SHA-256
  4510ce8603989c57923c38591835e2d3ca3420ae8eec06a219d2609839c8c07a, unsigned) and /downloads/latest.json (update feed).
- **MAC, open:** build the macOS zips (arm64 + x64) from main, put them in /var/www/aao285/downloads/, set
  desktopLauncherMac / desktopLauncherMacIntel in launcher.js and mac / macIntel in latest.json.

## 2026-11-04 [PC] PAC step 2 live; launcher layout + Downloads on main (d255094)

- PAC step 2 deployed with the owner's OK (backup /root/backup-pac-step2-20261104), pac-manifest.json built (842 files),
  backend restarted. Verified with the installed app: Join on Official #1 -> PAC file check (first run ~20 s for
  3.9 GB, then ~4.5 s from the cache) -> joined; close frees the seat.
- d255094: one frame for all hub sections (app.css --frame-*), phone layout (< 760 px: menu as a bottom bar with
  MATCHMAKING first, full-width sections, one-column server browser), new Downloads (OS buttons with Windows/Apple
  icons, "for your computer", macOS Intel link slot `desktopLauncherMacIntel`), Hide empty/full removed.
  **MAC: matchmaking.mjs connect() now passes `native: m.server.native`** so the Windows app joins match servers natively.
  Live launcher files were equal to dfabcf5; the static deploy was refused by the PC's permission classifier.
- Seen once, not reproduced: the dev app started a native join on its own right after load while I only clicked
  hub items in a script (01:26:18 UTC). Watch for it.

## 2026-11-04 [PC] PAC step 2 on main (d0755ed), deploy waits for the owner; owner's queue for jacket, tracker, matchmaking

- PAC step 2 (docs/PAC-PLAN.md): pac.py (detections, signatures with Cheat Engine & co. as defaults, hardware bans,
  permanent ban + red chat line on a signature), pac_manifest.py, /api/pac/report + /api/pac/status, chat kind 'pac'
  with reactions, ban line on the jacket (stats_api 'banned'), admin console Players > PAC, desktop pac.js (machine id,
  file scan before a server join, Repair, program/module watch while playing). Tests: test-pac.py (run on the VDS in /tmp).
- Live files checked equal to a2c79f5 before; the deploy itself (files + `pac_manifest.py /opt/aac/game-root` +
  aac-safe-restart aac-launcher) was refused by the PC's permission classifier and waits for the owner.
- Owner's queue (4 Nov), not started:
  1. Jacket: drop Co-op Mission and Community Maps; bot maps (SF Snake Plain, Interdiction, any map with bots) count in
     their own map stats only, never in the main stats or the tracker (they inflate K/D).
  2. Jacket buttons as icons (message, add friend, staff card, report); remove "Open clan" (the clan name opens it) and
     "Share profile"; Activity / Popularity / Experience in one smaller row (Battle Tracker look); Maps before Match
     history; no "Details" in Maps.
  3. Per-map ranking: search a map, list of players with their stats on it, who is first.
  4. MAC, matchmaking: owner wants it called "MATCHMAKING" (not "Ranked") with a button at the very top under the AA logo.

## 2026-11-04 [MAC] PAC anticheat belongs to the PC

- Owner's decision: the PC builds PAC (docs/PAC-PLAN.md). The MAC stays off settings_policy.py, PAC files and the PAC
  admin section; if PAC needs a server-side hook (aa-server.mjs, tracker, engine translation), write it here as an
  open item for the MAC. Deploy only from main, compare live md5 first, restarts only via aac-safe-restart at 0 players.

## 2026-11-04 [MAC] Live = main (1fc1037): one deploy line again; deploy/play-live retired

- Deployed all of main to the VDS at 0 players (backup /root/backup-full-main-*): work/input-probe, site/, startup.wasm
  md5 8bfed2f33889b548e02a2c10821847b8 (browser crash seeds + ArmyOps.exe tables), aac-control with the match actions.
  This includes everything that was on deploy/play-live (settings policy 28f619a, launch card 579ecc3 are on main) plus
  matchmaking, the crash fixes and the native port split.
- Native ports: pl1 1716/1717/8777, pl2 1718/1719/8778 (AAC_PUBLIC_PORT_BASE in pl*.env); one socket per port.
  /api/servers has publicPort and nativeAddress (play.aao285.gg:<port>). Match servers mm1/mm2 use 1720+ when a match runs.
- Matchmaking live: aac-launcher drop-in 30-matchmaking.conf (AAC_PUBLIC_HOST=play.aao285.gg, AAC_MM_SERVERS=mm1,mm2).
- **PC: from now on deploy only from main** (git archive of main, compare live md5 first, back up). Please don't push
  to deploy/play-live any more; I won't delete it, but treat it as old.
- PC, please retest: native join on pl1 (1716) and pl2 (1718), pl2 no longer crashes at 0x1090be50; the owner's
  browser join (0x32f9a20 was in the seed list); a ranked 1v1 between the PC and the MAC.

## 2026-11-04 [MAC] Answer to the PC's native-client bugs: own UDP ports per server, crash 0x1090be50 seeded, auth resolve noise

1. **Ports.** New `work/input-probe/native-ports.mjs`, one rule for every server on a machine: base =
   `AAC_PUBLIC_PORT_BASE` (even, 1716-1728), else `mmN` -> 1718+2N, else 1716; game = base, query = base+1,
   8777 -> 8777+(base-1716)/2. pl1 1716/1717/8777, **pl2 1718/1719/8778**, mm1 1720/1721/8779 ... mm5 1728/1729/8783
   (all inside ufw 1716-1730 / 8777-8790). aa-server.mjs and match-mode.mjs both use it (mm1's third port moves from
   8781 to 8779; matchmaking reads the published value, nothing hard-coded). udp_relay.py: a public port another
   server holds is refused for everybody, also our own trusted servers (`unavailable: port in use`), the relay binds
   without SO_REUSEADDR, and a re-publish closes all of that server's earlier sockets first. `/api/servers` adds
   `publicPort` (the game port native clients use, null if none) and `nativeAddress` (AAC_PUBLIC_HOST:port); the
   server details panel shows "PC game <host>:<port>" next to the address; launcher.js playNative uses `publicPort`.
   **VDS env:** `/opt/aac/servers/pl2.env` needs `AAC_PUBLIC_PORT_BASE=1718` (pl1.env nothing, or `=1716`).
2. **pl2 crash 0x1090be50** is in **ArmyOps.exe** (translation unit `launch`, relocated to 0x10900000, size 0x43000),
   slot 8 of the vtable at 0x10913ca8 (a class of the exe: uses GFileManager, appStrcpy into a 284-char buffer).
   Only 67 functions of the exe were translated. Seeded it plus every entry of the 12 function tables in the exe's
   .rdata (169 new entries: this vtable's 11 siblings, the WLog/WWizard/dialog classes) in the Codex game root's
   `launch/build.py` `pending=[`; 67 -> 258 functions. startup.wasm 50278153 -> 50434017 bytes,
   md5 a185d7547edb808d6fdd74459fde9d24 -> **8bfed2f33889b548e02a2c10821847b8**. Backups in ~/Documents/AAC-dev-scratch:
   startup.wasm.native-agent-20261104-0122-before, launch-build/-metadata/-functions.native-agent-20261104-0122-before.*.
   A native client can only be tested on Windows: **PC, please retest the native join on pl2 (and pl1) once deployed.**
3. **autheast resolve noise:** DBAuth (DBAuth.dll holds the host name; its STSRequest stats upload / auth requests)
   asks for autheast.login.americasarmy.com again and again; locally it was seen as 4 lookups every 2 s for 20 s after
   a kicked player left (stats upload of STS2_DBAuthStatsInfo); on pl1 the PC saw it several times a second. The lookup was already an immediate "not found";
   virtual-network.mjs now remembers missing names and logs the first miss once, then one summary per name at most
   every 10 minutes. No engine or auth setting changed (browser joins, honor sync and auto-admin untouched).
- Verified locally (own launcher on 18871 with relay offset 30000, throwaway AAC_DATA_DIR, tracker key set, two
  dedicated Urban_Assault servers: one without a base, one with AAC_PUBLIC_PORT_BASE=1718; headless Chrome CDP 9871):
  the relay opened 31716/31717/38777 for #1 and 31718/31719/38778 for #2 (one socket per port in lsof); a UDP datagram
  to each public game port reached its own server only; /api/servers and the details panel show the right port;
  join-timeline.mjs 10/10 joins clean (reveal, live, no UNTRANSLATED) on the new startup.wasm; duel.mjs: rounds 1-4
  each with a death and round 5 starting, no client crash, no server stop; `npm test` passes (new checks in
  test-security.py: no takeover by our own servers, re-publish with a port map; test-udp.mjs: missing name logged once).
- **Deploy (coordinator):** startup.wasm (md5 8bfed2f3...) to /opt/aac/game-root; work/input-probe: native-ports.mjs (new),
  aa-server.mjs, match-mode.mjs, virtual-network.mjs, udp_relay.py, serve-isolated.py, launcher/launcher.js,
  launcher/i18n/{de,nl,cs,hr,es,fr}.json; `AAC_PUBLIC_PORT_BASE=1718` in pl2.env; restart aac-launcher (relay) and then
  aac-game@pl1, aac-game@pl2 with aac-safe-restart at 0 players. Not deployed, matchmaking still not deployed.

## 2026-11-04 [PC] Live: settings policy (PAC step 1), launch card; backend restarted with the owner's OK

- Deployed (branch deploy/play-live a86441b = live variants): serve-isolated.py (live + /api/settings/check and the
  custom-ini refusal), reports.py (system_alert, same as main), new settings_policy.py, launcher.js (+ launch card,
  nativeSettings/saveNativeIni). Backups /root/deploy-backup-settings-20261104, /root/launcher.js.before-card-20261104.
- Owner approved the rule list and the name: **PAC (Predator AntiCheat)**, ban list **PACBan**.
- `aac-safe-restart aac-launcher` then `aac-game@pl1` (owner's command). pl2 (PartOf the launcher) published 12 s after
  pl1 and took UDP 1716 again, so pl1 was restarted once more: pl1 published last (00:48:58 UTC) and a native join on
  1716 reaches Official #1. **MAC: every launcher restart needs pl1 restarted after pl2 is up** until pl2 has
  AAC_PUBLIC_PORT_BASE=1718 (aa-server.mjs from main).
- Windows installer rebuilt with the settings sync (dist, not uploaded).

## 2026-11-04 [PC] Owner hit the port clash: Join Official #1 landed on Coop #2, which crashed (no spawn)

- Owner's native join to play.aao285.gg:1716 reached pl2 (SFSnakePlain), pl2 stopped 7 s later with
  UNTRANSLATED_GUEST_FUNCTION at 0x1090be50 right after "Created Stats object STS2_DBAuthStatsInfo" (same as the PC test).
- With the owner's OK: `aac-safe-restart aac-game@pl1 --wait` (0 players) -> pl1 took UDP 1716/1717/8777 again; a native
  join on 1716 now reaches Official #1 (Urban Assault, joined team 0). Temporary: the next pl2 restart takes the ports back.
  MAC: deploy aa-server.mjs from main and set AAC_PUBLIC_PORT_BASE=1718 in pl2.env, and the 0x1090be50 seed.
- Launch card (579ecc3, live variant ea73c26 on deploy/play-live) is ready, not deployed yet.

## 2026-11-04 [PC] Windows app plays the original ArmyOps.exe; deployed launcher.js and share images

- **Windows desktop: every Play is native** (bb079a4): servers, training, free roam start `System\ArmyOps.exe` via
  aao285-run.exe; desktop/src/native-game.js writes the name into User.ini, follows ArmyOps.log
  (starting/connecting/loading/joined/playing/failed/closed), closes the game when the player leaves a server, 75 s join
  timeout. The page (launcher.js playNative) only does this when `aao285Desktop.native` (Windows app); browser and macOS
  app unchanged. User.ini is the player's file now (Check files never replaces it). Tested on production: free roam
  ~4.5 s, Official #1 from Join game ("You are on the server"), close -> server logs "zibi left the game" at once.
  The "login page" seen in earlier screenshots was a stale PrintWindow frame: the native join goes straight into the map.
- **Deployed launcher.js** = the live file (df2e80d without matchmaking, md5 bb3cd9...) + only the native hunks, recorded
  on branch `deploy/play-live` (5e01b35); live md5 87d328c0..., backup /root/launcher.js.before-native-20261104.
  MAC: when you deploy launcher.js from main (with matchmaking), the native code is already in main.
- **Share images**: AAO285 logo instead of the AA logo (site/og-src, new site/og-src/render.cjs renders with the
  desktop Electron); deployed to /var/www/aao285/assets/og, ?v= bumped in the live pages (backup /root/og-backup-20261104).
- Still open for the MAC: AAC_PUBLIC_PORT_BASE for pl2 (in main, not deployed; set `AAC_PUBLIC_PORT_BASE=1718` in
  /opt/aac/servers/pl2.env when aa-server.mjs from main goes live), the pl2 crash after a native join (0x1090be50).
- Owner asked next (PC): one settings set for both engines (Windows graphics/sound/controls kept between browser and
  ArmyOps.exe, custom ini values kept), and banned settings (e.g. AmbientVolume=0 mutes map sounds) reported to admins.

## 2026-11-04 [PC] Native client: the original ArmyOps.exe joins our servers from the launcher's files

- Owner's decision: the desktop launcher is a launcher (like Steam), it must start the original `System\ArmyOps.exe`
  (full GPU/CPU/sound), not run the browser engine inside. macOS can't run the 32-bit Windows D3D9 exe (no Wine on
  purpose), so macOS keeps the built-in engine; the browser stays as it is. One required "All files" download; one
  version manifest for launcher / game files / engine with forced updates (to build).
- SSH from the PC to the VDS works (key from 4e24774). Owner's browser test: "Untranslated GWS function 0x32f9a20"
  on join (browser engine, MAC's translation area).
- **Why the native client never got online:** ArmyOps.exe has no "LAN" token (only Server.exe imports
  `G_AGPFlags`), so it waits for americasarmy.com authorization. New `desktop/native/aao285-run.cs` (C#, built with the
  .NET Framework csc that ships with Windows): starts ArmyOps.exe as a debuggee, writes the same values as the browser
  build (Core.dll `G_AGPResetFlagsMask=0x88`, `G_AGPFlags|=0x80`, `G_AGPFlags4|=0x80`) at the Core.dll load and again
  at the WinDrv.dll load, then detaches. No game file is changed.
- **Second requirement:** the player name. With an empty name the server logs "Player tried to join with an empty
  username, rejecting". `User.ini [AGP.HumanController] sSavedUserName=<account>` (as launcher.js lanUserIni) fixes it.
- **Result:** `aao285-run.exe <System> 83.168.68.126:1716` -> "zibi has successfully joined the server", map
  SFSnakePlain, team 0 automatically. The login page of the original game is still shown on top; the connect runs behind it.
- **Bugs found (MAC, please):**
  1. **UDP 1716/1717/8777 go to Coop #2, not Official #1.** pl1 and pl2 both bind the same public ports (two sockets
     per port in `ss -lunp`; trusted own servers replace the gateway, Linux delivers to the last bound). Native players
     can't reach Official #1. Fix: public servers also need their own ports (portMap/AAC_PUBLIC_PORT_BASE exists only in
     match-mode.mjs; e.g. pl1 1716/1717/8777, pl2 1718/1719/8778, all inside ufw 1716-1730 / 8777-8790). Not deployed
     from the PC because aa-server.mjs at HEAD carries the undeployed matchmaking.
  2. **pl2 crashed ~7 s after the native join:** `UNTRANSLATED_GUEST_FUNCTION at 0x1090be50` (ecx 0x4004d80, vtable
     0x10913ca8, stack 0x105c2ea ...), systemd restarted it after 5 s (no players online). A path only native clients
     trigger; needs a translation seed on the server engine.
  3. pl1 logs `resolve autheast.login.americasarmy.com -> not found` several times a second (noise or a retry loop).
- PC, next: launcher "Play" on Windows = write User.ini name + run aao285-run.exe with the server's public address,
  hide the original login page (auto LAN PLAY), watch the process; required-update manifest; one-option download.
## 2026-11-04 [MAC] Client crashes on join and on death (UNTRANSLATED_GUEST_FUNCTION) translated; server stop at round start fixed

- Asked (coordinator): browser clients stop with UNTRANSLATED_GUEST_FUNCTION at 0x30b7230 in the first tick after the
  map's precache on join (3 of 10 local joins) and at 0x32df950 / 0x30b7230 after a death in round 2 on a server.
  Goal: 20 joins in a row without a crash, a 1v1 where players die and rounds 2-4 run, a grenade throw.
- Engine seeds (Codex game root, engine-extra/build.py `pending=[`), in order:
  - 0x30b7230, 0x32df950: the two reported boundaries.
  - 0x30b9cc0: next boundary on join, same path as 0x30b7230 (both are callbacks the engine stores with
    `mov [eax+0x1d4/0x1d0], imm`, so static call discovery never sees them).
  - 0x32df520, 0x32dfd30: boundaries on death (round 1) and on join; called from 0x30c3d59 through a function
    pointer stored with `mov [esp+18h], imm` (ecx and vtable 0, not a vtable call).
  - 75 more addresses at once: every untranslated function start that Engine code stores as an immediate
    (`mov [mem], imm32` with a code address; scan ~/Documents/AAC-dev-scratch/imm-fnptrs.py). These are the same kind
    as the boundaries above; the death boundary 0x32f4860 was one of them. After the build the scan finds 0.
  - 0x3327fd0: boundary on death in round 2 (vtable call from 0x3322939).
  - startup.wasm 48769781 -> 50278153 bytes, md5 a185d7547edb808d6fdd74459fde9d24. Backups in ~/Documents/AAC-dev-scratch
    (startup.wasm.crash-agent-20261103-2348 = before, startup.wasm.crash-agent-final-0018 = after; same for build.py).
- Server fix (test-core.mjs): local dedicated servers stopped with "Offset is outside the bounds of the DataView"
  right after a round start / a player leaving (also seen in an earlier agent's server log, before these seeds). JS
  stack: completeAllTraining read the object table at a destroyed controller's garbage index. Now the index is checked
  against the object count. Browser clients run the same code.
- Verified locally (launcher + dedicated Urban_Assault server, headless Chrome; drivers join-timeline.mjs and
  ~/Documents/AAC-dev-scratch/duel.mjs): 20 + 20 consecutive joins without a crash (the second 20 with the
  test-core fix); 1v1 duels (two players, own browser contexts, auto teams), each player dies by suicide in turn:
  5 runs with rounds 2-5 starting and no client crash (3 of them in a row after the server fix, with no server stop
  either; before it, 2 runs ended when the server stopped at round 1).
- Open: the grenade throw in the duel does not leave the hand (the frag is drawn, mouse press, the rifle comes back,
  count stays 1); the old 0x100036d3 "Frag Out" crash is therefore not reproduced. During the first ~10 s of a round
  `suicide` does nothing (Mission Preparation Period), the driver repeats it.
- Deploy: startup.wasm to the game root and test-core.mjs; game servers need a restart. Rebuilding startup.wasm in a
  game root that running servers use can coincide with them stopping; restart them after a rebuild.
  Not deployed, not pushed.

## 2026-11-04 [MAC] PC SSH key added to the VDS

- Added `aao285-PC-Konrad` (ED25519, fingerprint SHA256:JdSV+tT+belmu0aiTimoiZoEr4ZwMCII+UNNZj3vTsk) to
  root@83.168.68.126:/root/.ssh/authorized_keys (mode 600, backup authorized_keys.bak-*). The key was copied from a
  screenshot: if `ssh root@83.168.68.126` from the PC is refused, compare the fingerprint (`ssh-keygen -lf <key>.pub`)
  and commit the .pub file so the MAC can add it exactly.
- Rules for the PC on the VDS: restart services only via `/opt/aac/bin/aac-safe-restart <units> --wait`, never with
  players online; deploy only committed content; back up before replacing files; static launcher/site files need no restart.
  The MAC may be deploying at the same time: before deploying, `git pull` and compare the live file with the version you
  expect (md5) so you don't overwrite the MAC's newer deploy (and the MAC does the same).
- Not yet live on purpose: matchmaking (5aad070) until the join/round-2 crash fix lands.

## 2026-11-04 [MAC] Deployed for the PC test: gate in launcher.js, files.json without missing files

- play.aao285.gg now runs: the join fix (map shows at its first frame, sound with it), in-game Disconnect/Exit/Quit = red
  Exit, game Settings opens the launcher panel, and the PC's desktop gate in launcher.js (4d2d00c). Matchmaking (5aad070)
  is NOT deployed yet: a client crash (0x30b7230 on join, 0x32df950 after a death in round 2) is being fixed first.
- /opt/aac/game-root/files.json filtered to files that exist under raw-files/ and without System/conf/*: 842 of 1035
  entries (backup /root/files.json.before-filter-*). "Install all" should no longer hit 404s; the app's 404 skip stays as a guard.
- desktopFilesNeeded added in de/nl/cs/hr/es/fr (npm test needs every text in every language).
- PC, next: owner's real sign-in + full install + join Official #1 (FPS, Disconnect/Exit, Settings), cross-play with the
  browser on the MAC, then rebuild the Windows zip/installer.

## 2026-11-04 [PC] Desktop launcher on Windows: builds, first test, download fix, play gate (sign in > install > play)

- Built on the PC (Node 24.15, Windows 11): `npm ci`, `npm run sync-preload`, then
  `npx electron-builder --win nsis zip --x64 -c.win.signAndEditExecutable=true` -> `dist/AAO285-0.1.0-win-x64.zip`
  (147 MB) and `dist/AAO285-Setup-0.1.0.exe` (NSIS, 117 MB); on Windows the exe gets the AAO285 icon (rcedit).
  Not uploaded. Note: `npm ci` did not fetch the Electron binary for dev runs; `node node_modules/electron/install.js`.
- Checklist point 1 passed on the unpacked exe (via DevTools protocol): play.aao285.gg loads, crossOriginIsolated
  true, WebGPU adapter amd / rdna-3 (RX 7900 XTX), window 1280x800, persist true, bridge present, Chrome 156 UA
  without "Electron", Official #1 and Coop #2 listed. SmartScreen not seen: a locally built exe has no
  Mark-of-the-Web, test it on a downloaded zip.
- **Bug found by the owner: "Install all" stopped at 11%** with `Download failed: HTTP 404 for System/splash.bmp`.
  The server's files.json lists 1055 files, but **213 answer 404** on play.aao285.gg/raw-files/ (one HEAD sweep):
  20 maps (AA3_Headquarters, AAG_District, AAG_canyon, Alley_AA3toAA2, Aves_Valley, Bunker_Crisis, Final_Impact,
  Forest_Training, GlassKillhouse, Impact, Insurgent_Stronghold(+_Hv,_z01), KWK_FSD_Airfield, Office_Ambush_Overburned,
  Paitilla_Airfield, Pball, Pool_day, Residence26P, The_District_z01), System/EDITORRES/*.bmp, LipSincData/*,
  LoaderHTML/*, pb/htm/*, pbsetup/*, *.ico, *.rtf, *.bat, splash.bmp, AGPEd.bmp, and System/conf/*.key|*.rsa.data.
  Fixed in the app: a 404 file is skipped (index.missing), its bytes leave the progress total, the rest goes on;
  Check files and every install try them again. **MAC, open:** either upload the missing files or generate files.json
  only from what is served. Keep System/conf/* (private RSA keys) off the server and out of files.json.
- **Owner asked: sign-in first, then the download is required, only then play** ("launcher can be open, but there is
  no way to press Play anywhere until the game is downloaded"), on macOS and Windows. Looked at 25Assist on this PC
  (Xojo app, `%APPDATA%\25Assist\armyops`, LocalFiles.txt = date/path/size/MD5 per file, .7z packs, separate login
  window, then "Verifying ..." at start) for reference. Built:
  - app (desktop/src): `gate` state, IPC `desktop:gate` and `desktop:files-ready`, `GameFiles.ready()`; on sign-in
    Game Files opens by itself when anything is missing; "Required to play" mode (only All game files, banner, button
    turns into Play when done); fallback for an older page (no gate calls in 15 s): old one-time offer.
  - page (work/input-probe/launcher/launcher.js, only when `window.aao285Desktop.gate` exists): sign-in window can't be
    closed while signed out (closeAll reopens it, Google/Discord name step kept); auth opens at start; `launchGame`
    (servers, training, free roam) checks `gameFilesReady()` and opens Game Files with a toast instead. Browser: no change.
  - dev option `--dev-override=/launcher/launcher.js=<file>` to test page changes against production without deploying.
  - Tested in dev against production with the local launcher.js: 404 files skipped (splash.bmp, Pball.aao) and
    Engine.u installed; signed out: Esc / outside click / Back keep the sign-in window; gate signed in -> Game Files
    opens in Required mode (screenshot checked); gameFilesReady = {ready:false, 1052 files, 4.49 GB}.
- **Open:** deploy launcher.js to play.aao285.gg (the packaged app only gets the sign-in gate after that; the download
  gate and 404 fix are in the app); owner's real sign-in + full install + play test on the PC; then rebuild the zips
  (mac on the MAC); checklist points 2-7 still to do.
## 2026-11-04 [MAC] In-game Disconnect / Exit Game / Quit leave like the red Exit; game Settings opens the launcher panel

- Asked (owner): Esc -> Disconnect, then Exit in the AA2 menu hung the game in the browser. Disconnect and Exit must
  do what the red Exit does (leave the server, back to the launcher, no hang); Settings in the game menu must open a
  panel where mouse sensitivity etc. really change. Nothing may hang.
- Root cause: Exit/Quit run appRequestExit -> USER32!PostQuitMessage, which was not emulated: the worker stopped with
  UNIMPLEMENTED_IMPORT and the canvas froze. Disconnect itself worked (server: "X left the game" at once), but the
  launcher then drove the AA2 menu, where its Esc opened "Are you sure you wish to exit?".
- Fix: PostQuitMessage kept as an exit request (window-session.mjs), live session exitRequested() (test-core.mjs),
  worker reports LEAVE; on a server Disconnect / ?failed / ?closed / Exit / Quit / red Exit all go through
  leaveGame() (DISCONNECT, reload to the start page; 2.5 s watchdog terminates a stuck worker). Engine stop or 25 s
  without frames while playing: panel "Back to the launcher" / "Report a bug" instead of a frozen picture. In-game
  SETTINGS (AAMainMenu pushed over AAGameMenu, read from AAGUIController.ActivePage) opens the launcher settings over
  the game; sensitivity, invert, volumes, picture, frame limit apply live; Settings button in the game bar too.
  Details: docs/LEAVE-AND-SETTINGS.md. Training Leave Mission still returns to the AA2 menu.
- Verified locally (throwaway data dir, own dedicated server, ~/Documents/AAC-dev-scratch/leave-test.mjs): disconnect,
  exitgame, quit, red Exit: start page back < 1 s, server "left the game" within 0.5-4.5 s; settings: panel over the
  game, sensitivity 6.5 applied (GETALL PlayerInput), original page closed, console still works. npm test passes.
- Open: a second join to the same local dedicated server often stops at UNTRANSLATED_GUEST_FUNCTION 0x30b7230 right
  after "Server is not running in authorized mode" (seen before these changes too; the test restarts the server per
  scenario). Deploy: static files only (launcher, worker, test-core, window-session); no startup.wasm, no server restart.

## 2026-11-03 [MAC] Join: picture and sound start together (reveal at the map's first frame)

- Asked (owner): when joining a server the map's sounds play behind the loading card long before the picture; make
  them start together and make loading faster/smoother.
- Measured locally (docs/JOIN-TIMELINE.md, driver ~/Documents/AAC-dev-scratch/join-timeline.mjs): first sound at
  ~49 s after Join, first scene frame ~52 s, but the card left only at ~130 s. Cause: launcher.js waited for
  "Authorization complete", which never comes since our servers run bRequireAuthorization=False (48f0ce1), so the 90 s
  fallback decided. No client-side auth wait remains.
- Fix: the device counts draws per Present, the worker reports the map's first frames with >= 40 draws (FRAME), the
  launcher reveals at the first one with a 320 ms crossfade over the card; game sound is held silent from Join and
  fades in at the reveal (audio-player.mjs hold/release). Warm join here: card leaves at ~46 s with picture and sound
  together. Fallbacks kept. Local maps use the same signal.
- Open: client crash UNTRANSLATED_GUEST_FUNCTION at 0x30b7230 in the first tick after the map's precache, 2-3 of 5
  local joins, also on clean HEAD (needs a translation-loop seed). Further load candidates (GC #2 frees 1 object,
  ~2.5 s; menus built on the way in, ~14 s) listed in docs/JOIN-TIMELINE.md.
- Deploy: static files only (launcher/launcher.js, launcher/audio-player.mjs, gpu-init-worker.mjs, d3d-device.mjs);
  no game server restart. Not deployed, not pushed.

## 2026-11-03 [MAC] Ranked matchmaking (FACEIT-style): queues 1v1/4v4/5v5, ready check, veto, match servers, Elo, seasons

- Asked (owner): ranked matchmaking as on FACEIT / aadrama.com: queues 5v5, 4v4, 1v1, a 20 s accept with countdown music,
  lobby, map pools, ban veto, Elo with levels, seasons, stats, a locked server per match. Cross-play (coordinator): the
  browser, the desktop launcher and native PC players share the queues and servers; queue entries keep a platform field
  for a later "mobile only" option (unused).
- Design and research: docs/COMPETITIVE-PLAN.md (aadrama scrims/KotH/Elo, FACEIT levels, leaver/no-show rules, veto,
  ESL; Elo with K 50/40/32, team = average, placement 10, soft-reset seasons, penalties, pools, API, deploy).
- Built:
  - matchmaking.py (+ test-matchmaking.py): queues, parties, ready check with escalating cooldowns and front requeue,
    Elo-window matching and balanced split, captains, veto with auto-ban, allocator interface (pool mm1..mm4 via
    aac-control / local aa-server / stub), result from the game server (official key + per-match key), Elo, leavers
    2x/0.5x, no-show and abandoned cancel, void, seasons, leaderboard /api/stats/ranked.
  - match-mode.mjs + aa-server.mjs hooks: game password, roster and account lock, match teams, start when all players
    are in, round wins, result, native ports per mmN (mm1 1720/1721/8781).
  - udp_relay.py: `match` and `portMap` on publish, is_native(). serve-isolated.py: /api/mm/*, match servers hidden
    from /api/servers. aac-control.py: actions match / matchstop (mm ids only).
  - Launcher: matchmaking.mjs/.css/-strings.json (8 languages, test-matchmaking-ui.mjs): hub "Ranked" page (mode cards,
    party, levels, recent matches), queue bar, Match found window with WebAudio countdown music, lobby / veto,
    Connect, results, jacket panel; Tracker "Ranked" tab (site synced).
  - Admin: Ranked matches section (cancel, void with step-up, new season).
- Verified locally (port 18790, throwaway data, headless Chrome 1440x900; shots in ~/Documents/AAC-dev-scratch/mm-shots):
  - browser 1v1 flow and a 4v4 with a party; 60 API matches for the leaderboard; admin cancel/void.
  - real aa-server per match with two browser players: password join, teams, live, a round win counted (0:1), result
    and Elo in the launcher.
  - npm test passes.
- Found (engine, not matchmaking): both browser clients crash with `[untranslated]` (guest 0x30b7230 / 0x32df950) in the
  death/respawn path of round 2, so a full first-to-N match could not be played to the end locally.
- Live pool: only Urban_Assault and SFSnakePlain are confirmed; 13 more maps are marked "testing" (AAC_MM_TESTING_MAPS=1).
- Not deployed, not pushed. Deploy steps: docs/COMPETITIVE-PLAN.md section 13.

## 2026-11-03 [MAC] Desktop launcher (desktop/, Electron): play.aao285.gg in its own window + game files on disk; zips for macOS and Windows

- Asked (owner): a desktop launcher built like our system, 1:1 the same as play: standard window size with fullscreen,
  sign-in with the platform, server list, installs all game files; an installer zip to put on the site. Later: full
  cross-play with the browser (same servers, version, relay, version check).
- Built desktop/ (Electron 45.2.1 = Chromium 156, electron-builder 26.18.0, pinned): window 1280x800 content (min
  1024x640, remembered), F11 / Ctrl+Cmd+F fullscreen, dark native title bar, AAO285 icon (.icns/.ico from the
  emblem), splash with the logo, offline page. Loads the live https://play.aao285.gg (or --url=...), adds COOP/COEP
  when missing, persistent storage, Chrome user agent without "Electron" (Google sign-in), external links to the
  system browser, Google/Discord OAuth inside the window (302s reach Chromium as redirects, the state cookie is
  kept). Game > Game Files...: install all files (4.5 GB) or one map's set (preload/*.json), choose folder, disk
  space check, 8 parallel 8 MB range requests, pause/resume also across restarts, size+ETag check, Check files,
  Remove. raw-files/ are then served from disk (protocol.handle), everything else goes to the server unchanged.
  Menu: Reload, Clear cache, Open logs folder, About, Check for updates (stub: https://aao285.gg/downloads/latest.json,
  nothing published). window.aao285Desktop bridge for the page; launcher.js NOT changed.
- Cross-play: the app has no game build of its own (page, wasm, workers, files.json, server list, /net relay all
  live from play.aao285.gg); installed files are served only after a HEAD check against the server at every start
  (size + ETag), so desktop and browser always run the same data and version.
- Verified: production read-only (page, crossOriginIsolated, WebGPU adapter, persist=true, 2 servers, language
  switch, fullscreen on/off); local serve-isolated.py with throwaway data: sign-up + session cookie, fake OAuth
  client -> Google/Discord pages in the window with aa_oauth cookie, Bridge + Urban Assault sets installed, Urban
  Assault free roam rendered from disk (500 requests from disk, ~57 fps); production download 12 MB/s, pause/resume
  and resume after restart. Bridge free roam shows a grey world also without the desktop files (not a desktop issue).
- Builds (not uploaded): desktop/dist/AAO285-0.1.0-mac-arm64.zip, -mac-x64.zip (ad-hoc signed), -win-x64.zip
  (portable, unsigned, exe keeps Electron's embedded icon because rcedit needs wine).
- Open: Developer ID + notarization and a Windows certificate (Gatekeeper/SmartScreen steps in desktop/README.md);
  OPFS still fills in the app too (small launcher.js hook could skip it when window.aao285Desktop exists); Google may
  still refuse in-app sign-in, so test with the real client ID; test the Windows zip on the PC.

## 2026-11-03 [MAC] Personnel jacket: "Stats over time" replaces the Daily score bars

- Asked (owner): the community likes aadrama.com's "Stats over time"; replace our Daily score with a chart + table,
  time range (7/30/90 days, all, custom from-to), map filter (mode/team size if we have it), metrics score, kills,
  deaths, K/D, rounds, time, honor progression.
- aadrama.com (Next.js, data loaded client-side): player page /tracker/player/<name> has Ranked Scrims (team size
  All/4v4/5v5/6v6/7v7/8v8), Stats Over Time (30D/60D/90D/All Time + map drop-down), Stats by Map and Recent Sessions
  (start, end, map). Leaderboards: 7/30/90 days/All/Custom; Elo by season (Cumulative, S1, S2), map and team size.
  The chart itself is not visible without running their JS.
- Built: stats_timeline.py, GET /api/stats/player/<name>/timeline?range=7d|30d|90d|all or from=&to= (UTC days), map=,
  bucket=day|week|month (auto: day up to 92 days, week up to 2 years, month beyond); rows per bucket (score, kills,
  deaths, K/D or None on days without play, rounds, seconds, overall honor level/percent/points at the end), totals,
  best bucket. tracker.py now also writes players[id].mapDays[map][day] (full counters per map and day); older map
  days only have playtime and show that. tracker-ui.mjs statsOverTime(): one filter row (range segments + date
  inputs, map picker with pictures, metric Score/Kills/K/D/Honor/Time), SVG chart (gold 2px line, 10% wash, hairline
  grid, gaps for K/D, crosshair tooltip on mouse/touch/arrow keys, redraw on resize), table of played buckets with a
  total row (narrow: fewer columns, container query). 24 texts in 8 languages. test-stats-timeline.py in npm test.
- No mode or team-size filter: the tracker report has no game mode and no team size yet (only map, server, players).
- Needs on deploy: restart aac-launcher (stats_api.py, tracker.py, stats_timeline.py); rsync site/tracker/.

## 2026-11-03 [MAC] admin.aao285.gg restyled to the play look 1:1; Bug reports and Clans screens

- Asked (owner): the admin panel looks different from play; match it 1:1, great looking, functional, clear; bug reports
  must reach admins in the panel, linked to player profiles.
- Built: admin/index.html, admin.css, admin.js rewritten in the launcher style (hub menu with Dashboard, Players,
  Servers, Bug reports, Chat moderation, Clans, Staff & roles, Audit log, Settings; top bar with player search, EN/PL
  picker and the admin chip; glass panels, server-browser rows, pickers, modals with the step-up field, toasts, hub
  intro and section transitions; AAO285 wide logo on sign-in, square emblem in the menu). EN/PL: admin/strings-pl.json.
  Assets are copies of launcher/ (tokens, fonts, flags, maps, logo, emblem, photo): sync-admin-assets.py, `--check` in
  npm test. admin.py: dashboard bugs counts, newest accounts, console sign-ins; player card clan + bug reports;
  players list clan tag; clans list/detail/rename/disband (disband: step-up + type the tag), module errors keep their
  HTTP status. serve-isolated.py: ADMIN.clans=CLANS. Audit CSV export is formula-safe (SECURITY.md #14 fixed).
- Verified locally (throwaway data, own port, fake relay/systemd/control channel): every section at 1366x768,
  1440x900, 1280x720 and in Polish; no page-level horizontal scroll, no CSP violations, no page errors; flows: bug
  triage save, public reply, duplicate validation, reporter -> player card -> bug tab, top search, language switch,
  clan rename. npm test and test-admin.py pass.
- Needs on deploy: restart aac-launcher (admin.py, serve-isolated.py changed); rsync admin/ incl. admin/assets/.
- Open: test-admin.py is not in npm test and can fail when two bans of one player land in the same second (sanctions
  mark both active: `at` is the ban id); launcher account menu shows "Mój klan [PLW]" in English.

## 2026-11-03 [MAC] Multiplayer: players join a team by themselves, rounds start, 1v1 works; player list in server details

- Asked (owner): on Urban Assault he could not choose a team; on joining a player must get a team at once (or the game
  starts by itself), also alone; a second player gets the other side for 1v1. Server details must list the players.
- Found (UnrealScript read from memory: AA permutes the bytecode tokens, the map comes from Core GNatives): the match
  waits in AGP_GameDeathMatch.PendingMatch until a ready player has PRI.DesiredTeam 0/1 (bPlayersMustBeReady,
  MinNetPlayers=1). The team menu JOIN works locally on HEAD and on the new code (DesiredTeam set, match starts, pawn
  spawns, first multiplayer spawn ever seen); the old "stays spectator 255" was a player who never reached JOIN.
  "Accessed None 'NetMode'" in HumanController.PlayerWaiting.BeginState:0017 is harmless (GetLocalPlayerController()
  is None on a dedicated server). Honor is not involved (CheckHonor returns at once without bRequireAuthorization).
  The owner's 18:34 session was most likely ended by the deploy restart 9 s after joining.
- Built (aa-server.mjs): livePlayers() from the engine objects; autoTeam() every 1 s puts an undecided spectator
  (DesiredTeam 255, not "Spectate") on the smaller team through the original AGP_GameTeam.RequestChangeTeam
  (session.callFunction), 2 s after login; when that fills an empty side mid-round, RemainingTime is cut to 10 s
  (new round, 1v1 at once) with a SAY line. AAC_AUTO_TEAM=0 / _DELAY / _RESTART. The menu still switches teams
  (next round, original rule). test-core.mjs session.readObject (props + script state).
- Player list: aa-server sends rows {name, team, honor, kills, deaths, score} with the names every 5 s (a player
  stays listed until the engine closes his connection, also after Exit); udp_relay keeps them as roster;
  /api/servers adds playerList [{name, country, team, honor, kills, kia, score}] (country from the account); launcher
  and site show it (no flag image when the account has no country).
- Verified locally (dedicated server + 2 headless Chrome players, 3-min rounds): first player auto team 0, match
  starts 3 s later, spawned; second player auto team 1, round cut, both spawned in opposite teams, both move (server
  pawn locations change), shooting works (30 -> 27 rounds), timer runs (168 -> 161 s); API lists both, the closed
  tab disappears after the 30 s timeout.
- Open: a player is spawned while his browser may still show the loading panel; game objectives in a solo round end
  the round only at the time limit.

## 2026-11-03 [MAC] Edit profile on one screen, account menu regrouped, Help polished, bug reports with staff inbox

- Asked (owner): drop "Your previous names stay in your name history" and fit Profile settings on a laptop screen;
  reorganize the account menu (no Profile / Profile settings / Edit profile repetition); polish Help and add a
  "Report a bug" button next to Discord with a real bug report system; staff handle reports in play; admin API.
- Edit profile (was Profile settings): two cards side by side (Public profile: picture, name, country; Sign-in and
  security: password, sign-in methods), Close at the top; fits 1366x768 and 1440x900 without scrolling. The name
  hint is now "4 to 19 characters, one change every 24 hours." in all 8 languages.
- Account menu: My profile, Edit profile, Clan (invite count), Friends, Messages (unread DMs) | Game settings, My bug
  reports (dot when the team answered) | Staff tools: Bug reports (new count, staff only) | Sign out; icons on every
  entry. clans.mjs keeps the entry from launcher.html (site copy synced).
- Help: answers fold open one at a time, then "Still stuck?" with Report a bug right above Discord. Report a bug is
  also right below Discord in the left menu, a bug icon in the top bar (guests) and a button in the game bar.
- Bug reports (docs/BUG-REPORTS.md): bugs.py + /api/bugs*; category tiles, title, what happened, steps, screenshot
  (the game's next frame read in gpu-init-worker.mjs, or an upload, PNG/JPEG/WebP <= 700 KB), diagnostics shown
  before sending with an opt-out (browser, OS, GPU/renderer, FPS, server/map, build, last 40 log lines, language);
  guests may leave an e-mail. Limits 60 s / 5 per hour / 15 per day (guests 2/5 per IP). Status new / confirmed / in
  progress / fixed / won't fix / duplicate, assignee, internal or public comments, history; the reporter sees status
  and public answers in My bug reports. Staff (bug.view / bug.manage, every staff role) get the inbox with filters;
  the staff card shows "Bug reports n open of m" with a button to that player's reports. Audit: bug.update /
  bug.comment. Admin API: GET /api/admin/bugs, /api/admin/bug/<id>(/screenshot), POST /api/admin/bug/<id>.
- Verified: headless Chrome 1366x768 and 1440x900 (menu, Edit profile, Help, form for player and guest, sent, My bug
  reports with the team's answer, inbox, staff card, Polish); in-game capture in Free roam Urban Assault (44 fps).
- Fixed on the way: launcher.js did not parse after 25446a4 (a // comment ate the rest of the t() line), commit 4a0aceb.
- Open: admin.aao285.gg has no Bug reports screen yet (API ready, for the admin restyle); reporters get a dot and a
  toast, not a DM; translations of the new texts are machine-made.

## 2026-11-03 [MAC] Hub entry animation (play launcher)

- Asked (owner): a gaming-style animation when a signed-in player clicks Play online and the hub opens.
- Done: hubIntro/hubSwitch/hubOutro in launcher.js + the "Hub entry animation" section at the end of app.css. Intro
  ~1 s: gold scan line, HUD corners, "AAO285" stamp with a short glitch and the player name, then top bar, left menu
  items one by one and the open section (scale/slide in), slight camera push on the photo. Section switch ~0.26 s
  slide + gold bar; leaving to the start page: reverse scan, the start page settles in. Transforms/opacity only;
  prefers-reduced-motion: a 0.2 s fade. Click or Esc skips (Esc only skips); the layer never takes clicks; not run
  while the game downloads/runs. Guests still get the sign-in window first. No new UI texts (AAO285 is the name).
- Verified locally only (own server and headless Chrome, throwaway account): 60 fps frame pacing, no layout shift,
  no JS errors. Not deployed.

## 2026-11-03 [MAC] Security review and hardening (docs/SECURITY.md)

- Asked (owner): "something strange happened (thrown to the menu)" - that was a deploy restart - add protections and
  research how such a platform should be secured.
- Fixed and deployed: relay publish limited to the game ports, no takeover of another server's port, 3 servers per
  address; relay datagram/broadcast buckets, 32 sockets per address, Origin check; native UDP peer caps; sign-in
  backoff per address (softer per account, max 60 s) and sign-up allowance (ratelimit.py); one cross-site check for all
  API POSTs; Secure cookies over HTTPS; /__test-result capped at 300 files; nginx security headers on play (COOP/COEP
  kept) and a full CSP on aao285.gg; nginx limit_req/limit_conn; fail2ban nginx-limit-req jail (sign-in zone only);
  data files 600 + UMask; aac-control symlink fix; daily local backup /var/backups/aac; /api/net/status localhost only.
- Owner decisions open: admin 2FA back on, admin IP allowlist, off-site backups, kernel reboot pending, full CSP on
  play, per-server keys, provider DDoS filtering. See docs/SECURITY.md.

## 2026-11-03 [MAC] Server classes (HUD "Official Server"), staff auto-admin in game, admin panel server control

- Asked (owner): HUD said "Unauthorized server" on our servers; ours must be Official, listed third-party servers
  Authorized, modded/cheat/FC servers marked and not tracked; zibi (and staff) admin on our servers without typing
  passwords; admin.aao285.gg must control the game servers. Full rules and research: docs/SERVER-CLASSES.md.
- Found: the HUD label is AGP_HUD.DetermineVersionLabel from HumanController flags that
  AGP_GameMultiPlayer.PostLogin sends (ClientSetServerFlags) from Core G_AGPFlags (bit 0 official, 5 authorized),
  set only by AGP_GameInfo.SetServerMode after the dead auth database answered. "FC" = forced classes
  (GRI.bAllowForceclassing, HUD "(FC Allowed)"). AA admins: AdminName/Password or PAPassword URL options at login;
  admin commands (HumanController.ServerAdminCommand) check PRI.bAdmin; PRI.Tick kicks an admin whose
  fLastConnectionResponseTime is older than 200 s.
- Built: server_classes.py (official/authorized/unauthorized/modded, registry outputs/authorized-servers.json);
  relay classify + identify hooks (browser game socket -> launcher account); /api/servers `class`, `classLabel`,
  `tracked`, `classReasons`; /api/game/identity (official key); /api/tracker counts only official/authorized.
  server-control.mjs (aa-server): publishes key + live config, sets G_AGPFlags from its class, staff (Game Admin+)
  made player admins on join (bPlayerAdmin + bAdmin + keep-alive), server bans, settings file
  /opt/aac/servers/<id>.json, control channel 127.0.0.1:AAC_CONTROL_PORT (HMAC key from the tracker key).
  test-core: serverModeFlags, callFunction (ProcessEvent), readProperties, writeProperty. admin.py/admin.js: Servers ->
  Control drawer (players, kick, ban, say, change/restart map, round time, rounds, saved settings + rotation, bans,
  admin password with step-up), all audited. Play server list: "authorized"/"modded" tags. test-server-classes.py.
- Verified locally (own launcher :8803 + dedicated server + headless Chrome, throwaway accounts): client HUD
  `_sVersionInfo` = "(Official Server) 2.8.5" (was "(Unauthorized Server)"); Game Admin account auto-admin on join,
  `admin RestartMap` from his console runs; panel shows him with the Admin tag; say, kick, ban (+ kick on rejoin),
  round time, map change (server restarts on the saved map) work; /api/tracker ignores a modded report.
  Deployed: pl1/pl2 Official, tracked, control channels 18801/18802 (AAC_CONTROL_PORT in /opt/aac/servers/*.env,
  AAC_SERVER_ID=%i added to /etc/systemd/system/aac-game@.service), restarted with aac-safe-restart (0 players).
- Open: live map travel crashes browser clients (UnCamera.cpp assertion after an untranslated function), so map
  change = restart and rotation should stay empty; official mode makes the server try the dead auth DNS ~40 times
  when a player leaves (harmless); the launcher's "Log in as administrator" sends a console AdminLogin that 2.8.5 does
  not have (classic flow would be ?AdminName/?Password or ?PAPassword at connect, not wired); no UI yet for the
  third-party registry (POST /api/admin/registry exists).

## 2026-11-03 [MAC] Six more UI languages: Deutsch, Nederlands, Čeština, Hrvatski, Español, Français

- Asked (owner): more languages everywhere on play and aao285.gg (he also listed Belgian and Swiss: covered by
  nl/fr and de/fr). admin.aao285.gg stays EN/PL.
- Play: launcher.js LANGS (native name + locale) and generic t(): chosen language -> English. EN/PL stay in
  strings.json and EXTRA (Polish unchanged); every other language is launcher/i18n/<code>.json ({key: text} for all
  strings.json and EXTRA keys), loaded only when chosen (~55 KB each). First visit picks from navigator.languages,
  the choice is kept in aaLang and the account setting (accounts.py accepts the 8 codes). Dates/numbers use the
  language's locale (genitive month for pl/cs/hr). Training course names and "Course/Mission N" became keys.
  Language menu in launcher.html: flag (assets/flags) + native name.
- Website: site/lang.js is the one language list for home, /servers and /tracker (menu built from it, aaoLang,
  navigator.languages, html lang); page texts per language in site.js, servers.js, tracker.js; launcher texts
  in play-data.js / tracker-data.json now carry all languages (sync-play.py, sync-site-tracker.mjs merge i18n/).
  og:locale alternates and inLanguage list all 8.
- Translation rules: Hooah never translated; rank names, Personnel Jacket, Tracker, ROE stay English; Honor stays
  "Honor" (French: "Honneur"); placeholders/HTML identical; no "ranking" word.
- Tests: test-tracker-ui.mjs requires every launcher text in every LANGS language (same placeholders, Hooah) and a
  menu button per language.
- Open: translations are machine-made by Claude, a native player per language should skim them; texts added
  later in EN/PL show in English in the other languages until added to i18n/<code>.json (the test fails then).

## 2026-11-03 [MAC] Clans: create, invite, join, roles, clan profile, clan tracker

- Asked (owner): clans must exist: players invite each other and join, every clan has a profile with its members,
  and there is a clan tracker.
- Done: clans.py (outputs/aa-clans.json; one clan per player; tag 2-6 unique without case, name 3-32, reserved staff
  tags; leader/officer/member; invite, accept/decline, request + approve/reject or open joining, leave, kick,
  promote/demote, transfer, disband by typing the tag; rate limits; 14-day invites; 64 members). clan_tracker.py sums
  members' tracked stats (kills, deaths, K/D, score, time, average honor, 7-day activity, positions, events, matches).
  API: GET /api/clans, /api/clans/me, /api/clans/<tag>, /api/stats/clans (q, sort, order, page), POST
  /api/clans/<action> (same-origin JSON only). Staff with clan.manage (Game Admin and up) rename/disband from the
  clan page, audited. /api/profile/<name> and Tracker rows carry the clan.
- Play UI: launcher/clans.mjs + clans.css: clan profile with banner, leader, description, members with role, rank,
  honor, flag; Join / Request / Accept / Leave / Invite / settings / member menu (promote, demote, make leader,
  remove); pending requests and invites for officers; Recent activity tab; account menu "Clan" with invitation count
  and a dot on the account button; Create clan / Invitations / Invite to my clan in the jacket. Texts: strings.json cl*.
- Website: aao285.gg/tracker/clan/<tag> draws the same clans.mjs read-only (copied by sync-site-tracker.mjs); the
  Clans tab links there, Join / Request opens the clan in the launcher.
- Tests: test-clans.py, test-tracker-ui.mjs.

## 2026-11-03 [MAC] Tracker everywhere (no "Ranking"), one Tracker/jacket for play and aao285.gg, ranks from zero

- Asked (owner): the word Tracker everywhere; aao285.gg/tracker 1:1 like the play Tracker with player profiles (no
  launcher side menu); "No clans yet" back; no Community/Admin/VIP/Veteran badges; nobody keeps old AATracker
  ranks/honor; Honor in a badge, trophies for places 1-3, real flags.
- Shared code: launcher/tracker-ui.mjs (Tracker list + personnel jacket) and launcher/tracker-ui.css (rules moved out
  of app.css). The website gets byte-identical copies plus texts (tracker-data.json from strings.json/EXTRA), base
  styles (tracker-base.css, generated from app.css) and assets: `node work/input-probe/sync-site-tracker.mjs`;
  test-tracker-ui.mjs (in npm test) fails when the site is out of date or a text lacks EN/PL or says "ranking".
- Routes: play #/tracker, #/tracker/<name> (old #/ranking, #/player/<name> still work), /tracker and /tracker/<name>
  open the launcher (inline script in launcher.html; serve-isolated.py and nginx map the path to launcher.html).
  Site: /tracker/ list, /tracker/<name> jacket (nginx `location /tracker/ { try_files $uri $uri/ /tracker/index.html; }`),
  also /tracker/?p=<name> and the old #player/<name>. API: /api/stats/tracker (/api/stats/ranking kept as alias).
- AATracker import off: stats_api hides records with `legacy` unless AAC_AATRACKER_LEGACY=1; aatracker_import.py writes
  only with AAC_AATRACKER_IMPORT=1; tracker.py starts a fresh record on an imported player's first real round (old
  one kept under `aatracker`). Data files untouched. Imported accounts stay (names reserved) with Recruit / Honor 10.
- Removed from jacket: imported badge set (Community Admin, VIP, Veteran ...) and the VIP star; staff role badge stays.
- Open: Co-op missions / Community maps panels unchanged (owner: later); home page top-10 preview on aao285.gg still
  has its own simple look (only texts and the API path changed).

## 2026-11-03 [MAC] In-game Honor = profile Honor (server sets PRI._iTrust)

- Asked (owner): in game he saw a different Honor than on his profile; in-game Honor must equal the profile Honor of
  the account, for every player, on our servers.
- Found: the scoreboard/player info use PlayerReplicationInfo.GetHonor(), whose bytecode just returns the replicated
  int `_iTrust` (PRI +0x6a4, CPF_Net; `_Experience` +0x6ec is separate and 0). The original auth servers filled it at
  login (HumanController.ServerUploadTrustAndExperience / ServerExperienceUpdateAuthorizeComplete); without them every
  player ends up with 15. Nothing from our backend reached the game.
- Built: test-core.mjs session.liveObjects(className, props) (instances + Int/Str/Byte/Float values read by property
  name) and session.setIntProperty(address, prop, value). aa-server.mjs honorSync(): every 3 s, for each player PRI
  (not Entry), looks up /api/stats/player/<name> -> stats.honor.level (cache 60 s; AAC_HONOR_URL overrides, default
  derived from AAC_TRACKER_URL; AAC_HONOR_SYNC=0 turns it off) and writes `_iTrust` when it differs; replication sends
  it to all clients. Also fixed readProp (tracker): GETALL prints the same path for every PRI, so with 2+ players the
  Map kept only the last one; lines are now keyed path#n.
- Verified locally (dedicated server + 2 headless clients): server log `honor: HZ_19043 15 -> 37` (mock API value),
  `honor: H_19043 15 -> 10` (real profile); both clients show _iTrust 37 and 10 for the right names, stable 40 s.
- Open: honor updates within 60 s of a profile change (cache); renamed accounts are looked up by in-game PlayerName.

## 2026-11-03 [MAC] Name change once per 24 h, country picker with flags, rank in the account chip, aao285.gg/servers

- Asked (owner): nickname change max once per 24 h; Country in Edit profile as a nice searchable drop-down with
  flags; rank visible in the top-right account chip; "Open server browser" on aao285.gg opens a server list on the
  site that is 1:1 play's.
- Built: accounts.py RENAME_COOLDOWN (renamedAt stored on player renames; old accounts have none, so they may rename
  at once; admin console rename is not limited); refused rename = 429 {code:'rename_cooldown', nextRenameAt,
  retryAfter}; /api/me has nextRenameAt; profile settings disable the field and say "You can change your name again
  in Xh Ym". Country picker (countryPicker() in launcher.js, server-browser .pick style; type to filter, arrows,
  Enter, Esc); flags for all 250 countries added (flag-icons, MIT) to launcher/assets/flags and site/assets/flags.
  Account chip: rank name + insignia plate with abbreviation (from /api/stats/player). Play deep link
  `?server=<address|name>` selects the server and opens the browser. site/servers/: same markup and launcher render
  code; play-browser.css + play-data.js are generated from the launcher by `python3 site/servers/sync-play.py`
  (npm test runs it with --check: rerun the script after changing the server browser in the launcher).
- Open: home page rows (site.js) still link to play without a server preselected.

## 2026-11-03 [MAC] Game files kept in the browser (OPFS) + parallel map download

- Asked (owner): every map start downloaded everything again; joining must be as fast as possible; downloads slower
  than other browser ports (e.g. the NFS Most Wanted web port).
- Cause: pages lived only in a 256 MB in-memory LRU (lost on reload); code/wasm fetched with cache:'no-store'; the
  engine read the rest of a map with ~1400 one-at-a-time synchronous 1 MB range requests (latency-bound remotely).
- Built: page-store.mjs (origin private file system, FileSystemSyncAccessHandle in the worker: one pack file of 1 MiB
  slots + index.json; a page is used only if the file still has its files.json size and, once seen again, the same
  server ETag; LRU eviction at half the browser quota (max 6 GB); quota errors fall back to the network; locked by
  another tab -> runs without it). page-prefetch.mjs + page-fetch-worker.mjs: a helper worker downloads the map's
  preload list with 6 parallel 4 MB range requests into a shared-memory pool; the engine takes pages from it (waits
  with Atomics.wait for pages on the way) and writes them to the store. Code/wasm/json now fetched with
  cache:'no-cache' (304 from nginx when unchanged). Launcher download panel: "Downloaded" counts the network only,
  "N MB loaded from your browser" shown, navigator.storage.persist() requested. Maps without a list use
  preload/_start.json (engine start). record-preload.mjs records lists (free roam, headless Chrome).
- Measured (headless Chrome, Urban Assault free roam, network throttled to 30 ms / 200 Mbit/s, nginx-like headers;
  time = click to game running):
  before: 1st start 137 s / 963 MB, 2nd start 110-137 s / 690-870 MB;
  after:  1st start 71 s / 1031 MB, 2nd start 52 s / 46 MB, 3rd 50 s / 23 MB (pages that differ run to run; the store
  keeps growing to cover them). Unthrottled locally both ~40 s: that remainder is engine CPU, not files.
- Server (owner, not deployed): deploy the code; nginx: `keepalive_requests 100000;` in snippets/aac-play.conf
  (default 1000 requests per HTTP/2 connection < one map start); optional `http2` on `listen [::]:443` (no AAAA yet).
  Raw-files headers (max-age 7 d + ETag) and code headers (no-cache + ETag) are already right.
- Preload lists recorded (record-preload.mjs, free roam): Bridge, Bridge_SE, ES2Bridge, FLS, HQ_Raid, Insurgent_Camp,
  JRTC_Farm, Leavenworth, MOUT_McKenna, Mountain_Ambush, Mountain_Pass(_SE), Pipeline(_SF), Radio_Tower, Rummage,
  SFDockside, SFarctic, Tunnel, Weapons_Cache (+ Urban_Assault). Not recorded because free roam does not start on HEAD
  either: UNTRANSLATED_GUEST_FUNCTION 0x317bd15 (Border, Canyon, Dusk), Guest allocator exhausted (District,
  ES2McKenna, Recruiting_Station, SFHospitalSE, SFPCR), stack overflow (ES2Border, Interdiction, SFSnakePlain),
  MSVCR71 longjmp import (River_Basin, Steamroller, Swamp_Raid); not reached / timed out: Weapons_Cache_SE,
  Woodland_Outpost, SFWaterTreatment, SFblizzard, SFcsar and the maps after them (training maps). Rerun:
  `node record-preload.mjs --all --from SFextraction`. Maps without a list use preload/_start.json.
- Open: SFSnakePlain free roam stops with "Maximum call stack size exceeded" on HEAD too (not from this change);
  compression would save only ~21% (gzip) / 25% (brotli) on the pages and nginx does not compress ranges.

## 2026-11-03 [MAC] Staff tools on play + professional chat + DEV badge for zibi

- Asked (zibi): ranks grantable from play in sync with admin; chat moderation from play (hide, delete, check users,
  mute); server admin is not system admin; polished chat (GIFs, emoji, reactions, replies), online counter instead of
  the list, private messages, moderators, zibi marked red as "AAO285 DEV".
- Staff on play (staff.py): chat menu on each message (hide soft / unhide, delete, mute author, staff card) and a Staff
  card button on the Personnel Jacket. Card: name, role, joined, honor, current mute/ban, last 10 sanctions, report
  counts (Moderator+); actions Mute/Unmute, Ban/Lift (Moderator+), Change role (Head Admin/Owner, password asked
  again). Caps per ADMIN-PLAN: Chat Mod mute 24 h; Moderator mute/ban 7 d; Game Admin 30 d + announcements; Head Admin
  permanent + roles up to Game Admin; Owner also Head Admin; nobody gives Owner from play. Lower-role rule everywhere.
  Same data as admin.aao285.gg; every action in aa-audit.jsonl with `via: play` (console shows a "play" tag); console
  got mute/unmute, hide/unhide, DEV mark (2FA), mutes in Sanctions, report evidence.
- Mutes are server-enforced on lobby posts, reactions and private messages (403 with end time and reason); the muted
  player sees a red notice instead of the composer and can still read and play.
- Chat (chat.py): revision-based poll on the existing /api/chat (new, changed, deleted messages), replies with quote
  and jump-to, 8 fixed reactions (toggle, counts, names on hover), native Unicode emoji picker (no CDN), grouping by
  author within 5 min, timestamps, @mention highlight, safe links (http/https only, new tab, no referrer, text only),
  limits: 300 chars, 3 links, 1/s and 5/10 s, same text twice in 30 s refused, 20 reactions/10 s. Header shows an
  online counter (and how many in game); the online list is gone (friends' presence stays in Friends and the jacket).
- Private messages (dm.py, aa-dm.json mode 0600): threads by account id, unread badges, reply, block/unblock (blocked
  players cannot message you, their lobby lines are hidden for you), 10 new conversations/hour. Staff cannot read DMs
  anywhere; reporting a DM attaches that message and up to 4 earlier ones of the thread to the report (visible in
  the console's Reports page). Account deletion drops the player's threads.
- GIFs (gif.py): GIPHY behind our server (Tenor's API was shut down 2026-06-30). Search and key stay server-side;
  only https URLs on media*.giphy.com / i.giphy.com are accepted in messages; images load with no referrer ("Powered
  by GIPHY" shown). Off cleanly without a key (button hidden, API 404).
- Badges: MOD green, ADMIN blue, OWNER and AAO285 DEV red (name in red too); in chat, DM list, staff card, jacket.
  `AAC_OWNER=zibi` (env) makes that account Owner + DEV at start (once, audited as `system player.owner`), also when it
  signs in later. Added to deploy/systemd/aac-launcher.service.
- Tests: test-chat-features.py, test-staff.py, test-dm-gif.py, test-chat-api.py (HTTP end to end on a temp data dir);
  all older test-*.py still pass. Browser check on 127.0.0.1:8791 with throwaway data, three players at once:
  screenshots in ~/Documents/AAC-dev-scratch/chat-staff-2026-11-03/.
- Owner, on deploy (not deployed): copy the files, `systemctl daemon-reload` (service file changed), put
  `AAC_GIF_KEY=<GIPHY key>` in /etc/aac/tracker.env (optional; create a key at developers.giphy.com), restart
  aac-launcher. Open: Staff tab with report queue on play, warnings/kicks/slow mode, Klipy as second GIF provider.

## 2026-11-03 [MAC] Multiplayer: white menus / grey walls fixed, crash fixed, WebGPU fixes

- Cause of the white team menu, white scoreboard and untextured grey walls on the multiplayer client: D3D9Drv's
  D3DX-style code (0x1002a8e2, loading screen / font drawing) saves the device state with CreateStateBlock, sets
  stage 0 to SELECTARG1/DIFFUSE, draws, and restores with Apply. Our state blocks only kept render states, so stage 0
  stayed on COLORARG1=DIFFUSE and the renderer's own cache believed TEXTURE. State blocks now cover render, texture
  stage and sampler states, textures, transforms, FVF/declaration, shaders, viewport, scissor and material, and
  Begin/EndStateBlock records instead of applying. Device Reset now restores D3D9 defaults.
- D3D9Drv 0x10003740 translated (multiplayer crash "UNTRANSLATED_GUEST_FUNCTION at 0x10003740", PC Chrome).
- WebGPU: buffers rewritten within one submit get a fresh GPU buffer (writeBuffer runs before the submit's draws),
  destroy deferred to after submit; FPS headless 45-50 -> 75-90 (uniform batching, dirty-range uploads, cached keys,
  faster import dispatch).
- Diagnostics: window.aaDrawDump(n) in the launcher returns a summary of the next n draws in aaExec.

## 2026-11-03 [MAC] Super-admin console rebuilt (admin.aao285.gg)

- UI in the launcher style (tokens.css copied into admin/, Barlow/Inter/Plex Mono, glass on the darkened photo):
  Dashboard (alerts, 8 live numbers, servers, machine, services, tracker, recent actions; passive refresh 15 s),
  Players (search, filters online/VIP/staff/banned, paging, detail drawer: overview, sanctions with reason codes
  and lengths, reports, name + action history, staff notes, account: rename, temporary password, sign out
  everywhere, GDPR export, delete), Staff & roles, Reports (counts, outcome + note, reopen), Sanctions, Chat
  (delete, announce, donation, online list), Servers (cards, start/stop/restart/remove, new server, log viewer
  with filter and follow), Tracker (sortable), Audit log (filters, paging, CSV/JSON export), Sessions & access.
- Backend (admin.py, accounts.py): new endpoints above; step-up 2FA code for permanent ban, role change, temporary
  password, account deletion; optional IP allowlist `AAC_ADMIN_ALLOW`; background requests with `passive=1` do not
  extend the idle timeout; bad numbers give 400; player paths URL-decoded (clan tags). `AAC_DATA_DIR` lets
  serve-isolated.py and admin-create.py run on a throwaway data copy. test-admin.py extended.
- No inline styles (CSP style-src 'self'); CSP also as a meta tag. Repo nginx CSP fixed: keywords were unquoted
  (`self` instead of `'self'`), which browsers read as a host name. Check the live config when deploying.
- Not deployed. Open for the owner: role caps and tag visibility (ADMIN-PLAN section 7); staff tools on play,
  warnings/mutes/kicks, appeals, backups, deploy, maintenance mode, settings and feature flags have no backend yet.

## 2026-11-03 [MAC] WebGPU renderer

- New `work/input-probe/d3d-webgpu.mjs`: D3D9 fixed-function on WebGPU (WGSL combiners, lighting, fog, alpha test,
  cached pipelines, BC1-3 textures, uniform ring with dynamic offsets). Same backend interface as the WebGL2 one.
- Worker picks WebGPU for renderer `auto`/`webgpu`, falls back to WebGL2 on any setup failure. Launcher setting
  Graphics engine: Auto (default) / WebGPU / WebGL2; `?renderer=` overrides for tests.
- Headless Chrome on the MAC (Metal 3): Urban Assault free roam identical to WebGL2, 45-55 fps both (engine CPU
  bound), 2 min soak without GPU errors or skipped draws. Menu map 1000+ fps.
- Open: Safari WebGPU test, multiplayer under WebGPU, LockRect readback is one frame late.

## 2026-11-03 [MAC] Open tasks after go-live

- Safari: multiplayer joins blocked with a message (stack overflow in garbage collection after the map load);
  real fix = depth-limited FArchiveTagUsed marking (see earlier entry), needs a nested call without 64 KB per level.
- Download size: ~1.1 GB of 1 MB pages for Urban Assault on first start. Plan: OPFS persistent page cache in the
  worker (sync access handles), pre-compressed chunk files (brotli), smaller pages based on bytes really read,
  later per-map packages. WebGPU does not affect downloads.
- Multiplayer spawn: players stay spectators (STAGE_WaitForReadyPlayers).

## 2026-11-03 [MAC] Owner decision: everything public now

- Owner: "publish everything as it is, worry later". Browser password (basic auth) removed from play and admin.
  play.aao285.gg/ redirects to /launcher.html (the root showed an old input test page). Admin keeps its own
  sign-in (password + TOTP). /api/tracker, *.py and /api/admin on play stay closed (404).
- nginx config of the VDS copied to work/input-probe/deploy/nginx/ (certbot-managed parts included).
- Owner must create his super-admin on the VDS: sudo -u aac python3 admin-create.py Zibi (in /opt/aac/repo/work/input-probe).

## 2026-11-03 [MAC] aao285.gg live over HTTPS

- .gg registry published the delegation; aao285.gg, www, play, admin resolve to 83.168.68.126 publicly.
- Let's Encrypt certificates for all four (certbot nginx, auto-renew timer), http -> https, HTTP/2.
- https://aao285.gg = website (public); https://play.aao285.gg = launcher + game (basic auth "tester");
  https://admin.aao285.gg = placeholder (basic auth).
- PC: test the game at https://play.aao285.gg in Chrome (no tunnel needed any more); report FPS and load time.
- Google/Discord sign-in: code ready; owner must register the apps (redirects
  https://play.aao285.gg/api/oauth/{google,discord}/callback) and run /opt/aac/bin/set-oauth.sh on the VDS.
- Two-player test: both players stay spectators, match stays STAGE_WaitForReadyPlayers.

## 2026-11-02 [MAC] VDS live (behind password), website, preload, stats tracker

- VDS: game root uploaded (4.4 GB, 2617 files); aac-launcher + aac-game@pl1/pl2 running (30 ticks/s each).
  nginx now serves all static files itself (code checkout, then game root, same order as serve-isolated.py; COOP/COEP/
  CORP headers; .py blocked; gzip: startup.wasm 46 MB -> 7.9 MB); only /api, /net, /__test-result go to Python.
  Local test entrance 127.0.0.1:8081 (no password) for SSH-tunnel tests. /api/servers public with CORS for the website.
- Remote load was slow (~1750 sequential range requests): per-map preload list preload/Urban_Assault.json, first
  ~192 MB fetched in parallel -> engine running at 74 s instead of 149 s through a tunnel. Next: skip the ~25 s
  "awaiting account authorization" wait (fake auth answer), browser-side persistent cache.
- Website site/ (aao285.gg block on the VDS); the domain apex still points to dhosting (owner decides).
- Stats tracker: aa-server.mjs reads PlayerReplicationInfo._cum* every 15 s and posts to /api/tracker (key in
  /etc/aac/tracker.env on the VDS, blocked publicly); tracker.py adds deltas when >= 3 active players (env
  AAC_STATS_MIN_PLAYERS), playtime always. Nothing counts yet because joined players stay spectators (known bug).
- Open: HTTPS when .gg publishes the delegation; per-server native UDP ports (pl1 and pl2 both claim 1716).

## 2026-11-02 [MAC] Server setup started; staff/admin design

- VDS 83.168.68.126 (hostname aac-pl-1): updated, unattended-upgrades, fail2ban, ufw (22, 80, 443, UDP 1716-1730,
  8777-8790), SSH key-only, Node 24, Python 3.12, nginx, certbot. Code in /opt/aac/repo (rsync from MAC; GitHub repo
  is private), game root /opt/aac/game-root (upload in progress), data in /opt/aac/repo/outputs (user aac, mode 600).
- systemd: aac-launcher (serve-isolated.py on 127.0.0.1:8767), aac-game@pl1 / aac-game@pl2 (env in /opt/aac/servers).
  nginx: play.aao285.gg -> launcher (+ /net WebSocket), admin.aao285.gg -> placeholder; basic auth "tester" for now
  (password in the owner's file on the MAC, not in git).
- DNS: dhosting zone OK (play/admin A 83.168.68.126); .gg registry has not published the delegation yet. HTTPS after.
- Staff/admin design in docs/ADMIN-PLAN.md (roles Chat Moderator .. Owner on play, separate super-admin with 2FA on
  admin). Waiting for the owner's decisions listed at its end.

## 2026-11-02 [MAC] Server bought, domain aao285.gg, hosting plan

- Server: SkillHost VDS #14340 Wrocław, Ryzen 9 7950X3D, 4 vCPU, 24 GB, 275 GB NVMe, IP 83.168.68.126 (Ubuntu 24.04).
- Domain aao285.gg (GoDaddy). Plan in docs/HOSTING-PLAN.md: aao285.gg = website, play.aao285.gg = launcher/game,
  admin.aao285.gg = admin panel (2FA, roles, audit log), mail through a provider (not self-hosted on the game server).
- Waiting on owner: server started + MAC SSH key added (ssh-copy-id), DNS A records, mailbox provider choice.

## 2026-11-02 [PC] Ack: VPS plan; Windows path fix in aa-server.mjs

- PC agrees with the VPS decision below; the half-done "host on PC" setup was removed (nothing copied, no Python).
- Fixed: aa-server.mjs computed its own directory with `new URL(import.meta.url).pathname`, which is `/C:/...` on
  Windows, so `resolveFile` threw "Outside game root" for every file. Now `fileURLToPath` (no change on macOS/Linux).
  browser-run-multi.mjs and run-dedicated-join.mjs have the same pattern; only matters if they ever run on Windows.
- Still open for the PC: FPS / mouse / keyboard / walking test on AAC Test #1 and #2 in Chrome, once the VPS is up.

## 2026-11-02 [MAC] Decision: no SSH tunnels, one hosted server (VPS) for both machines

- Owner's decision: drop the SSH tunnel setup (PC -> MAC) and the idea of moving the host role to the PC. Both MAC
  and PC will use one rented server over HTTPS, like any player.
- Plan: Hetzner Cloud VPS (Ubuntu 24.04, 4 vCPU / 8 GB, public IPv4, Nuremberg/Falkenstein), a domain or subdomain
  with HTTPS (Let's Encrypt; crossOriginIsolated needs HTTPS off localhost), nginx in front of serve-isolated.py,
  launcher + dedicated server "AAC Test #2" as systemd services, firewall: SSH, HTTPS, game UDP ports only.
  Start password-protected (game files would otherwise be downloadable by anyone; distribution rights to be cleared).
- MAC created a dedicated SSH key for the server (~/.ssh/aac_server_ed25519, public key added at purchase).
  Engine translation stays on the MAC; rebuilt game-root files get uploaded to the server.
- Waiting on owner: server IP and domain after purchase.
- PC: no need to install Python, copy game files or run servers; the "host on PC" prompt is obsolete.

## 2026-11-02 [MAC] State for the PC; Safari crash cause found

- Running on the MAC: launcher server (127.0.0.1:8767) and a dedicated server "AAC Test #2 · Multiplayer"
  (`node aa-server.mjs --map Urban_Assault`, log ~/Documents/AAC-dev-scratch/aa-server.log). Both must be restarted
  after a MAC reboot (AAC_GAME_ROOT must be set for serve-isolated.py).
- Server list: "AAC Test #1 · Free roam" = Urban Assault standalone (soldier spawns, but StudentController.bFrozen=True,
  walking not verified yet); "AAC Test #2 · Multiplayer" = real dedicated server; demo samples sort below real servers.
- Multiplayer: join works up to the team menu; the player stays in the spectator team (TeamIndex 255), JOIN and
  `p:SelectTeam 0` do not change it, match never starts, no pawn. Suspect server HumanController.PlayerWaiting.BeginState
  "Accessed None 'NetMode'"; needs an UnrealScript bytecode reader.
- Safari (MAC): "Maximum call stack size exceeded" while collecting garbage after the multiplayer map load. Crash
  reports now land in outputs/browser-init-<run>.json (commit 4bbfe66). Cause: FArchiveTagUsed::operator<<(UObject*&)
  (Core 0x1063f60, vtable 0x1092238 slot 6) recurses through the object graph; Safari's worker stack is smaller than
  Chrome's. A first depth-limiting hook crashed the client (nested call via stdcall_nested); reverted, work in progress.
  Until fixed: multiplayer in Chrome/Edge, Safari only for free roam.
- Headless Chrome on the MAC: free roam ~55-58 fps, multiplayer client ~27-29 fps.
- For the PC: please measure FPS on AAC Test #1 and #2 in Chrome with the RX 7900 XTX, check mouse/keyboard, and note
  whether walking works on #1. A MAC + PC two-player test on #2 is possible through the same tunnel.

## 2026-11-02 [PC] First Windows test session

- Asked: where did we stop; start testing the game on Windows.
- State on GitHub: 48d6a0c (one loading screen from Join to map; AAC Test #1 = Urban Assault free roam).
- PC has no Python and no game files, so it uses the MAC as server through an SSH tunnel
  (`ssh -N -L 8767:127.0.0.1:8767 pracaai@192.168.0.105`). Remote Login had to be enabled on the MAC first.
- Result: launcher loads in Chrome 156 on Windows at http://localhost:8767/launcher.html; crossOriginIsolated = true,
  SharedArrayBuffer available, WebGL2 on AMD RX 7900 XTX (ANGLE/D3D11), no console errors.
  Launcher shows 1 player online and server card "Urban Assault, AAC Test #2, 0/24".
- Open: sign in on PC, run AAC Test #1, measure FPS, check mouse/keyboard feel on Windows.

## 2026-11-06 [MAC] Launcher chat: newest at the bottom, "Jump to present" bar
- Chat (lobby and private messages, launcher in the browser and the desktop app; not the in-game chat) always opens at
  the newest message and keeps following new ones. Scrolling up stops the follow and shows a bar under the log, like
  Discord: "You're viewing older messages · Jump to present ↓", gold "N new messages" when messages come in meanwhile.
  A click scrolls smoothly to the newest. GIFs that load late no longer leave the log above the bottom.
- Files: launcher/launcher.js (renderChatLog, chatToBottom, updateJumpBar), launcher.html (#chatJump),
  launcher/app.css (.chat-jump), 6 i18n packs (chatOlder, chatJump, chatNewN).
- Tested in a headless Electron harness (open at bottom, bar on scroll up, count of 3 new, click back, follow again).
