#!/usr/bin/env bash
# Install what `nsh package --target linux` needs on Debian or Ubuntu (24.04 and later):
# GTK 4.14+ and WebKitGTK 6.0 headers for the runner (nsh.json grants "webview"), D-Bus for
# the secret store and notifications, ALSA headers for the microphone and audio crates,
# clang and llvm for the crates that compile C.
# The build list is ci.yml's LINUX_PACKAGES; keep the two the same.
#   scripts/install-linux-deps.sh            build dependencies
#   scripts/install-linux-deps.sh --package  also the AppImage and metadata tools
set -euo pipefail

build=(dbus dbus-user-session libgtk-4-dev libwebkitgtk-6.0-dev libasound2-dev clang llvm)
# appimagetool is itself an AppImage, which needs FUSE 2 unless APPIMAGE_EXTRACT_AND_RUN=1;
# desktop-file-utils and appstream check the .desktop file and metainfo nsh package writes.
packaging=(file libfuse2t64 desktop-file-utils appstream)

pkgs=("${build[@]}")
if [ "${1:-}" = "--package" ]; then
  pkgs+=("${packaging[@]}")
elif [ -n "${1:-}" ]; then
  echo "usage: $0 [--package]" >&2
  exit 2
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "apt-get not found: this script is for Debian and Ubuntu. Install these, by your distribution's names:" >&2
  echo "  ${pkgs[*]}" >&2
  exit 1
fi

sudo=""
[ "$(id -u)" -eq 0 ] || sudo="sudo"
$sudo apt-get update -y
$sudo apt-get install -y --no-install-recommends "${pkgs[@]}"
echo "installed ${#pkgs[@]} packages: ${pkgs[*]}"
