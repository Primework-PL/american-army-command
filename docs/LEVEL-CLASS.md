# ULevel class lookup and subsequent Editor calls

Default Node fixed/live/tick-wrap checks pass at `UNTRANSLATED_GUEST_FUNCTION at 0x13098110`. The prior ULevel::StaticClass call at 0x03029a40 is translated from original Engine code; Engine-extra now has 6343 functions. Six observed Editor functions were added to seeds, bringing Editor to 2978 translated functions and total dispatch coverage to 19670 targets.

Editor DLL attach remains successful (213 callbacks, original return 1, balanced ABI), but registered classes remain exactly 2/40. This checkpoint advances execution without claiming more completed class registration. The previous eleven modules retain their 151 registered classes. No new compatibility stubs were added and runtime bounds remain unchanged. Three clock variants and 15 independent adapter suites pass.

Next inspect and translate the observed original function at 0x13098110, then continue registration. Latest browser verification is pending. No menu rendering, Bridge gameplay, multiplayer or FPS result is established. See [evidence](../evidence/level-class-node.json). Reproduction requires the existing staged original assets, engine-extra/build.py, build-game-modules.py and build-wasm.py, then test.mjs. Original files and generated binary-derived artifacts remain excluded from GitHub.
