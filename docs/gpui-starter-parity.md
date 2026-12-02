# gpui-starter parity

This repo mirrors `gpui-starter` (a desktop GPUI boilerplate) feature for feature where NSH gives the idea a place to live. This page says, for each feature of that boilerplate, what the NSH version here is — or why NSH makes it meaningless.

Reference: gpui-starter at `~/fo/gpui-starter`, commit `9068480` (`git -C ~/fo/gpui-starter rev-parse --short HEAD`, read 2026-12-02). The feature list is gpui-starter's README. The desktop-boilerplate plan, `docs/desktop-boilerplate-features-plan.md`, exists only in `~/ps/torii/gpui-starter/docs/`; `~/fo/gpui-starter/docs/` does not have it (`ls` of both paths). The plan cited below is that `~/ps/torii` copy, whose commit was not recorded.

Legend: **ported** — a real implementation exists in this app; **adapted** — the same job, done the NSH way; **out** — NSH's model removes the problem.

## Shell and lifecycle

| gpui-starter | Here |
|---|---|
| Lifecycle state machine (startup, shutdown, crash handling, first-run detection) | **ported**: lifecycle phases (`src/store/lifecycle.rs`), a panic hook that writes crash reports and a log line (`src/services/crash_report.rs`, installed from `src/lib.rs`), uploads them at the next launch when an endpoint is set, and the first-run flow (`src/shell/first_run.rs`). There is no Crashed or ShuttingDown phase. |
| Routed pages with deep links (`gpui-starter://settings`) | **ported** in `src/shell`: a typed route enum; deep links parse into the same enum through `nav_stack`, which gives them the native back stack on iOS and Android for free. |
| Command palette (Cmd+K, fuzzy search) | **ported**: `nsh_base`'s `Command` component driving the same registry the menus and shortcuts use, with a footer showing the live result count (`Command`'s `matched_count`, refreshed per query change) and the key hints (`src/shell/palette.rs:142`, `src/shell/palette.rs:204`; gpui-starter `src/gallery/sections/menus/command.rs:609-612`). The macOS command bar draws its own key-hint footer without a count (`src/native/command_bar/macos/panel.rs:215`). |
| Sidebar icon rail, collapsed state kept across launches | **ported**: a footer toggle narrows the desktop sidebar to a 52 pt icon rail (`src/shell/mod.rs:205`, `src/shell/mod.rs:257`, `src/shell/chrome.rs:58-76`); `sidebar_collapsed` is saved in the config (`src/store/config/mod.rs:72`) and restored at startup (`src/startup.rs:31`); gpui-starter `src/shell/root/app_root/render.rs:179` and `state.rs:356`. The older hide toggle stays beside it. |
| Last-route restore at launch | **ported**: `last_route` in the config (`src/store/config/mod.rs:71`) follows the page on top and is reopened at startup unless the launch carried a deep link (`src/store/nav.rs:136-160`, `src/startup.rs:43`); gpui-starter `src/shell/root/app_root/state.rs:240` and `set_route` (`state.rs:364`). |
| Shutdown drain and flush | **ported**: `on_app_quit` saves the current page, stops the session refresh timer and waits for running tracked tasks, bounded by the engine's `QUIT_TIMEOUT` of 200 ms (`src/shell/shutdown.rs:24-60`, installed at `src/startup.rs:33`); gpui-starter `src/app/init.rs:362-396`, `src/services/tasks.rs:182`. Tasks still running at the timeout are dropped with the engine. |
| Undo/redo stack (Cmd+Z / Cmd+Y) | **ported**: labelled entries ("Go to Settings", "Theme change", "Palette change") for navigation, appearance and palette (`src/store/undo.rs`); Cmd+Z, Cmd+Shift+Z and Cmd+Y; the labels show on Diagnostics. |
| Event bus (typed `AppEventQueue`, emit/drain) | **ported** in `src/store and src/services`: signals and an app event bus; cross-module state never goes through one-off globals. |
| Custom title bar with drag regions | **adapted**: the desktop shell builds its title bar area and every page's `header` slot; mobile gets the system header through `NavPage` instead of a hand-rolled bar. |
| Status bar (route, tasks, degraded state, last error) | **ported** (`src/shell/status.rs`): route, running tasks, unread inbox count, online state, session, lifecycle phase, a degraded note, and the latest error announced to screen readers. No updater or notification-backend rows. |
| Application menus, keyboard shortcuts | **ported** (`src/shell/menus.rs`, `src/shell/commands.rs`): Edit (standard roles), View with Language and Theme submenus, Go with Cmd+1..9, Tools with every palette command (availability and a reason when off), Window > Diagnostics; one command list feeds the palette, the macOS command bar and the menus. An account menu sits in the desktop header (`src/shell/account.rs:32`, mounted at `src/shell/page.rs:172`): the signed-in user's initial with Settings and Sign out, or Sign in when signed out, over the session store (`src/store/session.rs`); gpui-starter `src/shell/account_menu.rs`. |
| Single-instance guard + IPC deep-link forwarding | **ported**: `"singleInstance": true` in `nsh.json`; a second launch on Windows or Linux hands its arguments to the running instance, which comes forward and opens the link among them (`shell::deep_link::listen_second_instances`). macOS has one instance per bundle already. The link extraction is unit-tested; the headless driver in `nsh-testing` 0.8.0 cannot deliver a second launch, so the forwarding itself is unverified on screen. |
| Android back order | **adapted** (gpui-starter has no mobile story): back order through the nav stack with `pop_on_back` and the dirty-form guard. |

## State, persistence, data

| gpui-starter | Here |
|---|---|
| JSON config with schema migrations, atomic writes, quarantine | **ported** (`src/store/config/`): schema 2 with migrations, validation lints shown on Diagnostics, and a newer-schema or unreadable document quarantined under `app.config.quarantine` instead of overwritten. NSH's `Storage` does the writing; there is no debounce or size cap. |
| SQLite persistence (`rusqlite`) | **adapted**: NSH apps get `Storage` from the runtime, so the boilerplate demonstrates typed config + query cache rather than embedding a second database; a document saying when to reach for one lives in the architecture page if a real app needs it. |
| gpui-query async state (TanStack-style) | **ported** as `nsh-query`: caching, retries, invalidation, optimistic updates, infinite lists — with the feed, detail and devtools pages as the demo. |
| Window bounds persistence | **ported**: the main window opens with `restore_bounds(true)` (`src/lib.rs`): the core keeps its placement under the window's id and fits it to the displays there are. Not verified across a relaunch on screen. |
| Session/account (gpui-auth, plans 21-24) | **ported** (`src/services/auth/`, `src/store/session.rs`, `src/pages/sign_in/`): email sign-up and sign-in against a local Argon2 backend (demo account `ada@example.com` / `hunter22`), OAuth 2 / OIDC with PKCE through `open_auth_session` (Google, GitHub, generic discovery; configured in `src/services/auth/providers.json`, none by default), refresh before expiry, revoke on sign-out, tokens only in the secret store, a provider chooser and a Settings account card. No TOTP (gpui-starter only plans it). |
| Secure storage boundary (`keyring`) | **ported** on `nsh-secure-storage` 0.1.0: `src/services/secrets.rs` writes the session token to the Keychain (Apple), Keystore (Android), Credential Manager (Windows) or Secret Service (Linux); tests route it to an in-memory backend. |

## Observability and support surface

| gpui-starter | Here |
|---|---|
| File logging (`tracing-appender`) | **ported**: `logging::init_file` writes `<data dir>/logs/app.log` from launch (`src/lib.rs`), panics included; the path and Open logs folder are on Diagnostics. |
| Telemetry with off/local/remote sinks + consent gate | **ported** (`src/services/telemetry/`, `src/store/telemetry.rs`): Off (the default) / Local (an in-memory ring on Diagnostics) / Remote (OTLP/HTTP JSON batches to a configured endpoint), chosen in Settings; `analytics::track` and `monitoring` go through the gate; page opens, theme and palette changes and sign-ins are tracked. The old schema-1 switch migrates to Local, never Remote. |
| Diagnostics page (subsystem status, log path, actions) | **ported** (`src/pages/diagnostics/view/`): data, config, crash-report and log folders, crash reports with Copy/Delete/Upload, telemetry mode and queue, connectivity and probe, notification permission, secure storage, the global shortcut, undo; actions Copy all diagnostics, Open logs folder, Reset first-run, Trigger test panic, Dismiss latest error. NSH 0.8.0 gives the app no cache path, and the row says so. |
| Central error surface (structured errors, retry/dismiss) | **ported**: structured errors surfaced through toasts (`Toast`/`ToastStack`) and the error surface, never panics. Toasts take an action button (Undo, Retry) through `ui::toast::notify_with_action` (`src/ui/toast.rs:59`), which runs the callback and closes the toast; gpui-starter source `src/services/error_surface.rs`. |
| Background task manager with drain-on-shutdown | **ported** (`src/store/tasks.rs`): tracked tasks run detached, so they outlive the screen or menu that started them; the status bar and Diagnostics show running ones. Quit waits for them briefly (`src/shell/shutdown.rs`). |
| Capability registry (supported/enabled/degraded/reason) | **ported**: `src/services/capabilities.rs:68` builds each entry (supported, enabled, degraded, reason) from `nsh.json` and, on the engine thread, the runtime `access()` (`allowed`, `capabilities.rs:44`, over `Access::allows_*` and the declared/granted `Capabilities`); Diagnostics draws state and reason per key (`src/pages/diagnostics/view/cards.rs:83`). Source: `gpui-starter/src/features/pages/diagnostics/rows.rs`, `capabilities::snapshot`. Where the runtime has no engine context a declared key counts as enabled. |
| Frame-time debugger | **adapted**: `nsh run --fps` / `nsh test --fps` and `--trace` give mount budgets and frame costs; `trace/` holds the recorded runs (data area, planned until it lands). |
| Crash report generation | **ported** (`src/services/crash_report.rs`, `src/store/crash.rs`): a JSON report per panic (message, location, backtrace when asked, version, phase, thread, time, OS) with the home folder scrubbed, listed on Diagnostics, uploaded with retries to a configured endpoint (none by default) at launch or on demand. Not on the web. |
| Error boundary | **ported**: every page is wrapped in `catch_error` (`src/shell/boundary.rs`); a failing page shows "This page failed" with Try again and goes to the error surface. |

## Desktop platform surfaces

| gpui-starter | Here |
|---|---|
| macOS tray icon | **ported**: on macOS the command bar (`src/native/command_bar/`) draws the menu bar item with AppKit; on Windows and Linux `src/shell/tray.rs` sets NSH's `Tray` with Show Window, Command Palette, Go (every page), Palette (every theme) and Quit. |
| Global hotkey (Alt+Space) | **ported**: Option+Space opens the command bar from any app on macOS (AppKit, `src/native/command_bar/`); Alt+Space shows the window and its palette on Windows and Linux through `register_global_shortcut` (`src/shell/tray.rs`). |
| Native local notifications + inbox + toast fallback | **ported**: the Platform page's notifications card sends through NSH's `Notifications` module; when the system takes none a toast stands in, and every notification lands in the app's inbox (`src/store/inbox.rs`: newest first, unread count, mark read, clear), `tests/platform.rs`. |
| Native file/folder pickers, clipboard, opener | **ported** on `src/showcase/platform` over NSH's `picker`, `Clipboard`, `openUrl`/`open_path`, with capability keys declared tightly in `nsh.json`. |
| Connectivity probe (reqwest) + interface diagnostics | **ported** (`src/store/connectivity.rs`, `src/services/connectivity.rs`): NSH's reactive network state plus an optional HTTP probe to a configured URL (off by default; Check connectivity); the status bar, Diagnostics and the Data feed's offline banner read it. No interface list. |
| Web contents (`web_view`) | **ported** on the canvas page with messaging, behind the `webview` capability. |

## Content and delivery

| gpui-starter | Here |
|---|---|
| i18n in en + zh-CN | **done**: `rust-i18n`, switching and restoring the language. The shell and Settings read `i18n/{en,zh-CN}.yml`; every other screen keeps its strings in a pair of its own (`i18n/<group>.{en,zh-CN}.yml`), and each group has a test that switches to zh-CN and back (`tests/i18n_*.rs`). Page titles (the sidebar, tabs, header, palette, command bar, Home cards and the first-run welcome) read `<page key>.page_title` from the pair that owns the screen (`src/store/locale.rs:63`, `src/pages/mod.rs:50`, `src/shell/mod.rs:136`, `:154`, `:324`, `:358`, `src/shell/palette.rs:70`, `src/shell/command_bar.rs:51`, `src/pages/home/view.rs:68`, `src/shell/first_run.rs:57`), and fall back to the record's English; gpui-starter `src/shell/root/app_root/render.rs`. Left in English on purpose: demo data, accessibility names tests select on, and text the system or a library hands over. |
| Accessibility (AccessKit bridge, live regions) | **adapted**: NSH's accessibility surface (roles, labels, `announce`); live announcements on the status bar's latest error, the tutorial's steps and the event bus. Several custom canvases and icon buttons still lack labels (see `docs/reviews/starter-evaluation.md`). |
| 24 hot-reloadable themes | **ported**: the app's own theme plus 23 palettes converted from gpui-starter's theme families (`tools/themes/convert.py` → `themes/presets/*.json`), laid over `themes/theme.json` and set while the app runs (`set_tokens`); picked in Settings or the tray, saved in the config and restored at launch (`src/store/appearance.rs`, `tests/settings.rs`). A palette with one side only switches the appearance to it. |
| Marketing site (`web/`) | **out**: not part of a boilerplate's job here; the `web` target is the app itself as a static site (`nsh package --target web`). |
| Auto-updater (signed manifests) | **ported** (`src/services/updater/`, `src/store/update.rs`, `src/pages/settings/updates.rs`): over `nsh-updater`, configured by `nsh.json`'s `"updater"` block (none by default): check (once a day at launch), download with progress, verify, install and restart; desktops only. Release steps in `docs/releasing.md` and `just update-manifest`. |
| Wasm build | **adapted**: the `web` target is a supported NSH destination (`nsh run --target web`, `nsh package --target web`) rather than a hand-maintained wasm toolchain. |
| Demo app features (tray quick menu, hotkey launcher) | **out**: replaced by the four-target page map in the README. |

## Showcase pages (gpui-starter `docs/plans/`)

| gpui-starter page or plan | Here |
|---|---|
| 01 Canvas foundation, 05 Canvas showcase | **ported**: `canvas` (sketch, frame loop, charts, shapes, bézier, node graph, particles, text, image, shared board) on NSH's `canvas` Painter. |
| 06 Infinite canvas | **ported**: `infinite_canvas`, 1k/5k/20k notes, grid-bucket culling, three LODs, minimap, selection, fly-to, perf HUD. |
| 07 Canvas shaders, 11 WGPU embed, model viewer | **adapted**: `shaders` draws four WGSL programs on NSH's `shader` element (NSH has no offscreen wgpu bridge for apps); the model viewer projects on the CPU onto a canvas, with orbit by drag (`src/showcase/shaders/viewer.rs:204`), zoom by wheel and pinch (`src/showcase/shaders/viewer.rs:189`, `:197`) and the distance slider, auto-rotate and Reset camera (`:285`); gpui-starter `src/features/pages/model_viewer/mod.rs:386-418` and `state.rs:96-125`. |
| 08 Multiuser canvas | **ported**: `multiuser` syncs live through `tools/collab-server` (a WebSocket relay with rooms, presence and catch-up; `just collab-server`) over `tungstenite` on native and the browser's WebSocket on the web, with reconnect, backoff and offline replay; the local network simulator stays as the default. End-to-end checked against the real server from two native engines and from headless Chrome. |
| 09 Floating UI, 10 Floating canvas, 02 floating windows | **ported**: `floating`, palettes that drag, dock, collapse and stack over a mini-paint canvas, saved in `Storage`; Pop out opens a real always-on-top window on desktops. |
| 12 Real app UI (analytics) | **ported**: `analytics`. |
| 13 Music player | **ported**: `music` plays real audio through NSH's `audio_player` (synthesized album loops in `assets/music/`), with the app clock as the fallback where nothing plays sound. |
| 14 Image editor | **ported**: `image_editor` opens PNG (own decoder) and JPEG, baseline and progressive, with EXIF orientation (`zune-jpeg`), exports PNG, and fits a phone's width. |
| 15 Tutorial mode | **ported**: `tutorial`, the tour on its own page's targets. |
| 16 Waveform, 18 Microphone, 19 Audio playback | **ported**: `audio` has the pyramid waveform, a clip player that plays through the speakers with the playhead following it, the meter, the FFT spectrum and real microphone input (`nsh-microphone`). |
| 17 System controls, 27 Desktop widgets, 04 Menu bar charts | **ported**: `system` reads the platform (`src/native/system/`): on macOS battery, volume and mute, Wi-Fi, low power mode, brightness (private DisplayServices, badged), Bluetooth (IOBluetooth, after the user asks) and Focus (`INFocusStatusCenter`, after the user allows it); iOS, Linux (sysfs) and Windows (`GetSystemPowerStatus`) read what they expose; CPU, memory and network come from `sysinfo` on desktops. A desktop clock opens as its own click-through window. On macOS the menu bar chart is a status item of its own whose title is a CPU sparkline and share, sampled each second (`src/native/menubar_chart/mod.rs:34`, `src/native/menubar_chart/macos.rs:89`, switched on at `src/showcase/system/floaters.rs:51`; gpui-starter `src/features/menubar_charts/mod.rs`, `popover.rs`); elsewhere, and for the CPU and memory charts, the in-page preview stays (`src/showcase/system/menubar.rs`): NSH's tray takes a menu, not a view. Desktop widget windows: the click-through clock window at `src/showcase/system/floaters.rs:78` and the Floating page's pop-out already cover gpui-starter's `src/features/pages/desktop_widgets/`. |
| 03 Notch floater, 25 widget window shims | **ported**: the notch floater is an AppKit panel at the notch (`src/native/notch/`); click-through and always-on-top come from NSH's own window attributes (`ignoresMouseEvents` and the floating level on macOS, `WS_EX_TRANSPARENT`/`HWND_TOPMOST` on Windows, an empty input region on Linux), switched per popped-out window on the Floating page. |
| 26 Wayland layer-shell widgets | **out**: NSH 0.8.0's Linux backend has no layer-shell surface and keeps its GTK windows private, so an app cannot make one; gpui-starter gets it from gpui-kit. |
| AI chat, error playground, query playground and devtools | **ported**: `ai_chat`, `errors`, `query_lab` and `data_devtools`. |
| Gallery sections | **ported**: the gallery adds Layout, Loading, Messaging, Media, Markdown and Theme to its existing sections. |
| 20 Release bundling | **adapted**: `nsh package` per target. |
| 21–24 Auth | **adapted**: the provider seam, sign-in page, account card and secure session (`services::auth`, `pages/sign_in`, `services::secrets`); social providers wait for the real auth project. |

## What the GPUI list does not cover (and this repo adds)

- The mixed Rust + TSX delivery: a signed TSX package (`packages/remote-screen`) loaded on demand with verification and revocation.
- Native mobile as a first-class target: simulator/device smoke suites, `nsh/mobile` tab bar, safe areas, keyboard and back order.
- `nsh-query` and `nsh-form` as the only paths for async state and forms, with a fake API and latency/failure switches instead of a server.
- Per-area integration tests under `tests/` (planned until each area lands its file) plus headless TSX tests, all through the UI on a manual clock.
