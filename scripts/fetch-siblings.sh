#!/usr/bin/env bash
set -euo pipefail

parent="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

fetch() {
    local name="$1" sha="$2" dir="$parent/$1"
    if [ -e "$dir" ]; then
        echo "fetch-siblings: $dir exists, left as it is"
        return
    fi
    git init --quiet "$dir"
    git -C "$dir" remote add origin "https://github.com/SuperNSH/$name.git"
    git -C "$dir" fetch --quiet --depth 1 origin "$sha"
    git -C "$dir" checkout --quiet FETCH_HEAD
    echo "fetch-siblings: $name at $(git -C "$dir" rev-parse --short HEAD)"
    if [ -f "$dir/package.json" ]; then
        (cd "$dir" && npm install --omit=dev --no-package-lock --no-audit --no-fund)
    fi
}

fetch query 8f8e9c00f14656b7a4267be3254465fea489a84f
fetch form 0cf4969732ae3417d84f4b6ecfc34b83313108ba
fetch secure-storage c2e95280688622de246878b5fb59f8ba8953e3dc
fetch microphone 26fb0046c6c3b4d8e74529ef21ac66543b131084
