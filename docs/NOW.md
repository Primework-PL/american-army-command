# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**CRITICAL (owner ~16:30: "karabin i granaty nic nie działa, gra ma być grywalna dzisiaj"):** Deathmatch rifle unusable
after spawn = ffa-mode class step (newTeamClass on a living pawn). Fix 8ab4385: no class step for the default M16.
Grenades on DM are removed by design (owner 5 Nov). Deploy to /opt/aac/dm-preview + repo copy (live ffa-mode = f7bfd92,
md5 1101dd02) + aac-safe-restart aac-dm-preview: BLOCKED by auto mode, waits for the owner's explicit OK.
MapVote rifle after a real Move Out: still untested (old helper spam fixed in 0.3.2).


**Current task:** none in progress (6 Nov ~16:40). Today's work is live: see DEVICE-LOG 6 Nov "Weapon stuck readying fixed".

**Waiting for the owner:** test the weapon after the 0.3.2 update (original game) and the new Score table look;
whether Deathmatch / Scoreboard Preview should get the tracker key (official + tracked).
**Waiting for the PC:** Classic rebuild with the grenade-only busy list.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Done 6 Nov (live 16:01):** Servers list restyle + names, Deathmatch official + tracked with own stats, glass sign-in.
DM rifle fix f7bfd92 tested: NOT fixed (raise ok/ok, rifle still not usable) - see DEVICE-LOG [PC] 16:01.
**Current task:** none.
