# nsh-starter

A production-grade application boilerplate for [Native Shell](https://nsh.dev) (NSH): clone it, rename it, ship it on macOS, iOS, Android and the web. It is also the living reference for what NSH 0.11.0 can do — most elements and base components ship in a real screen (`docs/coverage.md` lists the ones that do not yet), all async state runs on [`nsh-query`](../nsh-query) and every form on [`nsh-form`](../nsh-form).

The app is Rust-first: one crate at the repo root is the UI, and `packages/remote-screen` is a TypeScript (TSX) feature published as a signed package and loaded on demand, proving the mixed path. There is no server and no account anywhere; a local fake API backs the data screens.

## What the app demonstrates

| Page | Area | What it shows |
|---|---|---|
| Home | shell | lifecycle state machine, typed routes with deep links, single-instance forwarding, a tray icon and Alt+Space on Windows and Linux, 24 switchable palettes, `nav_stack`, sidebar on desktop / tabs on mobile, command palette, keyboard shortcuts, undo and redo, status bar |
| UI gallery | ui | one themed wrapper per `nsh_base` component in use, in light and dark, with states, focus rings and press feedback |
| Forms | forms | a full sign-up (async username check with debounce, date, time, select, combobox, OTP, slider, color picker, rich editor, server errors, draft autosave, dirty guard) and a settings form loaded with `form.load` |
| Data, data item, query devtools | data | `list` on `use_infinite_query`, pull to refresh, optimistic like with rollback, invalidation, stale-while-revalidate, retry, offline banner, skeletons, and a devtools page listing cache entries |
| Lists | lists | `Table`, `DataTable`, `Tree`, `Calendar`, sticky headers, grids, a chat on an inverted list, viewability, carousel, pagination |
| Canvas | canvas | a drawing app with responder input and undo, animated canvas, `Plot` charts, a WGSL `shader`, SVG, images with placeholders, video, `web_view` |
| Motion | motion | transitions, layout animations, springs, swipe rows, drag and drop, pinch and rotate, a scroll-linked header, reduced-motion paths |
| Overlays | overlays | `Dialog`, `AlertDialog`, `Sheet`, `Popover`, `Menu`, `ContextMenu`, `HoverCard`, `Tooltip`, toasts, `DockArea`, resizable panels, `Editor`, `DiffView`, `TextView` |
| Platform, device | platform | safe areas, keyboard, clipboard, picker, speech, file dialogs, notifications with a toast fallback and an inbox, `nsh/mobile` `TabBar`, `nsh/desktop` window and menus, i18n (en, zh-CN) and accessibility |
| Remote screen | remote-screen | the signed TSX package: generated keys, `nsh publish`, `nsh verify`, loading on demand, revocation |
| Infinite canvas | infinite_canvas | 1k / 5k / 20k procedural notes on one canvas: pan, wheel and pinch zoom, a spatial index for culling, three levels of detail, a minimap, selection, editing, fly-to, a perf HUD |
| Multiuser canvas | multiuser | a shared whiteboard on last-writer-wins registers with Lamport stamps and tombstones, three demo peers with live cursors and presence, a network simulator (latency, loss, offline replay), a conflict demo, the op log |
| Shaders | shaders | four WGSL programs (plasma, Mandelbrot/Julia explorer, touch ripple, raymarched SDF) with speed and parameters, and a CPU 3D model viewer (OBJ parser, orbit camera, flat shading) |
| Image editor | image_editor | an RGBA document with brush, eraser, line, shapes, flood fill, crop, rotate, flip, adjustments with before/after, snapshot history, PNG open and export |
| Analytics | analytics | KPI cards with sparklines, range / region / channel / search filters, area, bar and donut `Plot` charts, a sortable paged table, a detail sheet, loading / empty / error previews, CSV export |
| Music | music | albums with generated covers, a reorderable playlist, an up-next queue, a now-playing bar with seek, shuffle, repeat and volume; it plays real audio through NSH's `audio_player` (`src/showcase/music/output.rs:129`), with the app's clock where nothing plays sound |
| Audio | audio | a min/max/RMS waveform with zoom and region selection, a scrubbable transport, a level meter with peak hold, gain, and an FFT spectrum |
| AI chat | ai_chat | conversations, a streaming reply on a `list` that follows the end, stop, regenerate, copy, a model picker, suggested prompts and markdown replies |
| Tutorial | tutorial | a spotlight tour: measured targets, a dimmed backdrop with a ring, a callout with steps and keys, announcements, "don't show again" saved in the config |
| Error playground | errors | every error surface: the app banner, toasts, field errors, a panic caught by `catch_error`, retry with backoff, timeouts, offline, a structured `AppError` with its cause chain, the error log |
| Query lab | query_lab | each `nsh-query` feature with knobs: stale time, retries, polling, dependent, paginated and infinite queries, optimistic mutations with rollback, prefetch, cancellation, a cache inspector |
| System widgets | system | battery, volume, brightness and radio controls with their capability state, and a widget board: clocks, live metrics, a catalog, a menu bar chart preview |
| Floating UI | floating | tool palettes that drag, snap, dock, collapse and stack, remember where they were, and drive a mini paint canvas |
| Diagnostics | foundation | capability registry, event bus, background tasks, typed config with schema migrations, file logging, first-run state, the central error surface |

## Prerequisites

- **macOS** with Xcode and an iOS simulator runtime (tested against iOS 27).
- **Windows** with Visual Studio Build Tools (`Microsoft.VisualStudio.Workload.VCTools --includeRecommended`, which includes the MSVC linker `link.exe` and the Windows 10/11 SDK providing `kernel32.lib`), plus `nsh` installed via PowerShell (`irm https://nsh.dev/install.ps1 | iex`). The starter's Rust NSHMs (`starter-native`, `starter-media`, `nsh-microphone`, `nsh-secure-storage`) cannot compile on Windows without both MSVC and the Windows SDK.
- **nsh 0.11.0**, from the release's installer:
  ```sh
  curl -fsSL https://github.com/longbridge/nsh/releases/download/v0.11.0/install.sh | NSH_VERSION=v0.11.0 sh
  nsh component add android ios web
  ```
  It installs into `~/.nsh` and links `~/.local/bin/nsh`. `nsh --version` must print 0.11.0. The NSHM crates still ask for 0.10.1 (`ext/*/Cargo.toml`); `nsh build` compiles the app against 0.11.0. Platform runtimes are components; a command that needs one also adds it on demand.
- **Rust stable** with the cross-compile targets:
  ```sh
  rustup target add aarch64-apple-ios aarch64-apple-ios-sim \
      aarch64-linux-android armv7-linux-androideabi x86_64-linux-android \
      wasm32-unknown-unknown
  ```
- **Android SDK and NDK 28** (Android Studio's SDK is fine), with `ANDROID_HOME` pointing at the SDK. The Android builds recorded in `docs/STATUS.md` used NDK 28; NDK 29's `llvm-ar` looped on the author's Mac. CI installs the runner's latest NDK and pins none (`ANDROID_NDK_LATEST_HOME`, `.github/workflows/ci.yml:164`). `/usr/bin/java` on macOS is a stub with no runtime behind it; export Android Studio's JDK before Android builds:
  ```sh
  export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
  ```
- **just** for the recipes (`brew install just`).
- **bun**, for the TSX package only: `scripts/link-siblings.sh` runs `bun install` in `packages/remote-screen`.
- The two sibling libraries, for the TSX package only. The Rust crate takes `nsh-query` and `nsh-form` from crates.io; `packages/remote-screen` links their TypeScript packages from checkouts next to this repo, as `../nsh-query` and `../nsh-form` or as `../query` and `../form`:
  ```
  parent/
  ├── nsh-starter/   (this repo)
  ├── nsh-query/
  └── nsh-form/
  ```

The first build compiles the whole NSH crate graph and takes a while; builds after that are incremental.

## From a clean clone to a running app

```sh
git clone https://github.com/SuperNSH/starter.git
cd starter

just check         # rustfmt + clippy -D warnings
just test          # cargo test
nsh check          # TSX type check at the root (runs cargo check first)
nsh test           # cargo test, then the headless TSX tests
scripts/link-siblings.sh   # links ../nsh-query and ../nsh-form into packages/remote-screen (needs them checked out)
just test-tsx      # packages/remote-screen: nsh check, nsh build, nsh test
just run-macos     # AppKit dev host, rebuilds and restarts on change
just run-ios       # iOS simulator
just run-android   # first device adb lists
just run-web       # the browser
```

`nsh run --target ios` needs a booted simulator (any iPhone; it picks the newest otherwise). `nsh run --target android` needs a running emulator or a plugged device. On Android, set `JAVA_HOME` as above — `just run-android` does it for you when it is unset.

## Commands

| Recipe | What it runs |
|---|---|
| `just check` | `cargo fmt --all -- --check` and `cargo clippy --all-targets -- -D warnings` |
| `just test` | `cargo test`; `just test settings` runs one screen's file |
| `just rules` | the architecture rules alone ([AGENTS.md](AGENTS.md)) |
| `just new-app <dir> <name> <id>` | a new app from this starter, without the demo screens (see below) |
| `just test-tsx` | `scripts/link-siblings.sh`, then `nsh check`, `nsh build` and `nsh test` inside `packages/remote-screen` |
| `just smoke` | `nsh test` at the root, then `just test-tsx` — the whole-tree headless gate |
| `just run-macos` / `run-ios` / `run-android` / `run-web` | `nsh run --target <t>` |
| `just package` | `nsh package --target macos`, `ios-simulator`, `android` and `web`, into `.nsh/out` |
| `just rename <name> <id>` | rename the app everywhere it lives (see below) |
| `just rename --roundtrip-test` | prove the rename: copy, rename, run the criterion-1 gate (fmt, clippy, `cargo test`, `nsh test`) in the copy, clean up |
| `just status` | print `docs/STATUS.md` — what is done and how it was verified |

Per-target smoke suites (open every page, screenshot) run as `nsh test --target macos|ios|android` — the web target passes only the features that exist on the web, and the rest are listed in `docs/STATUS.md`.

## Finding your way

[AGENTS.md](AGENTS.md) is the map: what each folder under `src/` is for, where a new thing goes, the shape every screen folder has, and the rules `just rules` checks. [docs/recipes/](docs/recipes/) has a step list for each common change, starting with [adding a page](docs/recipes/add-a-page.md).

## Starting a new app

```sh
just new-app ../acme-notes acme-notes com.acme.notes
```

This copies the repo to the directory without the demo screens (`src/showcase`), their tests, the remote-screen package and this starter's build records, then renames it. The copy keeps Home, Items (a list with a detail on `nsh-query`), Sign in (a form on `nsh-form`), Settings and Diagnostics, the shell, the store, the services with the fake API, the ui library and the native code, and passes `just check` and `just test` as made.

## Renaming the app

```sh
scripts/rename.sh acme-app dev.acme.app       # in place, in this checkout
scripts/rename.sh --roundtrip-test            # prove it on a throwaway copy
```

The script replaces the name and id everywhere they live: `nsh.json`, the Cargo package name and crate ident, the `#[native_module]` specifier, `src/main.rs` (title and app id), the i18n `app.name`, and every other text file that mentions them. `--roundtrip-test` copies the repo (without `target/`, `.nsh/`, `.git/`) to a sibling directory, renames the copy, runs the full gate there (`cargo fmt` check, clippy, `cargo test`, `nsh test`), reports pass/fail, and always deletes the copy. It exits 0 only on a pass.

## The signed TSX package

`packages/remote-screen` is a TSX feature that uses the TypeScript `nsh-query` and `nsh-form`. It is published as a signed package with `nsh publish` and loaded on demand, with `nsh verify` and a revocation path (`nsh revoke`). Keys are generated at run time and never committed. [docs/architecture.md](docs/architecture.md) walks the delivery path; the package's `scripts/delivery.sh` is the runnable version.

## Documentation

- [AGENTS.md](AGENTS.md) — the map of the source, the rules and the commands.
- [docs/architecture.md](docs/architecture.md) — how the layers, routes, pages, navigation, state and services work together.
- [docs/recipes/](docs/recipes/) — step lists: add a page, shared state, a service, a control, a string, move to a new NSH release.
- [docs/coverage.md](docs/coverage.md) — every `nsh_base` and `nsh_core` element export on 0.4.0, where it is used, why anything is not, and what 0.5.0 and 0.6.0 added.
- [docs/gpui-starter-parity.md](docs/gpui-starter-parity.md) — feature-by-feature against the GPUI starter this repo mirrors.
- [docs/upstream-issues.md](docs/upstream-issues.md) — known `nsh-query`/`nsh-form` bugs and their workarounds.
- [docs/STATUS.md](docs/STATUS.md) — what is done, what was verified how, what is not verified.
- [CONTRIBUTING.md](CONTRIBUTING.md) — the gates, the test rules, the doc standards.

## License

[MIT](LICENSE)
