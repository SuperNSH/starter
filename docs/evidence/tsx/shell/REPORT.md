# Shell area REPORT (TSX migration, nsh 0.10.1)

Status: PARTIAL. Battery mode: no cargo, no nsh check/build/test/run. Every build-dependent claim is UNVERIFIED (battery).

## Type check (battery-safe, done)
- Command: cd /Users/hmziq/nsh/starter && /Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit
- Log: /Users/hmziq/nsh/starter/docs/evidence/tsx/shell/tsc-battery.log
- Result: no errors in src/shell, tests/shell*.tsx, tests/home.test.tsx, tests/first_run.test.tsx, tests/fixtures/shell.
- The stale items from the handoff are gone: windowState is not used in any shell or shell-test file (it lives in src/ui/Glass.tsx, ui's file); pageSummary(page) and labelKey/summaryKey already match src/app/pages.ts (lines 38, 50, 60, 114).
- Four errors remain, all in ui's files (class prop on Carousel/Collapse/Dock props and tests/ui_controls_app.tsx:87). Not mine; requested from ui in REQUESTS.md.
- Limit: .nsh/types is the last generated set, so new Rust exports are not checked until a real nsh check runs.

## Rust changes
- None made by this battery session. (host.ts uses process.platform + platform.os, the verified form from HANDOFF.md.)

## Last verified runs (before battery, nsh 0.10.0/0.10.1)
- /Users/hmziq/nsh/starter/docs/evidence/tsx/shell/run-shell.log (nsh 0.10.1 run): 9 unit tests and the_lifecycle_watch pass; 5 fail: back_pops_a_page_then_asks_to_exit, the_palette_opens_and_navigates, the_desktop_width_takes_the_sidebar (wave-2 screens missing), the_sidebar_collapses_and_comes_back (host.ts platform check, changed afterwards, unverified), a_link_of_the_claimed_scheme_opens_its_page (settings screen).
- /Users/hmziq/nsh/starter/docs/evidence/tsx/shell/run-shell-first_run.log: the command was wrong for 0.10.1 ("unexpected argument 'tests/first_run.test.tsx'"). Rerun with the correct form after checking nsh test --help on power. UNVERIFIED.

## Tests written, planned breaks (none run; each still needs a seen-failing break log under /Users/hmziq/nsh/starter/docs/evidence/tsx/shell/break-<n>.log)
| test | planned break (diff to make, then restore) |
|---|---|
| shell.test.tsx: deep_links_parse_into_routes | parseLink returns null for the claimed scheme |
| the_back_order_is_overlays_pages_then_the_exit_ask | backOrder checks pages before overlays |
| the_lifecycle_machine_follows_the_engine_events | lifecycle maps the resume event to the suspended phase |
| undo_history_is_bounded | history cap raised by one |
| the_sidebar_key_parses_on_every_os | sidebar key on windows returns "" |
| a_later_launch_carries_its_link_among_other_arguments | launch args scan takes only args[0] |
| the_initial_is_the_first_letter_upper_case | initial() returns the first letter unchanged |
| only_windows_and_linux_take_the_tray_from_here | tray predicate returns true on macOS |
| the_numbered_pages_are_the_first_nine | numbered pages slice(0, 8) |
| back_pops_a_page_then_asks_to_exit | Back handler pops nothing; expect exit ask |
| the_palette_opens_and_navigates | Palette ignores the navigate command |
| the_desktop_width_takes_the_sidebar | desktop() threshold raised above test width |
| the_sidebar_collapses_and_comes_back | collapse toggle does nothing |
| the_lifecycle_watch_follows_the_environment | watch does not update phase on change |
| a_link_of_the_claimed_scheme_opens_its_page | deep link opens HOME instead of the page |
| desktop_commands_are_offered_where_they_work | command list omits the desktop-only commands |
| mod_and_a_digit_open_the_first_sidebar_pages | digit keymap offset by one |
| the_application_menu_has_edit_language_theme_tools_and_diagnostics | menu drops the Tools entry |
| the_account_menu_signs_in_and_out | sign-out handler left out |
| a_panicking_page_shows_the_boundary_and_tries_again | PageBoundary does not render the fallback |
| shell_showcase: the_status_bar_follows_tasks_inbox_network_errors_and_the_session | StatusBar hides the tasks count |
| shell_showcase: the_palette_lists_and_runs_the_shell_commands | Commands registry drops one command |
| shell_showcase: leaving_a_page_that_replaced_the_menu_brings_the_shell_menu_back | Chrome effect skips the menu reset on leave |
| home: every_page_has_a_card_on_home | homeRows filter drops the last page |
| home: a_card_opens_its_page_and_back_returns | card pushes the wrong route |
| home: the_rows_under_the_cards_are_listed | rows drop the deep-link row |
| first_run: first_run_once_only | isDone returns false after complete() |
| first_run: first_run_keeps_the_rest_of_the_config | complete() overwrites other config keys |
| shell_glass: classic_keeps_the_window_opaque | Classic style sets transparent window |
| shell_glass: macos_opens_transparent_and_from_26_takes_liquid_glass | version gate 26 changed to 27 |
| shell_glass: macos_before_26_blurs_what_is_behind_the_window | pre-26 path uses no material |
| shell_glass: windows_glass_is_acrylic_under_a_wash_that_follows_the_setting | wash ignores the setting |
| shell_glass: glass_frosts_the_palette_in_app_on_android_and_web | palette ground left opaque |
| shell_glass: the_stored_style_beats_the_system_default | stored style ignored |
| shell_glass: high_contrast_forces_classic_and_linux_offers_no_glass | linux offers glass |

Note: shell_glass has 7 of the legacy 8 tests; the dialog-card one belongs to the overlays screen.

## Not done (battery stop), all UNVERIFIED (battery)
1. nsh check (must be clean for every file in my area, and the whole tree).
2. nsh build with zero warnings.
3. nsh test for: tests/shell.test.tsx, tests/shell_showcase.test.tsx, tests/home.test.tsx, tests/first_run.test.tsx, tests/shell_glass.test.tsx. Expected failures until wave-2 screens land: those listed in HANDOFF.md.
4. The host.ts platform check change (process.platform form) has not been re-run.
5. Break logs (break-<n>.log) for all tests above.
6. Evidence of macOS glass (platform.version stub) passing.
7. Rust: none written; no cargo gates needed.


## Second battery pass (no compile, no test run; tsc only)

### tsc
- /Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit: EXIT=0, no diagnostics for the whole tree (the four ui errors from the first pass are gone). Earlier the same run had 4 ui errors; not re-run after ui's later edits by me beyond this one.

### 1. src/shell against legacy/rust-ui/src/shell (file by file)
- Shell root (mod.rs vs Shell.tsx): same layout: ShellRoot, desktop shell (sidebar + pane + status bar), phone shell (tab bar, Android themed bar, iOS symbols), palette, command bar, exit prompt, toast, error banner. Match.
- Desktop shell / sidebar / rail (mod.rs sidebar(), rail_toggle(), sidebar_row() vs Sidebar.tsx): match (widths 232/52, row height 30, hide/expand labels, capsule glass styles).
- Page header with traffic-light inset (page.rs header_lead, page_header vs PageScreen.tsx): match (lead = titleBar().left + 12 - inset; Show sidebar when collapsed; back when not Home; search; account).
- NavStack per route (page.rs page_screen vs PageScreen.tsx + Shell.tsx PageStack): match. Pushed pages dismissed via nav.
- Palette + registry (palette.rs, commands.rs vs Palette.tsx, Commands.ts): match (items, groups, notes as keywords, checked mark, footer count, dispatch order, actions and reasons, diagnostics text).
- Application menu (menus.rs vs Menus.ts): match, including Go labels with mod+N and Tools from actions minus undo/redo/light/dark.
- Account menu (account.rs vs AccountMenu.tsx): match.
- Tray (tray.rs vs Tray.ts): match (Windows/Linux only, palette hotkey alt+space, status set).
- Deep links (deep_link.rs vs DeepLink.ts): match (pending launch link, second instance shows window and opens link).
- Back order (back.rs vs Back.ts + backOrder.ts): match (pop, ask exit, exit; exit prompt cancel).
- Shutdown (shutdown.rs vs Shutdown.ts): legacy waits on on_app_quit for running tasks; TS waits on Application.on("quit") with a 50 ms tick. Equivalent in intent; the nsh 0.10 quit semantics for an async listener are UNVERIFIED (battery).
- Per-page error boundary (boundary.rs vs PageBoundary.tsx): match (testID page-failed, report internal error with detail, Try again resets).
- Error banner (error_surface.rs vs ErrorBanner.tsx): match, except one fix made here: the clearance used platform.desktop; legacy uses the window-width desktop() (same as the shell's own switch). FIXED: ErrorBanner.tsx now uses desktop() from host.ts. UNVERIFIED (battery).
- Status bar (status.rs vs StatusBar.tsx): match (wide at 1000, degraded note, session, phase, live error line, native titlebar material).
- Command bar bridge (command_bar.rs vs CommandBar.tsx): match (enabled commands only, pages first with front=true, shortcut labels).
- First run (first_run.rs vs FirstRun.tsx): match (marker, config save keeps other keys). Note: legacy mounts first_run_page nowhere in the app (only tests use it); TS matches that.

### 2. Tests: legacy -> TSX mapping
- legacy tests/shell.rs (16 tests) -> tests/shell.test.tsx, same names: deep_links_parse_into_routes, the_back_order_is_overlays_pages_then_the_exit_ask, the_lifecycle_machine_follows_the_engine_events, undo_history_is_bounded, back_pops_a_page_then_asks_to_exit, the_palette_opens_and_navigates, the_desktop_width_takes_the_sidebar, the_sidebar_collapses_and_comes_back, the_lifecycle_watch_follows_the_environment, the_sidebar_key_parses_on_every_os, a_link_of_the_claimed_scheme_opens_its_page, desktop_commands_are_offered_where_they_work, mod_and_a_digit_open_the_first_sidebar_pages, the_application_menu_has_edit_language_theme_tools_and_diagnostics, the_account_menu_signs_in_and_out, a_panicking_page_shows_the_boundary_and_tries_again. All 16 present.
- legacy unit tests in src/shell -> tests/shell.test.tsx: menus::the_numbered_pages_are_the_first_nine (the_numbered_pages_are_the_first_nine), tray::only_windows_and_linux_take_the_tray_from_here (only_windows_and_linux_take_the_tray_from_here), deep_link::a_later_launch_carries_its_link_among_other_arguments (a_later_launch_carries_its_link_among_other_arguments), account::the_initial_is_the_first_letter_upper_case (the_initial_is_the_first_letter_upper_case). All 4 present.
- legacy tests/shell_showcase.rs (3) -> tests/shell_showcase.test.tsx: the_status_bar_follows_tasks_inbox_network_errors_and_the_session, the_palette_lists_and_runs_the_shell_commands, leaving_a_page_that_replaced_the_menu_brings_the_shell_menu_back. All 3 present.
- legacy tests/home.rs (3) -> tests/home.test.tsx: every_page_has_a_card_on_home, a_card_opens_its_page_and_back_returns, the_rows_under_the_cards_are_listed. All 3 present.
- legacy tests/first_run.rs (2) -> tests/first_run.test.tsx: first_run_once_only, first_run_keeps_the_rest_of_the_config. Both present (fixture tests/fixtures/shell/gate.tsx).
- legacy tests/glass.rs shell tests (7) -> tests/shell_glass.test.tsx: classic_keeps_the_window_opaque, macos_opens_transparent_and_from_26_takes_liquid_glass, macos_before_26_blurs_what_is_behind_the_window, windows_glass_is_acrylic_under_a_wash_that_follows_the_setting, glass_frosts_the_palette_in_app_on_android_and_web, the_stored_style_beats_the_system_default, high_contrast_forces_classic_and_linux_offers_no_glass. All 7 present.
- legacy glass.rs glass_frosts_the_dialog_card_on_macos: NOT in the shell. It tests the Overlays gallery dialog (opens "Open dialog" on the gallery page), so it belongs to the overlays screen. No shell counterpart.
- Total: 16 + 4 unit + 3 + 3 + 2 + 7 = 35 shell-side tests, all with TSX counterparts; 1 glass test left to overlays.

### 3. The 5 failures in run-shell.log
- the_palette_opens_and_navigates and the_sidebar_collapses_and_comes_back: SHELL fault, and this log was made while host.ts used Native.onMacOs()/onIos(). On the macOS host those return true for the native check, so the palette hands off to the native command bar (no "Go to" in the DOM) and the sidebar header uses NativeIconButton (no "label:Show sidebar" for the matcher). host.ts now uses process.platform && platform.os (the form the handoff verified). Fix is in place; UNVERIFIED (battery) until a run.
- back_pops_a_page_then_asks_to_exit: SCREEN fault. Home (src/pages/home/view.tsx) is a 6-line stub with no page-<key> cards. Request sent to home (REQUESTS.md).
- the_desktop_width_takes_the_sidebar and a_link_of_the_claimed_scheme_opens_its_page: SCREEN fault. Settings (src/pages/settings/view.tsx) is a stub: needs "Language" and testID settings-name. Request sent to settings.
- Also in the same screens: diagnostics (Start sample task, Capabilities) and sign_in (sign_in-email/-password, Sign in) are stubs. Requests sent.

### 4. nsh test form (0.10.1)
- nsh test --help: "Usage: nsh test [OPTIONS] [PATH]"; PATH is one test file, a directory, or an app's entry. Filter by name with --filter <FILTER>.
- The failed command in run-shell-first_run.log passed two positionals ("unexpected argument 'tests/first_run.test.tsx'"). Correct: nsh test tests/first_run.test.tsx (one path), or nsh test tests --filter first_run. Run only on power.

### Changes made in this pass
- src/shell/ErrorBanner.tsx: clearance uses desktop() from ./host (legacy parity); removed the now-unused platform import. Type-clean (tsc EXIT=0).
- No Rust changes.
- Requests added to /Users/hmziq/nsh/starter/docs/evidence/tsx/shell/REQUESTS.md: to home, settings, diagnostics, sign_in.

### Still open (battery)
- nsh check, nsh build, nsh test (all five shell files), break logs break-<n>.log for every new test, and the glass macOS stubs. All UNVERIFIED (battery).


## Third pass (power back; nsh test on my files only)

### Results (logs in this folder)
- test-shell.test.tsx.log: 19 passed, 1 failed (the_account_menu_signs_in_and_out).
- test-shell_showcase.test.tsx.log: 2 passed, 1 failed (the_status_bar_follows_tasks_inbox_network_errors_and_the_session).
- test-shell_glass.test.tsx.log: 7 passed, 0 failed.
- test-home.test.tsx.log: 3 passed. test-first_run.test.tsx.log: 2 passed.
- tsc: no errors in shell, home, first_run or glass files (remaining errors are in src/showcase/gallery, tests/canvas, tests/forms: other owners).
- node scripts/rules.mjs: ok.

### The two remaining failures are blocked, not in the shell
- Both need a signed-in session. The app's secret store is the native keychain. Headless it fails: "The app is not signed with the keychain access group it asks for" (keychain-probe.log). Test stand-ins cannot replace the native constructor (nsh-testing-0.10.1/src/module.rs:566-600: a function stand-in answers calls, values are JSON only). Request sent to services in REQUESTS.md. Left as it is: no assertion weakened.

### Fixes made this pass
- Phone shell header (src/shell/PageScreen.tsx): legacy drew the shell's own header (title text) on every phone page except the own-stack ones. The TSX drew it only on wide iOS/Android windows, so on the default phone size no page had a "Home" title. Now ownHeader() = (systemHeader && desktop()) || (phone && !ownStack). Smoke test: tests/smoke/app.test.tsx 3/3 pass (log: test-smoke-app.log).
- ErrorBanner clearance uses desktop() (legacy parity).
- tests/shell.test.tsx, tests/shell_showcase.test.tsx: phone waits are text:Home again (pass now that the phone header draws the title).
- tests/shell_glass.test.tsx: the platform stand-in carried the test's own OS (spread of the test's platform); it now names the requested OS and version. Liquid Glass sidebar row check now matches legacy glass.rs:301-340 (radius 15, transparent fill; no border expected). Two sidebar-alpha checks wait for the state (waitAlpha) instead of reading once.
- src/shell/Shell.tsx: tracked glass accessor (store glassOn is untracked, see REQUESTS.md).

### Break runs (break-<n>.log, each code change restored; restored=true in every log)
Each break ran with nsh test <file> --filter <test>. Result = the named test failed.
- B1 back_pops_a_page (Back.ts: no pop): failed.
- B2 the_back_order (backOrder.ts: exit/ask swapped): failed.
- B3 the_palette_opens (Palette.tsx: no nav on pick): failed.
- B4 the_desktop_width (host.ts: PHONE_WIDTH 2000; the first try changed DESKTOP_WIDTH, which this test does not use, and passed): failed on the second try.
- B5 the_sidebar_collapses (Shell.tsx: sidebar always shown): failed.
- B6 the_lifecycle_watch (StatusBar.tsx: no phase text): failed.
- B7 the_sidebar_key (host.ts: malformed key): failed.
- B8 a_link_of_the_claimed_scheme (DeepLink.ts: scheme open ignored): failed.
- B9 desktop_commands (Commands.ts: Linux not desktop): failed (one test of the filter).
- B10 mod_and_a_digit (host.ts: digits +1): failed.
- B11 the_application_menu (Menus.ts: Tools renamed): failed.
- B12 the_account_menu (AccountMenu.tsx: no sign-out entry): failed, but at sign-in (keychain), before the break.
- B13 a_panicking_page (PageBoundary.tsx: no boundary): failed.
- B14 the_status_bar (showcase; StatusBar.tsx: testID renamed): failed.
- B15 the_palette_lists (showcase; Commands.ts: diagnostics line renamed): failed.
- B16 leaving_a_page (showcase; Chrome.ts: menu not re-set on navigation): failed.
- B17 first_run_once (FirstRun.tsx: marker not stored): failed.
- B18 first_run_keeps (FirstRun.tsx: palette reset on save): failed.
- B19 classic_keeps (Shell.tsx: pane border always 1): failed.
- B20 macos_opens (Shell.tsx: no pane inset): failed.
- B21 macos_before_26 (Sidebar.tsx: capsule edge removed; the first try on the pane radius passed, the test does not check the radius): failed.
- B22 windows_glass (Shell.tsx: no pane inset): failed.
- B23 glass_frosts_the_palette (Palette.tsx: no frosted ground): failed.
- B24 the_stored_style (Shell.tsx: glass accessor false): failed.
- B25 high_contrast (Shell.tsx: no offersGlass check): failed.
- B26 only_windows_and_linux (Tray.ts: no Linux): failed.
- B27 the_numbered_pages (Menus.ts: ten numbered pages): failed.
- B28 the_initial_is_the_first_letter (AccountMenu.tsx: no upper-case): failed.
- B29 a_later_launch (DeepLink.ts: link prefix changed): failed.
- Not run (break site is outside the shell area): deep_links_parse_into_routes (src/app/routes.ts, scaffold), the_lifecycle_machine (src/store/lifecycle, store), undo_history_is_bounded (src/store/undo, store), home.test.tsx's 3 tests (src/pages/home, screen owner), the_account_menu and the_status_bar's sign-in step (blocked, above).


## Fourth pass (memory-secrets harness)
- tests/fixtures/shell/memory_secrets.ts (useMemoryForProcess()) and app_memory.tsx (imports it, then App.tsx). The two sign-in tests open app_memory.tsx; assertions unchanged.
- test-shell.test.tsx.log: 20 passed, 0 failed. test-shell_showcase.test.tsx.log: 3 passed, 0 failed.
- Break logs for the sign-in tests: break-12 (account menu, sign-out entry removed) and break-14 (session segment test id renamed): both failing=1, restored=true.
- Breaks outside the shell (each restored byte-for-byte, logged): break-35 deep_links (src/app/routes.ts), break-36 the_lifecycle_machine (src/store/lifecycle.ts), break-37 undo_history (src/store/undo.ts), break-38/39/40 home cards and rows (src/pages/home/view.tsx). All failing=1, restored=true.
- Totals: 40 break logs (break-1..40).

## Numbered-page shortcuts (coordinator request)
- Bindings stop at page 9 (src/shell/Menus.ts NUMBERED = 9, numberedPages takes 9; install.ts binds only those).
- The harness keymap rejects "mod+10" outright (invalid keystroke "mod+10": unknown key "10"), so the test asserts the 10th page has no binding instead of pressing it.
- New test the_tenth_page_has_no_shortcut: passes. break-41 (NUMBERED = 10) fails it; restored=true. test-shell.test.tsx.log: 21 passed, 0 failed.
