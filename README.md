# American Army Command

Research prototype for running original America's Army 2.8.5 in a browser, with a future shared server directory and optional desktop launcher.

**Status on 2026-10-30: experimental engine initialization. Bridge is not rendered or playable, multiplayer is not connected, and 120 FPS has not been measured.** Passing tests verify explicitly bounded initialization, not a working game.

## Current evidence

See the [Engine native script checkpoint](docs/ENGINE-SCRIPT.md) and [Node evidence](evidence/engine-script-node.json).

- Original Core/Engine startup registers 341 native classes; fourteen additional modules register 193 classes.
- Original execution reaches Entry-level script, zone and collision initialization. Reading all Entry file bytes does not establish completed level loading or rendering.
- All 478 exported Engine native script entries and 354 Core script entries are translated. Windows/CRT adapters remain bounded and fail explicitly for missing behavior.
- Original D3D9 renderer object construction and conservative GetDeviceCaps queries work. The original game does not yet create a drawing device or render a map. Separate WebGL2 diagnostics do not prove game rendering.
- Final browser verification is pending. The [older browser evidence](evidence/lipsinc-entry-browser.json) predates these changes.

## Tests and repository scope

Run npm test with Node.js supporting ES modules for 20 independent JavaScript adapter suites. These do not require game assets. Additional local translator/build checks are described in the current checkpoint.

This source snapshot is **not a self-contained, reproducible game build**. The build scripts depend on the staged local experiment, original binaries, Python pefile/Capstone, the upstream lifter and a WASI SDK. Some paths are machine-specific. They are preserved for audit and migration, not presented as a one-command game build.

Original assets, binaries and generated binary-derived C/WASM are excluded. Browser delivery and authorization to distribute game assets remain separate requirements.

See [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md) and [provenance](docs/PROVENANCE.md). Older checkpoint documents are historical evidence; the current checkpoint above describes the latest verified state.
