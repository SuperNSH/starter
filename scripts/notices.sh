#!/usr/bin/env bash
# Write THIRD_PARTY_NOTICES.md: the license of every Rust crate the app builds (cargo-about with
# about.toml, rendered by scripts/notices.mjs) and of the fonts in assets/fonts.
#   scripts/notices.sh [out]     default: THIRD_PARTY_NOTICES.md at the repository's root
# A crate whose license about.toml does not accept fails the run, so none ships unread.
set -euo pipefail

cd "$(dirname "$0")/.."
out="${1:-THIRD_PARTY_NOTICES.md}"

# Pinned: another cargo-about version may find, word and order licenses differently.
want="0.9.3"
about="${CARGO_ABOUT:-cargo-about}"
if ! command -v "$about" >/dev/null 2>&1; then
  echo "cargo-about not found: cargo install cargo-about --version $want --locked --features cli" >&2
  exit 1
fi
have="$("$about" --version | awk '{print $2}')"
if [ "$have" != "$want" ]; then
  echo "need cargo-about $want, found $have: cargo install cargo-about --version $want --locked --features cli --force" >&2
  exit 1
fi

app=$(sed -n 's/^  "name": *"\([^"]*\)".*/\1/p' nsh.json)
crate=$(sed -n 's/^name = "\([^"]*\)".*/\1/p' Cargo.toml | head -n 1)
json="$(mktemp)"
trap 'rm -f "$json"' EXIT
"$about" generate --locked --fail --format json > "$json"

# The backticks are Markdown, not command substitution.
# shellcheck disable=SC2016
{
  printf '# Third-party notices for %s\n\n' "$app"
  printf 'The app itself is under LICENSE. It includes the software and fonts below, under their own licenses.\n'
  printf 'Regenerate this file with `just notices`.\n\n'
  node scripts/notices.mjs "$json" "$crate"
  printf '## Fonts\n\n'
  for license in assets/fonts/*-OFL.txt; do
    font="$(basename "$license" -OFL.txt)"
    printf '### %s (OFL-1.1)\n\nUsed by: `assets/fonts/%s.ttf`\n\n```text\n' "$font" "$font"
    tr -d '\r' < "$license"
    printf '\n```\n\n'
  done
} > "$out"

echo "wrote $out"
