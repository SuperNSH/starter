#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
pkg="$root/packages/remote-screen"
modules="$pkg/node_modules"
mkdir -p "$modules"

for name in nsh-query nsh-form; do
    short=${name#nsh-}
    target=""
    for dir in "$name" "$short"; do
        if [ -d "$root/../$dir/packages/$name" ]; then
            target="../../../../$dir/packages/$name"
            break
        fi
    done
    if [ -z "$target" ]; then
        echo "link-siblings: no checkout of $name next to $root (expected ../$name or ../$short with packages/$name inside)" >&2
        exit 1
    fi
    link="$modules/$name"
    if [ -L "$link" ] && [ "$(readlink "$link")" = "$target" ]; then
        continue
    fi
    rm -rf "$link"
    ln -s "$target" "$link"
    echo "link-siblings: $link -> $target"
done

if [ -f "$pkg/package.json" ]; then
    (cd "$pkg" && bun install)
fi
