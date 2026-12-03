#!/usr/bin/env bash
set -euo pipefail

app="${1:?usage: $0 <App.app> <out.dmg>}"
out="${2:?usage: $0 <App.app> <out.dmg>}"
[ -d "$app" ] || { echo "$app is not an .app directory" >&2; exit 1; }
volume="$(basename "$app" .app)"

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
ditto "$app" "$stage/$(basename "$app")"
ln -s /Applications "$stage/Applications"

rm -f "$out"
hdiutil create -quiet -volname "$volume" -srcfolder "$stage" -fs HFS+ -format UDZO -ov "$out"
if [ -n "${MACOS_SIGN_IDENTITY:-}" ]; then
  codesign --force --timestamp --sign "$MACOS_SIGN_IDENTITY" "$out"
fi
hdiutil verify -quiet "$out"
echo "wrote $out"
