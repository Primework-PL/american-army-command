# Entry completion and Bridge browse checkpoint

Fixed, live and tick-wrap Node startup checks pass to the recorded missing asset: Textures/T_AA2_Stone.utx. This is still partial initialization, not playable-game success. No rendered Bridge, input gameplay, multiplayer or FPS proof; browser verification is pending.

A marker at both original UGameEngine::LoadMap return sites records the actual return value without changing it. The test requires exactly one completed return: a non-null Level whose outer package is Entry and whose pointer matches the original object registry. LoadMap is entered twice: Entry completes, and Bridge loading begins. The test also requires positive original reads from Maps/Bridge.aao (source 8194731 bytes, SHA256 58e66b551cd792d3d97214b62ecc44cbdbbce911ccc347ef11063fdab2fd56f2). This is not proof of complete Bridge deserialization or rendering.

The existing ArmyOps.exe Bridge startup input is retained. An explicit call to original appCmdLine after appInit verifies that the engine sees Bridge. Added 23 USound/FSoundData export seeds and observed Browse/level preparation functions.

Implemented qsort with real guest record pointers and full-record movement. A nested cdecl comparator saves/restores CPU state, checks callee-saved registers, stack cleanup, return address, x87 stack depth and SEH chain. Independent WASM-host-WASM tests exercise multi-record sorting, nested callbacks and rejection of ABI violations. Current game execution sorts one 60-byte record, so no comparator call is needed there; the multi-element callback path is proven by the controlled fixture, not this game checkpoint.

Fixed generated function banners incorrectly changing every compile chunk. A regression test includes banners, prepended functions and reordered input. A real subsequent Engine change compiled only compile-0316.c plus harness.c in about 18.6 seconds; this is build timing, not runtime FPS. Included header dependencies now invalidate the harness cache.

Evidence: evidence/bridge-browse-node.json. JavaScript adapter tests: npm test (21 suites). Local WASM callback test: work/aa-tools/bin/python work/input-probe/test-nested-compare.py. Build partition test: python3 work/input-probe/test-compile-chunks.py. Original game assets and generated binary-derived artifacts remain local.

Next: stage the observed original Bridge dependencies, continue original map loading, implement remaining graphics/input requirements, then verify walking on Bridge in the browser and measure performance.
