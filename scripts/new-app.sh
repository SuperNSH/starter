#!/usr/bin/env bash
# Makes a new app from this starter: a copy without the demo screens, under
# its own name and id.
#
#   scripts/new-app.sh <directory> <name> <id>
#   scripts/new-app.sh ../acme acme com.acme.app
#
# The copy keeps the app's own screens (Home, Items, Sign in, Settings,
# Diagnostics), the shell, the store, the services with the fake API the
# Items page reads, the nsh-query and nsh-form dependencies, the ui library
# and the native code. Its phone tabs are Home, Items and Settings. It
# drops src/showcase, the demo tests, the remote-screen package and this
# starter's build records. Run the gates in the copy afterwards:
# `just check && just test`.
set -euo pipefail

die() {
    echo "error: $*" >&2
    exit 1
}

[ $# -eq 3 ] || die "usage: scripts/new-app.sh <directory> <name> <id>"
dest="$1"
name="$2"
id="$3"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

[ ! -e "$dest" ] || die "$dest already exists"
mkdir -p "$dest"
dest="$(cd "$dest" && pwd)"

# 1. Copy what git tracks or would track; build output and caches stay behind.
(cd "$root" && git ls-files -co --exclude-standard -z | while IFS= read -r -d '' file; do
    [ -e "$file" ] || continue
    mkdir -p "$dest/$(dirname "$file")"
    cp -p "$file" "$dest/$file"
done)

cd "$dest"

# 2. Drop the demo screens and everything only they used. Each screen
#    folder under src/showcase has its tests/<folder>.rs.
for dir in src/showcase/*/; do
    rm -rf "tests/$(basename "$dir").rs" "tests/$(basename "$dir")"
done
rm -rf src/showcase packages assets/canvas tests/vision tests/trace tests/fixtures docs/evidence \
    docs/upstream-drafts .zcode .github tools
# The showcase's language pairs and every language test (each opens a showcase screen);
# i18n/pages.*.yml stays: Home and Diagnostics read it.
rm -f i18n/{canvas,errors,gallery-1,gallery-2,overlays,system}.{en,zh-CN}.yml tests/i18n_*.rs
rm -f nsh.lock tests/showcase.rs tests/shell_showcase.rs \
    tests/smoke/controls.test.tsx \
    docs/STATUS.md docs/PROMPT.md docs/coverage.md docs/gpui-starter-parity.md \
    docs/nsh-0.5.0-migration.md docs/upstream-issues.md CHANGELOG.md \
    scripts/new-app.sh

# 3. Unhook them from the files that named them. Each edit must find its
#    text: the script stops if the starter drifted from what it expects.
python3 -I - <<'PY'
import os, re, sys

# UTF-8 and LF whatever the machine's defaults (Windows has others).
def read(path):
    with open(path, encoding="utf-8") as file:
        return file.read()

def write(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as file:
        file.write(text)

def edit(path, steps):
    text = read(path)
    for kind, old, new in steps:
        if kind == "text":
            if old not in text:
                sys.exit(f"new-app: {path} no longer contains:\n{old}")
            text = text.replace(old, new)
        else:
            text, count = re.subn(old, new, text, flags=re.M | re.S)
            if count == 0:
                sys.exit(f"new-app: {path} no longer matches: {old}")
    write(path, text)

edit("src/lib.rs", [("text", "#[forbid(unsafe_code)]\npub mod showcase;\n", "")])
# Dictation is a demo: its module and grant go with it.
edit("Cargo.toml", [("re", r"^nsh-extra = [^\n]*\n", "")])
edit("nsh.json", [
    ("text", "    \"speech\": true,\n", ""),
    ("re", r",\n  \"dependencies\": \{.*?\n  \}\n\}", "\n}"),
])
edit("src/routes.rs", [
    ("text", "\nuse crate::showcase;\n", "\n"),
    ("re", r"    /// One of the demo screens.*?    Showcase\(showcase::Route\),\n", ""),
    ("text", "            Route::Showcase(route) => route.id(),\n", ""),
    ("text", "            Route::Showcase(route) => route.parent().map(Route::Showcase),\n", ""),
    ("text", "            Route::Showcase(route) => route.path(),\n", ""),
    ("text", "            other => showcase::Route::parse(other).map(Route::Showcase),\n", "            _ => None,\n"),
    ("re", r"impl From<showcase::Route> for Route \{.*?\n\}\n\n", ""),
    ("text", "//! May import: nothing of the app, except the showcase's own route enum.\n", "//! May import: nothing of the app.\n"),
])
edit("src/pages/mod.rs", [
    ("text", "use crate::showcase;\n", ""),
    ("text", "            Route::Showcase(route) => route.page(),\n", ""),
    ("text", "        list.extend(showcase::SIDEBAR.iter().copied().map(Route::Showcase));\n", ""),
    ("text", "        list.extend(showcase::TABS.iter().copied().map(Route::Showcase));\n        list.push(Route::Items);\n", "        list.push(Route::Items);\n        list.push(Route::Settings);\n"),
    ("text", "        list.extend_from_slice(showcase::HOME_ROWS);\n", ""),
])
edit("i18n/pages.en.yml", [("text", "home.intro: \"Everything the boilerplate demonstrates, one page each.\"", "home.intro: \"Every page of the app.\"")])
edit("i18n/pages.zh-CN.yml", [("text", 'home.intro: "模板演示的所有内容，每项一页。"', "home.intro: \"应用的每个页面。\"")])
edit("tests/architecture.rs", [
    ("text", "    (\"src/routes.rs\", &[\"showcase\"]),\n", "    (\"src/routes.rs\", &[]),\n"),
    ("text", "    for group in [\"pages\", \"showcase\"] {", "    for group in [\"pages\"] {"),
    ("text", "    let demo_sections = sections(\"showcase\");\n", ""),
    ("re", r"    \(\n        \"src/showcase/\",\n.*?\n    \),\n", ""),
    ("text", "(`pages`, `showcase`)", "(`pages`)"),
    ("re", r"                // The one junction: the page table lists the showcase's screens\..*?\} else if top == \"showcase\".*?\n            \} else if ", "                why = Some(format!(\"names `{top}`, which this folder may not import\"));\n            } else if "),
    ("text", " The showcase is exempt: it demonstrates the base components themselves.", ""),
])
edit("src/native/mod.rs", [("text", "`pages`, `showcase` or\n//! `shell`.", "`pages` or\n//! `shell`.")])
edit("src/store/mod.rs", [("text", "`pages`,\n//! `showcase` or `shell`.", "`pages`\n//! or `shell`.")])
edit("src/pages/mod.rs", [
    ("re", r"            // `Showcase\(DataDevtools\)`.*?trim_end_matches\('\)'\);\n", "            let name = format!(\"{route:?}\");\n"),
])
edit("tests/home.rs", [("text", "Everything the boilerplate demonstrates, one page each.", "Every page of the app.")])
edit("tests/smoke/app.test.tsx", [("text", "Everything the boilerplate demonstrates, one page each.", "Every page of the app.")])
keep = {"items", "items_detail", "sign_in", "settings", "diagnostics"}
lines = read("tests/smoke/pages.test.tsx").split("\n")
seen = set()
kept = []
for line in lines:
    found = re.match(r'  \{ id: "page-([a-z_]+)", marker: ', line)
    if found and found.group(1) not in keep:
        continue
    if found:
        seen.add(found.group(1))
    kept.append(line)
if seen != keep:
    sys.exit(f"new-app: tests/smoke/pages.test.tsx lost its own pages: {sorted(keep - seen)}")
write("tests/smoke/pages.test.tsx", "\n".join(kept))
edit("justfile", [
    ("re", r"^# TSX package gate in packages/remote-screen.*?nsh test\n\n", ""),
    ("text", "    just test-tsx\n", ""),
    ("re", r"^# Make a new app from this starter.*?\n\n", ""),
])
uses = False
for top in ("src", "tests"):
    for folder, _, names in os.walk(top):
        for file in names:
            if file.endswith(".rs") and "tungstenite" in read(os.path.join(folder, file)):
                uses = True
if not uses:
    edit("Cargo.toml", [
        ("re", r"^\[target\.'cfg\(not\(target_arch = \"wasm32\"\)\)'\.dependencies\]\ntungstenite = [^\n]*\n\n", ""),
    ])
for path in ("i18n/en.yml", "i18n/zh-CN.yml"):
    lines = [line for line in read(path).split("\n") if not line.startswith("platform.")]
    write(path, "\n".join(lines))
# The map and the docs: lines about the showcase go.
for path in ("AGENTS.md", "docs/architecture.md", "README.md", "tests/shell.rs"):
    try:
        lines = read(path).split("\n")
    except FileNotFoundError:
        continue
    write(path, "\n".join(line for line in lines if "showcase" not in line.lower()))
PY

# 4. The new name and id, everywhere they live.
scripts/rename.sh "$name" "$id"

# 5. Formatting can shift with the name's length.
cargo fmt --all

echo
echo "Made $name ($id) in $dest"
echo "Next: cd $dest && git init && just check && just test"
