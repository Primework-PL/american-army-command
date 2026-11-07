# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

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
