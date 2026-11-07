# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**01:50 (7 Nov):** done for tonight (DEVICE-LOG [MAC] 01:50). Result: the build WITHOUT AAOGame.uc (same toolchain, sha
0e50806d) keeps weapons (Idle) - so a GameInfo subclass inside AAO285UI is what breaks weapon replication, even when the
server runs the stock class and nobody uses AAOGame. Live: v3 package 99dbb0bc everywhere, 4 servers restarted on it,
Preview stock class, no mutator. AAOGame.uc stays in git but must NOT be in a shipped package until this is understood.
Next idea: the game-class route loads the package on native clients (proven) - find a loader that is not a GameInfo
subclass and does not break replication (e.g. a class referenced from the URL ?game= option indirectly, or patch the
client-side CPS check in the helper / test-core and retest), and work out why a GameInfo subclass in the package stalls
weapon replication (package-map index of AGP_Inventory classes?).

## PC

**00:20 (owner: "to zajmijmy sie teraz podpieciem livekit"):** team voice, phase P0 on the VDS: run
deploy/voice/install-livekit.sh (LiveKit release + SHA-256, keys into /etc/aac/voice.env, aac-voice unit, ufw), nginx
`^~ /voice/` snippet in aac-play.conf, aac-safe-restart aac-launcher --wait, check /api/voice/token answers. Then P1 client
(livekit-client in the launcher, push-to-talk V, speaking overlay). Status: P0 + P1 live (DEVICE-LOG [PC] 00:25, 01:05); waiting for the owner's two-player test on Preview. Terms 16+ live (234b936).

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
