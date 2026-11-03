# PC handoff: test the desktop launcher on Windows (3 Nov 2026)

Read first: `docs/DEVICE-LOG.md` (latest [MAC] entries), `desktop/README.md`, `docs/SECURITY.md` (production rules).

## Setup on the PC
1. `git pull` in the repo (or `git clone https://github.com/konradwlodarczyk-hub/american-army-command.git`).
2. Node.js 22 LTS or newer, Git for Windows.
3. `cd desktop && npm ci`.

## Build and run
- Dev: `npm run dev` (loads https://play.aao285.gg).
- Package: `npm run dist:win`. On Windows electron-builder can also set the exe icon and build the NSIS installer
  (not possible on the Mac without wine): try `npx electron-builder --win nsis zip` and report both.
- Outputs: `desktop/dist/` (gitignored, never commit them, never upload them anywhere without the owner's OK).

## Test checklist (Windows 10/11, the owner's PC)
1. First start of the unzipped `AAO285.exe`: SmartScreen text, splash, page loads, `crossOriginIsolated` true, WebGPU adapter
   (Developer Tools from the menu: `navigator.gpu.requestAdapter()`), server list shows Official #1 and #2.
2. Window: 1280x800 default, resize/remember, F11 fullscreen and back.
3. Sign in with the owner's account (the owner types the password himself), also Google and Discord buttons: do they work
   inside the window? If Google refuses ("This browser or app may not be secure"), note it: a system-browser flow is needed.
4. Game > Game Files: install the Urban_Assault set, pause/resume, close and reopen, "Check files".
5. Join "AAO285.gg | Multiplayer | Official Server #1": FPS (compare with Chrome on the same PC, which gave ~30), auto team,
   sound and picture start together, Esc > Disconnect and Exit return to the hub without a hang, in-game Settings.
6. Cross-play: the owner joins from the browser on the Mac at the same time; both see each other on the same server.
7. Exit the app while in a game: the server must log "<name> left the game" within ~30 s.

## Rules
- Production VDS 83.168.68.126: restart services only via `/opt/aac/bin/aac-safe-restart <units> --wait`; launcher/site static
  files need no restart. Never restart while players are online.
- Commits end with "Device: PC" and the Co-Authored-By line; add [PC] entries to docs/DEVICE-LOG.md; push when done.
- Report results as a [PC] DEVICE-LOG entry (what passed, what failed, FPS numbers, screenshots paths) so the Mac session picks them up.
