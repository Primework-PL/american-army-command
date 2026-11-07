# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**02:10 (7 Nov):** stopped for the night. IMPORTANT correction: the bot weapon probe (playtest.cjs "WaitingForReplication")
is NOT a reliable package verdict - under identical conditions on Preview it says W for 40 s with the production v3
package too (DEVICE-LOG [MAC] 02:10). So "AAOGame breaks weapons" is NOT established; the only solid facts: (1) the
game-class route gets AAO285UI loaded on native clients (lsof); (2) real players have rifles on v3 (owner, 6 Nov).
Live: v3 everywhere, 4 servers on it, Preview stock class, no cwd copies. New harness: scratch pt2/playtest.cjs serves
any package to the bots (PT_PACKAGE=<file>) + Preview cwd copy -> package variants testable on Preview only, shared
files untouched. Next: make the probe trustworthy (what does the bot see when a real player has a rifle? compare with
a second bot on the other team, or wait for round start), then redo AAOGame vs no-AAOGame; or the owner joins Preview
with the real game while Preview runs --game AAO285UI.AAOGame and the test build (cwd copy + manual client file).

## PC

**00:20 (owner: "to zajmijmy sie teraz podpieciem livekit"):** team voice, phase P0 on the VDS: run
deploy/voice/install-livekit.sh (LiveKit release + SHA-256, keys into /etc/aac/voice.env, aac-voice unit, ufw), nginx
`^~ /voice/` snippet in aac-play.conf, aac-safe-restart aac-launcher --wait, check /api/voice/token answers. Then P1 client
(livekit-client in the launcher, push-to-talk V, speaking overlay). Status: P0 + P1 live (DEVICE-LOG [PC] 00:25, 01:05); waiting for the owner's two-player test on Preview. Terms 16+ live (234b936).

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
