# aao285-ucc: the game's own UnrealScript compiler without UCC.exe

AA 2.8.5 ships Editor.dll (the script compiler) but no UCC.exe. `aao285-ucc.exe` is a minimal UCC: it loads Core.dll,
makes the host objects appInit needs (allocator, log, error, console: slot layouts read from Core.dll and ArmyOps.exe),
borrows the game's own config cache (ArmyOps.exe mapped as an image, its FConfigCacheIni factory at RVA 0xC280, imports
bound by hand because Wine does not bind an .exe loaded as a library) and runs a commandlet, e.g. `make`.

Shipped packages have their script text stripped, so before `make` the tool loads the EditPackages that already have a
.u, marks their classes parsed + compiled (UClass::ClassFlags at +0x4A8, 0x10 | 0x02) and, in its own process only,
keeps Editor.dll from resetting those flags (two 7-byte `and [reg+0x4a8], ...` instructions at RVA 0x87753 and 0x87C7A,
checked byte for byte before patching). Only packages without a .u are parsed and compiled. Game files are not changed.

Use (in a COPY of the game's System folder, with `EditPackages=<New>` added under [Editor.EditorEngine] in ArmyOps.ini
and the sources in `../<New>/Classes/*.uc`):

    aao285-ucc.exe make -noforcenative

MAC: runs under the Mac runtime's Wine (scratch prefix, `~/Documents/AAC-dev-scratch/ucc`). First success 5 Nov 2026:
`AAO285UI.u` (AAOHello, 4 lines) compiled and saved.


Native font-cache regression check (test package only):

1. Build the UI normally with `work/input-probe/game-ui/build.py --layout-fixture` and
   preserve the resulting runtime package.
2. Copy both `.uc` files from `work/input-probe/game-ui/tests/` into the scratch
   `AAO285UI/Classes` directory. Remove only the scratch `System/AAO285UI.u` and run
   `aao285-ucc.exe make -noforcenative` there.
3. Require the compiler's `Success: Compiled` line, then run
   `aao285-ucc.exe AAO285UI.AAOTypeCacheTest`. Require
   `PASS native font cache: 6851 checks` and no `Error: font cache` lines.
4. Restore the preserved runtime package and remove the two test classes from scratch.
   Never ship the package containing the test commandlet.

The helper subclass exposes inherited glyph metrics because this compiler rejects
cross-class access to the full 4560-byte `Advance` array. The checks run the actual
compiled cache methods, including deliberate coverage collisions and changed tracking.
A zero process exit alone is insufficient: this UCC wrapper can return zero after some
compiler failures, so always inspect the explicit success/PASS lines.
