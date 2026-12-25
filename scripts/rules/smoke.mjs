const SIDEBAR = /function sidebarSections\b[\s\S]*?\n\}/;
const ROUTE_LIST = /\broutes:\s*\[([^\]]*)\]/g;
const SMOKE_LIST = /^const PAGES\b[\s\S]*?^\];/m;

function sidebarRoutes(text) {
  const body = text.match(SIDEBAR)?.[0] ?? "";
  return [...body.matchAll(ROUTE_LIST)].flatMap((list) => [...list[1].matchAll(/"([^"]+)"/g)].map((route) => route[1]));
}

function smokeIds(text) {
  const list = text.match(SMOKE_LIST)?.[0] ?? "";
  return [...list.matchAll(/\bid:\s*"(page-[^"]+)"/g)].map((id) => id[1]);
}

export function smokeReaders(expect) {
  const table = 'export function sidebarSections() {\n  return [\n    { titleKey: null, routes: [HOME] },\n    { titleKey: "a", routes: ["forms", "data/devtools"] },\n  ];\n}\nconst other = { routes: ["not_listed"] };\n';
  expect("sidebar routes without Home", sidebarRoutes(table), ["forms", "data/devtools"]);
  const smoke = 'const PAGES: Array<{ id: string }> = [\n  { id: "page-forms", marker: "id:x" },\n];\nconst other = { id: "page-not_listed" };\n';
  expect("smoke page ids", smokeIds(smoke), ["page-forms"]);
}

export function smokeRules({ pageTable, smokeTest, report }) {
  const routes = sidebarRoutes(pageTable);
  const ids = new Set(smokeIds(smokeTest));
  const problems = routes
    .map((route) => ({ route, id: `page-${route.replaceAll("/", "_")}` }))
    .filter(({ id }) => !ids.has(id))
    .map(({ route, id }) => `tests/smoke/pages.test.tsx: PAGES has no \`${id}\` for the sidebar route \`${route}\``);
  if (routes.length === 0) problems.push("src/app/pages.ts: no routes read from `sidebarSections()`");
  return report(
    "the smoke suite opens every sidebar page",
    'add `{ id: "page-<route, / as _>", marker: "..." }` to PAGES in tests/smoke/pages.test.tsx, the marker being text or an id that only that screen shows.',
    problems,
  );
}
