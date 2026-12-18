# Shell area: handoff (nsh 0.10.1)

Owner: shell agent (t31x). Ported from legacy/rust-ui/src/shell/* to src/shell/ (21 files, 1546 lines, all < 500).

## Done (files on disk, type-clean under `nsh check` for every src/shell and tests/shell* file)
- src/shell/Shell.tsx (glass ground via ui ShellRoot, desktop shell: sidebar + pane card + status bar, phone shell:
  linkedSignal tab selection + tab bars, NavStack over store nav with onChange → nav.changed), Sidebar.tsx, PageScreen.tsx
  (NavPage framing, own header, header_lead via titleBar().left, soft edges), PageBoundary.tsx, Palette.tsx (nsh/base
  Command in a Dialog, notes/keywords, footer count), Commands.ts (registry, run, diagnosticsText), CommandBar.tsx
  (starter-native bridge), Menus.ts (application menu data), AccountMenu.tsx, Back.ts + backOrder.ts (BackHandler order,
  exit prompt), ExitPrompt.tsx, ErrorBanner.tsx, StatusBar.tsx, FirstRun.tsx (page + isDone/complete over Storage),
  DeepLink.ts, Shutdown.ts, Tray.ts, Chrome.ts (app menu effect, reopen), host.ts (platform/window facts, keys), install.ts.
- install.ts exports used by src/app/startup.tsx STARTUP (scaffold wired them, in the agreed order):
  installShell (keymap mod+k / mod+z / mod+shift+z / mod+y / sidebar key / mod+1..9, launch-arg link → pending,
  BackHandler, restoreRail, quit drain, reopen), openPendingLink, hasPendingLink, listenForLinks, installTray.
- locales/shell.en.yml + locales/shell.zh-CN.yml: 27 new keys, every key in both (exit prompt, header buttons, sidebar
  hide/show, menu app/view labels, tray, error dismiss, first-run). "Pages" reuses home.pages.
- Tests ported with the legacy names: tests/shell.test.tsx (16 + 4 src/unit tests), tests/shell_showcase.test.tsx (3),
  tests/home.test.tsx (3), tests/first_run.test.tsx (2), tests/shell_glass.test.tsx (7 of 8; the dialog-card one is the
  overlays screen's). Fixture entries: tests/fixtures/shell/gate.tsx (first-run Gate), guarded.tsx (boundary).
- Test entry paths: tests at the repo root open("..", …) (the smoke suites' "../.." was from tests/smoke/).

## Verified (headless, manual clock)
- docs/evidence/tsx/shell/run-shell.log (nsh 0.10.0 run): shell.test.tsx 14/20 green: all 9 unit tests,
  the_sidebar_collapses_and_comes_back, the_lifecycle_watch_follows_the_environment, desktop_commands_are_offered_where_they_work,
  mod_and_a_digit_open_the_first_sidebar_pages, the_application_menu_has_edit_language_theme_tools_and_diagnostics
  (menu read through the `modules` stand-in of nsh/desktop Menu.setApplicationMenu), a_panicking_page_shows_the_boundary_and_tries_again.
- first_run.test.tsx 2/2 green; shell_glass.test.tsx classic_keeps_the_window_opaque green (same run, output not kept).
- After the 0.10.1 upgrade one more run of shell.test.tsx (run-shell.log is that run, 10 ✓ lines) showed
  the_sidebar_collapses_and_comes_back failing again while host.ts used Native.onMacOs()/onIos(); host.ts was then put
  back to the verified process.platform + platform.os form. NOT re-run since (battery stop): UNVERIFIED.
- `nsh build` not run: UNVERIFIED. Deliberate-break logs (break-n.log) not written: UNVERIFIED (none of the new tests
  has been seen failing against a deliberate break yet).

## Blocked on wave-2 screens (tests fail only because the stub page lacks the marker)
back_pops_a_page_then_asks_to_exit (home tiles), the_palette_opens_and_navigates (diagnostics), the_desktop_width_takes_the_sidebar
and a_link_of_the_claimed_scheme_opens_its_page (settings), the_account_menu_signs_in_and_out (sign_in), all of
shell_showcase (platform/errors/tutorial/sign_in pages), home.test.tsx (home page), and the glass tests that switch
Classic/Glass through id:settings-interface-style (settings). Re-run once those screens land.

## In flight / next steps, in order
1. Re-run `nsh test tests/shell.test.tsx` with host.ts as it is now; then switch host.ts to Native.onMacOs()/onIos()/
   commandBarAvailable() (native says they are render-safe since the try_os change) and confirm the same 14 pass.
2. Run the other four files; `nsh check` and `nsh build` (no warnings); write break-1..n.log for every new test
   (test name, the break as a diff line, the failing output) under docs/evidence/tsx/shell/.
3. macOS glass tests: the headless platform.version is "0.0", so shell_glass start() stubs nsh's `platform` export
   with version "26.0" / "15.3" (modules: { nsh: { platform: {...platform, version} } }); unverified so far — the
   first macOS wait (root alpha < 1) did not hold before the stub was added. If it still fails, probe windowState()
   (ui Glass ground() is opaque while the window is unfocused) and appearance.restore() (Glass by default on macOS).
4. The application menu itself is not readable in a TSX headless test (app.menu() is the context menu); the stand-in
   on Menu.setApplicationMenu is the way (shell.test.tsx, shell_showcase.test.tsx).

## Agreed with other areas
- scaffold: routes.ts (Route = string, HOME, SCHEME, id, parent, parse, fromUrl); pages.ts (page, pageTitle, pageSummary,
  title, sidebar, tabs, homeRows; Page.summaryKey/labelKey, titleKey); startup.tsx calls install.ts; App.tsx owns the
  Window (titleBar hidden 52, restoreBounds) and mounts <Startup/><Shell/> from src/shell/Shell.
- store: nav.stackState()/changed(routes)/routes()/pushed()/depth()/current() with the stack as [HOME, ...pushed];
  store/shell.ts (sidebarOpen/toggleSidebar, sidebarRail/toggleRail/restoreRail, paletteOpen/openPalette/closePalette,
  exitPromptOpen/showExitPrompt/hideExitPrompt, exitArmed/armExit, commandBarRequests/requestCommandBar);
  config load/peek/save (camelCase AppConfig), errors.reportError(AppError|string), appError().withDetail(),
  lifecycle.currentPhase()/phaseName(), hotkey.status().keystroke/statusText, tasks.spawnTask(name, fn(signal)).
- ui: ShellRoot glass={appearance.glassOn} (context carries the accessor), useGlass(), popoverGround(),
  hasWindowMaterial(glass), PANE_INSET/RADIUS, withAlpha; Button/IconSvgButton/TextField/MenuEntry/MenuDivider;
  MobileTabBar/ThemedTabBar take selected + onChange(index). Field.tsx landed late; FirstRun uses TextField.
- native: NativeIconButton {symbol,text}, NativeMaterial {material}, SoftEdges {font,edge,height},
  CommandBar {items,open} onRun({id}) — all as in .nsh/types/starter-native.d.ts.

## Traps found
- Component bodies run once: every signal/token read must sit in a JSX prop expression (host.ts functions are called
  inside props). `<If>` function children are fine for reactive branches.
- On iOS/Android the NavPage `header` slot is not drawn (native header heights); the shell draws its own header inside
  the page (headerVisible=false when desktop() on those systems) so wide-iPad tests keep the sidebar toggle.
- BackHandler.on("press") runs before the stack pops in `app.back()`; a Dialog takes back first (onCancel).
- starter-native's Native.* read a signal and panicked in render on 0.10.0; reported to native (fixed since, unverified
  by me). The test runner also failed to build once while ext/starter-media had no #[native_module] yet.
- Legacy test `the_sidebar_collapses_and_comes_back` passes on iOS headless in 0.9 (verified in legacy/rust-ui).
