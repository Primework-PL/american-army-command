# Original XInterface startup — 2026-10-30

Fixed-clock, live-clock and tick-wrap Node startup checks pass. XInterface is relocated from 0x10000000 to 0x11e00000 (image size 0x90000). Its original CRT call supplies initializer RVA range 0x73000–0x73514. All 324 nonzero callbacks complete, the original DLL entry returns 1 with balanced ABI, and all 57 native classes register.

1303 XInterface functions were translated. The observed missing Engine function UBaseGUIController::StaticClass at 0x0300fac0 was added to original-code translation, bringing Engine-extra to 6341 functions. Dispatch coverage verifies 16555 targets. No new API stubs or synthetic success were added. Ten game modules now initialize with 144 registered native classes.

Three original NPC attachment packages and System/XInterface.u were staged after observed requests, with matching source hashes. Evidence records partial reads and hashes. Existing package, module, dependency, Karma and LipSinc assertions remain enabled. All 15 independent adapter suites pass.

Current boundary: `File content not loaded: Textures/InterfaceContent.utx`.

Next stage that original interface texture package and continue the observed dependency path. Latest browser verification is pending. This checkpoint does not show a rendered menu, Bridge gameplay, multiplayer or FPS performance. Reproduction requires the separately staged originals, existing build-game-modules.py and engine-extra/build.py, build-wasm.py, then test.mjs. The source snapshot excludes original assets and generated binary-derived artifacts.

See [Node evidence](../evidence/xinterface-node.json).
