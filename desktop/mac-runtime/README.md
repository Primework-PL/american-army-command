# AAO285 Mac runtime

The runtime the macOS launcher (Apple silicon only) downloads with the game files to run the **original
ArmyOps.exe**. Players never install Wine. Test and reasoning: docs/MAC-WINE-TEST.md (Step 4 = the passing
combination). Launcher side: desktop/src/mac-native.js.

## Package `aao285-mac-runtime-<version>.tar.xz`

Version `11.21-1` (Wine version + package revision). One top folder `aao285-mac-runtime-<version>/`:

| Path | What | Licence |
|---|---|---|
| `wine/` | wine-devel 11.21 (Gcenx macOS build, x86_64, new WoW64; `Contents/Resources/wine` of the .app) **without** `share/wine/gecko`; includes wine-mono 11.3.0 (`share/wine/mono`), MoltenVK, the Khronos loader | LGPL-2.1+ (+ bundled libraries, see licenses/NOTICE.txt) |
| `vulkan/libvulkan_kosmickrisp.dylib` + `kosmickrisp_icd.json` | Mesa KosmicKrisp Vulkan driver, x86_64, built from Gcenx/kosmickrisp-dxvk f703efcde5 | MIT |
| `dxvk/x32/d3d9.dll` | DXVK 2.6.2 D3D9 (copied next to ArmyOps.exe by the launcher) | zlib |
| `LICENSES/` | copies of `licenses/` here (texts + NOTICE.txt with source links) | |
| `runtime.json` | version, component versions, paths, environment, d3d9 SHA-256 | |
| `MANIFEST.sha256` | SHA-256 of every file (Repair in Game Files checks it) | |

The prefix is **not** in the package: the launcher makes it on the first start (`wineboot -i`, Windows XP,
`mshtml` off because gecko is left out; ~50 s on an M2 Pro, 330 MB).

## Components (provenance and SHA-256)

LGPL source mirror (OWNER-TASKS 23, 7 Nov 2026): https://aao285.gg/sources/ = /var/www/aao285/downloads/sources/ on the VDS
(wine-11.21.tar.xz + .sign + the one Gcenx patch, gstreamer-1.28.1, wine-mono 11.3.0 src, kosmickrisp-dxvk commit tarball,
dxvk-2.6.2, SHA256SUMS.txt). Every new runtime version: mirror the new tarballs there and update site/sources/index.html.

| Component | Source | SHA-256 |
|---|---|---|
| wine-devel 11.21 tarball | https://github.com/Gcenx/macOS_Wine_builds/releases/download/11.21/wine-devel-11.21-osx64.tar.xz (225,612,636 B) | 9909b486657e10ab66c7279371ae1f990345b596b3b1b3a0cf21f28af24fa0ce (published, checked) |
| libvulkan_kosmickrisp.dylib (x86_64, 15,863,192 B) | built on the MAC 4 Nov 2026 from https://github.com/Gcenx/kosmickrisp-dxvk commit f703efcde5c38db31aa5da2a9700adc8138f7201 (recipe below) | 5707666f2adb1a24dbfce1864250822c11c4f35e32ca2a386a3ea38c9abb8fef |
| DXVK 2.6.2 tarball | https://github.com/doitsujin/dxvk/releases/download/v2.6.2/dxvk-2.6.2.tar.gz (10,107,492 B) | 17761876556afd55736cb895d184f5a1c55d43350f1b1e3b129f8d28706d7992 (published) |
| x32/d3d9.dll (4,460,558 B) | from the DXVK tarball | 00bc142e98ddad1e334a4d88fa630038e092b0758b3d79e295172b181a4c772d |
| licence texts | Wine COPYING.LIB + LICENSE (gitlab.winehq.org wine-11.21), DXVK LICENSE (v2.6.2), Mesa licenses/MIT + docs/license.rst (fork commit above), MoltenVK LICENSE (main), wine-mono COPYING (wine-mono-11.3.0) | in licenses/ |

**Built archive (4 Nov 2026):** `aao285-mac-runtime-11.21-1.tar.xz`, 141,677,740 B,
SHA-256 `1ab543092fd4aace49b82afe9ccd6444f4420768a297dc479beda1f706b3466f` (803 MB / 5211 files unpacked).
The archive is not reproducible byte for byte (tar timestamps); the MANIFEST inside is.

## Build

```sh
desktop/mac-runtime/build-runtime.sh --wine-tar wine-devel-11.21-osx64.tar.xz \
  --kk-dir <dir with libvulkan_kosmickrisp.dylib> --dxvk-dir <unpacked dxvk-2.6.2> [--out desktop/dist]
# or --wine-app "<dir>/Wine Devel.app" for an already unpacked (and checked) build
```

Every input is checked against the SHA-256 above. Output: `desktop/dist/aao285-mac-runtime-<ver>.tar.xz` + `.sha256`
and the `latest.json` keys to publish. Needs only macOS tools (bsdtar with xz, shasum, rsync); ~4 min (xz -9).

KosmicKrisp recipe (toolchain only in a scratch folder, ~1 h, should move to CI on a GitHub macOS arm64 runner):
LLVM 22.1.8 macOS-ARM64 release + libclc 22.1.8 + SPIRV-LLVM-Translator v22.1.8 + SPIRV-Headers cb42dec, zstd 1.5.7,
Python 3.12 venv with meson/ninja/mako/pyyaml/packaging/pkgconf/cmake, SPIRV-Tools + glslang (LunarG SDK 1.4.363.1),
SDKROOT=MacOSX26.5.sdk.
1. native arm64 tools: `meson setup native --native-file native.ini -Dbuildtype=release -Dcpp_rtti=false -Dplatforms=macos
   -Dvulkan-drivers=kosmickrisp -Dgallium-drivers= -Dzstd=disabled -Dmesa-clc=enabled -Dprecomp-compiler=enabled
   -Dllvm=enabled -Dshared-llvm=disabled -Dxmlconfig=disabled`, `ninja src/compiler/clc/mesa_clc
   src/compiler/spirv/vtn_bindgen2 src/kosmickrisp/clc/kk_clc` (link with `-Wl,-lto_library,<llvm>/lib/libLTO.dylib -lc++
   -lc++abi`; point the tools at /usr/lib/libc++ with install_name_tool and re-sign ad hoc).
2. x86_64 driver: `meson setup x64 --cross-file x86_64-macos-cross.txt -Dbuildtype=release -Dplatforms=macos
   -Dvulkan-drivers=kosmickrisp -Dgallium-drivers= -Dzstd=disabled -Dmesa-clc=system -Dprecomp-compiler=system
   -Dxmlconfig=disabled -Dllvm=disabled`, `ninja src/kosmickrisp/vulkan/libvulkan_kosmickrisp.dylib`.

## Publishing (release)

Upload the archive to `https://aao285.gg/downloads/` and add to `latest.json`:

```json
"macRuntime": "https://aao285.gg/downloads/aao285-mac-runtime-11.21-1.tar.xz",
"macRuntimeVersion": "11.21-1",
"macRuntimeSha256": "1ab543092fd4aace49b82afe9ccd6444f4420768a297dc479beda1f706b3466f",
"macRuntimeSize": 141677740
```

LGPL: keep the Wine source offer valid (link to the exact tag; mirroring `wine-11.21.tar.xz` next to the runtime on
aao285.gg is the safe option). A new runtime = new version string; installed launchers download it in the background
and drop the old folder.

## How the launcher uses it

- `~/Library/Application Support/AAO285/runtime/<version>/` (+ `current.json`), prefix in `.../AAO285/wine-prefix/`,
  DXVK state cache in `.../AAO285/dxvk-cache/`, DXVK logs in `.../AAO285/logs/`.
- Start: `wine <app>/Contents/Resources/native/aao285-run.exe Z:\...\System <host>:<port>` with
  `WINEPREFIX`, `VK_DRIVER_FILES`/`VK_ICD_FILENAMES`, `KK_ENABLE_PLACED_MAPS=1`, `WINEDLLOVERRIDES=d3d9=n,b`,
  `WINEDEBUG=-all`; System\d3d9.dll = the package's DXVK (PAC accepts exactly that file).
- Quit: `wine taskkill /IM ArmyOps.exe` (WM_CLOSE), after 8 s `/F`, after 14 s `wineserver -k` for our prefix only.
- Dev: `--mac-runtime-feed=http://127.0.0.1:<port>/latest.json` (http only for loopback), `AAO285_WINEDEBUG=-all,trace+fps`
  for FPS lines in main.log.
