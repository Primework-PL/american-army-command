# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**0.3.4 on the VDS:** all 5 files uploaded by the owner, sha256 checked by the MAC (21:2x). PC: delete the stray AAO285-0.3.4-win-x64.zip, Windows smoke test from Setup-0.3.4.exe, then latest.json 0.3.4 (all platforms, required) + /download + launcher links.


**MAC now (owner away ~20:00-21:00, blanket OK):** 35 + 33 done in code (launcher.js nativeSettings/settings, desktop
native-game.js, preload-app.js, main.js, accounts.py SETTING_CHOICES, i18n) - launcher files deployed, launcher restart
queued (--wait); desktop 0.3.3 building; 36: slow-frame log deployed to pl1 (waits for the same restart). PC: please do
not edit launcher.js nativeSettings / native-game.js prepareIni meanwhile.


**Rifle + new Score table:** both live since 19:05 on MapVote / Coop / Deathmatch (mutator added after level start). Waiting for the owner's check.


**Current task:** none in progress (6 Nov ~16:40). Today's work is live: see DEVICE-LOG 6 Nov "Weapon stuck readying fixed".

**Waiting for the owner:** test the weapon after the 0.3.2 update (original game) and the new Score table look;
whether Deathmatch / Scoreboard Preview should get the tracker key (official + tracked).
**Waiting for the PC:** Classic rebuild with the grenade-only busy list.

**Next (owner's priority list):** docs/OWNER-TASKS.md.

## PC

**21:12:** (1) aa-server.mjs live + pl1 restarted; (2) 0.3.4 hashes OK, installed, but the game starts windowed: engine
"Couldn't bring window to foreground" (Windows foreground rule, not the ini) - see DEVICE-LOG; (3) latest.json NOT switched,
waiting for the owner's word ("switch") or his own 0.3.4 fullscreen check.
