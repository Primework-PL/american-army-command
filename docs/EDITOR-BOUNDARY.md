# Package loading reaches Editor dependency — 2026-10-30

Fixed-clock, live-clock and tick-wrap Node startup checks pass at the exact boundary `Module not loaded: C:\AA285\System\Editor`.

Seven additional originals were staged following observed missing-file requests, with SHA-256 verification: MedicTraining and Airborne sound packages, T_AAO_UI, M_AAO_Weapons, T_AAO_Weapons, T_AAO_Skins and T_AAO_Vehicles. Actual partial read counts and hashes are in [Node evidence](../evidence/editor-boundary-node.json). The harness asserts positive reads for all tracked packages. Existing eleven module/151 class, dependency, Karma and LipSinc checks remain enabled. All 15 independent adapter suites pass.

Read-only inspection of original Editor.dll shows preferred base 0x10200000, image size 1433600 bytes, 40 native class exports, and imports from Core, Engine, USER32, GDI32 and MSVCR71. None of these Editor classes are claimed registered at this checkpoint. Next inspect its original initialization path and dependencies before choosing the next bounded implementation step. A request for Editor.dll does not prove that editor UI is running or needed as the product interface.

Latest browser verification remains pending. Partial reads do not establish sound playback, decoded assets, menu rendering, Bridge gameplay, multiplayer or FPS. Reproduction requires the separately staged original packages and existing local test.mjs workflow. Original assets and generated binary-derived artifacts remain excluded from this source snapshot.
