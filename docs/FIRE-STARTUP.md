# Original Fire module startup — 2026-10-30

Fixed-clock, live-clock and tick-wrap Node startup checks pass. Fire.dll is relocated from 0x10500000 to 0x11f00000, image size 0x19000. The initializer range was verified from original CRT call arguments: RVA 0x14000 through 0x1403c. All 14 callbacks complete, original DLL entry returns 1 with balanced ABI and all seven native classes register. 132 original functions are translated; dispatch coverage verifies 16687 targets.

Eleven game modules now initialize with 151 native classes. No new API stubs or fabricated module returns were introduced. Existing module, dependency, Karma, LipSinc and package-read assertions remain enabled. All 15 independent adapter suites pass.

Two requested originals were staged with matching SHA-256:

- Textures/InterfaceContent.utx: 162859 bytes, 4421c5cf0e8d6f24a048cd8eecd736129150fe66573a2c4857e79dff93a959fb.
- System/Fire.u: 9934 bytes, 57493f718be366d5550b4212b4711cd84a388746f81654b3727ecd060642f1ec.

Actual partial read counts are in [Node evidence](../evidence/fire-node.json). These reads do not establish texture decoding or rendering.

Current boundary: `File content not loaded: Sounds/S_AAO_Lvl_MedicTraining.uax`.

Next stage the requested original sound package and continue the observed startup path. Its name does not establish that the MedicTraining map is loaded. Latest browser verification is pending; no rendered menu, Bridge gameplay, multiplayer or FPS result is available. Reproduction requires the separately staged originals, existing build-game-modules.py/build-wasm.py and test.mjs. Original game assets and generated binary-derived artifacts remain excluded from GitHub.
