# DBAuth dependency startup — 2026-10-30

## Verified checkpoint

Default Node fixed-clock, live-clock and tick-wrap startup runs pass the bounded checkpoint. The original library entries return 1 with balanced stack/register/SEH state in dependency order libgmp, libdbauth, DBAuth.

| Module | Runtime base | Translated functions/blocks | Initializer verification | Native classes registered |
| --- | --- | ---: | --- | ---: |
| libgmp | 0x11b00000 | 46 | One original constructor entry plus successful original DLL return | 0 |
| libdbauth | 0x11600000 | 157 | One original constructor entry plus successful original DLL return | 0 |
| DBAuth | 0x11500000 | 924 | 148 original initterm callbacks completed | 26 |

The GNU-built libraries use constructor tables different from the Microsoft CRT tables. Their actual table entries are translated and traced; no constructor or DLL return is fabricated. All module mappings are relocated into non-overlapping guest address ranges. The preceding four game modules still initialize and register their 59 classes, for 85 verified native classes across these seven additional modules.

Original loading reads 53799 bytes from the 88413-byte DBAuth.u and 43290 bytes from the 61250074-byte S_AAO_NPC.uax. These are partial package reads, not decoded audio or successful authentication. Karma and all 47 LipSinc controller checks remain passing; Entry is still only partially read. The diagnostic counter reaches 47939333 entries under the unchanged 100-million/45-second limits. The build verifies coverage of 15000 dispatch targets.

## Compatibility additions

- Bounded MSVCRT cdecl support reuses the existing malloc, free, __dllonexit, memset and memcpy adapters. Other MSVCRT operations remain explicit failures; this is not a blanket alias of every CRT function or FILE layout.
- Fixed ASCII C-locale _pctype and __mb_cur_max data imports are linked for both GNU libraries, bringing the total verified CRT data imports to six. Karma's two Engine imports are reported separately.
- AddAtomA, FindAtomA and GetAtomNameA use a session-local process atom table separated from the existing emulated global atom table. Lookup does not create entries or increment reference counts. Name copying verifies bounds and NUL termination. Non-ASCII casing and short-buffer truncation are explicitly unsupported.
- A new independent test covers local/global isolation, case-insensitive non-mutating lookup, preserved names, integer atoms, NUL/guard bytes, invalid atoms and rejected short/out-of-bounds buffers. All 15 independent adapter suites pass.

The API behavior follows the bounded subset described in [Microsoft FindAtomA](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-findatoma) and [Microsoft GetAtomNameA](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-getatomnamea).

## Reproduction additions

Use the existing local prerequisites and build-game-modules.py/build-wasm.py workflow. Stage the original System/DBAuth.u and Sounds/S_AAO_NPC.uax with stage-requested-file.py. Original game files and generated binary-derived C/WASM/export maps remain excluded from the repository. This is still a source snapshot requiring the separately staged experiment, not a standalone distributable game.

## Remaining boundary and scope

`File content not loaded: Sounds/S_AAO_NPCCiv.uax`

Next stage that original sound package and continue the real dependency path. Browser control remains disabled, so the final browser rerun is unverified; gpu-init.html uses fresh data fetches and a DBAuth-versioned test import for that rerun. Node evidence is in evidence/dbauth-startup-node.json. No authentication-service success, network connection, rendered Bridge map, audio playback or 120 FPS is claimed.
