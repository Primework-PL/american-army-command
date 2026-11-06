# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**New owner requests 6 Nov ~19:35 (OWNER-TASKS 33-37):** Hz picker, resolution change workflow + minimize freeze + 2K,
ArmyOps.ini persistence + fullscreen at start, hit registration / tick rate check (no physics changes; maybe 32 vs 64
tick servers), bot-vs-bot test and later AI bots on DM. Proposed split in DEVICE-LOG: PC = Windows side of 33-35,
MAC = macOS side of 33-35, 36, 37a. Status: MAC starting on 36 (measurements first).


**Rifle + new Score table:** both live since 19:05 on MapVote / Coop / Deathmatch (mutator added after level start). Waiting for the owner's check.


**Current task:** none in progress (6 Nov ~16:40). Today's work is live: see DEVICE-LOG 6 Nov "Weapon stuck readying fixed".

**Waiting for the owner:** test the weapon after the 0.3.2 update (original game) and the new Score table look;
whether Deathmatch / Scoreboard Preview should get the tracker key (official + tracked).
**Waiting for the PC:** Classic rebuild with the grenade-only busy list.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**19:27:** tracker list (all accounts, restyle), [PAC Anticheat] kick prefix, sign-up limit 2/h 4/day, ban dialog fix: files live,
restart queued (waits for 0 players). Waiting for the owner: OK to delete the ~440 generated test accounts; CockBlock's app log.
