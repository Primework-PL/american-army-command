# Original script startup checkpoint

Fixed, live and tick-wrap Node startup checks pass to `UNTRANSLATED_GUEST_FUNCTION at 0x30d35b0`. All assertions remain bounded-startup assertions. Browser verification is pending; no rendered Bridge, gameplay or FPS proof.

Added 354 exported Core script/event/state entries and 34 Engine collision query entries. All Core script seeds were checked against actual translated definitions, including shared Core units. Original execution passes InitExecution, ProcessEvent, zone/encroachment checks and PostBeginPlay, then logs Initialize scripting for Entry. These observations do not establish completed map initialization or gameplay. Engine-extra: 7345 functions; Paths: 1079; dispatch: 21481 targets.

Replaced the diagnostic history array shift per guest call with a fixed 32-entry ring, preserving chronological error snapshots. The test compares 10000 records with an independent sliding-array reference and checks snapshot isolation. Diagnostic limits stay at 200 million entries and 45 seconds. One run still hit the wall-clock guard in earlier package reads; a retry advanced, and the final three clock variants passed. Wall-time sensitivity remains; this is not a performance benchmark.

Added a bounded MSVCR71 vsprintf byte-string/integer subset after observing the literal Autodetecting CPU for SSE. Tests cover signed and unsigned values, hex/octal/pointer formatting, width/precision, guard bytes and explicit rejection of unsupported conversions. Floats, wide strings and other unsupported formats remain explicit errors. Signature/return reference: https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/vsprintf-vsprintf-l-vswprintf-vswprintf-l-vswprintf-l

Evidence: `evidence/script-startup-node.json`. Original assets, binaries and generated binary-derived code stay local. Next: continue original script initialization, reach the graphics/input paths, then verify original Bridge gameplay and measure actual frame performance.
