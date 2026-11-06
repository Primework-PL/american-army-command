# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**CRITICAL rifle: ROOT CAUSE = Game UI (AAC_GAME_UI=1), proven by local A/B.** Fix = AAC_GAME_UI=0 on pl1/pl2/DM + restart; waiting for the owner's OK. Then find the exact part of AAO285UI.


**Current task:** none in progress (6 Nov ~16:40). Today's work is live: see DEVICE-LOG 6 Nov "Weapon stuck readying fixed".

**Waiting for the owner:** test the weapon after the 0.3.2 update (original game) and the new Score table look;
whether Deathmatch / Scoreboard Preview should get the tracker key (official + tracked).
**Waiting for the PC:** Classic rebuild with the grenade-only busy list.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Current task (owner, 6 Nov ~17:00):** automatic playability test: headless browser bots join MapVote / Coop / DM /
Preview and read the game state from the engine (team, class, weapon in hands, ammo, fire, reload, respawn) -> pass/fail
list. Meant to help the MAC find where the rifle goes missing. Status: in progress.
