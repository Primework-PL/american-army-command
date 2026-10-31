# American Army Command

Research prototype for running original America's Army 2.8.5 in a browser, with a future shared server directory and optional desktop launcher.

**Status on 2026-10-31 (night): first frame of Bridge rendered in Chrome. The original engine runs its main loop in the browser worker (3 original Ticks, 2 Presents) and the original renderer's 3987 draws go through the Direct3D adapter to a WebGL2 fixed-function renderer: 3919 drawn, 68 skipped and reported (multi-stream terrain layouts, camera-space texture coordinates). Screenshot: evidence/bridge-first-frame-chrome.png (trees, bridge, HUD). Not yet: player movement (controller frozen until the delayed round start is reached), lighting/fog, sky and terrain streams, audio, multiplayer, FPS measurement.** Passing tests verify explicitly bounded behaviour, not a working game.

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
