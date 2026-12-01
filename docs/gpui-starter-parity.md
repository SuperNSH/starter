# gpui-starter parity

This repo mirrors `gpui-starter` (a desktop GPUI boilerplate) feature for feature where NSH gives the idea a place to live. This page says, for each feature of that boilerplate, what the NSH version here is — or why NSH makes it meaningless. The source list is gpui-starter's README feature list and its `docs/desktop-boilerplate-features-plan.md`.

Legend: **ported** — a real implementation exists in this app; **adapted** — the same job, done the NSH way; **out** — NSH's model removes the problem.

## Shell and lifecycle

| gpui-starter | Here |
|---|---|
| Lifecycle state machine (startup, shutdown, crash handling, first-run detection) | **ported** in `src/shell` + `src/store and src/services`: lifecycle stage tracking, panic capture into file logs, first-run flow persisted in typed config. |
| Routed pages with deep links (`gpui-starter://settings`) | **ported** in `src/shell`: a typed route enum; deep links parse into the same enum through `nav_stack`, which gives them the native back stack on iOS and Android for free. |
| Command palette (Cmd+K, fuzzy search) | **ported**: `nsh_base`'s `Command` component driving the same registry the menus and shortcuts use. |
| Undo/redo stack (Cmd+Z / Cmd+Y) | **ported** in `src/store` + `src/shell`: history types next to the stores, palette and menu entries wired to them. |
| Event bus (typed `AppEventQueue`, emit/drain) | **ported** in `src/store and src/services`: signals and an app event bus; cross-module state never goes through one-off globals. |
| Custom title bar with drag regions | **adapted**: the desktop shell builds its title bar area and every page's `header` slot; mobile gets the system header through `NavPage` instead of a hand-rolled bar. |
| Status bar (route, tasks, degraded state, last error) | **ported** in `src/shell`. |
| Application menus, keyboard shortcuts | **ported**: `nsh/desktop` `Menu` plus the shared command registry; shortcuts through the keymap. |
| Single-instance guard + IPC deep-link forwarding | **ported**: `"singleInstance": true` in `nsh.json`; a second launch on Windows or Linux hands its arguments to the running instance, which comes forward and opens the link among them (`shell::deep_link::listen_second_instances`). macOS has one instance per bundle already. The link extraction is unit-tested; the headless driver in `nsh-testing` 0.7.1 cannot deliver a second launch, so the forwarding itself is unverified on screen. |
| Android back order | **adapted** (gpui-starter has no mobile story): back order through the nav stack with `pop_on_back` and the dirty-form guard. |

## State, persistence, data

| gpui-starter | Here |
|---|---|
| JSON config with schema migrations, atomic writes, quarantine | **ported** in `src/store and src/services`: typed config in NSH `Storage` with schema migrations and recovery; the diagnostics page shows the migration result. |
| SQLite persistence (`rusqlite`) | **adapted**: NSH apps get `Storage` from the runtime, so the boilerplate demonstrates typed config + query cache rather than embedding a second database; a document saying when to reach for one lives in the architecture page if a real app needs it. |
| gpui-query async state (TanStack-style) | **ported** as `nsh-query`: caching, retries, invalidation, optimistic updates, infinite lists — with the feed, detail and devtools pages as the demo. |
| Window bounds persistence | **ported**: the main window opens with `restore_bounds(true)` (`src/lib.rs`): the core keeps its placement under the window's id and fits it to the displays there are. Not verified across a relaunch on screen. |
| Session/account placeholder | **ported**: `src/services/auth.rs` holds the provider seam with a mock provider (sign in, session token, resume); `src/store/session.rs` keeps the user and resumes the session at launch from the secret store (`tests/session.rs`). The real provider swaps in by replacing one file. |
| Secure storage boundary (`keyring`) | **ported** on `nsh-secure-storage` 0.1.0: `src/services/secrets.rs` writes the session token to the Keychain (Apple), Keystore (Android), Credential Manager (Windows) or Secret Service (Linux); tests route it to an in-memory backend. |

## Observability and support surface

| gpui-starter | Here |
|---|---|
| File logging (`tracing-appender`) | **ported** in `src/store and src/services`: file logging with the path surfaced on the diagnostics page. |
| Telemetry with off/local/remote sinks + consent gate | **adapted**: `src/services/analytics.rs` and `src/services/monitoring.rs` are sink traits with local implementations; remote sinks arrive with the analytics/monitoring projects and keep the same consent gate. |
| Diagnostics page (subsystem status, log path, actions) | **ported** in `src/store and src/services`. |
| Central error surface (structured errors, retry/dismiss) | **ported**: structured errors surfaced through toasts (`Toast`/`ToastStack`) and the error surface, never panics. |
| Background task manager with drain-on-shutdown | **ported** in `src/store and src/services`; the status bar shows running tasks. |
| Capability registry (supported/enabled/degraded/reason) | **ported** in `src/store and src/services`, backed by `nsh.json` capabilities — NSH already gates native surfaces (network, webview, clipboard, picker, speech, host) at the manifest level, so the registry tracks the app's own seams on top. |
| Frame-time debugger | **adapted**: `nsh run --fps` / `nsh test --fps` and `--trace` give mount budgets and frame costs; `trace/` holds the recorded runs (data area, planned until it lands). |
| Crash report generation | **adapted**: panics land in the file log with lifecycle context; there is no separate crash-store surface on 0.6.0 (no crash API in `nsh-core/src`). |
| Error boundary | **ported**: the root wraps pages in an `ErrorBoundary` (TSX) / `catch_error` (Rust) so a broken page degrades to the error surface. |

## Desktop platform surfaces

| gpui-starter | Here |
|---|---|
| macOS tray icon | **ported**: on macOS the command bar (`src/native/command_bar/`) draws the menu bar item with AppKit; on Windows and Linux `src/shell/tray.rs` sets NSH's `Tray` with Show Window, Command Palette, Go (every page), Palette (every theme) and Quit. |
| Global hotkey (Alt+Space) | **ported**: Option+Space opens the command bar from any app on macOS (AppKit, `src/native/command_bar/`); Alt+Space shows the window and its palette on Windows and Linux through `register_global_shortcut` (`src/shell/tray.rs`). |
| Native local notifications + inbox + toast fallback | **ported**: the Platform page's notifications card sends through NSH's `Notifications` module; when the system takes none a toast stands in, and every notification lands in the app's inbox (`src/store/inbox.rs`: newest first, unread count, mark read, clear), `tests/platform.rs`. |
| Native file/folder pickers, clipboard, opener | **ported** on `src/showcase/platform` over NSH's `picker`, `Clipboard`, `openUrl`/`open_path`, with capability keys declared tightly in `nsh.json`. |
| Connectivity probe (reqwest) + interface diagnostics | **adapted**: connectivity is a state signal fed by the http seam's probe against the fake API; the offline banner on the feed is the demo. |
| Web contents (`web_view`) | **ported** on the canvas page with messaging, behind the `webview` capability. |

## Content and delivery

| gpui-starter | Here |
|---|---|
| i18n in en + zh-CN | **ported**: `rust-i18n` with `i18n/{en,zh-CN}.yml`, locale switching, RTL checks. |
| Accessibility (AccessKit bridge, live regions) | **adapted**: NSH's accessibility surface (`announce`, roles, `setAccessibilityFocus`, `screenReader`) per https://nsh.dev/docs/accessibility.md; the platform page demonstrates labels and live announcements. |
| 24 hot-reloadable themes | **ported**: the app's own theme plus 23 palettes converted from gpui-starter's theme families (`tools/themes/convert.py` → `themes/presets/*.json`), laid over `themes/theme.json` and set while the app runs (`set_tokens`); picked in Settings or the tray, saved in the config and restored at launch (`src/store/appearance.rs`, `tests/settings.rs`). A palette with one side only switches the appearance to it. |
| Marketing site (`web/`) | **out**: not part of a boilerplate's job here; the `web` target is the app itself as a static site (`nsh package --target web`). |
| Auto-updater (signed manifests) | **adapted**: NSH's delivery path is signed packages (`nsh publish`/`verify`/`revoke`) — proven end to end by `packages/remote-screen`; update machinery is the runtime's, not the boilerplate's. |
| Wasm build | **adapted**: the `web` target is a supported NSH destination (`nsh run --target web`, `nsh package --target web`) rather than a hand-maintained wasm toolchain. |
| Demo app features (tray quick menu, hotkey launcher) | **out**: replaced by the four-target page map in the README. |

## Showcase pages (gpui-starter `docs/plans/`)

| gpui-starter page or plan | Here |
|---|---|
| 01 Canvas foundation, 05 Canvas showcase | **ported**: `canvas` (sketch, frame loop, charts, shapes, bézier, node graph, particles, text, image, shared board) on NSH's `canvas` Painter. |
| 06 Infinite canvas | **ported**: `infinite_canvas`, 1k/5k/20k notes, grid-bucket culling, three LODs, minimap, selection, fly-to, perf HUD. |
| 07 Canvas shaders, 11 WGPU embed, model viewer | **adapted**: `shaders` draws four WGSL programs on NSH's `shader` element (NSH has no offscreen wgpu bridge for apps); the model viewer projects on the CPU onto a canvas. |
| 08 Multiuser canvas | **ported**: `multiuser` syncs live through `tools/collab-server` (a WebSocket relay with rooms, presence and catch-up; `just collab-server`) over `tungstenite` on native and the browser's WebSocket on the web, with reconnect, backoff and offline replay; the local network simulator stays as the default. End-to-end checked against the real server from two native engines and from headless Chrome. |
| 09 Floating UI, 10 Floating canvas, 02 floating windows | **ported**: `floating`, palettes that drag, dock, collapse and stack over a mini-paint canvas, saved in `Storage`; Pop out opens a real always-on-top window on desktops. |
| 12 Real app UI (analytics) | **ported**: `analytics`. |
| 13 Music player | **ported**: `music` plays real audio through NSH's `audio_player` (synthesized album loops in `assets/music/`), with the app clock as the fallback where nothing plays sound. |
| 14 Image editor | **ported**: `image_editor` opens PNG (own decoder) and JPEG, baseline and progressive, with EXIF orientation (`zune-jpeg`), exports PNG, and fits a phone's width. |
| 15 Tutorial mode | **ported**: `tutorial`, the tour on its own page's targets. |
| 16 Waveform, 18 Microphone, 19 Audio playback | **ported**: `audio` has the pyramid waveform, a clip player that plays through the speakers with the playhead following it, the meter, the FFT spectrum and real microphone input (`nsh-microphone`). |
| 17 System controls, 27 Desktop widgets, 04 Menu bar charts | **ported**: `system` reads the platform (`src/native/system/`): on macOS battery, volume and mute, Wi-Fi, low power mode, brightness (through the private DisplayServices framework, badged as such), Bluetooth power and paired devices (IOBluetooth, read after the user asks, as gpui-starter gates it) and Focus status (`INFocusStatusCenter`, after the user allows it); iOS, Linux (sysfs) and Windows (`GetSystemPowerStatus`) read what they expose; the rest is badged Simulated or Unavailable with its reason. A desktop clock widget opens as its own click-through window. |
| 03 Notch floater, 25 widget window shims | **ported**: the notch floater is an AppKit panel at the notch (`src/native/notch/`); click-through and always-on-top come from NSH's own window attributes (`ignoresMouseEvents` and the floating level on macOS, `WS_EX_TRANSPARENT`/`HWND_TOPMOST` on Windows, an empty input region on Linux), switched per popped-out window on the Floating page. |
| 26 Wayland layer-shell widgets | **out**: NSH 0.7.1's Linux backend has no layer-shell surface and keeps its GTK windows private, so an app cannot make one; gpui-starter gets it from gpui-kit. |
| AI chat, error playground, query playground and devtools | **ported**: `ai_chat`, `errors`, `query_lab` and `data_devtools`. |
| Gallery sections | **ported**: the gallery adds Layout, Loading, Messaging, Media, Markdown and Theme to its existing sections. |
| 20 Release bundling | **adapted**: `nsh package` per target. |
| 21–24 Auth | **adapted**: the provider seam, sign-in page, account card and secure session (`services::auth`, `pages/sign_in`, `services::secrets`); social providers wait for the real auth project. |

## What the GPUI list does not cover (and this repo adds)

- The mixed Rust + TSX delivery: a signed TSX package (`packages/remote-screen`) loaded on demand with verification and revocation.
- Native mobile as a first-class target: simulator/device smoke suites, `nsh/mobile` tab bar, safe areas, keyboard and back order.
- `nsh-query` and `nsh-form` as the only paths for async state and forms, with a fake API and latency/failure switches instead of a server.
- Per-area integration tests under `tests/` (planned until each area lands its file) plus headless TSX tests, all through the UI on a manual clock.
