#!/usr/bin/env bash
# Wrap a packaged .app in a compressed disk image with an Applications link to drag it onto.
#   scripts/macos-dmg.sh <App.app> <out.dmg>
# With MACOS_SIGN_IDENTITY set ("Developer ID Application: ..."), the image is signed too, which
# notarization of the image needs. hdiutil never mounts the image, so nothing opens on screen.
set -euo pipefail

app="${1:?usage: $0 <App.app> <out.dmg>}"
out="${2:?usage: $0 <App.app> <out.dmg>}"
[ -d "$app" ] || { echo "$app is not an .app directory" >&2; exit 1; }
volume="$(basename "$app" .app)"

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
# ditto keeps the bundle's symlinks, modes and extended attributes, which the signature covers.
ditto "$app" "$stage/$(basename "$app")"
ln -s /Applications "$stage/Applications"

rm -f "$out"
hdiutil create -quiet -volname "$volume" -srcfolder "$stage" -fs HFS+ -format UDZO -ov "$out"
if [ -n "${MACOS_SIGN_IDENTITY:-}" ]; then
  codesign --force --timestamp --sign "$MACOS_SIGN_IDENTITY" "$out"
fi
hdiutil verify -quiet "$out"
echo "wrote $out"
