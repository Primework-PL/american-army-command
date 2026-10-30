# Original effects module startup — 2026-10-30

Fixed-clock, live-clock and tick-wrap Node startup checks pass. AGP_Effects is relocated to 0x11c00000 (image size 0x6000); 81 original functions are translated. The original DLL returns 1 with balanced ABI, all four initializer callbacks complete, and its one native class is registered. Eight game modules now initialize with 86 registered native classes. Dispatch coverage verifies 15081 targets.

The initializer range was verified from the original CRT call passing RVA 0x4000 through 0x4014. Existing dependency, CRT, Karma and LipSinc checks remain enabled. No compatibility stub or synthetic success was added for this module.

Additional local originals staged with SHA-256 verification: Sounds/S_AAO_NPCCiv.uax, Sounds/S_AA2_AircraftRadio.uax and System/AGP_Effects.u. Evidence reports actual partial reads; this does not demonstrate sound decoding or rendering. Game files and generated binary-derived output are excluded from GitHub.

Current exact boundary: `File content not loaded: Textures/T_AA2_FX.utx`.

Continue by staging that requested original texture package and running the existing startup harness. Reproduction requires the separately staged local original assets and build prerequisites described by previous checkpoints; the repository is not a standalone game. Latest browser verification remains pending. No rendered effects, Bridge gameplay, network or 120 FPS result is claimed.

See [Node evidence](../evidence/effects-startup-node.json). Run `npm test` for the 15 adapter suites and `node work/input-probe/test.mjs` in the staged experiment for the startup checks.
