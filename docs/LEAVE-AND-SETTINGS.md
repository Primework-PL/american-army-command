# Leaving the game and settings over the game (browser launcher)

Owner request 2026-11-03 (Disconnect changed 2026-11-05: back to the game's own main menu, as in the original; only
Exit Game / Quit leave the game): in multiplayer, the game's own Exit Game and Quit must take the player out
exactly like the red Exit in the launcher's game bar (leave the server, back to the launcher, no hang). Settings in the
in-game menu opens the launcher's settings panel, where mouse sensitivity and the rest really change. Nothing may hang;
every button does a concrete thing. The downloadable desktop launcher may later use the original AA settings pages.

## What was wrong

- In-game DISCONNECT worked inside the engine (`Browse: Entry.aao?disconnect`, the server logged "X left the game" at
  once), but the launcher then drove the AA2 menu (`toOriginalMenu`: Esc, LAN PLAY). On the AA2 main menu that Esc
  opened "Are you sure you wish to exit? / Or do you want to Log In?".
- EXIT (that dialog, the in-game EXIT GAME button, console `exit`/`quit`) runs the original shutdown:
  `Trying to call ApplicationShutdown event` -> `appRequestExit(0)` -> `USER32!PostQuitMessage`. That import was not
  emulated, the worker stopped with `UNIMPLEMENTED_IMPORT: USER32.dll!PostQuitMessage` and the canvas stayed frozen on
  the last frame with only a red line in the game bar.

## What happens now

| Action | Engine | Launcher |
|---|---|---|
| Esc -> DISCONNECT (on a server) | sends the goodbye, travels to Entry, shows its own main menu | owner 5 Nov ("as in the original"): the game stays on the AA main menu (`offServer`; no launcher menu steps, no settings panel); desktop app: the original game keeps running (state `menu`) |
| Esc -> EXIT GAME, console `exit` / `quit` | `appRequestExit`; `PostQuitMessage` is now kept as a request (window-session.mjs) | worker reports `{status:'LEAVE'}` (test-core `exitRequested()`), launcher sends DISCONNECT like the red Exit, reloads |
| Red Exit | - | same function (`leaveGame('exit')`) |
| Server gone / kicked / timed out (`?failed`, `?closed`) | travels to Entry | back to the start page with "The connection to the server was lost." |
| Engine stops (LIVE_STOPPED) while playing | - | panel over the game: "Back to the launcher" / "Report a bug" |
| No frame report for 25 s while playing | - | panel "The game is not responding": "Back to the launcher" / "Wait" (goes away when frames return) |
| Leave requested but the engine does not answer within 2.5 s | stuck | watchdog: worker terminated, reload, message "The game stopped responding, so the launcher closed it." |

Training (no server address) keeps the owner's earlier decision: Leave Mission returns to the original AA2 menu.
Exit there also goes back to the launcher.

In-game EXIT GAME first shows the game's own "Are you sure you wish to exit?" (EXIT / CANCEL); EXIT leaves.

## Settings over the game

- The in-game menu's SETTINGS pushes the game's main menu page (`AAMainMenu`, Settings tab) over the in-game menu
  (`AAGameMenu`). The worker reads `AAGUIController.ActivePage` a few times a second; on that change it sends
  `{status:'GAME_SETTINGS'}` and the launcher opens its own Settings panel (Controls tab) over the game.
- The game bar has a Settings button too (same panel, any time in the game).
- Saved while playing, these apply to the running game at once:
  mouse sensitivity (`p:SetSensitivity x`), invert Y (`p:InvertMouse True|False`), volumes
  (`set ini:Engine.Engine.AudioDevice SoundVolume|MusicVolume x` and the WebAudio gain), brightness/contrast/gamma
  (CSS filter on the canvas), frame limit (worker `{kind:'fpsLimit'}`). Graphics engine, resolution, textures, sound
  card, sample rate, speaker layout, network speed and ini edits apply at the next join (a message says so).
- Closing the panel (Save, Cancel, Esc) closes the original page with one Esc to the game (its own close), so the
  player is back in the in-game menu. The original page writes its own control values (sensitivity 3 ...) when it
  closes, so the launcher's values are sent 1 s later. "Game's own settings (key bindings)" leaves the original page
  open instead (closing it later keeps whatever that page shows).
  (Calling `GUIController.CloseMenu` through ProcessEvent did not close the page and broke later console commands.)
- In fullscreen the panel is moved into the fullscreen game element while open.

## Code

- `work/input-probe/window-session.mjs`: `PostQuitMessage` -> `quitRequested`.
- `work/input-probe/test-core.mjs`: live session `exitRequested()` (WM_QUIT or `GIsRequestingExit`), `objectClass()`.
- `work/input-probe/gpu-init-worker.mjs`: `watchSession` (LEAVE, GAME_SETTINGS), `sessionControl`
  (`fpsLimit`, `closeGameSettings`).
- `work/input-probe/launcher/launcher.js`: `leaveGame`, `gameSessionMessage`, `showGamePanel`, `openGameSettings`,
  `closeGameSettings`, `applyGameSettings`; `toOriginalMenu` does nothing on a server.
- Test: `~/Documents/AAC-dev-scratch/leave-test.mjs` (scenarios disconnect, exitgame, quit, exitbtn, settings)
  against a local launcher server (`AAC_GAME_ROOT=... AAC_DATA_DIR=<throwaway> python3 serve-isolated.py --port 8871
  --udp-host 127.0.0.1 --udp-offset 900`), `node aa-server.mjs --relay ws://127.0.0.1:8871/net` and headless Chrome
  with `--remote-debugging-port=9671`.

## Resolution, fullscreen and the renderer (owner report 4 Nov 2026)

Owner (Mac): in the game, changed the resolution settings and switched to full screen, "something froze"; the next
start stopped with `Engine init boundary: Module not loaded: C:\AA285\System\D3DDrv` (production report
browser-init-12453322, 12:09).

What was wrong:

- The owner's account had a saved ArmyOps.ini with `[Engine.Engine] RenderDevice=D3DDrv.D3DRenderDevice` (Direct3D 8).
  Saved ini files reach the account from the original game (desktop app: `saveNativeIni` after ArmyOps.exe closes,
  Windows or the Mac runtime); the game's own Display tab writes RenderDevice from its "Render Device" combo
  ("Direct 3D" = D3DDrv). The browser engine has only D3D9Drv translated, so every later browser start failed at init.
  Production: accounts `zibi` (owner) and `vakster`'s Editor section; only zibi's [Engine.Engine] was wrong.
- Unchecking Full Screen on the game's own Display page (Esc > Settings > Game's own settings > Video) stopped the
  engine with `Guest allocation size out of bounds: 85830256`. UWindowsViewport::Exec SETRES -> D3D9Drv SetRes
  (0x100122d0) enumerates the display modes on the IDirect3D9 after its last Release; our released object answered
  every call with E_POINTER, GetAdapterModeCount's 0x80004003 was taken as a count and the mode list grew until the
  guest heap refused it. (Making the device's GetDirect3D add a reference, or keeping the object alive, changed the
  start path: a hang or `UNIMPLEMENTED_IMPORT: GDI32.dll!CreateFontIndirectA`; so the released object stays, only its
  two count methods answer 0.)
- The virtual display was fixed at 1920x1080, so resolutions above it ("Your screen" 3024x1964 on a Retina Mac,
  2560x1600, 4K) were not offered as display modes: the engine's fullscreen CreateDevice failed.
- `applyGameSettings` contained a line from `gameSessionMessage` (`data.status==='GUI_PAGE'`): a ReferenceError on every
  Save in the in-game Settings panel, so the "applies at the next join" message never came and, from the game bar's
  Settings button, the canvas did not get the keyboard back (looked frozen until clicked).

What happens now:

| Path | Result |
|---|---|
| Saved ini with another renderer / viewport manager / broken viewport sizes | fixed silently: `settings_policy.compat_files` when an account saves ini files and for every stored account when the server starts (accounts.py); `game-ini.mjs compatIni` on the ini the engine starts with (test-core.mjs), logged as `[launcher] ArmyOps.ini [Engine.Engine] RenderDevice=... -> D3D9Drv.D3D9RenderDevice` |
| Launcher Settings over the game: Window / Fullscreen | applies at once with the browser Fullscreen API (inside the Save click); the engine keeps its own fullscreen mode on the virtual display |
| Launcher Settings over the game: Resolution | since 7 Nov 2026: applied at once (`p:setres WxHx32` through the viewport's own Exec, D3D9 Reset rebuilds the back buffer), toast "Resolution W × H"; sizes above the virtual display are clamped by the engine; "From ArmyOps.ini" waits for the next join |
| Resolution above 1920x1080 at the next start | the virtual display grows to the ini's FullscreenViewportX/Y, the mode is offered, the game starts at that size |
| Game's own Display page: Full Screen unchecked | SetRes runs fullscreen (the browser engine has no window mode, logged `[launcher] SetRes ... windowed -> fullscreen`); the game shows "Accept these settings?" and restores |
| Game's own Display page: another resolution | since 7 Nov 2026 (OWNER-TASKS 34): the released adapter still answers the mode queries, SetRes runs the device Reset, the engine really switches (SIZE message, canvas aspect follows); the game's "Accept these settings?" (Keep / Restore, 10 s) works; a size the game keeps is saved into the launcher's Resolution setting 12 s later (toast "saved for the next join as well") |
| Console `p:setres WxHx32[f|w]` | switches at once (7 Nov 2026; the engine-level `setres` without `p:` is not a UGameEngine command and does nothing). `fullscreen` / `set ini:...RenderDevice D3DDrv` still no effect, no stop; a saved RenderDevice is fixed at the next start |
| Console `relaunch` | `ShellExecuteW` is not emulated: the console command fails, the game keeps running |
| Fullscreen button / F11 while playing | browser fullscreen only; the canvas scales, the engine is not touched |
| Engine silent for 90 s while starting | loading card: "The game is not responding" + Cancel (production had many reports stuck at RUNNING) |
| Engine silent for 25 s while playing | panel "The game is not responding" (unchanged) |

Compatibility fixes are not banned settings: no Anticheat report, no toast. D3D9Drv is the 2.8.5 default and what the
Mac runtime (DXVK d3d9) needs, so the fix is right for the original game as well.

Code: `work/input-probe/game-ini.mjs` (+ test-game-ini.mjs), `settings_policy.py compat_files` (+ test-settings-policy.py),
`accounts.py`, `direct3d9.mjs` (released adapter counts 0), `test-core.mjs` (ini overlay, virtual display, SetRes
fullscreen, `[alloc]` trace for impossible allocations), `launcher/launcher.js` (`gameDisplayChange`, start watchdog).
Test: scratchpad `res-agent/rt.mjs` + `scen.mjs` (scenarios probe, console2, relaunch, ownerini, ownerfixed, overlay,
fsbutton, ownpage, windowedini, phone; copied to ~/Documents/AAC-dev-scratch/res-test) against a local launcher (port 8955) and a local dedicated server.
