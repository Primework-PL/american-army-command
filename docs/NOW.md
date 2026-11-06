# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**23:45:** macOS 0.3.4 test DONE and native Score table test DONE (DEVICE-LOG [MAC] 22:55 + 23:45). Result of the table test:
ServerPackages=AAO285UI AFTER the stock lines changes nothing - the native client never opens AAO285UI.u (lsof on the
Wine process: every stock .u open, AAO285UI not), while the server's live array (local console `GET Engine.GameEngine
ServerPackages`) DOES contain AAO285UI. So the ini is parsed; the engine simply does not put ServerPackages into the
net package map at Listen in our dedicated start. Next idea (PC or next MAC session): get the package referenced by
something that IS in the map at Listen (a ServerActors entry that spawns, or a map/gametype reference), or send the
package map ourselves. Test state cleaned: installDir back to default, account displayMode "fullscreen", engine
"original", test app quit. Scoreboard Preview runs HEAD code without the URL mutator + the "after" line (backup
/opt/aac/backup-score-preview-202611062333 incl. preview.conf) - restore the --options mutator if you need the old
rifle-broken debugging setup.

## PC

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
