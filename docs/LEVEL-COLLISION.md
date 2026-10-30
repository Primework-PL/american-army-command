# Level post-load and collision checkpoint

Node fixed, live and tick-wrap startup checks pass to the explicitly bounded next missing original function `0x10093f0`. This is not playable-game success. Browser verification remains pending; no rendered Bridge, input gameplay or FPS measurement.

Translated the exported XInterface constructors, 18 Core coordinate/matrix functions and 37 Engine post-load/material-size entries, followed by observed particle and collision calls. Engine-extra now has 7167 functions, Paths 644 and XInterface 1373. Global dispatch coverage is 20867 targets.

Fixed the Core wide-array coverage assertion to include definitions already owned by other Core compilation units. The global dispatch verifier still requires actual unique definitions and routes.

The original level loader called GLog vtable slot +4, which the harness had left null. Original Core vtable and disassembly identify this as FOutputDevice::Flush at 0x10031e0 (a return-only base implementation). The adapter records logs synchronously; it now uses that original method. Execution advances into SetActorCollision, AddActor and collision bounds. This does not yet prove working collision simulation.

Evidence: `evidence/level-collision-node.json`. Original game binaries/assets and generated binary-derived code remain local. Next: continue original collision initialization, then reach and implement the actual graphics/input requirements, verify Bridge in a browser and measure performance.
