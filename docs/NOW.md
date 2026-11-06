# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**23:55 (owner "ok"):** native Score table, next attempt: get AAO285UI into the net package map at Listen without a URL
mutator. (1) ServerActors=AAO285UI.<Actor subclass> - check on the LOCAL dedicated server (console on stdin) whether the
actor spawns and whether a native client then opens AAO285UI.u (lsof on the Wine process); (2) if not, add the package
to GPackageMap from aa-server before Listen, like the mutator path does. Production untouched until it works locally.
Test state cleaned after the 0.3.4 / Score table tests (DEVICE-LOG [MAC] 22:55, 23:45).

## PC

**00:20 (owner: "to zajmijmy sie teraz podpieciem livekit"):** team voice, phase P0 on the VDS: run
deploy/voice/install-livekit.sh (LiveKit release + SHA-256, keys into /etc/aac/voice.env, aac-voice unit, ufw), nginx
`^~ /voice/` snippet in aac-play.conf, aac-safe-restart aac-launcher --wait, check /api/voice/token answers. Then P1 client
(livekit-client in the launcher, push-to-talk V, speaking overlay). Status: P0 + P1 live (DEVICE-LOG [PC] 00:25, 01:05); waiting for the owner's two-player test on Preview. Terms 16+ live (234b936).

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
