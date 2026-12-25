#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
root=$(pwd)
[ "$(uname -s)" = Linux ] || { echo "linux-dev-icon.sh only runs on Linux" >&2; exit 1; }

id=$(sed -n 's/^  "id": *"\([^"]*\)".*/\1/p' nsh.json)
svg=$(sed -n 's/^    "linux": *"\([^"]*\.svg\)".*/\1/p' nsh.json)
[ -n "$id" ] && [ -f "$svg" ] || { echo "nsh.json needs \"id\" and an SVG \"icon.linux\"" >&2; exit 1; }

data="${XDG_DATA_HOME:-$HOME/.local/share}"
icons="$data/icons/hicolor"
mkdir -p "$icons/scalable/apps" "$data/applications"
cp "$svg" "$icons/scalable/apps/$id.svg"
python3 - "$svg" "$icons" "$id" <<'PY'
import os, sys
import gi
gi.require_version("GdkPixbuf", "2.0")
from gi.repository import GdkPixbuf

svg, icons, app_id = sys.argv[1:]
for size in (16, 24, 32, 48, 64, 128, 256, 512):
    folder = os.path.join(icons, f"{size}x{size}", "apps")
    os.makedirs(folder, exist_ok=True)
    image = GdkPixbuf.Pixbuf.new_from_file_at_size(svg, size, size)
    image.savev(os.path.join(folder, app_id + ".png"), "png", [], [])
PY
# why: GTK and GNOME Shell only rescan an icon theme when its top directory's mtime changes.
touch "$icons"

entry="$data/applications/$id.desktop"
if [ -f "$entry" ] && grep -q '^Icon=' "$entry" && ! grep -qE '^X-(NSH-Development|Starter-Icon)=true' "$entry"; then
    echo "kept $entry: it has its own icon"
    exit 0
fi

host=$(ls -t "$root"/target/debug/nsh-app-*-linux-host 2>/dev/null | head -n 1 || true)
if [ -n "$host" ]; then exec_line="\"$host\" %u"; else exec_line="nsh run --target linux \"$root\""; fi
schemes=$(sed -n '/^  "schemes": *\[/,/\]/p' nsh.json | sed -n 's/^    "\([^"]*\)".*/x-scheme-handler\/\1;/p' | tr -d '\n')

# why: `nsh run` writes this entry with no Icon= and rewrites any entry marked X-NSH-Development.
cat > "$entry" <<EOF
[Desktop Entry]
Type=Application
Name=$id
Exec=$exec_line
Icon=$id
StartupWMClass=$id
Terminal=false
NoDisplay=true
MimeType=$schemes
X-Starter-Icon=true
EOF
echo "wrote $entry"
