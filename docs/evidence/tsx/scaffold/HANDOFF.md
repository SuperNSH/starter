# Scaffold handoff (from t31q)

Written at wrap-up on nsh 0.10.1, on battery: no build ran after the translation change (`/Users/hmziq/.local/bin/nsh`; the `nsh` first on PATH is 0.4.0). Long form: `REPORT.md` beside this file. After this file no edit was made.

## Done, and how it was verified

- `nsh.json`: TSX manifest (no `root`/`rust`; `locales` [en, zh-CN]; `capabilities.fs` read/write `${dataDir}` only). Dependencies, each added with `nsh add` and its module checked at source: nsh-extra ^0.10 (speech), nsh-oauth2 ^0.3 (kept: `nsh-auth` registers nothing native and does not replace `openAuthSession`; iOS code checked clean on 0.10, Android unverified), `../secure-storage` (`nsh-secure-storage/native`, lib.rs:51), `../microphone` (`nsh-microphone/native`, lib.rs:26), `ext/starter-native` (`starter-native`, lib.rs:6), `../query`, `../form` (pure TSX, `exports` manifests), `ext/starter-media` (`starter-media`, lib.rs:13; added by the media agent; `nsh.lock` entry verified). Logs: `nsh-check-1-minimal-app.log`, `cargo-check-ios-nsh-oauth2.log`.
- `App.tsx` (`mount(App)`: main window, `restoreBounds`, hidden 52 pt title bar, title `appInfo().name ?? "?"`, `transparent`/`backdrop` from `windowAttributes(glassOn(), platform.os)` read in prop expressions; holds `<Startup/><Shell/>`), `tsconfig.json`, `.gitignore`. `.nsh/types` regenerated on 0.10.1 by every `nsh check`.
- `src/app/routes.ts`: `Route` (the path, `""` is Home), `HOME`, `SCHEME`, `id`, `parent`, `parse(segments)`, `fromUrl`. `src/app/pages.ts`: `Page` record, `page`, `pageTitle`, `pageSummary`, `title`, `sidebar`, `tabs`, `homeRows`. `src/app/startup.tsx`: `STARTUP` in legacy `startup.rs` order, steps awaited, a returned function is the cleanup. `src/app/Placeholder.tsx`: the stub view.
- 32 screen records in 28 folders (60 files under `src/pages`, `src/showcase`), each `mod.tsx` holding the real record (key, `titleKey`, `summaryKey`, lucide `icon` body, `symbol`, `frame`, header `action`, component).
- Translations (t31g's decision): every summary, home-row label and header-action label goes through `t()`. 10 legacy keys reused where worded exactly like the record (`items|settings|diagnostics|multiuser|shaders|image_editor|tutorial|errors|system .summary`, `floating.intro`, `sign_in.page_title` for the "Sign in" row); 27 new keys in `locales/app.en.yml` + `locales/app.zh-CN.yml` (22 `<key>.page_summary` with the record's wording, `home.row.items_detail|data_item|deep_link`, `data.action.refresh`, `gallery.action.appearance`). Every key in both; the zh-CN of the 27 is mine, written in legacy's vocabulary, and wants a native speaker's review.
- `justfile`: `nsh-version` assert, `check` (`nsh check`, `nsh build` failing on any own `warn`, fmt + clippy per `ext/*`), `test [name]`, `rules`, `smoke`, `legacy-check`, `legacy-test` (`--no-fail-fast`), release recipes through the `nsh` variable. Verified: `just nsh=$HOME/.local/bin/nsh nsh-version` passes; the PATH nsh fails with a hint. The build gate passes on `final-nsh-build.log`.
- `scripts/rules.mjs`: the legacy architecture rules over TSX plus the `If`/`Each` globals rule; reader self-tests on every run; every rule seen failing on a planted break (`rules-break-1.log`). Now fails on one rule only: 27 screens without `tests/<screen>.test.tsx` (wave 2).
- `tests/app.test.tsx`: the legacy route-table unit tests by name, 6/6 (`final-nsh-test-app.log`), each seen failing on a break in `src/app`, files restored byte-identical (`break-1.log`). The port found and fixed a real bug (`parent("data/item/3")`).
- Gates, honestly: `nsh check` after the translations: 0 errors in this area (`tsc` on this area's files alone: exit 0). UNVERIFIED after the translations, last run green before them (`final-nsh-build.log`, `final-nsh-test-app.log`): `nsh build` and `nsh test tests/app.test.tsx`. Never green: `just check` end to end (stops at `ext/*` clippy), `just smoke` (fails on wave-2 content), `nsh test --target macos` (see In flight). Run: `just rules` (one expected rule), `just legacy-check` and `just legacy-test` (both red on the legacy crate).
- `AGENTS.md` rewritten for the TSX layout; t31g reviews it. Not edited since.

## In flight

- `nsh test --target macos` on the skeleton, on 0.10.1 (`nsh-test-macos-skeleton-2.log`): did not reach the app. Not the old nsh-testing/nsh-dev skew (the dev workspace now resolves nsh-core, nsh-dev, nsh-extra and nsh-testing all at 0.10.1): it failed on `unresolved import app_starter_media` in the generated describe program, because the media agent's `nsh add --path ext/starter-media` landed while that build ran. So the upgrade fix in `docs/upstream-issues.md` is neither proven nor disproven end to end.
- `nsh check` on the whole tree: 6 errors, all shell's (relayed by t31g): `src/shell/PageScreen.tsx:102` (`action.label` is now `t(action.labelKey)`), `tests/home.test.tsx:17` (`page.summary` is now `pageSummary(page)`) and `:35` (`row.label` is now `t(row.labelKey)`), `tests/shell.test.tsx:40,53`, `tests/fixtures/shell/probe.tsx:1` (`windowState` is not exported from `nsh` on 0.10.1).
- `.nsh/types/starter-media.d.ts` is not written yet: the next `nsh check` at the root makes it.
- The smoke suites run against the new app and fail only on wave-2 content (`nsh-test-smoke-2-*.log`): Home's tiles and intro, each screen's own markers.

## Remaining steps, in order

1. Shell fixes the six errors above; then `nsh check` is green again and `starter-media.d.ts` appears.
2. Prove the dev host on 0.10.1: put this temporary test at `tests/smoke/zz-shot.test.tsx`, run `nsh test --target macos tests/smoke/zz-shot.test.tsx > docs/evidence/tsx/scaffold/nsh-test-macos-skeleton-3.log 2>&1`, open the two PNGs, describe them in `REPORT.md`, then delete the test (it fails headless: `screenshot` needs a real platform). No `nsh add` may run while it builds.
   ```tsx
   import { open, test } from "nsh/test";
   test("the skeleton draws on macOS", async () => {
     const app = await open("../..", { colorScheme: "light", width: 1280, height: 800 });
     await app.waitFor("text:Home");
     await app.screenshot("docs/evidence/tsx/scaffold/macos-skeleton-home.png");
     await app.press("id:nav-settings");
     await app.waitFor("text:Your account, your name, the language, the appearance and telemetry.");
     await app.screenshot("docs/evidence/tsx/scaffold/macos-skeleton-settings.png");
   }, 600_000);
   ```
3. Wave 2 writes `tests/<screen>.test.tsx` for the 27 screens and replaces each stub folder; delete `src/app/Placeholder.tsx` with the last stub, and `home.page_summary`'s siblings only if a screen takes over its own wording.
4. `just check` end to end once every `ext/*` crate is clippy-clean (native says clean, 28 tests; media unknown), and `just smoke`, `just rules`.
5. A native speaker reviews `locales/app.zh-CN.yml`.
6. `just legacy-check` / `just legacy-test` stay red on the legacy crate (fmt diffs in `tests/glass.rs`, 4 glass tests): the legacy agent's.

## Agreed with other areas

- **shell** imports `{ page as pageOf, pageTitle, title as routeTitle, sidebar, tabs }` from `src/app/pages` and `{ HOME, SCHEME, id as routeId, parent as routeParent, parse, fromUrl, type Route }` from `src/app/routes`; exports `Shell` from `src/shell/Shell.tsx` (App.tsx imports it) and `installShell, openPendingLink, hasPendingLink, listenForLinks, installTray` (`() => void | (() => void)`) from `src/shell/install.ts`, all listed in `STARTUP`. App.tsx owns the window props; the shell does not call `currentWindow().set()` for them. `fromPath` and `stackKey` were removed as unused.
- **store** provides the `STARTUP` steps `crash.install`, `config.loadConfig` (awaited, first after the crash hook), `locale.restore`, `lifecycle.watch`, `nav.restoreLastRoute(hasPendingLink())`, `appearance.restore`, `session.restore`, `update.checkAtLaunch`, `crash.uploadAtLaunch`, and the "config saved" log line lives in `startup.tsx` (`logConfigSaved`). `Install = () => void | (() => void) | Promise<void | (() => void)>`.
- **ui**: `windowAttributes(glass, os)` in `src/ui/Glass.tsx` is what App.tsx reads; `Page.icon` is the lucide body for `lucide()` in `src/ui/Icons.ts`.
- **Record shape every screen keeps**: `Page { key, titleKey, summaryKey, icon, symbol, frame: "scrolls" | "fixed" | "ownStack", action?: { testId, labelKey, symbol, run }, content: { kind: "plain" | "id", component } }`, `HomeRow { testId, labelKey, route, nav: "push" | "open" }`; a screen pushed from another lives in its parent's folder (`items/detail.tsx`, `data/item.tsx`).
- **native**: `starter-native`; its declarations regenerate on every root `nsh check`. **media**: `starter-media`, verified above.

## Traps found

- Three `nsh` on this Mac (0.4.0 first on PATH, 0.10.1 in `~/.local/bin`, 0.9 in `~/.nsh/bin`): `just nsh=$HOME/.local/bin/nsh <recipe>`.
- `nsh test` takes a test file or an app directory, never a folder of tests; one file per invocation.
- `t()` keys are typed from `locales/` through `.nsh/types/nsh/translations.d.ts`, regenerated on each `nsh check`: a computed key fails, a literal one is checked, a new pair type-checks after the next run.
- A component takes `props`; destructuring in the parameters (`{ id }`) makes `nsh build` warn.
- The glob `*.en.yml` and `endsWith(".en.yml")` miss the file named plain `en.yml`.
- An `nsh add` while a `--target` build runs breaks that build's generated describe program (`unresolved import app_<crate>`).
- `hc run … env PATH=… nsh` splits on the space in "VMware Fusion.app": call `/Users/hmziq/.local/bin/nsh` by absolute path.
- `nsh-microphone` and `nsh-secure-storage` warn "exports items without a doc comment" on every check and build; the justfile's gate exempts exactly those two lines.
- Capturing a rule's output with `sed -n '/RULE/,/^$/p'` stops at the blank line before the problem list; use `rg -A6 'RULE:'`.
- `require("nsh.lock")` is not JSON to node (the extension); `JSON.parse(fs.readFileSync(...))`.
