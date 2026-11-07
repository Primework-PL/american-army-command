# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**01:25 (7 Nov, owner "testuj build bez aaogame"):** deploying the no-AAOGame build (sha 0e50806d) to the shared raw-files, restart when empty, bots on Preview; back to v3 if broken. Before that: package deploy DONE and REVERTED (DEVICE-LOG [MAC] 01:15). The fresh build (sha 25a3e606, sources = HEAD
= b1d65fc + AAOGame.uc) breaks weapons for browser bots on Preview even with the STOCK game class (WaitingForReplication),
while the live v3 package 99dbb0bc gives Idle on the same server/tool. With --game AAO285UI.AAOGame the native client
loads the package (lsof) but weapons were Waiting too (bots). Live now: v3 package everywhere, all 4 servers restarted
on it, Preview stock class, no mutator; backups /opt/aac/backup-aaogame-pkg-0711 (v3 + files.json), test build at
/tmp/AAO285UI-aaogame.u on the VDS and game-ui/build/AAO285UI.u on the MAC.
Next: find why a rebuild from the same sources behaves differently from v3 (texts from strings.json changed since,
toolchain?) - build WITHOUT AAOGame.uc, deploy to Preview only (cwd copy) with a matching shared package... needs the
shared package, so: owner's time slot. Then AAOGame again. The game-class route itself is proven for package loading.

## PC

**00:20 (owner: "to zajmijmy sie teraz podpieciem livekit"):** team voice, phase P0 on the VDS: run
deploy/voice/install-livekit.sh (LiveKit release + SHA-256, keys into /etc/aac/voice.env, aac-voice unit, ufw), nginx
`^~ /voice/` snippet in aac-play.conf, aac-safe-restart aac-launcher --wait, check /api/voice/token answers. Then P1 client
(livekit-client in the launcher, push-to-talk V, speaking overlay). Status: P0 + P1 live (DEVICE-LOG [PC] 00:25, 01:05); waiting for the owner's two-player test on Preview. Terms 16+ live (234b936).

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
