# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**~09:00 (7 Nov, owner: "robmy USA ... 3 serwery im zrobic, deathmatch, public i coop", "IP amerykanskie zeby
ludzie z ameryki mieli lepszy ping"):** MAC builds the regional node (docs/REGIONS.md): relay_node.py (own UDP relay +
game servers on a VPS in the USA, reports its list to the launcher, net tickets for browser players), launcher merges
regional servers (country, native host, relay URL), worker opens the server's relay, deploy files for the node (SSH
tunnel to the VDS, units, nginx for us.play.aao285.gg), three servers us1 Public/MapVote, us2 Deathmatch, us3 Coop.
Purchase suggested: Hetzner Cloud Ashburn CPX41 (8 vCPU, 16 GB; each game server ~2.7 GB RSS). Waits for the owner: the
VPS (IP + my SSH key) and DNS A records us.play / game-us .aao285.gg. Status: code DONE, tested (test-regions.py),
central deployed to the VDS (restart at 0 players). Next: owner buys the VPS + DNS, then deploy-region.sh <ip>.

**04:35 (7 Nov, owner, XP photo "cannot write Maps/SMU_GH_SFFloodgate.aao" + launcher UI):** MAC takes AAO285 Classic.
Tasks: (1) Install on XP fails at the first files: find/fix (files.c: exact Windows error in the message, create the
game folder up front, fall back to the user's profile when C:\AAO285 cannot be created, FILE_SHARE_READ + normal
attribute); (2) fixed window size, bottom files bar aligned (short progress bar, four equal buttons), account chip just
"zibi" + rank, map thumbnails + server flags in the list, EN/PL switch, left nav: Servers, Personnel jacket, Tracker,
Help (no Discord), Report a bug - all inside the launcher (XP's browser cannot open play.aao285.gg); (3) owner 04:33:
Windows says our downloads are unsafe (SmartScreen) on every Windows - stable names "AAO285 Launcher.zip" with the
versions inside, plus a code-signing plan. MAC can compile-check with llvm-mingw (ucrt, NOT shippable on XP); the
release build stays on the PC (winlibs gcc, build.sh). Status: fixing files.c.

**04:15 (7 Nov, owner: "wykonaj optymalizacje i napraw aby nasze AAO285 dzialalo na linux ... testy launchera i browsera
w launcherze"):** Linux test bench = the VDS itself (Ubuntu 24.04 x86_64, same as the shipped AppImage), test user
`lxtest`, Xvfb + the Electron libs, the live 0.3.4 linux zip run headless with remote debugging + screenshots. Plan: find
what breaks on a plain Ubuntu 24.04 (libfuse2 missing, SUID sandbox / AppArmor user namespaces, keyboard, WebGL), fix
in desktop/src, add Linux self-update, build 0.3.6 linux, test again on the VDS, release. Status: starting.

**03:5x (7 Nov, owner "co dalej" -> MAC resumes the weapon investigation):** run G = num_mods change from the
server console on a stuck bot (see Parked below); then fix.

**03:40 (7 Nov):** launcher self-update on macOS DONE and live (0.3.5 mac, DEVICE-LOG [MAC] 03:40); owner's Mac game
files pointed at the complete folder (settings installDir). Owner: install 0.3.5 once from the Downloads page (the
0.3.4 app still opens the zip in the browser), then updates are in place. PC: package.json is 0.3.5 now - the next
Windows build/release is 0.3.5 (same updates.js, Windows path unchanged); launcher.js PROJECT_LINKS changed (mac
0.3.5, linux 0.3.4) - deployed to the VDS by scp together with this commit.

**04:00 (second MAC session, closing):** my Preview runs corroborate the Parked findings below: on the VDS Preview with the
production v3 package the bot reads Idle or WaitingForReplication at random (Idle after a fresh restart, W on the next
run, W x20 in several runs) - package-independent. Harness for package variants on Preview only (server cwd copy +
scratch pt2/playtest.cjs PT_PACKAGE=<file> served to the bots with Range) is in DEVICE-LOG [MAC] 02:10. I stop here so
the two MAC sessions do not run the same investigation twice; the weapon work stays with the session running run G.

**04:10 (7 Nov):** weapon investigation: root-cause narrowed to the server never emitting the bNetOwner part of the
weapon's property replication for some connections (wire-level proof, DEVICE-LOG [MAC] 04:10); package innocent.
Running: batch of 6 two-bot runs with the channel-reopen GUARD on the dev server (10.88.1.3, js console
scratch ab/cmd-D.txt). Next: read batch.log - if reopened weapons come back Idle, put the guard into aa-server.mjs
(game-ui-state-like tick: weapons pending > 3 s -> RemoteRole 0 then 2) as the fix for players now, and keep digging
for why the translated server skips the bNetOwner evaluation for that connection.
Launcher self-update on macOS is DONE and live (0.3.5 mac); owner's Mac game files pointed at the complete folder.

## PC

**00:20 (owner: "to zajmijmy sie teraz podpieciem livekit"):** team voice, phase P0 on the VDS: run
deploy/voice/install-livekit.sh (LiveKit release + SHA-256, keys into /etc/aac/voice.env, aac-voice unit, ufw), nginx
`^~ /voice/` snippet in aac-play.conf, aac-safe-restart aac-launcher --wait, check /api/voice/token answers. Then P1 client
(livekit-client in the launcher, push-to-talk V, speaking overlay). Status: P0 + P1 live (DEVICE-LOG [PC] 00:25, 01:05); waiting for the owner's two-player test on Preview. Terms 16+ live (234b936).

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
