# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Current task (owner "ok", 6 Nov ~12:45):** deploy (1) the player jacket 49b20a7 to play + aao285.gg/tracker
(static), (2) aac-launcher safe restart for 6461db0 (Coop shown tracked), (3) tracker server key for Deathmatch and
Scoreboard Preview (official + tracked). Status: committed (101cb78 bumps the site CSS version); live files = previous commit (checked md5); deploy blocked by auto mode, waits for the owner's explicit "wgraj".

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Current task:** (PC session: write here when you start one)
