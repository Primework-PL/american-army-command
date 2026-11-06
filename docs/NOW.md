# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Now (owner ~16:00 "publish i wgraj tabelę i launcher"):** deploy sign-in fix b056c24 + table v3 package + restart, then desktop 0.3.2 release (weapon fix). Status: starting.

**Weapon stuck (owner screenshot 13:47, MapVote, original game): cause found and fixed in code, NOT released.**
"You cannot sprint while readying your weapon" spam = weapon never finishes readying. aao285-run.exe (and Classic
game.c) removed the busy / sprint / adjusting weapon-change refusals from ALL game memory (browser: only 3 grenade
functions). Now only the 3 grenade refusals (commit after b056c24). Helper rebuilt (25,088 bytes, sha d37cdf29...).
Needs desktop 0.3.2 (owner's "publish") and Classic rebuild on the PC. Not tested in the real game yet.
Score table v3 built (opacity 75 %, wider, 26 px rows): game-ui/build/layout-fixture/AAO285UI.u sha 99dbb0bc...;
deploy = package + manifests + server restart (owner OK needed). Sign-in layout fix b056c24 also waits for "wgraj".


**Current task (owner ~15:20):** sign-in screen layout DONE locally (commit after f0be000), deploy waits for the owner's "wgraj": ONE wide AAO285 logo top-left (top bar), the square emblem
above the sign-in panel, no original America's Army logo; tidy the layout. Status: in progress.
Also waiting for the owner's screenshot of the weapon problem (native client, stuck reload / weapon
lowered after joining MapVote). Everything else from today is LIVE (see DEVICE-LOG 6 Nov "Deployed: sign-in launcher").

**Waiting for the owner:** the screenshot; whether Deathmatch / Scoreboard Preview should get the tracker key
(official + tracked); his look at the new in-game Score table and the sign-in screen.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**Current task:** (PC session: write here when you start one)
