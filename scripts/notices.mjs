#!/usr/bin/env node
// Render cargo-about's JSON (`cargo about generate --format json`) as the Markdown crate section
// of THIRD_PARTY_NOTICES.md. scripts/notices.sh runs it; it is not meant to be run alone.
//   node scripts/notices.mjs <about.json> <root crate name>
// The root crate is the app itself, under its own LICENSE: left out, whatever its name after a
// rename. Each distinct license text is printed once, with the crates it covers.
import { readFileSync } from "node:fs";

const [file, root] = process.argv.slice(2);
if (!file || !root) {
  console.error("usage: node scripts/notices.mjs <about.json> <root crate name>");
  process.exit(2);
}
const about = JSON.parse(readFileSync(file, "utf8"));

const groups = [];
for (const license of about.licenses) {
  const crates = new Map();
  for (const { crate } of license.used_by) {
    if (crate.name === root) continue;
    crates.set(`${crate.name} ${crate.version}`, crate.repository);
  }
  if (crates.size === 0) continue;
  groups.push({ id: license.id, name: license.name, text: license.text.trim(), crates });
}

const all = new Set(groups.flatMap((g) => [...g.crates.keys()]));
const counts = new Map();
for (const g of groups) counts.set(g.id, (counts.get(g.id) ?? 0) + g.crates.size);

const out = [];
out.push("## Rust crates", "");
out.push(`${all.size} crates from \`Cargo.lock\`, for every target the app ships on, listed by license by cargo-about (\`about.toml\`). A crate offered under a choice of licenses is listed under each.`, "");
for (const [id, count] of [...counts].sort((a, b) => b[1] - a[1])) out.push(`- ${id}: ${count} crates`);
out.push("");
for (const g of groups) {
  out.push(`### ${g.name} (${g.id})`, "", "Used by:", "");
  for (const [crate, repo] of [...g.crates].sort()) out.push(repo ? `- ${crate} (${repo})` : `- ${crate}`);
  // A fence longer than any run of backticks in the text cannot be closed by it.
  const longest = Math.max(2, ...(g.text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  out.push("", fence + "text", g.text, fence, "");
}
process.stdout.write(out.join("\n"));
