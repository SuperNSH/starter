# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.1.2] - 2026-12-31

- Require NSH 0.12.0.
- Update nsh-form to 0.6.2.

## [1.1.1] - 2026-12-31

- Require NSH 0.12.0.

### Added

- Bottom sheets that rest at several heights: pull the handle to fill the screen, scroll to the last row at any height, and optionally expand on scroll. Phone sheets have a handle and close on a downward swipe. The UI gallery shows them under Overlays.
- A shared element demo in the UI gallery, under Surfaces and layout: a tile and its name move into the screen it opens.
- A Glass interface style (Settings ▸ Appearance ▸ Interface style). On macOS the desktop shows through the window (Liquid Glass on macOS 26 and later, an under-window blur before) and on Windows 11 Acrylic does; popovers, sheets, dialogs, toasts and the palette frost in place on macOS, iOS, Android and the web. The setting is saved, restored and undoable; "system" picks Glass on macOS and Classic elsewhere, and the high-contrast palette forces Classic.
- The Nex palette (`themes/presets/nex.json`): Primer-like roles whose text meets AA on its fills.

### Changed

- Glass on the web is a lens: buttons, bars, menus, popovers, dialogs, toasts and the palette bend and brighten what is behind them, under a lit rim. Buttons and pills are one even fill inside a thin edge that catches the light at two corners. It was a blur under a grey gradient. It shows in light mode too. Safari and Firefox keep a blur with the same rim. Settings on the web are one sheet of glass.
- Date and time wheels on the web scroll as far as the touchpad or mouse takes them, then settle on a row. They moved one row per swipe.
- Home in a narrow desktop window has the header every other page has, so its content starts below the window's buttons and the window can be dragged by it.
- Dragging a slider moves nothing around it: the level in the gallery, the volume in Music and the readings on Audio each keep a fixed column.
- A select opens the system's own menu on iOS and macOS. Android, Windows, Linux and the web draw a menu that looks like it, frosted under Glass. A select that searches or clears stays drawn everywhere.
- Selects, comboboxes, the birth date calendar and menus open beside their field on phones. They were bottom sheets.
- Glass on Windows and Linux is drawn by a shader that blurs, bends and tints what is behind it, as Android's does: buttons, pill tabs, button groups, the tab bar, menus, popovers, dialogs, sheets, toasts and the palette. Without a GPU the drawn look stays.
- Settings on Windows and Linux goes behind the main window when that one is clicked, as on macOS, and still closes with it. It always stayed in front.
- The window buttons are 32 points tall on Windows, where they filled the whole header, and drawn by the app on Linux, in line with the header.
- The sidebar's rows fade under its footer the way they do under its header.
- The command palette's search field has the focus as the palette opens on Linux, and the row under the pointer stands out in every theme.
- The macOS command bar has a stronger tint, follows the interface style, marks the row under the pointer, and shows each row's group or shortcut at its right edge on Apple silicon.
- A click on the command button while the palette is open closes it, where it used to open again at once.
- The command palette follows the interface style: opaque in Classic. It was always translucent, which is unreadable where no backdrop filter is drawn, as on Linux.
- Under Glass the sidebar and the page header sit on the window's ground instead of painting their own fill.
- The brand's design rules hold on every screen: one type scale, one spacing scale, corners by role, two shadows, one look per state, and popups that only fade. `docs/design.md` has them, and `just rules` checks them.
- Every screen but Native vs app uses the app's own set of controls, and every group of choices shows which one is selected. The gallery's native controls and the Platform page's tab bar card are gone.
- Native vs app gives the alert, the dialog, the sheet and the action sheet a row each. On iOS the system's own sheet is beside the app's.
- Every page fills the window and starts on the same left edge, in line with the header's buttons and the status bar; none sits in a centred container. Sections and form fields go side by side, tiles add columns as the window grows, and Data and Items show the open row beside the list. A narrow window goes back to one column. Fields, selects and sliders stop at a readable width, facts sit in a compact grid with the value under its label, and the orders on Lists are a table.
- A post on Data looks like a social post: the author's picture, name and time at the top, then the text, then the like and comment buttons, all inside the card. The page of a post and the loading placeholders match.
- The slider is the system's own on macOS, and the segments on iOS are the system's grey.
- Every sheet opens from the bottom, with its title and a close button in one row, and floats where the window has room. The notification settings and the order details used to open at the right side.
- The command palette and the macOS command bar have more room, and their icons, text and footer line up.
- The tab bar on iOS shows the same icons in every interface style.

### Fixed

- The Platform page opens on the web. It asked for a desktop window there.
- A post on Data opens as its own page. On a desktop it opened inside the feed, with a second back button.
- A sheet on a phone no longer keeps room for the status bar above its title.
- Start dictation no longer closes a development build on macOS. The Platform page says that it needs the packaged app.
- Icons show on pages that always move, such as Shaders and Canvas, under Glass on Linux.
- A disabled slider on Android keeps its whole thumb at either end.
- The revenue chart fits a phone's width, and Music's player reaches the bottom of an iPhone's screen.
- The infinite canvas's zoom keys use the names NSH knows, so it logs no warning for them.

## [1.1.0] - 2026-12-11

### Added

- Motion shows a shared element (NSH 0.9's `shared_element`): a card that opens from its own frame.

### Changed

- `nsh-query`, `nsh-form`, `nsh-secure-storage` and `nsh-microphone` 0.2.0 and `nsh-oauth2` 0.3.0 come from crates.io, on NSH 0.9; `vendor/` is gone.
- Dependencies: argon2 0.6, base64 0.23, sha2 0.11, symphonia 0.6, sysinfo 0.40, tungstenite 0.30 (tokio-tungstenite in `tools/collab-server`), and every lockfile entry at its newest compatible version. The `ahash` pin for the web is gone: getrandom 0.4.4 fixed what it avoided.
- The toast host, the gallery's and the Overlays page's demos, Music and the audio clip tick only while something moves, so an idle app no longer wakes 20 times a second.
- A new app (`scripts/new-app.sh`) leaves out `symphonia` and `zune-jpeg`, and keeps `nsh-oauth2` in `nsh.json` and `nsh.lock`.
- `packages/remote-screen` links the siblings' 0.2.0 layout: `../nsh-query` and `../nsh-form` (or `../query`, `../form`) with `tsx/` inside.
- CI keeps the gates' build caches instead of the demo builds', and builds without debug info in every job.

## [1.0.0] - 2026-12-10

### Changed
- Require NSH 0.9.
- `nsh-oauth2` is vendored under `vendor/nsh-oauth2` on NSH 0.9.0: its 0.2.0 release requires NSH 0.8 and pulled a second NSH runtime into the build.

### Added
- Simplified Chinese for every screen: Home, Diagnostics, every showcase page and the gallery, in per-screen language pairs under `i18n/`, each with a language-switch test. Architecture tests check each pair has the same keys and that no key lives in two pairs.
- **Live multiuser**: `tools/collab-server`, a WebSocket relay (`just collab-server`); the Multiuser page's Live mode syncs through it on native (`tungstenite`) and the web (the browser's WebSocket), with reconnect, backoff and offline replay.
- **Real audio** in Music and the Audio clip player (`audio_player`, synthesized loops in `assets/music/`); **JPEG** in the image editor (`zune-jpeg`, EXIF orientation); the image editor fits a phone's width.
- **Real system values** (`src/native/system/`): macOS battery, volume, Wi-Fi, low power mode, brightness (private DisplayServices, badged), Bluetooth (IOBluetooth, after the user asks) and Focus (`INFocusStatusCenter`); iOS, Linux and Windows sources. The **notch floater** (`src/native/notch/`), click-through and always-on-top popped-out windows, and a click-through desktop clock.
- **gpui-starter parity: 13 new demo screens** under `src/showcase/`, each with its own `tests/<screen>.rs`. Infinite canvas: 1k/5k/20k procedural notes, a grid spatial index for culling, three levels of detail, a minimap, selection and editing, fly-to, a perf HUD. Multiuser canvas: last-writer-wins registers with Lamport stamps and tombstones, three demo peers, presence and follow, a network simulator with offline replay, a conflict demo, the op log. Shaders: four WGSL programs and a CPU 3D model viewer with an OBJ parser. Image editor: brush, shapes, fill, crop, rotate, flip, adjustments, history, PNG open and export. Analytics, Music, Audio, AI chat, Tutorial, Error playground, Query lab, System widgets and Floating UI.
- The gallery's Layout, Loading, Messaging, Media, Markdown and Theme sections.
- **Palettes**: 23 theme families converted from gpui-starter (`tools/themes/convert.py` → `themes/presets/`), picked in Settings or the tray, set while the app runs, saved and restored (`store::appearance`).
- **Secure storage**: the session token in the platform's secret store through `nsh-secure-storage` (`services::secrets`); a relaunch resumes the session (`store::session::restore`, `tests/session.rs`).
- **Microphone**: the Audio page's live input records through `nsh-microphone` (`services::microphone`), with the usage descriptions, the macOS entitlement and Android's `RECORD_AUDIO` in `nsh.json`.
- On Windows and Linux, a tray icon (`shell::tray`) and Alt+Space; `"singleInstance"` with the second launch's link forwarded (`deep_link::listen_second_instances`); the main window reopens where it was left (`restore_bounds`).
- A notification inbox with a toast fallback (`store::inbox`, the Platform page's notifications card).
- `ui::controls::slider_named`, `AppError::caused_by` and `AppError::chain`, `config::peek` (a read that saves no migration), and the config's `palette`, `remember_session` and `tutorial_dismissed`.

### Fixed

- `tests/remote_screen.rs` finds the sibling `nsh-query`/`nsh-form` checkouts under either name (`../nsh-query` or `../query`) and replaces a dead link.
- `scripts/new-app.sh` drops every demo screen's test file, read from `src/showcase`, rather than a fixed list.

### Added (template screens)

- Two template screens a new app keeps. **Items** (`src/pages/items/`): a list on `nsh-query` over the fake API, with skeletons, an error with Retry, an empty state, and a row that opens the item (pushed on phones, presented by the list on desktop widths); links `items` and `items/<id>`. **Sign in** (`src/pages/sign_in/`): an email and password form on `nsh-form` over the new `store::session`, which calls the mock auth seam; field errors, a refusal on the form, the signed-in name and Sign out; link `sign_in`. Settings gains an Account card. Nothing is gated on signing in. Both are translated (`items.*`, `sign_in.*`, `settings.account.*`).
- `ui::form` (the form glue the demo forms used, moved out of the showcase so pages can use it) and `ui::nav::list_row`.
- The fake API's empty switch (`set_empty`), `posts()`, and `ApiError::NotFound` for an id that does not exist (it panicked before).
- The mock auth provider refuses the password `wrong-password` (code `denied`), so the refusal path can be seen.

### Changed

- **NSH 0.7.1** (was 0.7.0): crates, `nsh-extra` in `nsh.lock`, the vendored libraries' requirements and the CLI CI installs. No source change was needed; 0.7.1 is rendering and tooling fixes.
- **NSH 0.7.0** (was 0.6.0). Breaking for code built on this starter:
  - `App` declares the app's `window()`; `startup::install()` runs in its content. `nsh.json` must grant `"windows"`, or the desktop app runs with no window.
  - The exit ask calls `quit()`. On macOS the close button still hides the window, and the Dock brings it back (`chrome::show_on_reopen`).
  - The helpers in `ui::desktop` take the `WindowRef` they act on (`current_window()`, read while rendering).
  - Speech comes from `nsh-extra` (`nsh.json` `"dependencies"`, pinned in `nsh.lock`); tests reach its fake with `call_fake`. A generated app leaves it out.
  - Test drags take `DragOptions`; a test that mounts one page as a desktop uses `nsh_testing::windowed_root`.
- `nsh-query` and `nsh-form` 0.1.0 require NSH 0.6, so their unchanged sources are in `vendor/` on 0.7.1 until they release for it.
- CI uses NSH 0.7.1 and installs the sibling TSX packages' npm dependencies (its Rust and TypeScript jobs failed without them).
- The error banner sits above the tab bar, the status bar and the home indicator, and leaves their presses alone.
- A page's bottom room is padding (`ui::layout::page_bottom`), counted once; on iOS the home indicator's inset was added three times. Content starts right under iOS's large title.
- `ui::layout::page_scroll` is every page's scroll; it no longer bounces on desktops, where the bounce pulled the page far off its header.
- macOS: the header's native icon buttons are 32 pt circles (they were squashed to the symbol's height). The narrow window's header has no sidebar toggle, as it has no sidebar.
- Home's cards drop their empty bottom space; Overlays and Sign in keep to the left edge at a readable width.
- The TSX suites scroll by the difference they need, never thousands of points past an end.
- `nsh-query` and `nsh-form` come from crates.io (0.1.0) instead of `../` path dependencies; the TSX package still links the sibling checkouts.
- `scripts/new-app.sh` keeps the fake API and both libraries; the new app's phone tabs are Home, Items and Settings.
- The phone tab bar is Home, Forms, Data, Motion, Items (Lists left it to stay at five).
- Home's rows come from `pages::home_rows()` (was the `HOME_ROWS` const) and open the item and Sign in.

- The source is laid out for navigation: `src/pages` (the app's screens), `src/showcase` (the demo screens), `src/shell`, `src/store`, `src/services`, `src/ui`, `src/native`, with `routes.rs`, `error.rs` and `startup.rs` at the root. `features`, `foundation`, `state`, `platform` and `app` are gone. `AGENTS.md` is the map.
- Every screen declares one `Page` record; the shell reads records and names no screen. Adding a screen is a folder, a `Route` variant and one line in `src/pages/mod.rs`, where it was eleven edits in the route table.
- One name per screen. Renamed: `ui` → `gallery`, `native` → `native_vs_app`, `remote` → `remote_screen`, `device` → `platform_device`, `query-devtools` → `data_devtools`, `data-item` → `data_item`. Their links (`nsh-starter://gallery`, `nsh-starter://platform/device`) and test ids (`page-gallery`) changed with them.
- TSX suites moved under `tests/` (`tests/smoke`, `tests/vision`, `tests/trace`).
- The error banner and the config-save log line now run in the real app (`shell/error_surface.rs`, `startup.rs`); the demo root that used to host them is gone.
- Every `global::<T>()` has a type of its own; `unsafe` is confined to `src/native` and forbidden elsewhere by the compiler; no source file is longer than 500 lines.

### Added

- `tests/architecture.rs` (`just rules`): the layout's rules, each failure saying how to fix it.
- A Settings page (name, language, appearance, telemetry), translated in both languages.
- `scripts/new-app.sh` (`just new-app`): a new app from the starter without the demo screens.
- `docs/recipes/`: step lists for the common changes.

### Removed

- `state::history::History`, `foundation::page_placeholder` and `foundation::DemoRoot`: unused outside tests.

### Added

- Links of the `nsh-starter://` scheme open their page: `nsh.json` claims the scheme and the shell listens with `next_url_scheme_open`.
- A Notifications card on the Platform page: permission state, ask, and a test notification (`notifications` capability).

### Fixed

- The sign-up birth date calendar spans the screen as a bottom sheet on phones; it hung at the lower left at a fixed 320 pt width.
- The Remote screen's "Loading this package" paragraphs no longer draw over each other on the web.
- The Device and Remote screen pages, and their strings, say 0.6.0.
- The sidebar toggle key is tested for every OS.
- The smoke test no longer scrolls Home at desktop width, which cost 25 s a page on the web: all 13 pages now run on the web target in 27 s.

### Changed: NSH 0.6.0

- All NSH crates move from 0.5.1 to 0.6.0; the sibling `nsh-query` and `nsh-form` crates move with them. CI's `NSH_VERSION` and the README install line say v0.6.0. Install the 0.6.0 CLI with the release's `install.sh` (README).
- `nsh.json` declares `"application": true`. 0.6.0 gates the main window, app menu, tray, global shortcuts and quit/restart behind it for apps that declare `capabilities`, and the shell uses `main_window()` and `set_application_menu`.
- The diagnostics page's capability registry lists 0.6.0's sixteen keys (`share`, `application` and `homeDir` are new).
- No other app code changed: none of 0.6.0's other breaking changes (`clip_utf16`, `AlertDialogOptions::show`, `ContextMenu` listeners, `Transition`, `ModalConfig`, `RichEditorEvent`, WebView downloads) touch this repo.

### Changed: NSH 0.5.1

- All NSH crates move from 0.5.0 to 0.5.1, a bug-fix release with no API changes; the sibling `nsh-query` and `nsh-form` crates move with them. Only `Cargo.toml` pins, `Cargo.lock` (NSH crates only), CI's `NSH_VERSION` and the install line in the README changed; no app code changed. Install the 0.5.1 CLI with the release's `install.sh` (README).

### Changed: NSH 0.5.0

- All NSH crates move from 0.4.0 to 0.5.0 (`nsh-core`, `nsh-base`, `nsh-platform-{ios,linux,macos,windows}`, `nsh-engine`, `nsh-testing`); the sibling `nsh-query` and `nsh-form` crates move with them, so one NSH version resolves. The CLI must be 0.5.0 too: install it with the release's `install.sh` (README); Homebrew still ships 0.4.0.
- Desktop windows use 0.5.0's `WindowRef` model: `main_window().set(..)` for the title bar and title, `set_mode` for maximize, `set_bounds` for the frame, `close()` to close (`src/ui/desktop.rs`, `src/shell/chrome.rs`, `src/platform/desktop_card.rs`). Behavior is meant to be unchanged.
- The Reorder demo's layout spring is `LayoutCurve::FittedSpring { damping_ratio: 0.7 }`, the same 0.7 damping ratio over 420 ms as before; 0.5.0's layout springs are physics-timed, so the motion may feel slightly different.
- The Quotes table's symbol column is fixed with `ColumnFixed::Left` (was `fixed: true`).
- Modules that call `t!` import rust-i18n's explicitly: 0.5.0's prelude brings its own `t!`.
- The device page names the new `Terminal` idiom.
- The diagnostics page's capability registry lists 0.5.0's thirteen keys (`windows`, `notifications` and `audio` are new; none is declared).
- The "not exposed" notes on the device and speech cards now say 0.5.0 (the device model and reading aloud are still not exposed).
- Two overlay tests press what a user can reach: the dialog's scrim at an uncovered corner, and the sheet's detents while the sheet is closed. 0.5.0's headless `press` lands where a view is drawn and fails on a covered view.

### Behavior changes from NSH 0.5.0 you may notice

- `focus-visible:` styles in `nsh_base` components show for keyboard focus only, no longer after a click or tap. This app's own wrappers use `focus:`.
- `scrollbar(false)` on the gallery's horizontal rail now also hides the horizontal indicator on desktop.
- An inverted list at its start shows rows inserted above it instead of keeping the first row in place (the chat page).
- Back no longer pops a stack in an unselected tab.
- An unknown or misspelled capability in `nsh.json` is a build warning, not an error.

## [1.0.0] - 2026-12-02

NSH 0.8.0

## [0.1.0] - 2026-11-07

### Added

- Rust app scaffolded with the `nsh init` shape: `nsh.json` (`"rust"`, `"root"`),
  `Cargo.toml` with `nsh-query` and `nsh-form` path dependencies, theme at
  `themes/theme.json`, and the module tree (`app`, `shell`, `foundation`,
  `state`, `services`, `ui`, `platform`, `features/{forms,data,lists,canvas,
  motion,overlays,remote_screen}`) with placeholder pages per feature area.
- `App.test.tsx` headless smoke test; `nsh check`, `nsh build` and `nsh test`
  pass on the scaffold.
- `justfile`: `check`, `test`, `test-tsx`, `smoke`, `run-macos`, `run-ios`,
  `run-android`, `run-web`, `package`, `rename`, `status`.
- `scripts/rename.sh`: renames the app's name and id everywhere they live,
  with a `--roundtrip-test` mode that proves the renamed copy passes the full
  gate (fmt, clippy, `cargo test`, `nsh test`) and always cleans the copy up.
- Project docs: this changelog, `CONTRIBUTING.md` (gates, test rules, doc
  standards), `AGENTS.md` (ownership map, evidence conventions), `README.md`
  (clean clone to running app, page map), `docs/architecture.md`,
  `docs/coverage.md`, `docs/gpui-starter-parity.md`, `docs/upstream-issues.md`.
- i18n scaffold with `en` and `zh-CN` locales.
- Shell: typed route enum with deep-link parsing, a nav stack every entry
  point drives, the lifecycle state machine, undo snapshots on navigation and
  the back guard (`src/shell/`).
- Foundation primitives: ids, time, validation, typed config, and the
  capability registry (`src/foundation/`); state modules for the event bus,
  background tasks and undo history (`src/state/`).
- Data feature: the infinite feed with optimistic likes and retry, the post
  detail, and the query devtools, backed by the local fake API with latency,
  failure and offline switches (`src/features/data/`,
  `src/services/fake_api.rs`).
- Lists feature: virtualized orders, the quotes `DataTable`, and the tree
  demo (`src/features/lists/`).
- Remote-screen package: the TSX feature over the TypeScript `nsh-query` and
  `nsh-form`, with its manifest, theme and `node_modules` symlinks to the
  sibling checkouts (`packages/remote-screen/`).
