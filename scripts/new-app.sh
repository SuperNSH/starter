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
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"

[[ "$name" =~ ^[a-z][a-z0-9]*(-[a-z0-9]+)*$ ]] || die "name '$name' must be kebab-case"
[[ "$id" =~ ^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$ ]] || die "id '$id' must be reverse-DNS like com.example.app, no hyphens"
[ ! -e "$dest" ] || die "$dest already exists"
parent="$(cd "$(dirname "$dest")" && pwd -P)" || die "the parent folder of $dest must exist"
dest="$parent/$(basename "$dest")"
case "$dest/" in
    "$root"/*) die "$dest is inside the starter; choose a folder outside it" ;;
esac
mkdir "$dest"

(cd "$root" && git ls-files -co --exclude-standard -z | while IFS= read -r -d '' file; do
    [ -e "$file" ] || continue
    mkdir -p "$dest/$(dirname "$file")"
    cp -p "$file" "$dest/$file"
done)

cd "$dest"

python3 -I - <<'PY'
import os, re, shutil, sys

def read(path):
    with open(path, encoding="utf-8") as file:
        return file.read()

def write(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as file:
        file.write(text)

def must(path, pattern, new, flags=re.M):
    text, count = re.subn(pattern, new, read(path), flags=flags)
    if count == 0:
        sys.exit(f"new-app: {path} no longer matches: {pattern}")
    write(path, text)

def drop(*paths):
    for path in paths:
        if os.path.isdir(path):
            shutil.rmtree(path)
        elif os.path.exists(path):
            os.remove(path)

demos = sorted(d for d in os.listdir("src/showcase") if os.path.isdir(os.path.join("src/showcase", d)))
any_demo = "|".join(map(re.escape, demos))
clear_names = "|".join(d for d in demos if d not in ("system", "platform", "errors", "audio", "canvas", "motion", "music", "overlays", "analytics", "shaders", "tutorial"))

drop("tests/vision", "tests/trace")
tests = {}
for folder, dirs, names in os.walk("tests"):
    dirs[:] = [d for d in dirs if d not in (".nsh", "node_modules")]
    for name in names:
        path = os.path.join(folder, name).replace(os.sep, "/")
        tests[path] = read(path) if name.endswith((".ts", ".tsx")) else ""

named = re.compile(
    rf"""(?:page|nav|tab)-(?:{any_demo})(?:_\w+)?\b|nsh-starter://(?:{any_demo})\b|["'](?:{clear_names})(?:/[\w/]+)?["']"""
)
gone_prefixes = ("src/showcase", "assets/canvas", "assets/music", "packages/")
removed = set()

def broken(path, text):
    for spec in re.findall(r"""["'](\.\.?/[^"'\n]*)["']""", text):
        target = os.path.normpath(os.path.join(os.path.dirname(path), spec)).replace(os.sep, "/")
        if target.startswith(gone_prefixes):
            return True
        if any(target + end in removed for end in ("", ".ts", ".tsx", "/index.ts", "/index.tsx")):
            return True
    return path != "tests/smoke/pages.test.tsx" and bool(named.search(text))

changed = True
while changed:
    changed = False
    for path, text in tests.items():
        if path not in removed and broken(path, text):
            removed.add(path)
            changed = True
removed.add("tests/smoke/controls.test.tsx")

changed = True
while changed:
    changed = False
    for path in tests:
        if path in removed or re.search(r"\.test\.tsx?$", path):
            continue
        stem = os.path.basename(path).split(".")[0]
        used = re.compile(rf"""/{re.escape(stem)}(?:\.\w+)?["']""")
        if not any(used.search(text) for other, text in tests.items() if other != path and other not in removed):
            removed.add(path)
            changed = True
drop(*removed)

drop(
    "src/showcase", "ext/starter-media", "packages", "assets/canvas", "assets/music",
    "legacy", "tools", "site-docs", ".github", ".zcode",
    "docs/evidence", "docs/reviews", "docs/upstream-drafts", "docs/STATUS.md", "docs/PROMPT.md",
    "docs/coverage.md", "docs/gpui-starter-parity.md", "docs/nsh-0.5.0-migration.md",
    "docs/upstream-issues.md", "CHANGELOG.md", "CONTRIBUTING.md",
    "scripts/new-app.sh", "scripts/link-siblings.sh", "scripts/fetch-siblings.sh",
)

pages = "src/app/pages.ts"
text = read(pages)
idents = []
for found in re.finditer(r'^import \{ ([^}]*) \} from "\.\./showcase/[^"]+";\n', text, re.M):
    idents += [part.split(" as ")[-1].strip() for part in found.group(1).split(",")]
if not idents:
    sys.exit(f"new-app: {pages} imports no demo screen")
text = re.sub(r'^import \{[^}]*\} from "\.\./showcase/[^"]+";\n', "", text, flags=re.M)
text = re.sub(rf'^  (?:"[^"]+"|\w+): (?:{"|".join(idents)}),\n', "", text, flags=re.M)
write(pages, text)
must(pages, r"(export function tabs\(\): Route\[\] \{\n  return )\[[^\]]*\];", r'\1[HOME, "items", "settings"];')
must(pages, r"^.*page-data_item.*\n", "")
must(pages, r"^  const linked = .*\n", "")
must(pages, r"^  if \(linked !== null\).*\n", "")
must(pages, r"\bfromUrl, ", "")

route = rf'"(?:{any_demo})(?:/\w+)?"'
for path in (pages, "src/app/routes.ts"):
    text = read(path)
    text = re.sub(rf"^[ \t]*{route},\n", "", text, flags=re.M)
    text = re.sub(rf"{route}, ", "", text)
    text = re.sub(rf"(?:, )?{route}(?=\])", "", text)
    text = re.sub(r'^    \{ titleKey: "[\w.]+", routes: \[\] \},\n', "", text, flags=re.M)
    write(path, text)

smoke = "tests/smoke/pages.test.tsx"
keep = {"items", "items_detail", "sign_in", "settings", "diagnostics"}
seen = set()
lines = []
for line in read(smoke).split("\n"):
    found = re.match(r'  \{ id: "page-([a-z_]+)", marker: ', line)
    if found and found.group(1) not in keep:
        continue
    if found:
        seen.add(found.group(1))
    lines.append(line)
if seen != keep:
    sys.exit(f"new-app: {smoke} lost its own pages: {sorted(keep - seen)}")
text = "\n".join(lines).replace('app.count("id:page-gallery")', 'app.count("id:home-scroll")')
write(smoke, text)

if not os.path.exists("tests/home.test.tsx"):
    write("tests/home.test.tsx", '''import { open, test } from "nsh/test";

test("a card opens its page and back returns", async () => {
  const app = await open("..", { clock: { time: 0 } });
  await app.waitFor("id:home-scroll");
  await app.press("id:page-diagnostics");
  await app.waitFor("text:Start sample task");
  await app.back();
  await app.waitFor("id:home-scroll");
});
''')
for screen in os.listdir("src/pages"):
    if os.path.isdir(os.path.join("src/pages", screen)) and not os.path.exists(f"tests/{screen}.test.tsx"):
        sys.exit(f"new-app: tests/{screen}.test.tsx was removed: it names a demo screen")

gone_keys = {"home.row.data_item", "home.row.deep_link"}
gone_keys |= {f"home.section.{s}" for s in ("controls", "graphics", "platform", "apps", "labs")}
for name in sorted(os.listdir("locales")):
    path = f"locales/{name}"
    lines = []
    for line in read(path).split("\n"):
        key = line.split(":", 1)[0]
        space = key.split(".", 1)[0]
        if "." in key and (key in gone_keys or any(space == d or space.startswith(d + "_") for d in demos)):
            continue
        lines.append(line)
    if any(line.strip() and not line.startswith(("_", "#")) for line in lines):
        write(path, "\n".join(lines))
    else:
        os.remove(path)

for folder, dirs, names in os.walk("."):
    dirs[:] = [d for d in dirs if d in (".", "locales", "tests", "smoke")]
    for name in names:
        if not name.endswith((".yml", ".tsx")):
            continue
        path = os.path.join(folder, name)
        text = read(path)
        new = text.replace("Everything the boilerplate demonstrates, one page each.", "Every page of the app.")
        new = new.replace("模板演示的所有内容，每项一页。", "应用的每个页面。").replace("Every page of the boilerplate.", "Every page of the app.")
        if new != text:
            write(path, new)

recipes = ("legacy-check", "legacy-test", "collab-server", "new-app", "test-tsx")
for recipe in recipes:
    must("justfile", rf"^{recipe}(?: [^\n]*)?:[^\n]*\n(?:[ \t]+[^\n]*\n)*\n?", "")
must("justfile", r"^    just test-tsx\n", "")
must("justfile", r"^    \{\{nsh\}\} test tests/smoke/controls\.test\.tsx\n", "")

agents = "AGENTS.md"
text = read(agents)
for pattern, new in (
    (r" The brief this starter was built to.*$", ""),
    (r" The Rust UI it was ported from.*$", ""),
    (r"crash hook\),\n\s*starter-media[^\n]*", "crash hook)"),
    (r", \x60legacy/\x60 and \x60tools/\x60", ""),
    (r"pages/showcase", "pages"),
    (r" The showcase is exempt[^\n]*", ""),
    (r" (?:and|or) \x60src/showcase/\x60", ""),
    (r"; \x60data/item/3\x60 is [^\n)]*(?=\))", ""),
    (r" \*\*media:\*\* \x60ext/starter-media\x60\.", ""),
):
    text = re.sub(pattern, new, text, flags=re.M)
unwanted = ("showcase", "starter-media", "legacy", "tools/", "packages/", "site-docs", "docs/PROMPT", "docs/STATUS", "just new-app", "tools/collab")
write(agents, "\n".join(line for line in text.split("\n") if not any(word in line for word in unwanted)))

arch = "docs/architecture.md"
if os.path.exists(arch):
    write(arch, "\n".join(line for line in read(arch).split("\n") if "showcase" not in line.lower() and "new-app" not in line))

write("README.md", """# nsh-starter

An app on NSH 0.11.

\x60\x60\x60sh
just check    # nsh check, nsh build, cargo fmt and clippy over ext/
just test     # nsh test
just rules    # architecture and design rules
just run-macos
\x60\x60\x60

[AGENTS.md](AGENTS.md) is the map of the source. [docs/design.md](docs/design.md) is the design system.
""")
PY

scripts/rename.sh "$name" "$id"

ROOT="$root" python3 -I - <<'PY'
import json, os

root = os.environ["ROOT"]
here = os.getcwd()

def load(path):
    with open(path, encoding="utf-8") as file:
        return json.load(file)

def save(path, data):
    with open(path, "w", encoding="utf-8", newline="\n") as file:
        json.dump(data, file, indent=2, ensure_ascii=False)
        file.write("\n")

def moved(path):
    if path.startswith("ext/"):
        return path
    return os.path.relpath(os.path.normpath(os.path.join(root, path)), here).replace(os.sep, "/")

manifest = load("nsh.json")
del manifest["dependencies"]["starter-media"]
for dependency in manifest["dependencies"].values():
    if isinstance(dependency, dict) and "path" in dependency:
        dependency["path"] = moved(dependency["path"])
files = manifest["capabilities"]["fs"]
files["read"] = [p for p in files["read"] if not p.startswith("packages/")]
for target in ("ios", "macos"):
    plist = manifest.get(target, {}).get("infoPlist", {})
    plist.pop("NSBluetoothAlwaysUsageDescription", None)
    plist.pop("NSFocusStatusUsageDescription", None)
    if "NSMicrophoneUsageDescription" in plist:
        plist["NSMicrophoneUsageDescription"] = "The app shows your microphone's level."
manifest.get("ios", {}).get("entitlements", {}).pop("com.apple.developer.usernotifications.communication", None)
if not manifest.get("ios", {}).get("entitlements"):
    manifest.get("ios", {}).pop("entitlements", None)
save("nsh.json", manifest)

lock = load("nsh.lock")
lock["packages"] = [p for p in lock["packages"] if p["name"] != "starter-media"]
for package in lock["packages"]:
    if "path" in package:
        package["path"] = moved(package["path"])
save("nsh.lock", lock)
PY

echo
echo "Made $name ($id) in $dest"
echo "Next: cd $dest && git init && just rules && just check && just test"
