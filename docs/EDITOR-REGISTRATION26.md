# Editor class registration: 26/40

Default Node fixed/live/tick-wrap checks pass at `UNTRANSLATED_GUEST_FUNCTION at 0x1303ddf0`. Editor registration increases from 21 to 26 of 40 exported classes. Original DLL attach returns 1 with balanced ABI and 213 completed callbacks. Previous eleven modules retain their 151 classes.

Five observed original Editor functions and Engine USound::StaticClass and UModel::StaticClass were translated. Editor has 3034 functions and Engine-extra 6347. Dispatch coverage verifies 19731 targets. No new compatibility stubs or runtime bound changes were introduced. The harness asserts exactly 26 registered Editor classes; earlier module, package, Karma and LipSinc checks remain active. All 15 independent adapter suites pass.

Next translate the observed function at 0x1303ddf0 and continue registration. Latest browser verification is pending. Class registration is not sound playback, rendered geometry, menus, Bridge gameplay, multiplayer or FPS. Reproduction uses saved seeds and existing engine-extra/build.py, build-game-modules.py, build-wasm.py and test.mjs with separately staged originals. Original assets and generated binary-derived artifacts remain excluded. See [evidence](../evidence/editor-registration26-node.json).
