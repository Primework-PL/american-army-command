# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Current task (owner 6 Nov ~12:50, playing on MapVote with the ORIGINAL game, native client 10.88.200.1):**
1. URGENT: weapon broken on MapVote and Deathmatch: spawn with the weapon, stuck in reload, weapon looks holstered, can't
   do anything. Worked on DM this morning (09:42 report was only about the radar). Main suspect: the 11:07 Score table
   rollout on every server (ServerPackages=AAO285UI, ?Mutator=AAO285UI.AAOBootstrap, replicated AAOGameState with
   Players[64]/Events[8]). Native helper 0.3.1 radar edits run only with --ffa (Deathmatch), so not MapVote.
   Proposed A/B: AAC_GAME_UI=0 on pl1 (restart kicks the owner ~1 min), owner re-tests. Waiting for his OK.
2. Esc > Score shows the OLD Astra table (TOTAL, team summary): Astra's ~70 later commits (5 Nov 21:24 - 6 Nov 03:05)
   were only on the local branch feat/player-card (worktree ~/Documents/AAC-dev-scratch/ingame-ui-redesign), never
   pushed or merged; main got only feat/ingame-ui up to 334fc5a. Branch now pushed to GitHub. Trial merge into main:
   conflicts in package.json, DEVICE-LOG, game-ui-state.mjs (freeForAll + countries: keep both), launcher.js (keep
   HEAD polling + branch favorites / pointer release), AAOScore.uc (7 hunks: keep FFA list + branch layout/colours).
   Merge aborted for now. Also: menu background too dark, the owner wants the game fully visible, table lightly
   transparent (Astra's 0877b6f "explicit alpha material for scene dimming" is on the branch).
3. Jacket deploy (101cb78) still waiting for the owner's explicit "wgraj".

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Current task:** (PC session: write here when you start one)
