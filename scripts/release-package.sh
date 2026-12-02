#!/usr/bin/env bash
# Package one target with `nsh package` and copy what ships into a dist directory under release
# names, <name>-<version>-<platform>.<ext>, the names `nsh update-manifest` reads for desktop
# update archives (platform as the updater names it: macos-aarch64, linux-x86_64, windows-x86_64).
#   scripts/release-package.sh <target> [dist] [-- <more nsh package flags>]
#   scripts/release-package.sh linux dist -- --format appimage
# Targets: macos linux windows android ios ios-simulator web. dist defaults to .nsh/release.
# BUILD sets --build; NOTICES names a file (THIRD_PARTY_NOTICES.md) copied into the web site.
# The web site is made a PWA (scripts/web-pwa.mjs) before it is archived; FAST=1 compresses quicker.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

target="${1:?usage: $0 <target> [dist] [-- nsh package flags]}"
shift
dist=".nsh/release"
if [ $# -gt 0 ] && [ "$1" != "--" ]; then dist="$1"; shift; fi
if [ "${1:-}" = "--" ]; then shift; fi

version="$(scripts/release-version.sh)"
name=$(sed -n 's/^  "name": *"\([^"]*\)".*/\1/p' nsh.json)
# nsh's own archive names keep only ASCII letters and digits of the name.
base="$(printf '%s' "$name" | LC_ALL=C sed 's/[^A-Za-z0-9]/-/g')-$version"

arch() {
  case "${RUNNER_ARCH:-}" in
    X64) echo x86_64; return ;;
    ARM64) echo aarch64; return ;;
  esac
  case "$(uname -m)" in
    arm64 | aarch64) echo aarch64 ;;
    x86_64 | amd64) echo x86_64 ;;
    *) uname -m ;;
  esac
}

work=".nsh/package/$target"
rm -rf "$work"
mkdir -p "$work" "$dist"
dist="$(cd "$dist" && pwd)"

args=(--target "$target" --out "$work")
[ -n "${BUILD:-}" ] && args+=(--build "$BUILD")
nsh package "${args[@]}" "$@"

shopt -s nullglob
# nsh writes the update archive (an app with "updater" in nsh.json) under the release name already.
updates=("$work/$base"-*.tar.gz "$work/$base"-*.zip)
# The first file matching a glob that is not one of the update archives.
first() {
  local f
  for f in "$@"; do
    case "$f" in "$work/$base"-*) continue ;; esac
    echo "$f"
    return
  done
}
need() { [ -n "$1" ] || { echo "nsh package left no $2 in $work" >&2; ls -la "$work" >&2; exit 1; }; }
zip_app() { ditto -c -k --keepParent "$1" "$2"; }

case "$target" in
  macos)
    app="$(first "$work"/*.app)"; need "$app" ".app"
    zip_app "$app" "$dist/$base-macos-$(arch).zip"
    ;;
  linux)
    tarball="$(first "$work"/*.tar.gz)"; need "$tarball" ".tar.gz"
    cp "$tarball" "$dist/$base-linux-$(arch).tar.gz"
    for image in "$work"/*.AppImage; do cp "$image" "$dist/$base-linux-$(arch).AppImage"; done
    for bundle in "$work"/*.flatpak; do cp "$bundle" "$dist/$base-linux-$(arch).flatpak"; done
    ;;
  windows)
    zip="$(first "$work"/*.zip)"; need "$zip" ".zip"
    cp "$zip" "$dist/$base-windows-$(arch).zip"
    for setup in "$work"/*-setup.exe; do cp "$setup" "$dist/$base-windows-$(arch)-setup.exe"; done
    for msix in "$work"/*.msix; do cp "$msix" "$dist/$base-windows-$(arch).msix"; done
    ;;
  android)
    found=""
    for apk in "$work"/*.apk; do cp "$apk" "$dist/$base-android.apk"; found=1; done
    for aab in "$work"/*.aab; do cp "$aab" "$dist/$base-android.aab"; found=1; done
    need "$found" ".apk or .aab"
    ;;
  ios)
    ipa="$(first "$work"/*.ipa)"
    if [ -n "$ipa" ]; then
      cp "$ipa" "$dist/$base-ios.ipa"
    else
      app="$(first "$work"/*.app)"; need "$app" ".ipa or .app"
      zip_app "$app" "$dist/$base-ios-unsigned.zip"
    fi
    ;;
  ios-simulator)
    app="$(first "$work"/*.app)"; need "$app" ".app"
    zip_app "$app" "$dist/$base-ios-simulator.zip"
    ;;
  web)
    site=""
    for dir in "$work"/*/; do [ -f "$dir/index.html" ] && site="${dir%/}"; done
    need "$site" "site directory with an index.html"
    [ -n "${NOTICES:-}" ] && cp "$NOTICES" "$site/"
    node scripts/web-pwa.mjs "$site"
    tar -czf "$dist/$base-web.tar.gz" -C "$work" "$(basename "$site")"
    (cd "$work" && zip -qr "$dist/$base-web.zip" "$(basename "$site")")
    ;;
  *)
    echo "unknown target '$target': macos linux windows android ios ios-simulator web" >&2
    exit 2
    ;;
esac

# bash 3.2, macOS's, calls an empty array unbound under set -u.
if [ ${#updates[@]} -gt 0 ]; then cp "${updates[@]}" "$dist/"; fi
echo "packaged $target $version into $dist:"
ls -la "$dist"
