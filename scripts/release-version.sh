#!/usr/bin/env bash
# Print the version a release builds: the tag (v1.2.3) or the given string, without the v.
# Fails unless it is X.Y.Z (with an optional -pre suffix) and equal to nsh.json's "version",
# because every package and update archive is named after nsh.json's.
#   scripts/release-version.sh v1.2.3      -> 1.2.3
#   scripts/release-version.sh             -> nsh.json's version
set -euo pipefail

cd "$(dirname "$0")/.."
manifest_version=$(sed -n 's/^  "version": *"\([^"]*\)".*/\1/p' nsh.json)
[ -n "$manifest_version" ] || { echo "nsh.json has no top-level \"version\"" >&2; exit 1; }

raw="${1:-$manifest_version}"
raw="${raw#refs/tags/}"
version="${raw#v}"

if ! [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "'$raw' is not a version like v1.2.3" >&2
  exit 1
fi
if [ "$version" != "$manifest_version" ]; then
  echo "releasing $version but nsh.json says $manifest_version: raise \"version\" in nsh.json first" >&2
  exit 1
fi
echo "$version"
