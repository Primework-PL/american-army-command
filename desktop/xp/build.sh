#!/bin/sh
# Builds AAO285-Classic.exe (Windows XP SP3 32-bit up to Windows 11) with i686 mingw-w64 (winlibs, msvcrt) and mbedTLS 3.6.
#   TOOLS=/c/Users/Konrad/tools sh build.sh        -> build/AAO285-Classic.exe
set -e
cd "$(dirname "$0")"
TOOLS=${TOOLS:-/c/Users/Konrad/tools}; MBED=${MBED:-$TOOLS/mbedtls-3.6.7}; export PATH="$TOOLS/mingw32/bin:$PATH"
CFLAGS="-O2 -ffunction-sections -fdata-sections -D_WIN32_WINNT=0x0501 -DWINVER=0x0501 -DUNICODE -D_UNICODE -I$MBED/include -Isrc -DMBEDTLS_USER_CONFIG_FILE=\"xp_mbedtls.h\" -march=i686 -fno-ident"
mkdir -p build/mbed
# mbedTLS once (objects kept in build/mbed)
if [ ! -f build/mbed/libmbed.a ]; then
 for f in "$MBED"/library/*.c; do o=build/mbed/$(basename "$f" .c).o; x=; [ "$(basename "$f")" = platform.c ] && x=-Dvsnprintf_s=xp_vsnprintf_s; gcc $CFLAGS $x -I"$MBED/library" -c "$f" -o "$o"; done
 ar rcs build/mbed/libmbed.a build/mbed/*.o
fi
windres -Isrc src/app.rc -O coff -o build/app.res
gcc $CFLAGS -municode -mwindows -static -Wl,--gc-sections -o build/AAO285-Classic.exe src/*.c build/app.res build/mbed/libmbed.a \
 -lws2_32 -lcomctl32 -lshell32 -lole32 -luuid -lgdiplus -lcomdlg32 -lpsapi -liphlpapi -ladvapi32 -lcrypt32 -lgdi32 -luser32 -lkernel32 -Wl,--major-subsystem-version,5,--minor-subsystem-version,1,--major-os-version,5,--minor-os-version,1
strip build/AAO285-Classic.exe
sh xpcheck.sh build/AAO285-Classic.exe
ls -la build/AAO285-Classic.exe
