# Editor class registration: 21/40

Default Node fixed/live/tick-wrap checks pass at `UNTRANSLATED_GUEST_FUNCTION at 0x1303e480`. Editor registration increases from 15 to 21 of 40 exported classes. Original DLL attach still returns 1 with balanced ABI and 213 completed callbacks. Previous eleven modules retain their 151 classes.

Six observed original Editor functions and Engine UFont::StaticClass were translated. Editor has 3029 translated functions and Engine-extra 6345. Dispatch coverage verifies 19724 targets. No substitute API behavior or runtime limit changes were introduced. The harness asserts exactly 21 registered Editor classes and keeps earlier module, package, Karma and LipSinc checks enabled. All 15 independent adapter suites pass.

Next translate the observed original call 0x1303e480 and continue registration. Latest browser verification is pending. This does not establish rendered menus, Bridge gameplay, multiplayer or FPS. Reproduction uses saved seeds and existing engine-extra/build.py, build-game-modules.py, build-wasm.py and test.mjs with separately staged originals. Original assets and generated binary-derived files remain excluded from GitHub. See [evidence](../evidence/editor-registration21-node.json).
