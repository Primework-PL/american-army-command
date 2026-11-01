# American Army Command

Research prototype for running original America's Army 2.8.5 in a browser, with a future shared server directory and optional desktop launcher.

**Status on 2026-11-01: browser launcher with our own accounts; the original game continues through its own LAN PLAY path.** `launcher.html` (served by `serve-isolated.py`) has registration/login (PBKDF2, HttpOnly sessions, `accounts.py`), profile, friends, settings with per-player ArmyOps.ini/User.ini, real online count and the test-server card. On Play it writes the player's name into `[AGP.HumanController]` of the session User.ini (profile file `save\<player>.dat`, no password, no auto-login), and when the original AAPreLoginPage opens it moves the menu cursor (mouse deltas × MenuMouseSens) onto LAN PLAY and clicks it. americasarmy.com login servers no longer exist, so their names stay unresolved. The click reaches the original XInterface button code; its menu transition is being translated (`browser-advance.py` with `browser-run-lan.mjs`). Also new: `virtual-network.mjs` (guest host name resolves), DefWindowProc mouse messages, `cdecl_nested` in the harness. Intro: page plays, frames and sound not yet shown. Bridge renders in-game; 7 of 71 maps start fully. Not yet: main menu after LAN PLAY, server browser and test server, audio, 120 FPS.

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
