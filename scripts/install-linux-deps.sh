#!/usr/bin/env bash
set -euo pipefail

build=(dbus dbus-user-session libgtk-4-dev libwebkitgtk-6.0-dev libasound2-dev clang llvm)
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
