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

## Step 2 (owner approved): wine-crossover and DXVK-macOS -> neither passes, no runtime chosen yet

**Gcenx wine-crossover: no longer published.** The Gcenx/winecx repository is gone (API 404), the last cask
(homebrew-wine `Casks/wine-crossover.rb`, version 23.7.1-1, sha256 e24ba084737c8823e8439f7cb75d436a917fd92fc34b832bcaa0c0037eb33d03)
was deleted on 2026-04-16 and its URL
`https://github.com/Gcenx/winecx/releases/download/crossover-wine-23.7.1-1/wine-crossover-23.7.1-1-osx64.tar.xz`
answers 404, as does the older 20.0.2 link in Gcenx/wine-on-mac. Nothing was downloaded. Other sources exist but are
NOT approved and were not downloaded: Sikarugir-App/Engines `WS12WineCX23.7.1_1.tar.xz` (173,869,096 B, Wineskin/WineCX
engine, no published checksum) and the commercial CrossOver 26.3.0 demo (media.codeweavers.com, 387 MB, not
redistributable without a CodeWeavers agreement).

**DXVK-macOS (Gcenx):**
- `dxvk-macOS-async-v1.10.3-20230507-repack-builtin.tar.gz` (https://github.com/Gcenx/DXVK-macOS/releases/download/v1.10.3-20230507-repack/,
  2,785,833 B, published SHA-256 810b1e5caf8ce975b784fae866a130ad23fa0ea233b0e5609cbc4a45f3ef6f00, verified) contains
  only d3d10core/d3d11 - **no d3d9**.
- `dxvk-macOS-async-v1.10.3-20230507.tar.gz` (https://github.com/Gcenx/DXVK-macOS/releases/download/v1.10.3-20230507/,
  7,077,450 B, no published checksum; SHA-256 here f67d99d0a8eeedd7d406b283a3df9f939b5965acb00efcb33d0c6235c195a516) has an
  x32 d3d9.dll. The release notes say "only supports DirectX 10 & 11" and need CrossOver's patched MoltenVK. Tested
  app-local (System\d3d9.dll + `WINEDLLOVERRIDES=d3d9=n,b`, wine-devel 11.21): DXVK loads, then every
  `vkCreateDevice` fails, "VK_ERROR_FEATURE_NOT_PRESENT ... Metal does not support buffer robustness" (stock MoltenVK
  1.4.0 lacks robustBufferAccess / geometryShader that DXVK d3d9 requires), game cannot create a device. **Fail, 0/N.**
  (d3d9.dll removed from the copy afterwards.)

**More wined3d/OpenGL attempts on wine-devel 11.21** (menu start, OK = alive after 25 s, no Critical Error, >=5 fps lines):
baseline 2/6; `HKCU\Software\Wine\OpenGL DisabledExtensions` = map_buffer_range/buffer_storage/sync 0/6 (crash before the
first frame); `Direct3D VideoMemorySize=128` 0/6; the game's D3D8 renderer (D3DDrv.D3DRenderDevice) 1/6;
`-nosound` 2/6. The Wine log shows `opengl:wow64_map_buffer Doing a copy of a mapped buffer` right before the crashes,
and every crash ends in "Exception frame is not in stack limits": the WoW64 OpenGL buffer-copy path is the suspect.
So the pass criterion (20/20 menu, join, offline map) is not met by any approved combination; the local-server
10-minute FPS test and the runner port to C were not started (no passing runtime). wine-mono stays the runner host
(99 MB unpacked in the runtime; csc.exe is included, so a C# runner needs no extra compiler, but there is no C compiler).

**Options to decide (each needs the owner's OK for the download / licence):**
1. A CrossOver-based engine (32-on-64 instead of WoW64 for GL): Sikarugir WineCX 23.7.1 engine (LGPL, unofficial,
   no checksum), or a licence with CodeWeavers for redistributing CrossOver's engine (what Porting Kit-style wrappers do).
2. DXVK d3d9 over a Vulkan driver that has geometry shaders + robustness on Metal: LunarG/Mesa **KosmicKrisp**
   (Gcenx/kosmickrisp-dxvk exists for exactly this) with upstream wine 11.x. Fits the "redistributable" rule (MIT/zlib).
3. Report the WoW64 GL crash to WineHQ bugzilla with the logs (wow64cpu + opengl32 trace) and retest new wine-devel builds.
Until then the macOS launcher keeps the built-in browser engine only.

## Step 3 (owner chose option 2): DXVK d3d9 on KosmicKrisp -> blocked, no x86_64 KosmicKrisp binary exists

**Gcenx/kosmickrisp-dxvk** (https://github.com/Gcenx/kosmickrisp-dxvk, last push 2026-07-06): a Mesa fork with 7 commits
(geometryShader/fillModeNonSolid/depth_clip advertised for DXVK, `VK_EXT_map_memory_placed` via mach_vm_remap so Wine's
WoW64 keeps Vulkan mappings inside the 32-bit address space - exactly our crash class -, 16 KB page alignment, lenient
vkGetInstanceProcAddr). **Source only, no releases/binaries.** Verified by its author with GTA IV (D3D9) under
CrossOver 26.2 (`CX_LIBVULKAN=`), not with upstream Wine. Building it (x86_64 dylib for Rosetta Wine) needs meson,
ninja, pkg-config, Python mako, LLVM + libclc + SPIRV-LLVM-Translator (mesa_clc): none is on this Mac (only Apple
clang, bison, flex). Not downloaded (compilers need the coordinator's OK).

**Official LunarG KosmicKrisp ICD:** Vulkan SDK for macOS 1.4.363.1,
`https://sdk.lunarg.com/sdk/download/1.4.363.1/mac/vulkansdk-macos-1.4.363.1.zip`, 397,584,552 B, published SHA-256
(vulkan.lunarg.com/sdk/sha) a65c707cf0a32bf8c2ca6b9af1985b7af61dbadfc19b352dae51a323f3a547a6, verified; installer signed
"Developer ID Application: LunarG, Inc. (4777T3625D)". Installed only `com.lunarg.vulkan.core` with
`--root <scratch>` (no sudo, no "System Global Installation"; the installer's metadata cache in
~/Library/Caches/qt-installer-framework was removed afterwards). It contains `macOS/lib/libvulkan_kosmickrisp.dylib`
(15.4 MB, Mesa commit 269a955c, MIT) + `share/vulkan/icd.d/libkosmickrisp_icd.json`, **but the driver is arm64 only**
(`lipo`: "Non-fat ... arm64"; KosmicKrisp.framework too). The Mac Wine builds are x86_64 under Rosetta 2, and an
x86_64 process can't load an arm64 dylib, so `VK_ICD_FILENAMES` can't point Wine at it. (The SDK's MoltenVK and
loader are universal, but MoltenVK is what already fails DXVK d3d9.) Upstream DXVK 2.x was therefore not downloaded;
it also needs geometryShader, which only the Gcenx fork advertises.

Wine side, checked: wine-devel 11.21 ships the Khronos loader (`lib/libvulkan.1.4.350.dylib`), so a future x86_64 ICD
can be selected with `VK_DRIVER_FILES`/`VK_ICD_FILENAMES` only; wine-stable 11.0 has no loader (win32u opens
libMoltenVK.dylib directly), so it can't.

**Pass criterion not reachable** (20/20 menu / offline map / local server join, 10 min FPS): nothing was run.

**What option 2 would need (for the owner / coordinator):** OK to download a build toolchain (meson, ninja, mako via
pip into the scratch folder; LLVM 19/20 with libclc and SPIRV-LLVM-Translator, ~1-2 GB, e.g. LLVM release tarballs) and
build the Gcenx fork as x86_64 (`meson setup --cross-file x86_64-macos-cross.txt -Dvulkan-drivers=kosmickrisp
-Dplatforms=macos`), then DXVK 2.x x32 d3d9.dll (zlib) app-local + `VK_DRIVER_FILES=<our icd.json>` +
`KK_ENABLE_PLACED_MAPS=1` with wine-devel 11.21. Bundle cost would be small: driver ~15 MB + DXVK d3d9 ~4 MB
(MIT + zlib, notices in About). Untested risk: the fork targets CrossOver's winevulkan; upstream Wine 11.x's
winevulkan uses `VK_EXT_map_memory_placed` too (Wine >= 9.x), so it should apply, but this is not proven.

## Step 4 (owner approved): Gcenx KosmicKrisp fork built as x86_64 + DXVK 2.6.2 d3d9 -> PASSES

**Chosen runtime (tested combination):**

| Part | Exact build | Size | SHA-256 | Licence |
|---|---|---|---|---|
| Wine | wine-devel 11.21, `https://github.com/Gcenx/macOS_Wine_builds/releases/download/11.21/wine-devel-11.21-osx64.tar.xz` | 225,612,636 B (.app 853 MB unpacked, gecko 219 MB of it droppable) | 9909b486657e10ab66c7279371ae1f990345b596b3b1b3a0cf21f28af24fa0ce (published) | LGPL-2.1+ |
| Vulkan driver | `libvulkan_kosmickrisp.dylib` x86_64, built here from https://github.com/Gcenx/kosmickrisp-dxvk commit f703efcde5 (Mesa 26.2.0-devel + 7 DXVK patches) | 15,863,192 B | 5707666f2adb1a24dbfce1864250822c11c4f35e32ca2a386a3ea38c9abb8fef (our build) | MIT (Mesa) |
| ICD json | `{"file_format_version":"1.0.0","ICD":{"library_path":"./libvulkan_kosmickrisp.dylib","api_version":"1.3.0"}}` | | | |
| D3D9 | DXVK 2.6.2 `x32/d3d9.dll` from `https://github.com/doitsujin/dxvk/releases/download/v2.6.2/dxvk-2.6.2.tar.gz` (10,107,492 B, published SHA-256 17761876556afd55736cb895d184f5a1c55d43350f1b1e3b129f8d28706d7992) | 4,460,558 B | 00bc142e98ddad1e334a4d88fa630038e092b0758b3d79e295172b181a4c772d (dll) | zlib |
| Runner | desktop/native/aao285-run.exe unchanged, on wine-mono 10.4.1 (in the Wine build, 99 MB unpacked; no C compiler comes with Wine, so no port to C) | | | |

**Settings:** placed next to ArmyOps.exe: `System\d3d9.dll` (DXVK). Environment only (no prefix/registry change for
the driver): `VK_DRIVER_FILES=<dir>/kosmickrisp_icd.json` (and `VK_ICD_FILENAMES` for older loaders),
`KK_ENABLE_PLACED_MAPS=1`, `WINEDLLOVERRIDES=d3d9=n,b`, `WINEPREFIX=<own prefix>` (64-bit WoW64, `winecfg /v winxp`).
wine-devel's own Khronos loader (libvulkan.1.4.350) picks up the ICD; wine-stable 11.0 can't (no loader).
DXVK 2.7.1 does NOT work: it requires VK_KHR_pipeline_library, which KosmicKrisp lacks ("No adapters found");
2.6.2 is the newest that runs.

**Results (pass criterion met):**

| Test | Result |
|---|---|
| 20 starts into the menu (OK = alive after 25 s, no Critical Error, presents running) | **20/20**, 116-120 fps (wined3d before: 2/6) |
| 20 starts of an offline map (`aao285-run.exe <System> urban_assault`) | **20/20**, 85-96 fps in game (before: 0/8); screenshot correct (lighting, shadows, HUD, minimap) |
| 20 joins of a LOCAL dedicated server (`Server.exe LAN urban_assault.aao` under the same Wine, port 1736 because the MAC's serve-isolated.py holds 127.0.0.1:1716), Auto Select, then clean quit | **20/20**: "WineTest1 has successfully joined the server.", exit code 0 each time, no forced kill, server stayed up |
| 10 min in game on the local server (spawned as a medic, Urban Assault, 12:20:37-12:31:05) | 419 samples, **avg 57.7 fps, min 45.6, 5th percentile 55.5, max 67.5**; no crash, no access violation |
| Clean quit | `taskkill /IM ArmyOps.exe` (WM_CLOSE) ends the game in ~1 s with exit code 0 ("Socket shut down"); the server logs the player leaving. The launcher should use this instead of `wineserver -k`. |

Online FPS (about 58) is lower than offline (about 92) at the same spot; not investigated (net tick / vsync with a
server). The first start compiles shaders synchronously (stutter on a cold cache, as the fork's README warns);
DXVK's state cache files land next to the exe (`ArmyOps.dxvk-cache`) unless `DXVK_STATE_CACHE_PATH` is set.
Not tested: sound by ear, long sessions with many players, Retina/fullscreen modes, other maps, macOS versions
other than 26.7, Intel Macs (KosmicKrisp needs Apple silicon / Metal 3+).

**Build (time-box held, ~1 h):** toolchain only in scratch, all verified downloads (LLVM 22.1.8 macOS-ARM64 release,
1,479,903,744 B, SHA-256 f260f4f7...; llvm-project 22.1.8 source for libclc, 922f1817...; SPIRV-LLVM-Translator v22.1.8
source; SPIRV-Headers cb42dec; zstd 1.5.7, eb33e51f... (published .sha256); Python 3.12.16 python-build-standalone
fbf4afef...; pip meson/ninja/mako/pyyaml/packaging/pkgconf/cmake; SPIRV-Tools + glslang from the LunarG SDK 1.4.363.1).
Step-by-step recipe and the gotchas (MacOSX27 beta SDK tbd breaks ld, LTO-bitcode LLVM libs need
`-Wl,-lto_library`, llvm-config points at /opt/homebrew zstd, native tools must use the system libc++) are kept with
the driver: scratch `kkdrv/BUILD.txt`. For the release this belongs in CI (GitHub macOS arm64 runner) so the driver
is reproducible; the toolchain (~8 GB) was deleted here.

**Bundle cost:** runtime package = Wine (without gecko ~470 MB unpacked / ~150 MB xz) + driver 16 MB + d3d9.dll 4.5 MB.
Licence notices for About: Wine LGPL-2.1+ (source link), Mesa/KosmicKrisp MIT (+ fork source link and our patches =
none beyond the fork), DXVK zlib, MoltenVK Apache-2.0 (shipped in Wine, unused here), wine-mono MIT/LGPL parts.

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
