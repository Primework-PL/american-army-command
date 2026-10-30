# Karma text and parser progress — 2026-10-30

The original game now opens the locally supplied KarmaData/AAKarmaCharacters.ka for text reading. The file remains outside GitHub. To reproduce the local experiment, add this original file to the staged raw-files/KarmaData directory and its path to the local raw-files.json manifest; no distributable game package is included here.

## Implemented and tested

- Read-only CRT text streams translate CRLF to LF, preserve standalone CR, interpret CTRL-Z as EOF, and track EOF only after a read encounters the end. Position cookies preserve physical offsets for supported ftell/fseek round trips. Arbitrary text seeks fail explicitly; write modes remain unsupported. Binary reads retain their existing path.
- strchr searches unsigned byte characters, including NUL, with explicit bounds diagnostics.
- Fixed C-locale _pctype and __mb_cur_max are linked as data imports, not function callback tokens. Their incorrect relocation previously caused an out-of-bounds trap inside original XML parsing. The classification table uses ASCII flags and single-byte mode. No locale switching is claimed.
- strtod supports bounded finite decimal/exponent conversion, end-pointer updates and x87 double return through the existing harness. Hex, NaN/Inf, legacy D exponents, underflow/overflow and non-ASCII are explicitly unsupported. It is not a full MSVCR71 locale/errno implementation.
- Additional original Engine parser callbacks are translated from local binaries. Generated translation units and WASM remain local.

## Independent full-file verification

The original file has 234520 bytes with 5351 CRLF pairs. The read adapter produces 229169 bytes in 56 reads of at most 4096 bytes. SHA-256: f7c240730202b6cd28a554e14e3e79e45f15944dfe6639b9bb805ad368852011. This was compared byte-for-byte with a separate whole-file normalization. Run verify-karma-text.mjs with the local original file path. This check is not evidence that the original game parser completed.

## Scope

The original startup report records actual text-read calls, decimal conversions, data relocations and any open handle at interruption. A bounded PASS is not parser completion, physics initialization, Bridge rendering or an FPS measurement. Interrupted startup is restarted in a fresh WASM instance for every test.

References: https://learn.microsoft.com/en-us/cpp/c-runtime-library/file-translation-constants?view=msvc-170 and https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/strtod-strtod-l-wcstod-wcstod-l?view=msvc-170 . Modern documentation guides common semantics; legacy edge cases are not assumed identical.

## Verified checkpoint

Node fixed/live/tick-wrap and live-browser startup agree: 4 original reads totaling 16384 translated bytes, 895 decimal conversions, 21 integer conversions, 2 CRT data imports linked, 1 file handle still open at interruption. Parser completion remains false. Next boundary: UNTRANSLATED_GUEST_FUNCTION at 0x3332c50. The Engine translated-function count increased from 5408 to 5423 (15 functions including discovered callees).

strtol supports signed 32-bit ASCII conversion with bases 2–36 and base-0 prefix detection, and updates end pointers. Overflow is explicitly unsupported until errno semantics are implemented.
