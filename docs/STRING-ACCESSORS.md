# Original string accessors — 2026-10-30

Added original Core translation seeds: FString::GetCharArray 0x1003cc0, FArray::GetData 0x1003a50 and TArray<unsigned short> copy constructor 0x10115b0. No JavaScript replacement for their original behavior was introduced. Generated binary-derived C and WASM remain local.

Two independent calls through the WASM method harness validate empty/nonempty array descriptors: GetCharArray returns the array reference, GetData returns its data pointer, descriptor bytes remain unchanged, and the harness verifies stack, callee-saved registers, SEH and x87 balance. These are accessor tests; they do not claim Unicode conversion or full array-container coverage.

Original startup proceeds beyond all three functions to MSVCR71.dll!wcstombs. Each accessor is entered four times in the fixed startup report: two diagnostic calls and two later calls. Fixed/live/tick-wrap startup variants pass the explicit new boundary; live browser also passes both accessor checks and five format-query checks. Initialization remains PARTIAL. No game map, multiplayer or FPS proof.

Next: inspect the actual wcstombs request and implement its required bounded conversion semantics, including output size and error handling, before continuing.
