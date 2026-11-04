#!/bin/bash
# Builds the AAO285 Mac runtime archive (the tested macOS runtime for the original ArmyOps.exe, see README.md here and
# docs/MAC-WINE-TEST.md "Step 4") from already downloaded / built parts. Nothing is downloaded or installed.
#
#   desktop/mac-runtime/build-runtime.sh --wine-app "<dir>/Wine Devel.app" --kk-dir <dir> --dxvk-dir <dxvk-2.6.2> [--out <dir>]
#   (or --wine-tar wine-devel-11.21-osx64.tar.xz instead of --wine-app: checked against its published SHA-256 and unpacked)
#
# Output: <out>/aao285-mac-runtime-<ver>.tar.xz (default out: desktop/dist) plus a .sha256 next to it.
# Every input is checked against the SHA-256 below; a mismatch stops the build.
set -euo pipefail
VERSION=11.21-1
WINE_TAR_SHA=9909b486657e10ab66c7279371ae1f990345b596b3b1b3a0cf21f28af24fa0ce
KK_SHA=5707666f2adb1a24dbfce1864250822c11c4f35e32ca2a386a3ea38c9abb8fef
D3D9_SHA=00bc142e98ddad1e334a4d88fa630038e092b0758b3d79e295172b181a4c772d
HERE="$(cd "$(dirname "$0")" && pwd)"; DESKTOP="$(dirname "$HERE")"
OUT="$DESKTOP/dist"; WINE_APP=""; WINE_TAR=""; KK=""; DXVK=""
while [ $# -gt 0 ]; do case "$1" in
 --wine-app) WINE_APP="$2"; shift 2;; --wine-tar) WINE_TAR="$2"; shift 2;;
 --kk-dir) KK="$2"; shift 2;; --dxvk-dir) DXVK="$2"; shift 2;; --out) OUT="$2"; shift 2;;
 *) echo "unknown option $1"; exit 2;; esac; done
[ -n "$KK" ] && [ -n "$DXVK" ] && { [ -n "$WINE_APP" ] || [ -n "$WINE_TAR" ]; } || { sed -n 2,9p "$0"; exit 2; }
sha(){ shasum -a 256 "$1" | awk '{print $1}'; }
need(){ local got; got=$(sha "$1"); [ "$got" = "$2" ] || { echo "SHA-256 mismatch: $1 ($got, expected $2)"; exit 1; }; echo "ok  $2  $1"; }

NAME="aao285-mac-runtime-$VERSION"; WORK="$OUT/$NAME.work"; STAGE="$WORK/$NAME"
rm -rf "$WORK"; mkdir -p "$STAGE"
if [ -n "$WINE_TAR" ]; then need "$WINE_TAR" "$WINE_TAR_SHA"; tar -xJf "$WINE_TAR" -C "$WORK"; WINE_APP="$WORK/Wine Devel.app"; fi
WINE="$WINE_APP/Contents/Resources/wine"
[ -x "$WINE/bin/wine" ] || { echo "no wine in $WINE_APP"; exit 1; }
"$WINE/bin/wine" --version | grep -qx 'wine-11.21' || { echo "not wine 11.21"; exit 1; }
need "$KK/libvulkan_kosmickrisp.dylib" "$KK_SHA"
need "$DXVK/x32/d3d9.dll" "$D3D9_SHA"

# Wine without wine-gecko (no HTML engine needed: 207 MB less); everything else as built by Gcenx
rsync -a --exclude 'share/wine/gecko' "$WINE/" "$STAGE/wine/"
mkdir -p "$STAGE/vulkan" "$STAGE/dxvk/x32" "$STAGE/LICENSES"
cp "$KK/libvulkan_kosmickrisp.dylib" "$STAGE/vulkan/"
printf '{"file_format_version":"1.0.0","ICD":{"library_path":"./libvulkan_kosmickrisp.dylib","api_version":"1.3.0"}}\n' > "$STAGE/vulkan/kosmickrisp_icd.json"
cp "$DXVK/x32/d3d9.dll" "$STAGE/dxvk/x32/"
cp "$HERE/licenses/"* "$STAGE/LICENSES/"
xattr -cr "$STAGE" 2>/dev/null || true
MONO=$(ls "$STAGE/wine/share/wine/mono" | head -1)
cat > "$STAGE/runtime.json" <<EOF
{"format":1,"version":"$VERSION","wine":"11.21","wineMono":"${MONO#wine-mono-}","dxvk":"2.6.2","kosmickrisp":"f703efcde5c38db31aa5da2a9700adc8138f7201",
 "arch":"x86_64 (Rosetta 2) on Apple silicon","wine_bin":"wine/bin/wine","icd":"vulkan/kosmickrisp_icd.json","d3d9":"dxvk/x32/d3d9.dll","d3d9Sha256":"$D3D9_SHA",
 "env":{"KK_ENABLE_PLACED_MAPS":"1","WINEDLLOVERRIDES":"d3d9=n,b","WINEDEBUG":"-all"},"windowsVersion":"winxp"}
EOF
# per-file SHA-256 for Repair (regular files; symlinks are re-created by extracting again)
(cd "$STAGE" && find . -type f ! -name MANIFEST.sha256 -print0 | sort -z | xargs -0 shasum -a 256 | sed 's#  \./#  #') > "$WORK/MANIFEST.sha256"
mv "$WORK/MANIFEST.sha256" "$STAGE/MANIFEST.sha256"
echo "staged: $(du -sh "$STAGE" | cut -f1) in $(find "$STAGE" -type f | wc -l | tr -d ' ') files"

ARCHIVE="$OUT/$NAME.tar.xz"; rm -f "$ARCHIVE"
# bsdtar (macOS) with liblzma: level 9, all cores; no AppleDouble / xattrs in the archive
(cd "$WORK" && COPYFILE_DISABLE=1 tar --no-mac-metadata --no-xattrs --options 'xz:compression-level=9,xz:threads=0' -cJf "$ARCHIVE" "$NAME")
S=$(sha "$ARCHIVE"); echo "$S  $NAME.tar.xz" > "$ARCHIVE.sha256"
rm -rf "$WORK"
echo "archive: $ARCHIVE"; echo "size:    $(stat -f %z "$ARCHIVE") bytes"; echo "sha256:  $S"
echo "latest.json: \"macRuntime\":\"https://aao285.gg/downloads/$NAME.tar.xz\",\"macRuntimeVersion\":\"$VERSION\",\"macRuntimeSha256\":\"$S\",\"macRuntimeSize\":$(stat -f %z "$ARCHIVE")"
