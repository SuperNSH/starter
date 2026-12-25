# nsh-starter

An application boilerplate for [Native Shell](https://nsh.dev) (NSH): clone it, rename it, ship it on macOS, iOS, Android, Windows, Linux and the web. It is also a reference for what NSH can do (`docs/coverage.md`).

The UI is TSX on NSH 0.11, with [`nsh-query`](https://github.com/SuperNSH/query) for async data and [`nsh-form`](https://github.com/SuperNSH/form) for forms. Rust is only in the native modules under `ext/`. No server or account is needed: a fake API backs the data screens.

## What is in it

| Screen | Shows |
|---|---|
| Home | Every page of the app |
| Items | A list from the fake API; a row opens its item |
| Sign in | Email and password, or Google, GitHub or OIDC in the browser |
| Settings | Account, name, language, appearance, themes and telemetry |
| Diagnostics | Config, capabilities, tasks, events and the log |
| UI gallery | Every control of the app's library, with its states |
| Native vs app | Each control as the app draws it and as the system does |
| Forms | A full sign-up and a settings form |
| Data | An infinite feed with optimistic likes, and query devtools |
| Lists | Tables, a tree, a calendar, a chat and a carousel |
| Canvas | Drawing, charts, shaders, SVG, media and the web view |
| Infinite canvas | Pan and zoom 20,000 notes, with culling and a minimap |
| Multiuser | A shared whiteboard with live peers and cursors |
| Shaders | WGSL shaders and a 3D model viewer |
| Image editor | Brush, shapes, crop, rotate and filters with undo |
| Motion | Springs, transitions, swipe rows and gestures |
| Overlays | Dialogs, sheets, menus, toasts and desktop panes |
| Platform, device | Safe areas, clipboard, picker, speech and locales |
| Remote screen | The record of a signed TSX package: verified and revocable |
| Analytics | KPI cards, filters, charts, a table and a detail sheet |
| Music | Albums, a playlist, a queue and a now-playing bar |
| Audio | Waveforms, a level meter, a spectrum and a player |
| AI chat | A streaming assistant chat with markdown replies |
| Tutorial | A spotlight tour |
| Errors | Raise every kind of error and watch it be handled |
| Query lab | Every `nsh-query` feature with knobs |
| System | Battery, volume and brightness controls and widgets |
| Floating UI | Tool palettes that float, dock and remember where they were |

## Prerequisites

- **nsh 0.11** on `PATH` (`nsh --version`), with the components for your targets: `nsh component add android ios web`.
- **Sibling checkouts** that `nsh.json` names by path, next to this repo: `../query`, `../form`, `../secure-storage`, `../microphone`.
- **Rust stable**, for `ext/`, with the cross targets you build:
  ```sh
  rustup target add aarch64-apple-ios aarch64-apple-ios-sim \
      aarch64-linux-android armv7-linux-androideabi x86_64-linux-android \
      wasm32-unknown-unknown
  ```
- **Xcode** and a simulator for iOS; the **Android SDK and NDK** with `ANDROID_HOME` set for Android; Visual Studio Build Tools on Windows.
- **just**, Node for `just rules`, and bun for the remote-screen package.

## Run it

```sh
git clone https://github.com/SuperNSH/starter.git
cd starter
just check       # nsh check, nsh build, cargo fmt and clippy over ext/
just test        # every test, Rust and TSX
just run-macos   # or run-linux, run-ios, run-android, run-web
```

## Commands

| Command | What it does |
|---|---|
| `just check` | type check, build with no warnings of its own, lint `ext/` |
| `just test [screen]` | every test, or `tests/<screen>.test.tsx` |
| `just rules` | the architecture rules |
| `just smoke` | the smoke suites and the remote-screen package gates |
| `just package` | packages for macOS, the iOS simulator, Android and web |
| `just rename <name> <id>` | rename the app in place |

Per-target runs: `nsh test --target macos|ios|android|web <file>`.

**Not yet ported to the TSX tree:** `just new-app` (a copy without the demo screens), `just rename --roundtrip-test`, `just notices` and the CI workflows still expect the Rust crate.

## The signed package

`packages/remote-screen` is a TSX app published as a signed package. `scripts/link-siblings.sh` links its libraries; `just test-tsx` gates it; its `scripts/delivery.sh` signs, verifies and revokes it with throwaway keys.

## Documentation

- [AGENTS.md](AGENTS.md): the map of the source, the rules and the commands.
- [docs/architecture.md](docs/architecture.md): how the parts work together.
- [docs/design.md](docs/design.md): how the app looks.
- [docs/recipes/](docs/recipes/): add a page, a control, a string, a service or shared state; move to a new NSH release.
- [docs/coverage.md](docs/coverage.md): which NSH exports the app uses.
- [docs/releasing.md](docs/releasing.md): updates and releases.
- [docs/STATUS.md](docs/STATUS.md): what is done and how it was verified.
- [CONTRIBUTING.md](CONTRIBUTING.md): gates, test rules, doc standards.

## License

[MIT](LICENSE)
