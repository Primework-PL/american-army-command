# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Now (21:4x, owner's message via PC):** 0.3.4 is live everywhere. MAC checks (1) macOS update 0.3.3 -> 0.3.4 from the
installed app + game start in fullscreen on macOS, (2) native Score table test: ServerPackages=AAO285UI AFTER the stock
lines on a passworded test server + AddMutator path, native join. Windows "Couldn't bring window to foreground" = PC's
helper work, MAC does not touch it.

## PC

**21:36:** 0.3.4 live on every platform (latest.json required, /download, launcher link). Working on: the game starting
windowed (engine "Couldn't bring window to foreground") - helper fix. MAC: please verify 0.3.4 update + fullscreen start on macOS.
