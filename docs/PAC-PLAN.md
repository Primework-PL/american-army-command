# PAC: Predator AntiCheat (plan, 4 Nov 2026)

Owner's decision (4 Nov): our own anti-cheat instead of PunkBuster (gone), named **PAC (Predator AntiCheat)**, ban list
**PACBan** (like WackBan). It runs with every game on our servers, is installed with the launcher and required to play,
detects cheaters, bans at once for certain detections, is controlled from admin.aao285.gg, and tells players
"PAC: violation detected".

## What cheats AA 2.x had (research)

| Cheat | What it did | How it got into the game | PAC layer that sees it |
|---|---|---|---|
| ShadowBot (AA 2.5-2.8.5) | aimbot, wallhack, ESP, no recoil | a file placed in the game's `Saves` folder, loaded by the game | files (Saves, extra packages), modules |
| "Simple Bot" | no recoil, ESP, wallhack | DLL injection into ArmyOps.exe | modules in the game process |
| D3D9 wallhacks | draws players through walls (render call hooks) | proxy `d3d9.dll` / `dinput8.dll` next to the exe, or an injected hook | extra files in System, modules |
| Texture/package edits | transparent walls, bright skins | modified `.utx`/`.u`/`.usx` files | file hashes |
| ini "cvars" | ambient sound off, FOV, turn speed, no grass/fog | User.ini / ArmyOps.ini (PunkBuster `pb_sv_cvar`) | settings policy (live) |
| Macros, rapid fire, memory edits | fire rate, recoil | external tools (Cheat Engine, injectors) | process list (names only), server statistics |

Sources: shadow-aa2.blogspot.com (seller page, 2010), oldschoolhack.me (AA series downloads), AAO25 forum and wiki
(25Assist's anti-cheat: PunkBuster log streaming + admins, account/IP/hardware bans), StrategyWiki (PunkBuster in AA),
OldUnreal forum (UT: blocked translucent-texture wallhacks, package and hook checks), forrestthewoods.com (D3D hooks).

Lesson from 25Assist: a version that searched players' disks for cheats caused a privacy scandal and was pulled. PAC
only looks at the game folder, the game process and the names of running programs, and says so in the terms.

## Layers

1. **Settings** (live, PAC step 1): `work/input-probe/settings_policy.py`, `/api/settings/check`. Banned ini values are set
   back before ArmyOps.exe starts and after it closes; staff get a report.
2. **Game files**: the server publishes `pac-manifest.json` (SHA-256 of every file in files.json). Before every start
   the launcher hashes the executables, DLLs and packages it is about to run and lists files that are not in the
   manifest in System/, Saves/, Textures/, Maps/ (proxy DLLs, extra packages). Modified or extra code files: no start
   on official servers + report; known cheat hashes (signatures): automatic PACBan.
3. **Game process** (aao285-run.exe grows into the PAC client): while the game runs, every 10 s it lists the modules
   loaded into ArmyOps.exe (path, size, SHA-256 of new ones) and the window titles / process names of known cheat
   tools. A module from outside the game and Windows folders, or a known tool, is a detection.
4. **Heartbeat**: the PAC client signs a heartbeat every 15 s with a per-session ticket from the launcher
   (/api/game-ticket exists). Official servers drop native players without a fresh heartbeat (relay knows the
   player's address and account). Browser players run inside the page and get a heartbeat from the launcher page.
5. **Screenshots** (PBSS): an admin asks for a screenshot of a player in game; the PAC client grabs the game window
   and uploads it; the admin console shows it next to the player.
6. **Server statistics**: accuracy, headshot rate and turn speed per round from the game server (the engine already
   reports stats every 15 s); unusual values open a review case, never an automatic ban.

## Enforcement and admin panel

- PACBan: account id + hardware id (hash of machine GUID + disk serial, never shown) + IP; temporary or permanent;
  checked at sign-in, at Play and by the game servers. Automatic only for exact signatures; everything else goes to a
  review queue for staff.
- admin.aao285.gg "PAC" section: detections (player, layer, details, evidence), screenshots, bans (add, lift, history),
  rules (settings policy), signatures (hashes, module names, tool names), per-player PAC history.
- Player side: "PAC: violation detected (code)" in the launcher and in game, with a link to the rules and an appeal.

## Order of work

1. Settings policy (done, live).
2. pac-manifest.json + pre-start file scan in the desktop app; `/api/pac/report` (one endpoint for every layer) and the
   PAC store (detections, bans) in the backend; PAC section in the admin console (list + ban/lift).
3. Module and process scan in the PAC client while the game runs; signatures from the server.
4. Heartbeat and enforcement on official servers (relay), PACBan checks at sign-in and Play.
5. Screenshots on request.
6. Server statistics (with the MAC: engine side).

Limits, said plainly: a user-mode anti-cheat raises the bar a lot for the known AA2 cheats (file drops, proxy DLLs,
injected DLLs), but a determined cheater can hide from it; a kernel driver needs an EV code-signing certificate and
Microsoft signing and is not planned now. The macOS app and the browser run the built-in engine, where the classic
Windows cheats do not apply; server statistics cover them.
