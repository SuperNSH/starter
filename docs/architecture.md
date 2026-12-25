# Architecture

The app is TSX on [Native Shell](https://nsh.dev) (NSH) 0.11. Rust is only in the native modules under `ext/`. The Rust UI it was ported from is frozen in `legacy/rust-ui/`. There is no server: `src/services/fakeApi.ts` answers for one, with latency and failure switches.

[AGENTS.md](../AGENTS.md) is the map and the rules; [design.md](design.md) is how it looks. This file says how the parts work together.

```text
App.tsx, src/app        the window, the launch list, routes and page records
        |
src/shell               sidebar, tabs, header, palette, back, links, banners
        |
src/pages, showcase     the screens
        |
src/store               what the app remembers
        |
src/services            what the app talks to

src/ui, ext/            below the screens: controls and native modules
```

## Launch

`App.tsx` mounts one `Window` holding `<Startup />` and `<Shell />`. The window's transparency and backdrop follow the interface style.

`src/app/startup.tsx` runs the `STARTUP` list in order: the crash hook, the config, telemetry, the language, the shell's shortcuts and back handling, lifecycle, deep links, the last route, appearance, the session, the tray and the update check. A step may return a function that stops it.

## Routes and pages

A route is a string: `""` is Home, `items/3` is one item. `src/app/routes.ts` parses it, gives its parent and reads `nsh-starter://` links.

Every screen has a `Page` record (title and summary keys, icon, symbol, optional header action, component) in its `mod.tsx`. `src/app/pages.ts` maps routes to records and lists what the shell shows: `sidebarSections()`, `tabs()` and `homeRows()`. The shell names no screen.

## The shell

`Shell.tsx` picks a layout by width.

- **Wide:** a sidebar, a pane with the page stack and a status bar, window buttons and a command palette. On macOS there is also a command bar; on Windows and Linux a tray icon and Alt+Space. On the web Settings opens in a dialog.
- **Narrow:** the page stack and a tab bar, which hides over a pushed page. On iOS with glass it is the system tab bar. Home has no header on phones and the web; on macOS, Windows and Linux it keeps one, which clears the window's buttons.

On macOS, Windows and Linux Settings opens in its own window at any width of the main window. On phones, on tablets and on a narrow web page it is a pushed page.

`PageScreen.tsx` frames a screen with the header and the edge fades and catches its errors. `store/nav` is the one navigation stack: `open`, `push` and `pop`. A list pushes its detail, so the header's back button is the only one. Android back goes through `shell/Back.ts`.

## The store

Module signals behind functions: navigation, config (saved, with schema migrations), language, appearance, session, tasks, the event bus, the error queue, the notification inbox, telemetry, crashes and updates. Screens read and change them only through those functions.

Server-shaped data is `nsh-query` in a screen's `queries.ts`; forms are `nsh-form`.

Errors are one type, `AppError` (`services/error.ts`). `reportError` logs one, records it, publishes it and queues it for the banner.

## Services

The seams to the outside: the fake API, HTTP, auth (email, and Google, GitHub or OIDC in the browser), secure storage for tokens, the microphone, speech, the updater, crash upload, connectivity, telemetry, analytics and monitoring. Analytics and monitoring keep what they get in memory; replace those to send it somewhere.

## The UI kit

`src/ui` wraps the `nsh/base` components, one control per file. `Design.ts` holds every size, `State.ts` the looks of hover, press, selection, focus and disabled, `Motion.ts` the durations (zero with reduced motion or animation off), `Text.tsx` the text roles, `States.tsx` empty and failed content. Colours are tokens from `themes/theme.json`; `themes/presets/` holds the other palettes.

### Interface styles

Four styles, chosen in Settings or cycled with `mod+shift+g`: **Glass**, **Classic**, **Transparent** and **Solid**. `Glass.tsx` decides what the window and each surface draw behind their content: Apple's glass on macOS and iOS 26, a shader on Windows and Linux, a lens on the web, frost or a flat fill elsewhere. The lens is `web/host.js`, which `nsh.json` names as `web.host`: an SVG displacement map sized to each piece of glass bends the page behind it. Safari and Firefox cannot bend a backdrop, so they blur it under the same rim. A button whose fill hides the backdrop, or that sits in the page, gets the rim alone. The high-contrast palette forces Solid.

## Native modules

- `ext/starter-native`: UIKit, AppKit and Android views (buttons, sliders, pickers, glass, the command bar, the notch floater, the menu bar chart), the system readers, the shader check and the crash hook.
- `ext/starter-media`: audio decode and DSP, the synth, and the image kernels.

The app also depends on modules outside the repo (`nsh.json` `dependencies`).

## The remote-screen package

`packages/remote-screen` is a TSX app of its own, built as a signed package. Its `scripts/delivery.sh` generates throwaway keys, certifies one, runs `nsh publish`, `nsh verify` and `nsh revoke`, and writes a record. The Remote screen page shows that record; the app does not load the package.

## Built but not switched on

- **The welcome screen** (`shell/FirstRun.tsx`) is not shown at launch. Diagnostics opens it with "Show the welcome screen" (`openWelcome` in `store/shell`).

## Tests

- `tests/*.test.tsx` and `tests/store/`: through the UI, on a manual clock, with no network.
- `tests/smoke/`: every page opens.
- `tests/trace/`: mount batches for the data feed.
- `tests/vision/`: screenshots on a real target, for a person to look at.
