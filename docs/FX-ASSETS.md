# Effect and character asset dependency reads — 2026-10-30

Fixed-clock, live-clock and tick-wrap Node startup checks pass at the new exact boundary: `Module not loaded: C:\AA285\System\Gameplay`.

21 additional original packages were staged only after actual missing-file requests, with matching SHA-256 checks. These include effect textures and static meshes, equipment, character and environment textures, weapon models and sounds. All 32 tracked packages have positive original read counts and source sizes, now asserted by the harness. Individual byte counts and source hashes are in [evidence](../evidence/fx-assets-node.json).

The eight native game modules and 86 registered classes remain verified. Original initialization, Karma and LipSinc regression checks remain enabled. No new API behavior, renderer capability or synthetic module success was introduced. Partial package reads do not establish decoded textures, audio playback or rendered geometry. No Bridge gameplay or FPS measurement is available. Latest browser verification is pending.

Next: inspect and translate the requested original Gameplay.dll initialization and dependencies. Reproduction uses the existing staged local experiment: stage the listed original paths with stage-requested-file.py, then run test.mjs. Original assets and generated binary-derived artifacts remain excluded from this source snapshot. The expanded whole-file staging increases experiment memory usage; this is not yet a production browser asset-delivery design.
