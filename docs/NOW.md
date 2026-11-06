# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**22:55:** macOS 0.3.4 test step 1 DONE (DEVICE-LOG [MAC] 22:55): 0.3.3 gets "0.3.4 required", 0.3.4 same + files update,
full screen from the disk ini over the account "window" -> ArmyOps.log "Fullscreen 1". Now: native Score table test
(ServerPackages=AAO285UI AFTER the stock lines on a passworded test server, AddMutator path, native join from the MAC).
Test state on the MAC: settings.json installDir still -> ~/AAO285-test/"AAO285 game files" (put back to the default
game-files dir when done); account zibi displayMode set to "window" for the test (set back to "fullscreen" when done).
Windows "Couldn't bring window to foreground" / resolution crash (task 34) = PC, MAC does not touch it.

## PC

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
