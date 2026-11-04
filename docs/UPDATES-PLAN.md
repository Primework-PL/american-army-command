# Launcher updates and server maintenance (4 Nov 2026)

## What the owner reported
- In a ranked 1v1 test, one player's (Vakster's) launcher closed completely.
  - Most likely cause: the silent update (0.1.5–0.1.7) found a new version, installed it and restarted the app while
    he sat in the matchmaking queue. It looked like a crash.
- An open launcher never says that a new version exists. Players do not know whether they are up to date.
- Players on servers get no warning before a restart for an update.

## How others do it
**Discord, VS Code, Slack (Electron):**
- They download in the background.
- A visible "Update ready · Restart" stays on screen until the user restarts.
- Without a click, the update installs when the app quits (Squirrel / NSIS "install on quit").

**Steam, Battle.net, Riot:**
- Updates are never applied during a game.
- A banner says that an update is waiting.
- Some updates are required: the client cannot join until it updates. These are used only for breaking changes, with a
  minimum version.

**Game servers (CS2, Valve dedicated, Battlefield, Rust):**
- The players get an in-game countdown ("server restarts in 5 minutes for an update", then 1 minute).
- The server takes no new matches meanwhile (drain).
- It restarts at 0 players or at the deadline, and is listed again right after.
- Ranked matches are never cut. The restart waits until the match ends, or the match is voided without penalty.

**Compatibility window:**
- Servers accept the current and the previous client version.
- A required update (minVersion) is only for protocol or anticheat changes, never for UI changes.

**Staged rollout:**
- First a beta channel (staff), then everyone.
- Rollback: latest.json goes back to the previous file.

## What AAO285 does now (desktop 0.1.8)
- The app checks latest.json every 10 minutes (it was every 30).
- Windows downloads the new version in the background and checks its SHA-256.
- **It never restarts by itself.**
  - The page shows a bar: "Launcher <v> is ready · Restart now / Later".
  - Restart now does not work while ArmyOps.exe runs ("leave the game first").
  - Later: the update installs quietly when AAO285 is closed, and the next start is the new version.
- The launcher's version is in the window title and under the side menu.
- The page (play.aao285.gg, deployed at once) also tells older apps (0.1.2–0.1.7) that a new version exists.
  The page compares `winVersion` in latest.json with the app's version every 10 minutes and shows the same bar.
- Never during a game; matchmaking queue / lobby: the bar only informs.

## Proposed next steps (owner decides)
1. **Maintenance announcement**, from the admin console Servers > "Announce update":
   - a message on every game server (AdminSay), at T-5 min and T-1 min: "Server restarts in N minutes for an update.
     Rejoin with the updated launcher.";
   - the same as a banner in every open launcher and in the lobby chat;
   - matchmaking takes no new matches from the announcement on;
   - running ranked matches are never restarted: their server waits for the match end;
   - at T-0: aac-safe-restart of the public servers, which come back in about 30 s.
2. **Required update only for breaking changes:**
   - a per-platform `winMinVersion` (old apps read `minVersion`, which would also stop macOS / Linux);
   - an app below it can still open the launcher, but Join and Find match say "Update required" with an Update button.
3. **Server-side version check:**
   - the app sends its version (header `X-AAO285-Client: desktop-win32/0.1.8`), so staff see who runs what;
   - a required version is enforced at matchmaking (no queue for too old a client) instead of a kick in the middle of
     a game.
4. **Beta channel:**
   - `latest-beta.json` for staff accounts;
   - a release goes to beta first, then to everyone after a test (e.g. one ranked 1v1).
5. **Release rule (until 1–4 exist):** publish a desktop version when no ranked match is running. Admin console >
   Matchmaking shows the live matches.
