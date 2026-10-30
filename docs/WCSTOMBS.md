# Bounded wcstombs — 2026-10-30

The original game requested conversion of ../KarmaData\AAKarmaCharacters.ka with count=512. The adapter writes 33 ASCII bytes plus NUL and returns 33. Node fixed/live/tick-wrap and live browser startup reach the next untranslated Engine function 0x332584f. This does not prove Karma file loading or physics initialization.

The adapter deliberately supports only ASCII. It implements byte-count truncation, NUL only when space remains, zero count and null-destination size queries. It preflights the actual read/write ranges and leaves output unchanged on rejected requests. Non-ASCII stops explicitly: guest locale/code page and legacy MSVCR71 error/errno behavior have not been established. This is not a full Unicode/locale CRT implementation and does not substitute UTF-8 automatically. Invalid pointers are diagnostic errors rather than an emulation of native invalid-parameter handlers.

Tests cover conversion, guard bytes, exact-size truncation, empty input, size queries, zero count, source/destination bounds and non-ASCII rejection. Original startup records the conversion result; graphics status remains partial and Bridge/FPS remain unverified.

Reference for the general API contract (modern CRT documentation, not proof of all MSVCR71 edge cases): https://learn.microsoft.com/en-us/cpp/c-runtime-library/reference/wcstombs-wcstombs-l?view=msvc-170
