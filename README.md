# American Army Command

Research prototype for running original America's Army 2.8.5 in a browser, with a future shared server directory and optional desktop launcher.

**Status on 2026-10-31 (night): Bridge renders in Chrome. The original engine runs its main loop in the browser worker (3 original Ticks, 2 Presents) and all 3987 original draws of the first frames are rasterised by the WebGL2 fixed-function renderer (snow terrain, trees, bridge, HUD with compass, objective text and timer). Screenshots: evidence/bridge-frame-chrome-fog.png (lighting and distance fog applied), evidence/bridge-frame-chrome-all-draws.png. The player pawn exists (AGP_Character, PHYS_Walking, Health 100) but StudentController.bFrozen stays True after 11.7 s of level time, so no movement is verified yet. Measured: 60 ticks in Chrome at a median 35 ms worker CPU per tick (about 28 ticks/s of engine+render work, evidence/bridge-60-ticks-chrome.json); 120 FPS is not reached. Not yet: movement, sky box, audio, multiplayer, real-time frame pacing.** Passing tests verify explicitly bounded behaviour, not a working game.

## Current evidence

See the [Core continuation checkpoint](docs/CORE-CONTINUATIONS.md) and [Node evidence](evidence/core-continuations-node.json).

- Original Core/Engine startup registers 341 native classes; fifteen additional modules register 194 classes.
- Original LoadMap returns a registered Entry Level, then begins reading Bridge. Bridge loading is incomplete and no map is rendered.
- All 478 exported Engine native script entries and 354 Core script entries are translated. Windows/CRT adapters remain bounded and fail explicitly for missing behavior.
- Original D3D9 renderer object construction and conservative GetDeviceCaps queries work. The original game does not yet create a drawing device or render a map. Separate WebGL2 diagnostics do not prove game rendering.
- Final browser verification is pending. The [older browser evidence](evidence/lipsinc-entry-browser.json) predates these changes.

## Tests and repository scope

Run npm test with Node.js supporting ES modules for 38 independent JavaScript adapter suites. These do not require game assets. Additional local translator/build checks are described in the current checkpoint.

This source snapshot is **not a self-contained, reproducible game build**. The build scripts depend on the staged local experiment, original binaries, Python pefile/Capstone, the upstream lifter and a WASI SDK. Some paths are machine-specific. They are preserved for audit and migration, not presented as a one-command game build.

Original assets, binaries and generated binary-derived C/WASM are excluded. Browser delivery and authorization to distribute game assets remain separate requirements.

See [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md) and [provenance](docs/PROVENANCE.md). Older checkpoint documents are historical evidence; the current checkpoint above describes the latest verified state.
