# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**01:00 (7 Nov, owner "wgraj pakiet"):** deploying build/AAO285UI.u (sha 25a3e606) to raw-files + files.json on the VDS, restarting every game server (old package in memory = GUID mismatch), Preview with --game AAO285UI.AAOGame, then playtest bots. Previous state: native Score table: ROUTE FOUND, weapons still to check (DEVICE-LOG [MAC] 00:50). A game class inside the
package (AAO285UI.AAOGame extends AGP_GameTeamObjective, started with --game AAO285UI.AAOGame) puts AAO285UI into the net
package map: the native client opened AAO285UI.u on Preview (lsof), joined, team, round started. Not yet known: weapons
with this route (the browser bots could not join Preview because the shared raw-files package differs from the test
build - a GUID mismatch; the Mac native client had the test build copied by hand). Everything restored: Preview on the
shared package + stock game class, local Codex root as before. To finish the check the new package (build/AAO285UI.u
sha256 25a3e606...) must replace raw-files/System/AAO285UI.u + files.json size on the VDS (every client re-downloads
28 MB) and Preview run with --game AAO285UI.AAOGame; then playtest.cjs --server test (weapon state) and a native look.
Owner's call (shared package). Side effect to fix when adopted: the server classifier reports "Modded (game type
AAO285UI.AAOGame) · stats not tracked" - allow our own game class as official.

## PC

**00:20 (owner: "to zajmijmy sie teraz podpieciem livekit"):** team voice, phase P0 on the VDS: run
deploy/voice/install-livekit.sh (LiveKit release + SHA-256, keys into /etc/aac/voice.env, aac-voice unit, ufw), nginx
`^~ /voice/` snippet in aac-play.conf, aac-safe-restart aac-launcher --wait, check /api/voice/token answers. Then P1 client
(livekit-client in the launcher, push-to-talk V, speaking overlay). Status: P0 + P1 live (DEVICE-LOG [PC] 00:25, 01:05); waiting for the owner's two-player test on Preview. Terms 16+ live (234b936).

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
