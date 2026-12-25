# AGENTS.md

Read this first. It is the map of the repository and the rules every agent and subagent follows in it. The brief this starter was built to (goal, sandbox, hard rules, satisfaction criteria) is [docs/PROMPT.md](docs/PROMPT.md); its hard rules bind too. Progress is tracked in `docs/STATUS.md`.

The UI is TSX on nsh 0.11. Rust remains only as NSHMs under `ext/`. The Rust UI it was ported from is frozen on nsh 0.9 in `legacy/rust-ui/`: it is the spec to port behaviour, strings and tests from, and it is never built by a gate.

## The map

```text
App.tsx        the app root: the main window, and what it holds (the launch list, the shell)
nsh.json       the manifest: identity, capabilities, locales and the nshm dependencies
src/
  app/         routes.ts (every screen's address), pages.ts (the table of every screen's record),
               startup.tsx (the launch list, in order)
  pages/       the app's screens, one folder each (home, items, sign_in, settings, diagnostics)
  showcase/    the demo screens, built like pages/
  shell/       the frame around the screens: sidebar, tabs, headers, palette, back, links, error banner
  store/       what the app remembers: navigation, config, locale, appearance, session, tasks, events, errors, the inbox
  services/    what the app talks to: the fake API, auth, secrets, the microphone, HTTP, analytics, monitoring
  ui/          the component library: one control per file, styled from the theme; Design.ts (every size),
               State.ts (hover, press, selection, focus, disabled), Motion.ts (durations),
               States.tsx (empty and failed content), BrandMark.tsx (the app's mark)
web/           host.js, the page's host module on the web: the lens Glass bends the page with
ext/           the app's NSHMs, in Rust: starter-native (the views UIKit and AppKit draw, the system readers, the crash hook),
               starter-media (the audio, codec, synth and image kernels the showcase runs)
locales/       the translations, one pair per area (<area>.en.yml, <area>.zh-CN.yml)
themes/        theme.json (the only place a colour is written) and the presets
assets/        the icon, fonts and media
legacy/        rust-ui/: the frozen Rust UI on nsh 0.9, read-only
tests/         <screen>.test.tsx for every screen folder; smoke/, vision/, trace/
scripts/       rules.mjs (the architecture rules), the release tools
tools/         collab-server (Rust, the multiuser demo's relay)
packages/      remote-screen/ (the signed-package host page, with its own nsh.json)
```

Read in this order: `App.tsx`, `src/app/routes.ts`, `src/app/pages.ts`, then the folder of the screen you are changing. [docs/architecture.md](docs/architecture.md) explains how the pieces work together.

## Where does it go?

| You are adding | It goes in |
|---|---|
| A screen | `src/pages/<name>/` ([recipe](docs/recipes/add-a-page.md)); copy `items/` for a list with a detail, `sign_in/` for a form, then add its record to `src/app/pages.ts` and its route to `src/app/routes.ts` |
| State two screens share, or that outlives a screen | `src/store/` ([recipe](docs/recipes/add-shared-state.md)) |
| A call to the outside: network, files, a system API with no view | `src/services/` ([recipe](docs/recipes/add-a-service.md)) |
| A control or layout piece more than one screen uses | `src/ui/` ([recipe](docs/recipes/add-a-control.md)) |
| A change to the look: a radius, size, spacing, opacity, blur, shadow, timing or layout width | `src/ui/Design.ts`; colours stay in `themes/theme.json` |
| A view UIKit or AppKit draws, or a kernel too heavy for QuickJS (DSP, a codec) | `ext/<name>/`, an NSHM ([recipe](docs/recipes/add-a-service.md)) |
| Something that must run at launch | `src/app/startup.tsx`, the `STARTUP` list, in order |
| A change to the sidebar, tabs, headers or palette for every screen | `src/shell/` |
| A string a person reads | `locales/<area>.en.yml` and `locales/<area>.zh-CN.yml`, every key in both ([recipe](docs/recipes/add-a-string.md)) |

## A screen

Every folder under `src/pages/` and `src/showcase/` has the same shape:

```text
pages/settings/
  mod.tsx      what the screen is (its PAGE record) and the screen component
  view.tsx     its layout (a view/ folder once it outgrows one file)
  state.ts     its own signals and the functions that change them, if it has any
  queries.ts   its server reads and writes, if it has any
tests/settings.test.tsx
```

A screen has one name. `settings` is the folder, the route `settings`, the record's `key`, `tests/settings.test.tsx`, and the ids the shell gives it (`page-settings`, `nav-settings`, `tab-settings`). New strings and test ids inside the screen start with it too (`settings.title`, `settings-save`); some older demo screens predate that prefix. A screen pushed from another lives in its parent's folder and starts with its name (`items/3` is `pages/items/detail.tsx`, key `items_detail`; `data/item/3` is `showcase/data/item.tsx`, key `data_item`).

A route is its path as a string (`""` is Home). `src/app/pages.ts` holds every screen's record (key, title key, summary, icon, symbol, header action, component) and the three lists the shell draws from: `sidebar()`, `tabs()` and `homeRows()`.

The shell knows no screen by name. Its sidebar row, tab, header, card on Home and palette entry all come from the record, so a new screen changes nothing in `src/shell/`.

## Design

[docs/design.md](docs/design.md) is the design spec; read it before changing anything a person sees. In short:

- Onest and JetBrains Mono. Text is 12, 14, 16, 18 or 20, at weights 400, 500 and 600, through the roles in `src/ui/Text.tsx`.
- Spacing on 0 1 2 3 4 6 8 12 16 24 32. Corners by role. Two shadows: `shadow-raised` and `shadow-overlay`.
- Cards are outlined, never nested, never grey boxes. Section titles sit outside the card. No explanatory line under a heading.
- One look for each state (`State.ts`). Nothing moves or changes weight on hover, press or selection. Popups fade; sheets and drawers may slide.
- One control per job, from `src/ui`. Icons are Lucide outlines. Orange is for the main action, the selected choice and small accents.
- Sentence case, short, plain. "Try again", "Quit".
- Four interface styles (Glass, Classic, Transparent, Solid), with Apple's glass on macOS and iOS.

## Rules

`just rules` checks these in under a second and says how to fix a break ([scripts/rules.mjs](scripts/rules.mjs)).

1. **Imports point one way:** `shell → pages/showcase → store → services`. `ui` and the NSHMs sit below the screens. A screen never imports another screen's folder or the shell: what two screens share lives in `store`. Two files are the exception by design: `src/app/pages.ts` reads every screen's record, and `src/app/startup.tsx` is the composition root.
2. **No source file is longer than 500 lines.** Split by responsibility: `x.tsx` becomes `x/` with an `index.tsx` plus parts.
3. **Module-level signals live only in `src/store/`, `src/app/` or a screen's `state.ts`.** A component's own state is made inside the component.
4. **Rust lives only under `ext/` (the NSHMs), `legacy/` and `tools/`.**
5. **Every screen folder has the shape above**, a record keyed by the folder's name, and `tests/<folder>.test.tsx`.
6. **Every screen takes its controls from `src/ui`**, never straight from `nsh/base`, showcase included, and none turns a native control off (`native={false}`): `src/ui/Mix.ts` decides which are native where. Only `native_vs_app` compares the two. No screen opens a raw system menu or shows a second tab bar.
7. **Every language file has every key.**
8. **Every key lives in one pair**, `<area>.en.yml` and `<area>.zh-CN.yml`.
9. **This map names everything directly under `src/`.**
10. **No raw hex, `rgb(` or `hsl(` in `src/`:** colours come from the theme's tokens (`themes/theme.json`).
11. **`If` and `Each` are globals:** importing them from `nsh` is a type error.
12. **Text comes from the scale:** the roles in `src/ui/Text.tsx`, or `design.font` and `design.weight` inside a control. No `text-[..px]`, `text-2xl` or larger, `font-bold`, `leading-*`, `tracking-*`, `uppercase` or numeric `fontSize`.
13. **Spacing is on the steps** 0 1 2 3 4 6 8 12 16 24 32, or `design.space`; no half steps.
14. **Corners are by role** (`rounded-(--radius-control)` and its siblings, `design.radius`, or `rounded-full`), never `rounded` or `rounded-sm/md/lg/xl`.
15. **Shadows are `shadow-raised` or `shadow-overlay`.**
16. **States come from `State.ts`,** and weight, size and position do not change with them.
17. **Durations come from `usePace()`;** popups fade, with no `scale` or `translate`.
18. **The smoke suite opens every sidebar page:** each route in `sidebarSections()` but Home has its `page-<route>` id (`/` as `_`) in `PAGES` in `tests/smoke/pages.test.tsx`.

Also, from the brief: a comment is one or two lines and states a fact about something outside this code (an OS quirk, an upstream bug, a measured number) that the code cannot carry itself. Never narrate the next line. Dead code is deleted.

## Commands

| Command | What it does |
|---|---|
| `just check` | `nsh check`, `nsh build` with no warning of its own, `cargo fmt` and `cargo clippy` over `ext/*` |
| `just test` | the crates' `cargo test`, then every `*.test.ts` and `*.test.tsx`, headless; `packages/remote-screen` runs under its own `nsh.json`, which a bare `nsh test` here does not give it |
| `just test settings` | one screen's tests (`tests/settings.test.tsx`) |
| `just rules` | the architecture rules alone |
| `just smoke` | the smoke suites (`tests/smoke/`) and the remote-screen package gates |
| `just legacy-check`, `just legacy-test` | the frozen Rust UI, on nsh 0.9 (no 0.9 install remains on this Mac) |
| `just run-macos`, `run-linux`, `run-ios`, `run-android`, `run-web` | the app on that target |
| `just new-app ../acme acme com.acme.app` | a new app from this starter, without the demo screens (the script still expects the Rust tree) |

`just` runs the `nsh` on PATH and refuses one that is not 0.11.

## Gates

Before calling work done: `just check`, `just test`; for TSX, `nsh check`, `nsh build` (every warning fixed), `nsh test`. Tests go through the UI on a manual clock with no real network; every new test is seen to fail once by breaking the code on purpose. No check is weakened, skipped or deleted to get a pass.

## Ownership

When several agents work at once, file areas are disjoint. Find your area and stay in it.

- **A screen:** its folder under `src/pages/` or `src/showcase/` and `tests/<name>.test.tsx`. The `data` screen also owns `src/services/fakeApi.ts` and `tests/trace/`; `platform` also owns the icon assets.
- **shell:** `src/shell`.
- **store and services:** `src/store`, `src/services`.
- **ui:** `src/ui`, `themes/`.
- **native:** `ext/starter-native`. **media:** `ext/starter-media`.
- **scaffold:** `App.tsx`, `nsh.json`, `nsh.lock`, `tsconfig.json`, `justfile`, `scripts/`, this file, `src/app/`, `tests/smoke/`, `locales/` pairs that belong to no screen. Ask scaffold for a dependency, a theme token or a change to a translation file that is not your pair.
- **project:** `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/architecture.md`, `docs/recipes/`, `docs/coverage.md`, `docs/design.md`.

`docs/PROMPT.md` and `docs/STATUS.md` belong to the orchestrator. Adding a screen touches two files of the scaffold's (`src/app/routes.ts`, `src/app/pages.ts`), one line each: hand those lines to the scaffold's owner.

## Evidence

- Every satisfaction-criteria claim needs evidence: the command you ran and its output path under `docs/evidence/<area>/`.
- Look at every PNG you save. A screenshot nobody looked at proves nothing.
- Record numbers (trace mount counts, timings) in `docs/STATUS.md`.
- A claim with no evidence is reported as unverified, in your section and in the docs you write.

## Shared machine

Other agents build other repos on this Mac. Stay inside this checkout; reading `~/fo/.refs`, `~/fo/nsh-query` and `~/fo/nsh-form` is fine, writing to any other repository never is. Never run `shutdown-all`, `erase-all`, `kill-server` or `killall`; never kill a process or port holder you did not start. Make your own simulator/AVD names after this repo.

## No git machinery

Subagents do not commit, branch, stash, reset or check files out of git; the orchestrator commits. Edit the current checkout only. To undo an experiment, keep a copy of the file first and copy it back.

## Facts that bite

`docs/PROMPT.md` section "Facts that bite" overrides any docs, including upstream skills, when they disagree. Verify every nsh subcommand and flag against `nsh --help` and the source of the installed release (`~/.local/share/cargo/registry/src/*/nsh-*-0.11.<patch>`, the patch `nsh --version` names) before documenting it.

- **One `nsh` 0.11.0 lives on this Mac:** `~/.local/bin/nsh` is a symlink to the distribution install at `~/.nsh/bin/nsh`, first on PATH, where `nsh component` works. The Homebrew 0.4.0, the 0.10.0 copy and the cargo-built duplicate were removed on 2026-12-19. Check `nsh --version` before trusting any output.
- **`t()` keys are typed.** They come from `locales/` through `.nsh/types/nsh/translations.d.ts`, regenerated on every `nsh check`: a computed key (`\`${key}.title\``) fails the check, a literal one is checked, and a new pair type-checks after the next run.
- **A component takes `props`; it does not take its props apart** (`{ id }` in the parameters): `nsh build` warns, because props are read lazily and follow changes.
- **`nsh test` takes a test file or an app's directory,** not a folder of tests: run the smoke suites file by file.
- **Children passed only through a spread are dropped**: `<View {...props} />` renders none. If the spread still carries `children` and you also pass them, every child component is created twice, and the first copy leaks. Always `split(props, [...ownKeys, "children"])` and render `{own.children}`.
- **A context Provider reads its `value` once.** Put an accessor in the context, never a plain value.
- **Reads in a component body are untracked.** A signal or `token()` read follows changes only inside a JSX prop expression or an effect. A signal written while rendering is a bug: debug builds warn "a signal was written in a component body".
- **Headless tests:** `platform.version` is `"0.0"` on every OS. Native exports are stubbed with `open(entry, { modules: { "<specifier>": { ... } } })`, nsh's own `platform` included. Step a manual clock in small increments, because one long `runFor` does not drive a short `setInterval` through a long timeout. Headless has no data directory; `nsh test --target macos` gives each test a fresh one.
- **Logs:** the desktop runners keep a rolling `<dataDir>/logs/app.log`, which `console.*` writes to. Its path is `process.logFile`. Never write a log file of your own.
- **Windows Acrylic (`nsh-platform-windows`):** pass `backdrop={platform.os === "windows" ? "popover" : material().backdrop}` and `transparent={false}` on Windows at window creation in `App.tsx`, and keep `GROUND_WINDOWS = 0.84` in `src/ui/Glass.tsx` (matches `.refs/nex/src/ui/glass.ts`). If `backdrop` starts as `"none"` before `storage.log` loads, Windows never creates the composition surface; `transparent={true}` squares DWM corners; a wash below `~0.82` lets Acrylic's gray overpower the dark chrome.
- **Never invent an API.** Look the name up in `.nsh/types/nsh/*.d.ts` and the 0.11 crate sources, and cite file:line.
