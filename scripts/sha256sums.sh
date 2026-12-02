#!/usr/bin/env bash
# Write <dir>/SHA256SUMS for every file in dir (sha256sum's format: `sha256sum -c SHA256SUMS`
# checks a download). Uses shasum on macOS, which has no sha256sum.
#   scripts/sha256sums.sh <dir>
set -euo pipefail

dir="${1:?usage: $0 <dir>}"
cd "$dir"
if command -v sha256sum >/dev/null 2>&1; then sum=(sha256sum); else sum=(shasum -a 256); fi

files=()
for f in *; do
  [ -f "$f" ] && [ "$f" != SHA256SUMS ] && files+=("$f")
done
[ ${#files[@]} -gt 0 ] || { echo "no files in $dir" >&2; exit 1; }
"${sum[@]}" "${files[@]}" > SHA256SUMS
cat SHA256SUMS
