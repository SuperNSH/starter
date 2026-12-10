#!/usr/bin/env bash
set -euo pipefail

parent="$(cd .. && pwd)"

fetch() {
  local name="$1" repo="$2" sha="$3" dir="$parent/$1"
  rm -rf "$dir"
  git init --quiet "$dir"
  git -C "$dir" remote add origin "https://github.com/$repo.git"
  git -C "$dir" fetch --quiet --depth 1 origin "$sha"
  git -C "$dir" checkout --quiet FETCH_HEAD
  echo "$name at $(git -C "$dir" rev-parse --short HEAD)"
}

fetch nsh-query SuperNSH/query 290c2825eb348f62edfa71b9ad1cfc1cdc5036b8
fetch nsh-form SuperNSH/form b5a776f251e6644e82c48c2f05add85a865e21af

for name in nsh-query nsh-form; do
  (cd "$parent/$name" && npm install --omit=dev --no-package-lock --no-audit --no-fund)
done
