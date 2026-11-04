# Owner's task list (zibi) — every ask until it is done

One checklist for both machines so nothing gets lost. When you finish or change a task, update its line in the same
commit; details stay in `docs/DEVICE-LOG.md`. Status: **todo**, **doing**, **built** (not live), **live** (needs the
owner's test), **done** (owner confirmed), **owner** (waits for the owner), **later**.

| # | Task (owner's words, short) | Who | Status | Notes |
|---|---|---|---|---|
| 1 | Fast grenade draw like 2.5, no "You are still busy initiating the last action" | PC (+MAC browser check) | **live** | Cause: Engine.dll UInput::ExecInputCommands 0.2 s block (one .rdata double, RVA 0x3bb738). Native: zero written at Engine.dll load (aao285-run.cs, Classic game.c; tested on the PC). Browser: same write in test-core.mjs (MAC: confirm the translated code reads it). Live 4 Nov 21:5x: desktop 0.2.1 (self-update), Classic 0.1.3, test-core.mjs. Owner: test the fast draw in the original game; MAC: test in the browser. |
| 2 | Join from the launcher without the original AA login screen and its music, as smooth as possible | PC | **live** | f950379: server joins set MainMenuClass=AGP_Interface.AAServerLoading + MusicVolume 0 (restored after the game). Desktop: page side, live now; Classic 0.1.5. Owner: join a few times (Windows app + XP). |
| 3 | Map vote: `maplist` (numbered), `votemap <n or name>`, `yes`; more than half of the players (22 -> 12); server name "Multiplayer" -> "MapVote" | PC + MAC | **doing** | PC: vote logic built and tested (map-vote.mjs, 2c039bc), waits for the chat line `AACChat <name>: <text>`. MAC: the server gets no player chat today (no log line, no hook): find how aa-server.mjs can receive say/teamsay text (headless clients). Same hook may give the kill feed data (task 4). |
| 4 | Kill feed with icons in the top right (CS style): killer / weapon icon / victim, team colours, headshot icon, grenade and fragment kills, no text | MAC research, then PC | **doing** | MAC agent researching the kill hook / hit zone / damage types / native ServerPackages (4 Nov 22:0x). | No per-kill data yet (DEVICE-LOG 4 Nov "kill feed"). Browser overlay certain; native only if a server package can draw it. |
| 5 | New scoreboard like CS2/CS:GO in our style: avatars, rank, Elo, stats; click a player -> card with stats, medals, rank, Elo; keep the settings panels on top | PC (browser), MAC (native limits) | **live** (browser) | 7f58235: F1 / Scoreboard button in the browser game opens our table (teams, avatars, rank icons, DEV, flags, honor, score, kills, KIA, K/D, matchmaking level) and the player card (rank + honor progress, round and total stats, Tracker position, Elo per mode). Owner: try it on a server. Medals: none exist yet in our data. | Browser: our own overlay from the server roster (every 2 s) + profiles. Native: only what 2.8.5's scoreboard can draw (task 6). |
| 6 | Scoreboard rank icon for every player; owner/dev rank icon AND DEV icon; no ADMIN/MOD icons | MAC | **doing** | DEV icon (_Group 1) live since 20:30. One Group slot per player: MAC agent checks a second slot or combined rank+DEV textures. |
| 7 | Windows XP must play the same as Windows 10 | PC | **live** | AAO285 Classic 0.1.5 on /download (0.1.1-0.1.3 did not start on XP: two manifests; fixed 837aa5e); owner tests on his real XP PC. |
| 8 | Settings in Classic like ours or better (graphics, sound, ini upload) | PC | **live** | Tabs Video/Audio/Controls/Game/.ini/Game files; 0.1.2 adds Auto and game-menu read-back. |
| 9 | Team voice chat (push-to-talk V, speaking overlay) | PC + owner | **owner** | Backend live; owner runs install-livekit.sh on the VDS, then PC builds the client. |
| 10 | Browser: changes in the game's own menu come back into the account | PC | **live** | 04d6ffd: on leave the browser compares the game's ini with the session start and saves what changed (mouse, invert, volumes, brightness / contrast / gamma). Owner: change e.g. sensitivity in the game menu, leave, check Settings. |
| 11 | Staff join: "You do not have sufficient rights to be a player administrator" message | PC + MAC | **built** | Not from the AA packages text (no plain strings); likely bPlayerAdmin on an official server without AA authorization (Default.ini: "Authorization is required to have player admins"). Built: AAC_ADMIN_NO_PLAYER_FLAG=1 sets only bAdmin. MAC: test with a staff headless client (message gone? kick / restartmap still work?), then the PC turns it on. |
| 12 | test-matchmaking.py fails on the VDS (1v1 pool) | PC | **done** | The VDS had an old copy of the test (7 maps; the pool has 8). All 90 test files synced to the VDS; the 29 Python tests of npm test pass there. |
| 13 | Half-time side swap after 6 rounds? (now after 4) | owner | **owner** | Say yes -> roundsPerMatch 12. |
| 14 | Native "Failure: BG" check with the DEV icon | owner | **owner** | Join + leave twice with ArmyOps.exe. |
| 15 | Click through launcher tabs (#/servers, #/settings ...) and /download | owner / PC | **live** | Chrome on the PC did not answer. |
| 16 | "US Army" badge for real soldiers | MAC | **later** | Group 5 (U.S. Army Active). |
| 17 | Each new site page gets its own OG image; the app is called "Launcher" | both | **rule** | |
| 18 | Original game on the Mac (built-in Wine, Apple silicon) smooth on a real server | MAC + owner | **live** | Desktop 0.2.0 + Mac runtime 11.21-1. 1 of 4 test sessions froze ~30 s after join; owner test on Official #1, then fix. |
| 19 | Phones: real-device test (Android APK, iPhone home screen): join, FPS, controls, files once | owner | **live** | Join fixed on iPhone (833fc94). |
| 20 | Phones: SF Snake Plain / Interdiction stop with "Guest allocator exhausted" | MAC | **todo** | Memory budget on phones; desktop is fine. |
| 21 | Ranked matchmaking test with real players (1v1 PC vs MAC, then 4v4/5v5) | owner + both | **owner** | "testy później" (owner). |
| 22 | More small maps for 1v1 from the archive (Residence26P, BigRoom, Bunker, Pball, GlassKillhouse, fx_cqb_*, Breakdown, Insanity...) | MAC | **todo** | Pool Day done; same test per map. mAAp 2.5 maps (Aztec, Berg, Breakout, Rooftop, Shipment) need porting: owner decides. |
| 23 | Wine source mirror on aao285.gg (LGPL) + KosmicKrisp driver build in CI | MAC | **todo** | Licences page already links upstream. |
| 24 | Sand too bright on Urban Assault vs the original | owner | **owner** | Needs a screenshot from the original game. |
| 25 | Discord invite set to never expire (QR code + links) | owner | **owner** | Current invite says 30 days. |
| 26 | Legal pages: confirm logs 2 weeks, age 13 (16 parental), bans per account, Leavenworth line | owner | **owner** | /privacy /terms /rules. |
| 27 | Security decisions: admin 2FA back on, off-site backup copy, VDS reboot for the kernel update, DDoS protection from the host | owner | **owner** | docs/SECURITY.md. |
| 28 | Code signing (Apple Developer ID / Windows certificate) to remove the first-start warnings | owner | **owner** | Costs money. Owner asked 4 Nov 21:5x why every file warns "may be dangerous" (XP and Windows): only an Authenticode certificate fixes it (Certum open-source / OV / EV); PC wires signing into all builds once there is one. |
| 29 | Back up the Android signing key (~/Documents/AAC-dev-scratch/android-keystore on the MAC) | owner | **owner** | Losing it breaks APK updates. |
