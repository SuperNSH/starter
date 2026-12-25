#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
out="${1:-THIRD_PARTY_NOTICES.md}"

manifest=".nsh/rust/Cargo.toml"
if [ ! -f "$manifest" ]; then
  echo "notices: $manifest is missing: run 'nsh build' first, which generates the workspace of the crates the app ships" >&2
  exit 1
fi

want="0.9.3"
about="${CARGO_ABOUT:-cargo-about}"
if ! command -v "$about" >/dev/null 2>&1; then
  echo "cargo-about not found: cargo install cargo-about --version $want --locked --features cli" >&2
  exit 1
fi
have="$("$about" --version | awk '{print $2}')"
if [ "$have" != "$want" ]; then
  echo "need cargo-about $want, found $have: cargo install cargo-about --version $want --locked --features cli --force" >&2
  exit 1
fi

app=$(sed -n 's/^  "name": *"\([^"]*\)".*/\1/p' nsh.json)
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
flags=(--locked)
[ -n "${NOTICES_OFFLINE:-}" ] && flags=(--frozen)
"$about" generate --manifest-path "$manifest" --config about.toml --workspace "${flags[@]}" --format json > "$work/about.json"

own="$(sed -n 's/^name = "\([^"]*\)".*/\1/p' ext/*/Cargo.toml)"
OWN="$own" node -e '
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const [from, to, local] = process.argv.slice(1);
const fail = (message) => { console.error("notices: " + message); process.exit(1); };
const own = new Set(process.env.OWN.split("\n"));
const ours = (name) => own.has(name) || name.startsWith("nsh-app-");
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
const about = JSON.parse(read(from));
const listed = new Set();
for (const license of about.licenses) {
  license.used_by = license.used_by.filter(({ crate }) => !ours(crate.name));
  for (const { crate } of license.used_by) listed.add(crate.name);
}
fs.writeFileSync(to, JSON.stringify(about));

const licenseFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isFile()) return /^(licen[sc]e|copying|notice)/i.test(entry.name) ? [full] : [];
    return ["node_modules", "target", "tests", "examples", "docs"].includes(entry.name) || entry.name.startsWith(".") || !entry.isDirectory() ? [] : licenseFiles(full);
  });

const home = process.env.NSH_HOME || path.join(os.homedir(), ".nsh");
const out = [];
const covered = new Set();
for (const pkg of JSON.parse(read("nsh.lock")).packages) {
  if (ours(pkg.name) || listed.has(pkg.name)) continue;
  const dir = pkg.path ? path.resolve(pkg.path) : path.join(home, "nshms", pkg.dir);
  if (!fs.existsSync(dir)) fail(pkg.name + " from nsh.lock is not on disk: run nsh build first");
  const manifest = read(path.join(dir, "Cargo.toml"));
  const id = manifest.match(/^license = "([^"]+)"/m)?.[1] ?? JSON.parse(read(path.join(dir, "package.json")) || "{}").license;
  const files = licenseFiles(dir).sort();
  if (!id || files.length === 0) fail(pkg.name + " has no license field or no license file");
  covered.add(pkg.name);
  out.push("### " + pkg.name + " " + pkg.version + " (" + id + ")", "");
  for (const file of files) out.push("From `" + path.relative(dir, file) + "`:", "", "````text", read(file).replace(/\r/g, "").trim(), "````", "");
}
const missing = about.crates.map((c) => c.package.name).filter((name) => !ours(name) && !listed.has(name) && !covered.has(name));
if (missing.length) fail("no accepted license for: " + missing.join(", "));
fs.writeFileSync(local, out.length ? "## NSH libraries\n\n" + out.join("\n") + "\n" : "");
' "$work/about.json" "$work/shipped.json" "$work/local.md"

# shellcheck disable=SC2016
{
  printf '# Third-party notices for %s\n\n' "$app"
  printf 'The app itself is under LICENSE. It includes the software and fonts below, under their own licenses.\n'
  printf 'Regenerate this file with `just notices`.\n\n'
  node scripts/notices.mjs "$work/shipped.json" "$app"
  cat "$work/local.md"
  printf '## Fonts\n\n'
  for license in assets/fonts/*-OFL.txt; do
    font="$(basename "$license" -OFL.txt)"
    printf '### %s (OFL-1.1)\n\nUsed by: `assets/fonts/%s.ttf`\n\n```text\n' "$font" "$font"
    tr -d '\r' < "$license"
    printf '\n```\n\n'
  done
} > "$work/notices.md"
mv "$work/notices.md" "$out"

echo "wrote $out"
