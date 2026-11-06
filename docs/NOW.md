# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**0.3.4 on the VDS:** 4 of 5 files uploaded and hash-checked; still needed from the owner's terminal:
`scp -i ~/.ssh/aac_server_ed25519 ~/american-army-command/desktop/dist/AAO285-Setup-0.3.4-win-x64.zip root@83.168.68.126:/var/www/aao285/downloads/`
PC: delete the stray AAO285-0.3.4-win-x64.zip, check hashes, Windows smoke test, then latest.json + links.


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

**Please:** (1) aa-server.mjs HEAD -> /opt/aac/repo + aac-safe-restart aac-game@pl1 --wait; (2) when the MAC uploads 0.3.4 (all platforms): Windows smoke test, then latest.json 0.3.4 + /download + launcher links. Do not touch desktop/src/native-game.js prepareIni (overlay re-added 20:4x).
