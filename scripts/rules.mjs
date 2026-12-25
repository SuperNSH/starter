#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brandReaders, brandRules } from "./rules/brand.mjs";
import { controlReaders, controlRules } from "./rules/controls.mjs";
import { smokeReaders, smokeRules } from "./rules/smoke.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAX_LINES = 500;
const SCREEN_GROUPS = ["pages", "showcase"];
const SIGNAL_MAKERS = ["signal", "computed", "linkedSignal", "resource", "createNavStack"];
const STATE_FILES = [/^src\/store\//, /^src\/app\//, /^src\/(?:pages|showcase)\/[^/]+\/state\.tsx?$/];

const MAY_IMPORT = [
  { prefix: "src/app/", may: ["app", "store", "services", "ui"] },
  { prefix: "src/shell/", may: ["app", "shell", "store", "services", "ui"], neverScreens: true },
  { prefix: "src/pages/", may: ["app", "store", "services", "ui"], own: true },
  { prefix: "src/showcase/", may: ["app", "store", "services", "ui"], own: true },
  { prefix: "src/store/", may: ["store", "services"], only: { app: ["routes"] } },
  { prefix: "src/services/", may: ["services"] },
  { prefix: "src/ui/", may: ["ui"] },
];

const RULE_ONE_EXEMPT = ["src/app/startup.tsx"];
const PAGE_TABLE = "src/app/pages.ts";

const rel = (file) => path.relative(ROOT, file).split(path.sep).join("/");

const SKIPPED_DIRS = new Set(["node_modules", "target", ".nsh", ".git", ".refs"]);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) walk(path.join(dir, entry.name), out);
    } else out.push(path.join(dir, entry.name));
  }
  return out;
}

const SOURCE = /\.(ts|tsx)$/;

function sources(dir) {
  return walk(path.join(ROOT, dir))
    .filter((file) => SOURCE.test(file) && !/\.test\.tsx?$/.test(file))
    .sort();
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function blankComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ""))
    .split("\n")
    .map((line) => (line.trimStart().startsWith("//") ? "" : line))
    .join("\n");
}

function lineOf(text, at) {
  return text.slice(0, at).split("\n").length;
}

function sections(group) {
  const dir = path.join(ROOT, "src", group);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

function report(rule, fix, problems) {
  if (problems.length === 0) return [];
  console.log(`\nRULE: ${rule}\nFIX:  ${fix}\n\n  ${problems.join("\n  ")}`);
  return [rule];
}

function imports(text) {
  const found = [];
  const patterns = [
    /^[ \t]*import\s+(?:type\s+)?[^;]*?from\s*["']([^"']+)["']/gm,
    /^[ \t]*import\s+["']([^"']+)["']/gm,
    /^[ \t]*export\s+(?:type\s+)?(?:\*|\{[^}]*\})(?:\s+as\s+[\w$]+)?\s*from\s*["']([^"']+)["']/gm,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) found.push({ line: lineOf(text, match.index), from: match[1] });
  }
  return found.sort((a, b) => a.line - b.line);
}

function target(file, spec) {
  if (!spec.startsWith(".")) return null;
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(rel(file)), spec)).replace(/\.(js|tsx?|\/index|\/mod)$/, "");
  return resolved.startsWith("src/") ? resolved.slice(4) : null;
}

function importsPointOneWay() {
  const pageSections = sections("pages");
  const demoSections = sections("showcase");
  const problems = [];
  for (const file of sources("src")) {
    const name = rel(file);
    if (RULE_ONE_EXEMPT.includes(name)) continue;
    const rule = MAY_IMPORT.find((r) => name.startsWith(r.prefix));
    if (!rule) continue;
    const group = name.split("/")[1];
    const own = name.split("/")[2];
    const text = blankComments(read(file));
    for (const { line, from } of imports(text)) {
      const to = target(file, from);
      if (!to) continue;
      const [top, second = ""] = to.split("/");
      let why = null;
      const siblings = group === "pages" ? pageSections : demoSections;
      const record = /^(pages|showcase)\/[^/]+\/mod$/.test(to);
      if (rule.own && top === group && second === own) {
        continue;
      } else if (name === PAGE_TABLE && record) {
        continue;
      } else if (rule.own && top === group && siblings.includes(second)) {
        why = `reaches into another screen, \`${second}\``;
      } else if (rule.neverScreens && SCREEN_GROUPS.includes(top)) {
        why = `names the screen \`${second}\`; the shell reads screens through \`src/app/pages\` only`;
      } else if (!rule.may.includes(top) && !(rule.only?.[top]?.includes(second))) {
        why = `names \`${top}\`, which this folder may not import`;
      }
      if (why) problems.push(`${name}:${line}: \`${from}\` ${why}`);
    }
  }
  return report(
    "imports point one way: shell -> pages/showcase -> store -> services; ui and the NSHMs sit below the screens",
    "move what two places share down a layer (two screens share through `store`), or pass it in. The MAY_IMPORT table at the top of scripts/rules.mjs lists what each folder may import.",
    problems,
  );
}

function noFileIsLongerThanTheLimit() {
  const files = ["App.tsx", ...sources("src").map(rel)];
  const problems = files
    .map((f) => {
      const text = read(path.join(ROOT, f));
      return [f, text.split("\n").length - (text.endsWith("\n") ? 1 : 0)];
    })
    .filter(([, lines]) => lines > MAX_LINES)
    .map(([f, lines]) => `${f}: ${lines} lines`);
  return report(
    `no source file is longer than ${MAX_LINES} lines`,
    "split it by responsibility: turn `x.tsx` into `x/` with an `index.tsx` and move a group of functions into `x/<part>.ts`.",
    problems,
  );
}

function moduleSignals(text) {
  const found = [];
  const pattern = new RegExp(`^(?:export\\s+)?(?:const|let|var)\\s+[^=\\n]*=\\s*(${SIGNAL_MAKERS.join("|")})\\(`, "gm");
  for (const match of text.matchAll(pattern)) found.push({ line: lineOf(text, match.index), maker: match[1] });
  return found;
}

function everyModuleSignalHasAHome() {
  const problems = [];
  for (const file of sources("src")) {
    if (STATE_FILES.some((re) => re.test(rel(file)))) continue;
    const text = read(file);
    for (const { line } of moduleSignals(text)) problems.push(`${rel(file)}:${line}: ${text.split("\n")[line - 1].trim()}`);
  }
  return report(
    "module-level signals live in src/store/, src/app/ or a screen's state.ts",
    "a signal made at a module's top level outlives every screen that reads it and is shared by all of them. Keep it in `src/store/` (shared state), `src/app/` (the launch list) or the screen's own `state.ts`, and reach it through functions.",
    problems,
  );
}

function rustStaysInItsPlaces() {
  const allowed = /^(ext|legacy|tools)\//;
  const outside = walk(ROOT)
    .filter((file) => file.endsWith(".rs") || path.basename(file) === "Cargo.toml")
    .filter((file) => !allowed.test(rel(file)))
    .map(rel);
  return report(
    "Rust lives only under ext/ (the NSHMs), legacy/ and tools/",
    "the UI is TSX; Rust stays as NSHM crates under `ext/` (added with `nsh add --path ext/<name>`), the frozen reference under `legacy/`, and the servers under `tools/`. Move the crate there.",
    outside,
  );
}

function everyScreenFolderHasTheSameShape() {
  const problems = [];
  for (const group of SCREEN_GROUPS) {
    for (const section of sections(group)) {
      const dir = path.join(ROOT, "src", group, section);
      const at = `src/${group}/${section}`;
      const module = path.join(dir, "mod.tsx");
      if (!fs.existsSync(module)) {
        problems.push(`${at}: no mod.tsx`);
        continue;
      }
      const text = read(module);
      if (!text.includes("export const PAGE: Page")) problems.push(`${at}/mod.tsx: no \`export const PAGE: Page\` record`);
      if (!text.includes(`key: "${section}"`)) problems.push(`${at}/mod.tsx: its record's key is not "${section}", the folder's name`);
      const view = ["view.tsx", "view/index.tsx", "view/mod.tsx"].some((v) => fs.existsSync(path.join(dir, v)));
      if (!view) problems.push(`${at}: no view.tsx (or view/) for its layout`);
      if (!fs.existsSync(path.join(ROOT, "tests", `${section}.test.tsx`))) problems.push(`${at}: no tests/${section}.test.tsx`);
    }
  }
  return report(
    "every screen folder has a mod.tsx with a PAGE record keyed by the folder's name, a view, and tests/<folder>.test.tsx",
    "follow docs/recipes/add-a-page.md; copy the shape of src/pages/diagnostics.",
    problems,
  );
}

function localeKeys(text) {
  const keys = new Set();
  for (const line of text.split("\n")) {
    if (line.startsWith("#") || line.startsWith("_")) continue;
    const key = line.split(":")[0]?.trim();
    if (key) keys.add(key);
  }
  return keys;
}

function localeFiles() {
  const dir = path.join(ROOT, "locales");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".yml")).sort().map((f) => path.join(dir, f));
}

const pairOf = (file) => {
  const stem = path.basename(file, ".yml");
  const dot = stem.lastIndexOf(".");
  return dot < 0 ? "" : stem.slice(0, dot);
};

function everyLanguageHasEveryString() {
  const files = localeFiles();
  const problems = [];
  for (const file of files) {
    const all = new Set(files.filter((o) => pairOf(o) === pairOf(file)).flatMap((o) => [...localeKeys(read(o))]));
    const have = localeKeys(read(file));
    for (const key of all) if (!have.has(key)) problems.push(`${rel(file)}: missing \`${key}\``);
  }
  return report(
    "every language file under locales/ has every key",
    "add the missing key to the file named, translated (docs/recipes/add-a-string.md).",
    problems,
  );
}

function everyStringKeyLivesInOnePair() {
  const owners = new Map();
  for (const file of localeFiles()) {
    if (!file.endsWith(".en.yml")) continue;
    for (const key of localeKeys(read(file))) owners.set(key, [...(owners.get(key) ?? []), rel(file)]);
  }
  const problems = [...owners].filter(([, files]) => files.length > 1).map(([key, files]) => `\`${key}\` is in ${files.join(" and ")}`);
  return report(
    "every string key lives in one language pair",
    "keep the key in one pair and read it from there (docs/recipes/add-a-string.md).",
    problems,
  );
}

function theMapNamesEveryFolder() {
  const file = path.join(ROOT, "AGENTS.md");
  const problems = [];
  if (!fs.existsSync(file)) return report("AGENTS.md's map names every folder and file directly under src/", "restore AGENTS.md", ["AGENTS.md is missing"]);
  const map = read(file);
  const dir = path.join(ROOT, "src");
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const shown = entry.isDirectory() ? `${entry.name}/` : entry.name;
    if (!map.includes(shown)) problems.push(`AGENTS.md does not mention src/${shown}`);
  }
  return report(
    "AGENTS.md's map names every folder and file directly under src/",
    "add a line to the map in AGENTS.md saying what the new entry is for, or put the code in the folder that already answers that question.",
    problems,
  );
}

function rawColors(line) {
  const found = [];
  for (const match of line.matchAll(/#/g)) {
    const digits = line.slice(match.index + 1).match(/^[0-9a-fA-F]*/)[0].length;
    const after = line[match.index + 1 + digits];
    const ends = after === undefined || (!/[a-zA-Z0-9_]/.test(after));
    if ([3, 6, 8].includes(digits) && ends) found.push(line.slice(match.index, match.index + 1 + digits));
  }
  for (const match of line.matchAll(/(?:rgb|rgba|hsl|hsla)\(/g)) {
    const before = line.slice(0, match.index);
    if (before.endsWith('"') || before.endsWith(": ")) found.push(match[0]);
  }
  return found;
}

function colorsComeFromTheTheme() {
  const problems = [];
  for (const file of sources("src")) {
    const text = blankComments(read(file));
    text.split("\n").forEach((line, at) => {
      for (const color of rawColors(line)) problems.push(`${rel(file)}:${at + 1}: \`${color}\``);
    });
  }
  return report(
    "no raw hex, rgb( or hsl( outside themes/theme.json",
    "read the color from the theme (`token(\"background\")`, a `bg-background` / `text-muted-foreground` class), or add a token to themes/theme.json.",
    problems,
  );
}

function theReadersReadWhatTheyShould() {
  const problems = [];
  const expect = (what, got, want) => JSON.stringify(got) !== JSON.stringify(want) && problems.push(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  expect("raw colors of a hex fill", rawColors('fill="#2e1040" x'), ["#2e1040"]);
  expect("raw colors of an rgb() string", rawColors('let c = "rgb(1, 2, 3)";'), ["rgb("]);
  expect("raw colors of things that are not colors", rawColors('const [x] = pair("#1042", "Ada"); hsl_rgb(1.0); rgba_of(w)'), []);
  expect("raw colors of a 4-digit hex", rawColors("let a = #1042x;"), []);
  const found = imports('import { a, type B } from "../store/nav";\nimport "../../ui/reset.css";\nexport { home } from "../app/pages";\nconst load = () => import("../shell/Shell");\nimport { If } from "nsh";');
  expect("imports with their lines", found, [
    { line: 1, from: "../store/nav" },
    { line: 2, from: "../../ui/reset.css" },
    { line: 3, from: "../app/pages" },
    { line: 4, from: "../shell/Shell" },
    { line: 5, from: "nsh" },
  ]);
  const signals = moduleSignals('const a = 1;\nexport const count = signal(0);\nconst title = computed(() => `${count()}`);\nfunction Screen() {\n  const local = signal("");\n}\nconst nav = createNavStack([]);\n');
  expect("module-level signals", signals, [
    { line: 2, maker: "signal" },
    { line: 3, maker: "computed" },
    { line: 7, maker: "createNavStack" },
  ]);
  brandReaders(expect);
  controlReaders(expect);
  smokeReaders(expect);
  return report("the rules' readers read what they should", "fix the reader in scripts/rules.mjs; its self-test fails before any rule is trusted", problems);
}

function ifAndEachAreGlobals() {
  const problems = [];
  for (const file of sources("src")) {
    const text = blankComments(read(file));
    for (const { line, from } of imports(text)) {
      const clause = text.split("\n").slice(line - 1).join("\n").match(/^[ \t]*import\s+(?:type\s+)?([^;]*?)\s*from/)?.[1] ?? "";
      if (from === "nsh" && /\b(If|Each)\b/.test(clause)) problems.push(`${rel(file)}:${line}: \`If\` and \`Each\` are globals, not exports of "nsh"`);
    }
  }
  return report("If and Each are globals", "drop them from the import; they are in scope everywhere.", problems);
}

const sourceTexts = ["App.tsx", ...sources("src").map(rel)].map((name) => ({ name, text: blankComments(read(path.join(ROOT, name))) }));

const failed = [
  theReadersReadWhatTheyShould(),
  importsPointOneWay(),
  noFileIsLongerThanTheLimit(),
  everyModuleSignalHasAHome(),
  rustStaysInItsPlaces(),
  everyScreenFolderHasTheSameShape(),
  everyLanguageHasEveryString(),
  everyStringKeyLivesInOnePair(),
  theMapNamesEveryFolder(),
  colorsComeFromTheTheme(),
  ifAndEachAreGlobals(),
  ...controlRules({ files: sourceTexts, report }),
  ...brandRules({ files: sourceTexts, report }),
  smokeRules({
    pageTable: blankComments(read(path.join(ROOT, PAGE_TABLE))),
    smokeTest: blankComments(read(path.join(ROOT, "tests/smoke/pages.test.tsx"))),
    report,
  }),
].filter((rules) => rules.length > 0);

if (failed.length > 0) {
  console.log(`\n${failed.length} rule(s) failed.`);
  process.exit(1);
}
console.log(`rules: ok (${["imports", "file size", "signals", "rust", "screen shape", "ui controls", "native controls", "locale keys", "locale pairs", "map", "colors", "globals", "spacing", "type", "weights", "corners", "shadows", "motion", "style numbers", "smoke pages"].join(", ")})`);
