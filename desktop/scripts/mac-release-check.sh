#!/bin/zsh
# Checks a built AAO285.app the way Gatekeeper will: signature, hardened runtime, notarization ticket, assessment.
# Usage: scripts/mac-release-check.sh dist/mac-arm64/AAO285.app   (exit 0 = players see no "Apple could not verify")
set -u
APP=${1:-dist/mac-arm64/AAO285.app}
[ -d "$APP" ] || { echo "no app at $APP"; exit 2; }
echo "== codesign"; codesign -dv --verbose=2 "$APP" 2>&1 | grep -E "Authority|TeamIdentifier|flags|Identifier=" | head -6
codesign --verify --deep --strict --verbose=1 "$APP" 2>&1 | tail -1
echo "== notarization ticket"; xcrun stapler validate "$APP" 2>&1 | tail -1
echo "== Gatekeeper assessment"; spctl --assess --type execute -vv "$APP" 2>&1 | tail -2
spctl --assess --type execute "$APP" >/dev/null 2>&1 && { echo "RESULT: accepted - no Gatekeeper warning for players"; exit 0; }
echo "RESULT: rejected - players get 'Apple could not verify' until the app is signed with a Developer ID and notarized (docs/MAC-SIGNING.md)"; exit 1
