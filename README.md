Current checkpoint: [original script startup](docs/SCRIPT-STARTUP.md). Browser gameplay remains unverified.

Current checkpoint: [level initialization and SpawnActor](docs/LEVEL-SPAWN.md). Browser gameplay remains unverified.

Current checkpoint: [level post-load and collision](docs/LEVEL-COLLISION.md). Browser gameplay remains unverified.

# American Army Command

Research prototype for running original America’s Army 2.8.5 in a browser, with a future shared server directory and optional desktop launcher.

**Status on 2026-10-30: engine initialization research. Bridge is not rendered, multiplayer is not connected, and 120 FPS has not been measured.** A passing test means the explicitly bounded initialization stage passed, not that the game is playable.

## What is verified

- Original Core/Engine initialization and registration of 341 native classes in a local x86-to-WebAssembly experiment.
- Original renderer object construction and entry into its initialization routine.
- Conservative 304-byte Direct3D9 GetDeviceCaps result consumed by original renderer code. Five CheckDeviceFormat queries return NOTAVAILABLE and original execution continues to the next sound-package boundary after DBAuth initialization after Karma loading, 47 LipSinc controller reads and entry into original LoadMap.
- Original LoadMap entered once and read 5990 bytes from Entry.aao. This is partial package loading, not a rendered map. Fourteen additional original modules initialize and 193 native classes register in Node tests; the final browser rerun is pending. See [current checkpoint](docs/HEAP-REUSE.md).
- Separate browser WebGL2 drawing diagnostics and a restricted diagnostic D3D device. The original game does not yet create that device or draw a map.
- Input and Windows API adapters with bounded behavior and explicit failures for unsupported operations.

## Run independent tests

Install Node.js with support for ES modules, then run `npm test`. No npm dependencies or game files are required for these sixteen adapter test suites.

For independent graphics diagnostics, serve `work/input-probe` with a local HTTP server and open `gpu-probe.html` or `gpu-capabilities.html`. Other pages and `test.mjs` require local game data and generated WASM that are deliberately excluded.

## Repository scope

This is the first source snapshot, **not yet a self-contained, reproducible game build**. The archived build scripts depend on the existing staged experiment directories, original game binaries, Python pefile/Capstone, the upstream lifter and a WASI SDK. Some paths are machine-specific. They are preserved for audit and migration, not presented as a one-command build.

Original game assets, binaries and generated code derived from game binaries are not included. Do not upload them to this repository. Browser delivery and authorization to distribute game assets must be handled separately.

See [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md), [provenance](docs/PROVENANCE.md) and the [current Node evidence](evidence/heap-reuse-node.json). The [prior browser evidence](evidence/lipsinc-entry-browser.json) predates the new native modules.

Editor DLL attach and all 40 native class registrations now complete. See current checkpoint.
