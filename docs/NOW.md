# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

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

**Parked (02:50): weapon WaitingForReplication investigation (local A/B, this night)** - findings so far, continue after
the launcher task; details go to DEVICE-LOG when finished:
- AGP_Weapon.IsReplicationComplete (aao285-ucc dis) needs: Pawn(Owner) != None, sleeve_tag != "", current ammo actor if
  AmmoName set, and the WeaponModList chain count == num_mods. New tool modes: aao285-ucc fninfo / rep (replication
  conditions from the class bytecode): sleeve_tag, num_mods, Owner, Inventory, AmmoType replicate ONLY with bNetOwner
  (owner chain weapon -> pawn -> the connection's controller); Instigator does not.
- LOCAL two-bot runs (scratch ab/playtest-local.cjs, Electron bots through the local launcher 8767 against a local
  aa-server): about half of all bots get the stuck weapon (nothing bNetOwner-gated arrives: Owner None, sleeve_tag "",
  num_mods -1, inventory chain empty) - WITH AND WITHOUT AAC_GAME_UI, with and without the AAOGame package. So the
  package is NOT the cause locally; it is timing / transport. Server side (dev server with js console, H.weapons /
  H.owners): weapon Owner chain correct, sleeve_tag Dsrt, num_mods 0, bBusyRaiseWeaponPending true for the stuck one.
  Client-side virtual UDP queue dropped 0 datagrams (so not the 512-cap). Raising netspeed after the fact: no change.
- Also seen: server keeps HumanControllers + pawns of players kicked "connection lost (timed out)" (6 controllers with
  2 players on) - ghost pawns, separate bug to check.
- Running when parked: run F (forced 5% inbound loss, --dropevery 20) to test NAK/resend recovery of the lifted
  engine; next planned: run G = change num_mods on the stuck player's weapon from the server console -> does it
  arrive (channel alive, props lost in transit) or not (bNetOwner false / channel dead).
- Local servers started tonight (kill when done): "AAC AB Test" 10.88.0.226 (UI on), "AAC AB Test C" 10.88.0.228 (UI
  off), dev "AAC AB Test D" 10.88.0.237 (UI on, js console via scratch cmd-D.txt). virtual-network.mjs has an
  UNCOMMITTED debug knob (AAC_UDP_DROP_EVERY + __aacUdpStats) - revert or clean before commit.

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
