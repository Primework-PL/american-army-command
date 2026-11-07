# Owner's task list (zibi) — every ask until it is done

One checklist for both machines so nothing gets lost. When you finish or change a task, update its line in the same
commit; details stay in `docs/DEVICE-LOG.md`. Status: **todo**, **doing**, **built** (not live), **live** (needs the
owner's test), **done** (owner confirmed), **owner** (waits for the owner), **later**.

## Current priority — owner decision, 5 Nov 2026

Finish and polish the original in-game **Score / scoreboard** first: correct server-derived counts, readable
English text, layout, player card and reliable input. Owner clarification: **English only for now**;
translations and Polish glyph support are deferred. Show the tested result to the owner.
Only after the owner approves its look, apply the same visual style to **Weapon Class, Team and the other
in-game menu sections**. Preserve the game's existing navigation and bindings; exact F-key mappings must be
verified rather than assumed. The in-game kill feed is deferred; it is no longer the automatic next task.

### Server favorites / remove Battle Buddy — owner, latest amendment

Remove Battle Buddy entirely from the new native menu, including footer and selection plumbing.
Keep Add to Favorites for servers. Replace Servers All / Official / Community segmented filter with
one Favorites toggle and saved-count badge: off shows all, on shows favorites. Favorites must share
account state across browser/launcher; connect native favorite action rather than creating unrelated lists.
Status: native removal, account storage/API and Servers Favorites toggle/count built; local UI verification, native bridge and cross-client tests pending.

### Player card replacement — owner package, 5 Nov 2026

New source: design/player-card/README.md and data-contract.md; full extracted reference at
/Users/pracaai/Documents/AAC-dev-scratch/player-card-reference/aao285-player-card on MAC.
Supersedes previous card: 432px width, 120px compact /150px regular anchor,60px avatar with24x16flag,
name/staff/rank/separate Honor, tracker all-time tiles and ranked level; hide missing tracker data.
Owner amendment: use the actual launcher square aao285-emblem.png in the scoreboard header.
Player cards must synchronize custom account avatars, including changes and removal; missing or failed
images fall back to the current launcher default-avatar.jpg soldier image, not reference initials.
Logo and default avatar are built locally; dynamic profile images are not implemented or visually verified.
Only Mute voice / Vote kick / Report actions; no Battle Buddy/Jacket/Message/admin actions inside card.
Report expands in-card, multiselect reasons, authoritative send status and once-per-match limit.
Live local voice indicators and authoritative vote strip required. Native engine in both clients remains mandatory.
English-only owner decision remains; package Polish option deferred. CLASS heading explicitly requested.
Blur28px/saturation is not implemented; owner informed before new changes, not substituted with darkening.
Status: doing. Header/interaction changes built first; service integration and native runtime visual verification pending.

### Scoreboard refinement — 5 Nov 2026

Owner amendment at23:18: restore per-team Alive x/y, keep TOTAL removed.
Align the emblem/round-win number at the first player row (top of roster),
with the team name and Alive below, rather than vertically centering the group.
Implemented and visually verified locally at1680x1050 with full rosters;
compact/short-roster checks and owner review pending.

### Scope clarification — 5 Nov 2026, global native menu

The supplied in-game GUI design applies to the entire menu: Score, Weapon Class, Team, Map, Server Info,
Match Stats, Help, tab buttons, bottom action bar, Disconnect and Exit Game. Scoreboard is the first review
milestone, not the full scope. Preserve original actions and keyboard navigation.
The Settings button gets the new visual style, but opens the ORIGINAL game settings/main-menu settings page;
do not redirect that in-game button to the browser launcher settings. The original settings screens stay intact.
All new menu layout and input hit areas must adapt to user-selected resolutions/aspect ratios and resolution
changes. Verify normal and compact sizes, long names/full rosters, cards near screen edges and tab/action access.

| # | Task (owner's words, short) | Who | Status | Notes |
|---|---|---|---|---|
| 1 | Fast grenade draw like 2.5, no "You are still busy initiating the last action" | PC (+MAC browser check) | **done** | Cause: Engine.dll UInput::ExecInputCommands 0.2 s block (one .rdata double, RVA 0x3bb738). Native: zero written at Engine.dll load (aao285-run.cs, Classic game.c; tested on the PC). Browser: same write in test-core.mjs (MAC: confirm the translated code reads it). Live 4 Nov 21:5x: desktop 0.2.1 (self-update), Classic 0.1.3, test-core.mjs. Owner: test the fast draw in the original game; MAC: test in the browser. |
| 2 | Join from the launcher without the original AA login screen and its music, as smooth as possible | PC | **doing** | Music off while joining: live. The loading screen as MainMenuClass (f950379) is WITHDRAWN (4 Nov 23:07): +JunK+ got a black screen and a Critical Error after joining; every native start writes the original AAMainMenu back (launcher.js live, Classic 0.1.6). Hiding the AA menu needs another way (e.g. keep the game window hidden until the loading screen). |
| 3 | Map vote: `maplist` (numbered), `votemap <n or name>`, `yes`; more than half of the players (22 -> 12); server name "Multiplayer" -> "MapVote" | PC + MAC | **live** | Live 4 Nov 23:38 on Official #1 "AAO285.gg | MapVote | Official Server #1" (PC vote logic map-vote.mjs + MAC chat hook 01eeac7). Owner: try maplist / votemap / yes with players. |
| 4 | Kill feed with icons top right (CS style) INSIDE the game, replacing the game's own death messages, in our style (owner 5 Nov) | MAC (+PC native test) | **later** | Deferred by owner on 5 Nov: scoreboard first, then approval of its style. Server events live (MAC 01eeac7, /api/kills) and a browser HTML overlay (PC f36a6b4) as a stopgap. Owner wants it drawn by the game HUD instead of its death messages, in browser and native clients: plan in DEVICE-LOG 5 Nov "Owner: NO overlay". |
| 5 | New scoreboard like CS2/CS:GO in our style, INSIDE the game: it replaces the Esc > Score page (owner 5 Nov: no overlay) | MAC (+PC native hook/test) | **doing** | Local browser Esc > Score now loads and draws AAO285UI.AAOScore (5 Nov); native hook, scoring and deployment still pending. Browser F1 table exists (7f58235) but the owner wants the game's own Score page replaced, in browser and native clients. Desktop 0.2.3 overlay NOT to be released. Plan in DEVICE-LOG 5 Nov "Owner: NO overlay": new UnrealScript Score page package, AAGameMenu patched to use it, rank icons 25..50 known to native clients; custom profile avatars inside the engine are now explicitly required by the owner; dynamic image integration is pending. |
| 6 | Scoreboard rank icon for every player; owner/dev rank icon AND DEV icon; no ADMIN/MOD icons | MAC | **live** | DEV icon (_Group 1) live since 20:30. One Group slot per player: MAC agent checks a second slot or combined rank+DEV textures. |
| 7 | Windows XP must play the same as Windows 10 | PC | **doing** | AAO285 Classic 0.1.5 on /download (0.1.1-0.1.3 did not start on XP: two manifests; fixed 837aa5e); owner tests on his real XP PC. |
| 8 | Settings in Classic like ours or better (graphics, sound, ini upload) | PC | **live** | Tabs Video/Audio/Controls/Game/.ini/Game files; 0.1.2 adds Auto and game-menu read-back. |
| 9 | Team voice chat (push-to-talk V, speaking overlay) | PC + owner | **owner** | Backend live; owner runs install-livekit.sh on the VDS, then PC builds the client. |
| 10 | Browser: changes in the game's own menu come back into the account | PC | **live** | 04d6ffd: on leave the browser compares the game's ini with the session start and saves what changed (mouse, invert, volumes, brightness / contrast / gamma). Owner: change e.g. sensitivity in the game menu, leave, check Settings. |
| 11 | Staff join: "You do not have sufficient rights to be a player administrator" message | PC + MAC | **built** | Not from the AA packages text (no plain strings); likely bPlayerAdmin on an official server without AA authorization (Default.ini: "Authorization is required to have player admins"). Built: AAC_ADMIN_NO_PLAYER_FLAG=1 sets only bAdmin. **MAC test 4 Nov (local, browser clients): option safe** - with only bAdmin, `admin say` / `admin kick` / `admin RestartMap` work, the admin panel sees admin:true, no "Connection lost" in 2+ min. The message itself did NOT show in the browser client with either setting (logs + HUD), so "message gone" can only be confirmed by the owner (native app?). PC: turn it on for pl1/pl2 (safe restart), owner joins as staff and says whether the message is gone. |
| 12 | test-matchmaking.py fails on the VDS (1v1 pool) | PC | **done** | The VDS had an old copy of the test (7 maps; the pool has 8). All 90 test files synced to the VDS; the 29 Python tests of npm test pass there. |
| 13 | Half-time side swap after 6 rounds? (now after 4) | owner | **owner** | Say yes -> roundsPerMatch 12. |
| 14 | Native "Failure: BG" check with the DEV icon | owner | **owner** | Join + leave twice with ArmyOps.exe. |
| 15 | Click through launcher tabs (#/servers, #/settings ...) and /download | owner / PC | **live** | Chrome on the PC did not answer. |
| 16 | "US Army" badge for real soldiers | MAC | **later** | Group 5 (U.S. Army Active). |
| 17 | Each new site page gets its own OG image; the app is called "Launcher" | both | **rule** | |
| 18 | Original game on the Mac (built-in Wine, Apple silicon) smooth on a real server | MAC + owner | **live** | Desktop 0.2.0 + Mac runtime 11.21-1. 1 of 4 test sessions froze ~30 s after join; owner test on Official #1, then fix. |
| 19 | Phones: real-device test (Android APK, iPhone home screen): join, FPS, controls, files once | owner | **live** | Join fixed on iPhone (833fc94). 7 Nov: APK 1.0.0 crashed at start on Android 14 (emulator); 1.0.1 uploaded, latest.json still to update (DEVICE-LOG [MAC] 13:10). |
| 20 | Phones: SF Snake Plain / Interdiction stop with "Guest allocator exhausted" | MAC | **built** | 7 Nov: the maps need 598-625 MB of guest heap, phones had 448; phones now get +256 MB like desktops (live). Owner: test both maps on the iPhone. |
| 21 | Ranked matchmaking test with real players (1v1 PC vs MAC, then 4v4/5v5) | owner + both | **owner** | "testy później" (owner). |
| 22 | More small maps for 1v1 from the archive (Residence26P, BigRoom, Bunker, Pball, GlassKillhouse, fx_cqb_*, Breakdown, Insanity...) | MAC | **built** | 7 Nov: 11 maps run in browser free roam (Pball, BigRoom, Bunker, GlassKillhouse, Depot, Capitol Building, Office Ambush, Army Raid, Breakdown, Insanity, Residence26P), thumbnails + preload lists in the repo; the 4 krustyklown fx_cqb maps crash the engine. PC: game-root step from DEVICE-LOG [MAC] 11:45, then deploy. Dedicated-server duel per map on a quiet machine, then the owner picks which join the 1v1 pool. mAAp 2.5 maps still need porting. |
| 23 | Wine source mirror on aao285.gg (LGPL) + KosmicKrisp driver build in CI | MAC | **live** | Mirror live 7 Nov: https://aao285.gg/sources/ (wine-11.21 + .sign + the one Gcenx patch, gstreamer 1.28.1, wine-mono 11.3.0 src, kosmickrisp-dxvk commit, dxvk 2.6.2, SHA256SUMS; linked from the launcher's Licences). KosmicKrisp CI build still todo. |
| 24 | Sand too bright on Urban Assault vs the original | owner | **owner** | Needs a screenshot from the original game. |
| 25 | Discord invite set to never expire (QR code + links) | owner + MAC | **live** | Done 7 Nov 15:30: permanent invite https://discord.gg/seBRugCdmt created by the Discord build on #welcome; swapped in launcher.js, site (footer, index, host, every page), 18 mail templates; new footer QR (logo in the centre). Owner: scan the QR on aao285.gg once. |
| 26 | Legal pages: confirm logs 2 weeks, age 13 (16 parental), bans per account, Leavenworth line | owner | **owner** | /privacy /terms /rules. |
| 27 | Security decisions: admin 2FA back on, off-site backup copy, VDS reboot for the kernel update, DDoS protection from the host | owner | **owner** | docs/SECURITY.md. |
| 28 | Code signing (Apple Developer ID / Windows certificate) to remove the first-start warnings | owner | **owner** | Costs money. Owner asked 4 Nov 21:5x why every file warns "may be dangerous" (XP and Windows): only an Authenticode certificate fixes it (Certum open-source / OV / EV); PC wires signing into all builds once there is one. |
| 29 | Back up the Android signing key (~/Documents/AAC-dev-scratch/android-keystore on the MAC) | owner | **owner** | Losing it breaks APK updates. |
| 30 | 3rd server: free-for-all deathmatch on Urban Assault, 24 players, instant respawn at random spread spots, everyone is the enemy; later in matchmaking / warm-up | MAC (+PC VDS/native test) | **doing** | Owner chose option 2: stock Team Objective, everyone an enemy (hidden AGP_GameDeathMatch: nobody spawns, confirmed locally and on the VDS). MAC: AAC_FFA=1 instant respawn works locally (ffa-mode.mjs); next spread spawns, enemy look on clients, no ROE, pl3 on ports 1728/1729/8783. |
| 31 | Tracker profile like Faceit / Esplay in our style: tabs, rounded panels, server stats and matchmaking/Elo side by side, friends, medal showcase, medals per map (rounds, kills in one round 3/5/10, objectives...), map stats kept | PC (+MAC engine counters) | **live** | 5 Nov 16:24: tabs, medal book with progress, Elo on the profile, medals from rounds (kills in one round 3/5/10, headshots, grenades), objectives / rounds won, 5 medals per map, matchmaking medals. Counting starts now. Owner: look at the jacket and say what to change. |
| 32 | Weapon stuck "readying" / rifle missing after a spawn ("You cannot sprint while readying your weapon", no rifle) | MAC + PC | **done** | Owner confirmed 6 Nov ~18:30: rifle works. Two causes: native helper removed weapon-change refusals (fixed in 0.3.2) and the new in-game Score table package kept the weapon in WaitingForReplication (table switched off on pl1/pl2/DM 18:20; to be fixed before it comes back). |
| 33 | Refresh rate (Hz): the launcher detects what the display offers and the player picks it himself, like CS2 | PC (Windows) + MAC (macOS) | **live** | Live since 0.3.3/0.3.4 (6 Nov): Settings > Video "Refresh rate (Hz)" with the display's real modes, written to ArmyOps.ini D3D9Drv (DEVICE-LOG [MAC] 6 Nov "Display settings now belong to ArmyOps.ini"). Owner 6 Nov 19:3x. Native game: [WinDrv.WindowsClient] / D3D9 refresh; browser: not applicable (vsync). |
| 34 | Resolution change workflow: changing the resolution in the game's Settings is random / buggy; minimizing the game freezes it the 2nd or 3rd time; every resolution must switch cleanly; 2K (2560x1440) added | PC (Windows) + MAC (macOS) + Linux | **doing** | Owner 6 Nov. MAC part (browser engine = macOS, Linux, web) built 7 Nov: the game's own Settings > Video resolution now really switches while playing (Keep / Restore dialog works, launcher setting follows) and launcher Settings > Video > Resolution over a running game applies at once, DEVICE-LOG [MAC] 7 Nov 10:40 + 11:10; owner test on the Mac open. Windows native (ArmyOps.exe SetRes crash, minimize freeze) = PC. |
| 35 | Settings persist in ArmyOps.ini like the original: resolution saved on every change; fullscreen in the ini = the game always starts fullscreen (now manual every start) | PC + MAC | **live** | Live since 0.3.4 (6 Nov): display mode, resolution and refresh rate come from this computer's ArmyOps.ini, the launcher writes them only after a change in Settings; "fullscreen from the ini OK with a real click" (PC 22:50). Owner 6 Nov. Check what the launcher's nativeSettings push overwrites at each start. |
| 36 | Shooting between players feels laggy ("bullets don't arrive", Urban middle alley): verify hit registration / tick rate WITHOUT changing the game physics; maybe a parallel 32-tick server next to the 64-tick one to compare | MAC | **doing** | 7 Nov: (1) a 120 ms event-loop stall every 15 s (tracker report, 16 GETALL commands) = 8 lost ticks, fixed and live; (2) per-client rate raised to one full packet a tick (MaxClientRate 32768 at 64 ticks, launcher 'high' 32768), live; verify at the next busy round. Owner 6 Nov. Measure first (server tick stats, client rates, bot hit test), then decide. |
| 37 | Bots: (a) a test with two bots fighting each other on the map (WASD, jumping, grenades, shooting); (b) later AI bots on Deathmatch that players can fight and that keep learning | MAC + PC | **todo** | Owner 6 Nov. (a) builds on the PC's playtest.cjs bots; (b) is a longer project (needs a plan). |
| 38 | Our downloads must never show as "unsafe" (SmartScreen), on every Windows; stable name "AAO285 Launcher.zip" with the versions inside (owner 7 Nov) | MAC + owner | **doing** | Stable names live 7 Nov (AAO285-Launcher.zip with the Windows 10-11 installer and Classic inside, macOS/Linux symlinks, download page + launcher use them). SmartScreen itself needs a code-signing certificate (Certum Open Source / SSL.com OV / Azure Trusted Signing): owner picks and buys one, PC signs the exe files with signtool. |
| 39 | Discord: connect Claude Code to Discord, build dedicated channels for the game and the community (modelled on aao25.com, better laid out), wire the servers and the backend to it; a forum too, later (owner 7 Nov) | MAC + owner | **live** | 7 Nov 15:30: bot application "AAO285" made by the owner, server BUILT (9 roles, 8 categories, 43 channels, Community on, 7 forums, 2 news channels, rules + welcome pinned), backend posts live (#server-status board confirmed), token on the VDS and in the Claude Code plugin. **Owner: `/reload-plugins`, DM the bot, `/discord:access pair <code>`; delete the two empty old categories (Text Channels / clips-and-highlights, Voice Channels / Gaming) if unwanted; onboarding questions.** Web forum = later task. |
| 40 | (a) Discord channel names without the dash, nicer roles with badges; (b) Sign in with Discord; (c) link existing accounts to Discord and give their ranks as Discord roles automatically; (d) registration requires accepting the Terms of Service + Privacy Policy with a proper agreement screen (trademark / U.S. Army non-affiliation, "your copy of the game") (owner 7 Nov 16:30) | MAC + owner | **built** | 7 Nov: (a) live (`│` separator, badge emoji, rank tier roles, ordered under the bot); (c) built: Link/Unlink Discord in Edit profile, `discord_roles.py` sync (Soldier, tier, VIP, Veteran, Clan Leader, Staff/Command), token on the VDS; (d) built and tested in Chrome: agreement window (scroll to unlock), consent rows in Register and profile setup, re-consent at sign-in, 8 languages, terms page 2.1/2.2, docs/TERMS.md; (b) LIVE 17:45: client secret saved on the VDS from the clipboard (outputs/oauth.json), /api/oauth/providers says discord: true, the Discord button shows under Sign in. Owner: try Sign in with Discord and Edit profile > Link Discord once; then the roles appear on the Discord server. Lawyer review of the texts recommended. |
