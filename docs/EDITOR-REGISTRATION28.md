# Editor class registration: 28/40

Default Node fixed/live/tick-wrap checks pass at `UNTRANSLATED_GUEST_FUNCTION at 0x1303c470`. Editor registration increases from 26 to 28 of 40 exported classes. Original DLL attach returns 1 with balanced ABI after 213 callbacks. Previous eleven modules retain their 151 registered classes.

Two original Editor functions and five observed Core functions (UNameProperty allocation/constructor, UPackage::StaticClass and UClassProperty allocation/constructor) were translated. Editor has 3036 functions; Paths has 581; Engine-extra remains 6347. Dispatch coverage verifies 19738 targets. No new compatibility stubs or runtime bound changes were introduced. The harness asserts exactly 28 registered Editor classes; earlier module, package, Karma and LipSinc checks remain enabled. All 15 independent adapter suites pass.

Next translate observed original function 0x1303c470 and continue registration. Latest browser verification is pending. No rendered menus, Bridge gameplay, multiplayer or FPS result is established. Reproduction uses saved seeds and existing paths/build.py, build-game-modules.py, build-wasm.py and test.mjs with separately staged originals. Original assets and generated binary-derived artifacts remain excluded. See [evidence](../evidence/editor-registration28-node.json).
