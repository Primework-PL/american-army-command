# Engine native script checkpoint

Fixed, live and tick-wrap Node startup checks pass to the explicitly bounded next original function `0x316c6d0` (ULevel::SingleLineCheck). Browser verification remains pending. No rendered Bridge, usable input, gameplay or measured FPS.

All 478 exported Engine native script entries are translated and build-asserted. Engine-extra now has 8553 functions; Paths 1087; dispatch covers 22697 targets. The translation safety cap changed from 8000 to 10000 for this explicit exported family; runtime limits remain 200 million entries and 45 seconds. Execution advances through native script calls, zone/volume setup and PostBeginPlay. Original tours.ini (55157 bytes) was staged locally; evidence records its hash and actual reads.

Legacy MSVCR71 swprintf uses dst, format, variadic arguments without a size parameter. The observed log bridge uses %hs. The adapter supports ASCII narrow strings, UTF-16 strings and literal percent; unsupported conversions/codepages fail explicitly. Guard and conversion tests pass.

Full Engine translation revealed MOVMSKPS. The local lifter extension extracts four sign bits, including negative zero/NaN, without changing flags. Generated C compiled to WASI WebAssembly passes 5120 cases across all 64 source/destination register pairs, 16 sign masks and five bit patterns, checking the full CPU state. Specification: https://www.intel.com/content/www/us/en/docs/dpcpp-cpp-compiler/developer-guide-reference/2026-0/move-mask-operators.html

Engine compilation is partitioned into 54 stable address ranges, retaining every original generated function body. Independent tests verify ordering, references, unchanged-file reuse and duplicate rejection. Full runtime checks after partitioning stop at the same boundary observed before partitioning. This improves the development build structure; no runtime FPS improvement is claimed. Original monolithic generated source remains the dispatch verifier's canonical input; exact partition/metadata equality is asserted before compiling.

Evidence: `evidence/engine-script-node.json`. The repository excludes game assets, binaries and generated binary-derived source/WASM. JavaScript adapters: npm test (20 suites). Additional local translator/build tests: work/aa-tools/bin/python work/input-probe/test-lift-movmskps.py and python3 work/input-probe/test-compile-chunks.py; they require the documented local lifter/SDK setup.

Next: continue collision/script initialization, reach actual graphics and input, verify original Bridge in-browser and then measure frame performance.
