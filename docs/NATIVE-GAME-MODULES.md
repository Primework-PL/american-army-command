# Native game-module initialization — 2026-10-30

Historical checkpoint. See [DBAuth startup](DBAUTH-STARTUP.md) for subsequent progress.

## Verified in Node

The original process-attach code returns 1 with balanced stack/register/SEH state for all four modules. Each reported native class is checked against the original object registry.

| Module | Runtime base | Initializers completed | Registered classes | Translated functions/blocks |
| --- | --- | ---: | ---: | ---: |
| AGP_Gameplay | 0x11200000 | 4 | 1 | 81 |
| AGP | 0x10700000 | 179 | 42 | 1852 |
| AGP_UI | 0x11300000 | 4 | 1 | 81 |
| IpDrv | 0x11400000 | 135 | 15 | 1034 |

These 59 classes register through original code. The native modules use explicit HIGHLOW relocations where their preferred bases conflict with existing mappings; runtime checks reject overlaps, placement over the guest heap and images beyond memory. Known native dependencies attach before dependents; unsupported initialization cycles fail explicitly.

The original Karma loader still returns 1, all 47 LipSinc controllers remain fully read and closed, and LoadMap enters once. Entry.aao remains only partially read: 5990 bytes in 20 reads of its 347806-byte source. Additional script/texture/sound package reads are recorded individually; no rendered texture, decoded sound, complete map or gameplay is claimed. No socket transport was implemented or connection opened for this milestone.

Fixed-clock, live-clock and tick-wrap runs pass using default Node 24.14.1. The final assertion set verifies initializer counts, class registry links, full export-table counts and previous startup milestones. The observed diagnostic count is 47034522 entries, under the existing 100-million/45-second bounds; this is not an FPS measurement.

## Complete export tables

The previous PE parser default stopped after 8192 named Engine exports, although the file declares 9125. This caused legitimate imports such as AActor::preContactUpdate to appear missing. build-exports.py sets an explicit bounded limit of 65536 and verifies the complete named and ordinal counts against the PE header. Core has 2842 names; Engine has 9125. The newly visible original pb_Export entry and needed original class accessors are translated, without fabricated export results. Engine-extra now contains 6340 functions/blocks (previously 6305).

## Dispatch/compiler failure

With the larger module set, default Node aborted in its native V8 optimizing compiler. The local crash stack included bad_optional_access and WasmLowering/ResolvePhi; baseline-only execution reached the ordinary missing-function boundary instead. Splitting the single dispatch switch into non-inlined Core, Engine and platform groups avoided the observed abort. The final three Node runs use normal settings, not baseline-only flags.

verify_dispatch.py checks all 13873 linked dispatch targets for coverage, uniqueness and routing ranges before linking. This is a verified workaround for the observed build; it is not an upstream V8 fix or a claim of compatibility with every browser.

## Browser verification status

The first browser attempt rejected an old cached Engine export table. The diagnostic page now uses no-store fetches for runtime data and a versioned test module import. It was reloaded, but browser-control tools became unavailable before its final result could be retrieved. Therefore this checkpoint is **Node-verified, final browser rerun pending**. Do not substitute older LipSinc browser evidence for this new module set.

## Reproduction additions

The pre-existing local prerequisites in README still apply. No original game binaries, assets, generated translated C, export maps or WASM are distributed in this repository.

1. Run build-exports.py with the original System directory using Python with pefile installed.
2. Run build-game-modules.py from the experiment workspace, then build-wasm.py. Module configurations are in game-modules.json; optional authored additional roots are in each module's seeds.json. The builder generates the aggregate include files used by the harness.
3. In addition to prior staged data, use stage-requested-file.py with the original game root and each of: System/AGP_Gameplay.u, System/AGP.u, System/AGP_UI.u, System/IpDrv.u, Textures/T_AA2_UI.utx, Sounds/S_AA2_PlayerCommo.uax. Copies are hash-checked; differing existing copies are rejected. Original files are left unchanged.
4. Run test.mjs; serve gpu-init.html for the pending browser check.

## Next original boundary

`Module not loaded: C:\AA285\System\DBAuth`

DBAuth.dll is present locally. Its preferred base is 0x10700000 (already used by AGP), its image is 311296 bytes, its original entry is 0x1071d2e7, and it exports 761 symbols. Imports include Core, Engine, IpDrv, libdbauth, WSOCK32, kernel/user/CRT and common controls. Next inspect and map the original dependency chain with non-overlapping relocation, preserving actual authentication/network failures. No authentication bypass or network-service success is implemented or claimed.
