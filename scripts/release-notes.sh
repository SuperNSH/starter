#!/usr/bin/env bash
# Print the release notes of a version: its section of CHANGELOG.md (`## [1.2.0] - date` up to
# the next `## [`), or a one-line fallback when it has none. The release's text and the update
# manifest's --notes, which the app shows in Settings > Updates.
#   scripts/release-notes.sh 1.2.0 > notes.md
set -euo pipefail

cd "$(dirname "$0")/.."
version="${1:?usage: $0 <version>}"

notes="$(awk -v v="$version" '
  /^## \[/ { if (found) exit; if (index($0, "## [" v "]") == 1) { found = 1; next } }
  found { print }
' CHANGELOG.md | sed -e '/./,$!d')"

if [ -n "$notes" ]; then
  printf '%s\n' "$notes"
else
  echo "CHANGELOG.md has no section for $version" >&2
  printf 'Version %s.\n' "$version"
fi
