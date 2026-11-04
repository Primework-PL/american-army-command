# Original AA 2.8.5 client (ArmyOps.exe) on Apple silicon through Wine: test and integration plan

Test of 2026-11-04 on the MAC: MacBook Pro, Apple M2 Pro, macOS 26.7 (25G229), Rosetta 2 present
(`arch -x86_64 /usr/bin/true` OK). Everything ran from a scratch folder, nothing was installed, no sudo, no system
setting changed. The original game folder (~/Desktop/AA285/AA285_non_installer) was not modified (checked: no file
newer than the test start; ArmyOps.exe SHA-1 5a630c9f9e3a7cb833ec1936750fcede261697c0). The test ran on a 3.8 GB copy.

## Wine builds used

WineHQ's download page (www.winehq.org/download, macOS section) points to the Gcenx macOS_Wine_builds GitHub releases.
The page itself answers 403 to scripted requests, so the link was followed per the coordinator's note.

| Build | URL | Size | SHA-256 (published digest, checked) |
|---|---|---|---|
| wine-stable 11.0 (`wine --version` = wine-11.0) | https://github.com/Gcenx/macOS_Wine_builds/releases/download/11.0_1/wine-stable-11.0_1-osx64.tar.xz | 185,303,032 B | b50dc50ec7f41d58b115a6b685d4d1315ba3c797bd3aa0f49213f2703cb82388 |
| wine-devel 11.21 (wine-11.21) | https://github.com/Gcenx/macOS_Wine_builds/releases/download/11.21/wine-devel-11.21-osx64.tar.xz | 225,612,636 B | 9909b486657e10ab66c7279371ae1f990345b596b3b1b3a0cf21f28af24fa0ce |

Both are x86_64 apps (they run under Rosetta 2) in the new WoW64 mode: one 64-bit prefix also runs 32-bit exes
(ArmyOps.exe is PE32, not large-address-aware). Both bundle MoltenVK, wine-mono 10.4.1 (with csc.exe) and wine-gecko.
They are **self-contained and relocatable**: they ran from /private/tmp/... without /Applications, Homebrew or
XQuartz (`bin/wine` links only /usr/lib/libSystem; the other dylibs are inside the .app). Only the
`com.apple.quarantine` attribute of the extracted .app was removed.

Sizes: stable .app 692 MB unpacked (gecko 219 MB, mono 99 MB, i386-windows 150 MB, x86_64-windows 154 MB,
ICU data 31 MB); devel .app 891 MB unpacked, 254 MB as tar.xz. Fresh prefix (`wineboot -i`): 330 MB.
Without gecko (AA needs no HTML engine) the runtime is ~470 MB unpacked / ~150 MB xz; without mono too (runner ported
to C, see below) ~370 MB / ~120 MB xz.

## Results

| Item | Result |
|---|---|
| Start, menu render | Yes. D3D9Drv -> Wine d3d9/wined3d -> OpenGL (Apple GL over Metal). Game reports "NVIDIA GeForce 6800" (wined3d default card for vendor "Apple"). Screenshot (F8 `shot`) of the menu background is correct, windowed 1024x768. |
| FPS | Main menu 104-116 fps (wined3d `fps` trace, both builds). Joined server: 3-5 fps in the first seconds after the map load (precaching); a longer in-game measure was not possible (production server: leave at once; offline maps crash at start, see below). |
| Sound | DirectSound -> winecoreaudio loads, ALAudio initialises ("Using DirectSound"), no errors; not listened to (agent has no audio). |
| Input | Keyboard and mouse work (injected SendInput: click + F8 produced a screenshot). DirectInput8 = Wine builtin. |
| LAN mode helper | **desktop/native/aao285-run.exe runs unchanged under wine-mono** (x64 .NET, DEBUG_ONLY_THIS_PROCESS + WriteProcessMemory work in Wine): "LAN flags set at core.dll load ... windrv.dll load: reset=0x88 flags=0x80 flags4=0x80, detached". |
| Online | **WineTest1 joined Official #1** (83.168.68.126:1716, Urban Assault): ArmyOps.log "WineTest1 has successfully joined the server."; /api/servers showed `playerList: [{name: WineTest1, honor 15 ...}]`, playerNames ['WineTest1']. Left at once (wineserver -k); the entry stayed ~30 s (server timeout, no clean disconnect), then players 0, playerNames []. No other player was online. |
| User.ini | Needs the same keys as desktop/src/native-game.js: sSavedUserName=<name>, sSavedUserPassword= (empty), **bDontRememberUsernameAndPassword=False**, bAutoLoad=False. With the stock DefUser value bDontRemember...=True the name stays "" and the server drops the join after the map load ("Connection failed"). |
| **Crash at D3D device creation** | **Blocking issue.** About half the starts to the menu, 5 of 6 server starts and 8 of 8 offline map starts (`ArmyOps.exe urban_assault`) die in `UD3D9RenderDevice::Init` (game's Critical Error: "General protection fault! History: CreateDirect3D <- UD3D9RenderDevice::Init <- UGameEngine::Init"). Same in 11.0 and 11.21. |

### The crash in detail

A small debugger (C#, built with wine-mono's csc) caught it: an access violation in **wow64cpu.dll** (the 32->64-bit
thunk) while 32-bit **opengl32.dll** makes a call into its Unix side, then a second one in a 64-bit memmove reading an
unmapped source. That is Wine's WoW64 OpenGL path (32-bit pointers / mapped GL buffers that the 64-bit host must copy
into the 32-bit address space). The more memory the game has in use when the device is created, the likelier the
crash (map preloaded before the device = always). Not fixed by: Windows XP vs 7 version, CSMT off (worse),
wined3d Vulkan renderer (fails every time: `vkCreateBufferView Exception 0xc0000005 in Unix call`, "Failed to create slab
bo" = same 32-bit mapping problem), another PCI vendor id, a large-address-aware ArmyOps.exe (tested on the copy, restored).
A retry loop gets past it for the menu/server start (joined on the 5th start), which is not acceptable for players.

## What is needed before a launcher integration

1. **A Wine with the older "32-on-64" macOS path, not new WoW64 for D3D9 on GL.** Candidates, to test next (each a new
   download, needs the coordinator's OK): CrossOver-source builds (Gcenx `wine-crossover` 23.x/24.x, LGPL, used by
   Porting Kit/Whisky), whose wine32on64 handles 32-bit GL games on macOS; or Gcenx DXVK-macOS (d3d9 on Vulkan/MoltenVK,
   zlib licence) on top of a build whose 32-bit Vulkan mapping works. Pass criterion: 20 of 20 starts into menu,
   server and an offline map, then 10 min in game on a local server for FPS.
2. **D3DMetal / Apple Game Porting Toolkit is not redistributable**: not planned.
3. Port aao285-run.cs to C (the PC builds it with mingw for the XP launcher anyway, desktop/native XP work): a 30 KB
   PE32 exe instead of the 99 MB wine-mono. Until then wine-mono works.

## Integration plan for the macOS desktop launcher (owner's direction: players never install Wine)

The launcher bundles its own tested Wine runtime, wrapper-style (like CrossOver / Porting Kit). The built-in browser
engine stays the default and the fallback.

**Package.** `aao285-wine-<wineversion>-<n>.tar.xz` (~120-150 MB: chosen build minus gecko, minus mono once the runner
is C; plus a pre-made prefix template ~25 MB compressed, or create it with `wineboot -i` on first start, 20 s).
Not in the 120 MB app zip: downloaded on first "Play (original client)" together with the game files, from
play.aao285.gg, with SHA-256 per file in the same manifest as the game files; latest.json gets a `wine` key
(version, url, size, sha256). Repair = verify hashes and re-extract; update = new versioned folder, switch, delete the
old one. Location: `~/Library/Application Support/AAO285/wine/<version>/` and the prefix in
`.../AAO285/prefix/` (one per launcher install, `WINEPREFIX` set by the launcher). The game files live where they are
now; the prefix maps them as `Z:`. Remove the quarantine attribute only on our extracted runtime (the launcher
downloaded it itself; files downloaded by an app via its own code don't get quarantined unless it sets the flag).

**Start (desktop/src/native-game.js on darwin).** `available()` also on darwin when the runtime and prefix are present.
`spawn(<runtime>/bin/wine, [<runner exe>, <System dir as Z:\...>, host:port])` with env `WINEPREFIX`,
`WINEDEBUG=-all`, `WINEDLLOVERRIDES` as needed; cwd = System. The same ArmyOps.log watcher (joined / failed / back to
Entry) works unchanged (checked: the log lines are identical). On close: ask the game to quit (WM_CLOSE through the
runner) and after 5 s `wineserver -k` for our prefix only; a hard kill leaves the player listed ~30 s on the server.
Prepare ini exactly as on Windows (prepareIni), plus `StartupFullscreen`/resolution from the launcher settings.

**Rosetta 2.** The runtime is x86_64. Before the first start run `arch -x86_64 /usr/bin/true`; if it fails, show
"Install Rosetta" and run `softwareupdate --install-rosetta --agree-to-license` only after the player clicks (macOS
asks for confirmation itself); otherwise macOS shows its own prompt on the first x86 launch.

**Settings.** Windowed / fullscreen from the launcher; Retina: set the prefix to `RetinaMode=n` (winemac default) so
1024x768 etc. are point sizes and macOS scales; offer "Retina (sharper, slower)" = `HKCU\Software\Wine\Mac Driver
RetinaMode=y` with doubled resolution. Fullscreen: winemac switches the display mode or uses a borderless window on the
current Space; `CaptureDisplaysForFullscreen=n` keeps Cmd-Tab working. Cmd+Q / Cmd+H map through winemac.
`WINEESYNC/WINEMSYNC=1` if the chosen build supports it. Renderer choice (wined3d GL / DXVK) fixed per tested runtime
version, not a player setting.

**Licensing.** Wine is LGPL-2.1-or-later: we ship it unmodified as separate files (not linked into the launcher),
show "This product uses Wine (LGPL 2.1+), MoltenVK (Apache-2.0), wine-mono (MIT/LGPL parts)..." in About with the
licence texts and a link to the exact source tarball of the bundled build (Gcenx release tag + WineHQ/CrossOver source,
mirrored on play.aao285.gg so the offer stays valid for 3 years). If we patch Wine, publish the patches.

**Fallback.** If the runtime download, Rosetta check or the D3D start fails twice, the launcher offers the browser
engine (current default on macOS) with one click.

## Test tools (scratch, not committed)

/private/tmp/claude-503/-Users-pracaai/cf34308e-35b8-45b3-9d86-99529d1955aa/scratchpad/wine-agent/ : `scripts/` (env, trial,
join, map), `tools/wtool.cs` (window list, SendInput keys/clicks, WM_GETTEXT of dialogs), `tools/dbg.cs` (debugger
that dumps the first access violations), `logs/` (Wine and ArmyOps logs, menu screenshot). macOS screencapture is not
allowed for the agent (no Screen Recording permission), the game's own F8 `shot` was used instead.
