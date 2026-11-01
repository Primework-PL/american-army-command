# American Army Command

Research prototype for running original America's Army 2.8.5 in a browser, with a future shared server directory and optional desktop launcher.

**Status on 2026-11-01: browser launcher with our own accounts; the original game auto-logs in from it.** `launcher.html` (served by `serve-isolated.py`) has registration/login (PBKDF2, HttpOnly sessions, `accounts.py`), profile, friends, settings with per-player ArmyOps.ini/User.ini, real online count and the test-server card. On Play it writes the player's name, a one-use game ticket (never the password) and `bAutoLoad=True` into `[AGP.HumanController]` of the session User.ini, so the original AAPreLoginPage fills itself in and submits the login on its own (evidence/auto-login-page-chrome.png); the profile file becomes `save\<player>.dat`. The original DBAuth/libdbauth/libgmp login path now runs in Chrome (24 more functions translated via `browser-advance.py`, plus WaitForSingleObject/ReleaseMutex/events/SetThreadPriority under the serial thread policy) and ends in the original "Communication Error: Please try again" because the closed virtual network has no auth server yet. Intro: page plays, frames and sound not yet shown. Bridge renders in-game; 7 of 71 maps start fully. Not yet: our DBAuth-compatible auth server (to get past the login page to the main menu), server browser and test server, audio, 120 FPS.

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
