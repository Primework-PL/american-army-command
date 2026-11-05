#!/bin/sh
# Builds aao285-ucc.exe (32-bit Windows console program) with llvm-mingw (i686). MAC: llvm-mingw in
# ~/Documents/AAC-dev-scratch/llvm-mingw (owner OK 5 Nov 2026); PC: any i686 mingw-w64 (TOOLS like desktop/xp/build.sh).
set -e;cd "$(dirname "$0")"
CC=${CC:-$(ls -d $HOME/Documents/AAC-dev-scratch/llvm-mingw/llvm-mingw-*/bin 2>/dev/null | tail -1)/i686-w64-mingw32-gcc}
$CC -O1 -municode -Wall -static -o aao285-ucc.exe aao285-ucc.c
ls -la aao285-ucc.exe
