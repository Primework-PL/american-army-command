# Core continuation checkpoint

Original Bridge startup previously exhausted the default Node host call stack while traversing UObject references during garbage collection. A diagnostic run with a larger host stack reached missing Engine function 0x0313fc00, but that was not a browser solution. Removing dispatch frames and using tail calls did not resolve the default-stack failure.

Core now executes 1,844 translated functions through 7,751 explicit entry/resume routes. Guest calls push their original return address, then yield to a loop; returns still pop the guest stack. Calls into unconverted modules continue through the existing dispatcher. No original game success result is synthesized. Duplicate resume addresses are accepted only when the normalized original instruction blocks match; empty translations trap explicitly.

The transformation test runs 100,000 mutually nested guest frames on the default Node stack, exercising direct and indirect calls, post-call arithmetic, EBX preservation and stack balance. Shared-block checks distinguish equivalent unconditional transfers from changed operations.

The original engine reached 0x0313fc00 with fixed, live and wraparound clocks on the default Node stack. This is an explicitly incomplete initialization checkpoint. Entry is the sole verified completed Level. Bridge has 6,101 read calls totaling 24,916,988 bytes including repeated reads, from an 8,194,731-byte source package; this does not prove complete deserialization.

Build partitions preserve all original dispatch targets. Core continuation routing does not require WebAssembly tail-call instructions; the experimental tail-call option was removed. Local generated C, WASM and game assets are excluded from this repository.

No Bridge rendering, playable controls, multiplayer or FPS result is verified. The Node graphics backend remains a control-flow fixture, not a live GPU.

## Lifecycle translation follow-up

All 63 exported Core destructors, seven Core Destroy callbacks and 51 Engine Destroy callbacks now have translation coverage. Runtime-discovered internal functions were added as well. The current build contains 1,910 Core continuation functions and 7,996 entry/resume routes, with 8,708 Engine-extra functions. Compilation and dispatch coverage checks pass. Further startup tests are in progress; these counts do not establish Bridge completion.
