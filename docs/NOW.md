# NOW — what each machine is doing right now

Read automatically at every session start (`.claude/session-brief.mjs`). Keep it SHORT and CURRENT:
- When the owner gives a new task: write it here first (his words, short), with the plan, then commit + push at once
  (`git commit -m "NOW: ..." docs/NOW.md`), before starting the work.
- After each finished step or when something waits for the owner: update the status lines, commit + push.
- When the task is done: move the result to `docs/DEVICE-LOG.md`, clear the task here.
History belongs in DEVICE-LOG; this file is only "where are we right now" so a closed VS Code / Cursor loses nothing.

## MAC

**Now (22:1x, owner restarting VS Code):** macOS 0.3.4 test in progress. State on the MAC:
- ~/AAO285-test/"AAO285 game files": test install (APFS clone of ingame-ui-runtime/raw-files + aao285-install.json for
  848 files; 19 extra maps missing -> app downloads them). settings.json installDir points there (set 22:04; put it
  back to the default game-files dir when done).
- ~/AAO285-test/app034/AAO285.app = 0.3.4 unpacked from the VDS zip (sha256 OK = real download path works).
- 0.3.1 from ~/Downloads started but this session cannot see ~/Downloads (sandbox) nor click dialogs (no Accessibility /
  Screen Recording for the terminal) -> plan: run desktop/dist AAO285-0.3.3-mac-arm64.zip unpacked in ~/AAO285-test/app033
  with --remote-debugging-port=9229, read main.log for "0.3.4 required"; then run app034 with the same port, drive the
  page over CDP (sign in with a test account, Play on a server), edit test System/ArmyOps.ini StartupFullscreen=True +
  account displayMode window -> ArmyOps.log must say "Fullscreen 1".
- Then: native Score table test (ServerPackages after stock lines, passworded test server, native join).
Windows "Couldn't bring window to foreground" = PC's helper work, MAC does not touch it.

## PC

**22:50:** 0.3.4 live; full screen from the ini OK with a real click. Task 34 (in-game resolution change -> D3DERR_INVALIDCALL):
cause pinned to the D3D9 exclusive-device recreate; automation cannot enter exclusive full screen (no foreground right), so the
variant tests (VSync / triple buffering / refresh / windowed path) need a hand on the PC - tomorrow with the owner. Workarounds
live: resolution in the launcher, or Borderless mode.
