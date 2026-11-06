# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Rifle + new Score table:** both live since 19:05 on MapVote / Coop / Deathmatch (mutator added after level start). Waiting for the owner's check.


**Current task:** none in progress (6 Nov ~16:40). Today's work is live: see DEVICE-LOG 6 Nov "Weapon stuck readying fixed".

**Waiting for the owner:** test the weapon after the 0.3.2 update (original game) and the new Score table look;
whether Deathmatch / Scoreboard Preview should get the tracker key (official + tracked).
**Waiting for the PC:** Classic rebuild with the grenade-only busy list.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Done 6 Nov 19:13:** Tracker counts kills / deaths / score again (kill feed + round Score_*), jacket round 3, logos.
Classic 0.2.0 released earlier today. **Current task:** none; owner decisions pending (2FA, admin IP, reboot hour, backups off-site).
