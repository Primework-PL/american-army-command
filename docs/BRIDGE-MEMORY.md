# Bridge dependency and heap progress

Original AGP_Inventory is mapped at 0x12200000 with four initializers and one expected native class. Its original .u package and 18 further requested packages were staged locally with SHA-256 checks. No game files are included here.

The previous 192 MiB heap exhausted at 199,637,306 live bytes (alignment consumed the remaining capacity). The allocator now supports disjoint arenas: [0x04000000,0x10000000) and [0x14000000,0x24000000), totaling 448 MiB. The reserved DLL region remains excluded, module overlap is checked, and initial WASM memory is 576 MiB. Unit tests verify gap preservation, cross-arena realloc contents, overlap rejection, free accounting and exhaustion. All 22 adapter suites pass.

A subsequent original-engine run reached 300,000,001 diagnostic entries, with 217,369,050 live heap bytes and 191,475 file events. Recent reads advanced through the original A_AA2_AnimationsMil.ukx package; the 45-second deadline had not expired. This is an incomplete run, not a passing gameplay test. Entry remains the only previously verified completed map.

The next diagnostic budget is 600 million entries with the same 45-second deadline. The old expected missing-Stone boundary in test-core is deliberately not relabeled as success; full startup tests remain failing until a new reviewed checkpoint. Forty-five exported math constructors/assignments/comparisons have translation coverage. Further original functions are still being discovered.

No live browser rendering, Bridge completion, controls, multiplayer or FPS evidence exists at this checkpoint.

## Follow-up translation work

Original particle emitter initialization now covers all eight exported Initialize methods. Further runtime-discovered functions include engine/client/cache flush, garbage collection and window code. Bridge has not returned a completed Level; the diagnostic return list still contains only Entry. Core compilation now uses nine address partitions with exact metadata coverage. The recorded incremental build recompiled one Core partition plus the harness in approximately 13 seconds, not a game FPS result. The next original-engine run is pending.
