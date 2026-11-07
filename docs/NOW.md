# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**05:35 (7 Nov, owner "ok"):** this session (Classic 0.3.0 done) killed the stale local test servers from Tue/Thu
("AAC Test #2", "AAC Deathmatch Test", ~60% CPU each) to quiet the Mac for the weapon session. Takes next: (a) LiveKit
"high cpu load" on the VDS - measure before voice goes to public servers; (b) ghost controllers/pawns of players kicked
"connection lost (timed out)" on our servers. Status: (a) starting.

**05:30 (7 Nov, owner "ok lecimy"):** the weapon measurement is being run by the other MAC session right now (VT bots on dev
server D at 05:30), so this session takes the next open item: LiveKit CPU load on the VDS ("high cpu load" 0.94-0.99)
- measure, find the cause, decide before voice goes to public servers. Status: measuring.

**~09:00 (7 Nov, owner: "robmy USA ... 3 serwery im zrobic, deathmatch, public i coop", "IP amerykanskie zeby
ludzie z ameryki mieli lepszy ping"):** MAC builds the regional node (docs/REGIONS.md): relay_node.py (own UDP relay +
game servers on a VPS in the USA, reports its list to the launcher, net tickets for browser players), launcher merges
regional servers (country, native host, relay URL), worker opens the server's relay, deploy files for the node (SSH
tunnel to the VDS, units, nginx for us.play.aao285.gg), three servers us1 Public/MapVote, us2 Deathmatch, us3 Coop.
Purchase suggested: Hetzner Cloud Ashburn CPX41 (8 vCPU, 16 GB; each game server ~2.7 GB RSS). Waits for the owner: the
VPS (IP + my SSH key) and DNS A records us.play / game-us .aao285.gg. Status: code DONE, tested (test-regions.py),
central deployed to the VDS (restart at 0 players). Next: owner buys the VPS + DNS, then deploy-region.sh <ip>.

**05:05 (7 Nov) Classic 0.3.0 source done (DEVICE-LOG [MAC] 05:05), stable download names live. Waits for the PC:**
build 0.3.0 (build.sh), test on Windows 11 + the owner's XP (the install message now names the Windows reason), upload,
latest.json xp, run /opt/aac/bin/stable-downloads.py. Owner: pick a code-signing certificate (OWNER-TASKS 38).

**05:10 (7 Nov):** Linux launcher task DONE and live (0.3.6 Linux; DEVICE-LOG [MAC] 05:10). VM `aao-linux` (Lima) is
stopped on the MAC, ready for the next Linux test.

**03:5x (7 Nov, owner "co dalej" -> MAC resumes the weapon investigation):** run G = num_mods change from the
server console on a stuck bot (see Parked below); then fix.

**03:40 (7 Nov):** launcher self-update on macOS DONE and live (0.3.5 mac, DEVICE-LOG [MAC] 03:40); owner's Mac game
files pointed at the complete folder (settings installDir). Owner: install 0.3.5 once from the Downloads page (the
0.3.4 app still opens the zip in the browser), then updates are in place. PC: package.json is 0.3.5 now - the next
Windows build/release is 0.3.5 (same updates.js, Windows path unchanged); launcher.js PROJECT_LINKS changed (mac
0.3.5, linux 0.3.4) - deployed to the VDS by scp together with this commit.

**05:15 (second MAC session): team voice (LiveKit) TESTED end to end on Preview - works** (DEVICE-LOG [MAC] 05:15):
same team hears each other (speaking rows on both ends), other team / no team is in another room or none. Self-hosted
LiveKit, no external API needed. Test accounts vtest1 / vtest2 (password in the scratch only, voiceMode open) exist.
Open: LiveKit logs "high cpu load" 0.94-0.99 on the VDS - measure before voice goes to public servers.

**04:00 (second MAC session, closing):** my Preview runs corroborate the Parked findings below: on the VDS Preview with the
production v3 package the bot reads Idle or WaitingForReplication at random (Idle after a fresh restart, W on the next
run, W x20 in several runs) - package-independent. Harness for package variants on Preview only (server cwd copy +
scratch pt2/playtest.cjs PT_PACKAGE=<file> served to the bots with Range) is in DEVICE-LOG [MAC] 02:10. I stop here so
the two MAC sessions do not run the same investigation twice; the weapon work stays with the session running run G.

**04:10 (7 Nov):** weapon investigation: root-cause narrowed to the server never emitting the bNetOwner part of the
weapon's property replication for some connections (wire-level proof, DEVICE-LOG [MAC] 04:10); package innocent.
05:10: the channel-reopen guard does NOT fix a stuck weapon; stuck/healthy phases follow the Mac's load (the other
session's VM: load 25-31 = stuck or no join, load 12 = healthy). PAUSED until the machine is quiet. Next: measure
packet-id gaps server -> client (probe op 'loss', port 1716) in a healthy and a stuck phase; if loss shows, find the
drop point (udp relay in serve-isolated / Node link) and check the translated server's NAK re-send of unreliable
property bunches (weapon statics are sent once). Dev server D 10.88.1.3 still up with the guard.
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
