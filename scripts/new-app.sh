#!/usr/bin/env bash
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

(cd "$root" && git ls-files -co --exclude-standard -z | while IFS= read -r -d '' file; do
    [ -e "$file" ] || continue
    mkdir -p "$dest/$(dirname "$file")"
    cp -p "$file" "$dest/$file"
done)

cd "$dest"

for dir in src/showcase/*/; do
    rm -rf "tests/$(basename "$dir").rs" "tests/$(basename "$dir")"
done
rm -rf src/showcase packages assets/canvas tests/vision tests/trace tests/fixtures docs/evidence \
    docs/upstream-drafts .zcode .github tools
rm -f i18n/{canvas,errors,gallery-1,gallery-2,overlays,system}.{en,zh-CN}.yml tests/i18n_*.rs
rm -f tests/showcase.rs tests/shell_showcase.rs \
    tests/smoke/controls.test.tsx \
    docs/STATUS.md docs/PROMPT.md docs/coverage.md docs/gpui-starter-parity.md \
    docs/nsh-0.5.0-migration.md docs/upstream-issues.md CHANGELOG.md \
    scripts/new-app.sh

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
# Dictation, the audio clip and the JPEG editor are demos: their libraries go with them.
edit("Cargo.toml", [
    ("re", r"^nsh-extra = [^\n]*\n", ""),
    ("re", r"^symphonia = [^\n]*\n", ""),
    ("re", r"^zune-jpeg = [^\n]*\n", ""),
])
edit("nsh.json", [
    ("text", "    \"speech\": true,\n", ""),
    ("re", r"    \"nsh-extra\": \{.*?\n    \},\n", ""),
])
edit("nsh.lock", [("re", r"    \{\n      \"name\": \"nsh-extra\",.*?\n    \},\n", "")])
edit("src/routes.rs", [
    ("text", "\nuse crate::showcase;\n", "\n"),
    ("text", "    Showcase(showcase::Route),\n", ""),
    ("text", "            Route::Showcase(route) => route.id(),\n", ""),
    ("text", "            Route::Showcase(route) => route.parent().map(Route::Showcase),\n", ""),
    ("text", "            Route::Showcase(route) => route.path(),\n", ""),
    ("text", "            other => showcase::Route::parse(other).map(Route::Showcase),\n", "            _ => None,\n"),
    ("re", r"impl From<showcase::Route> for Route \{.*?\n\}\n\n", ""),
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
    ("re", r"                if !\(name == \"src/pages/mod\.rs\" && top == \"showcase\"\) \{\n                    why = Some\(format!\(\"names `{top}`, which this folder may not import\"\)\);\n                \}\n            \} else if top == \"showcase\".*?\n            \} else if ", "                why = Some(format!(\"names `{top}`, which this folder may not import\"));\n            } else if "),
    ("text", " The showcase is exempt: it demonstrates the base components themselves.", ""),
])
edit("src/pages/mod.rs", [
    ("text", "            let debug = format!(\"{route:?}\");\n            let name = debug.trim_start_matches(\"Showcase(\").trim_end_matches(')');\n", "            let name = format!(\"{route:?}\");\n"),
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
    ("text", "    just test-tsx\n", ""),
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

scripts/rename.sh "$name" "$id"

cargo fmt --all

echo
echo "Made $name ($id) in $dest"
echo "Next: cd $dest && git init && just check && just test"
