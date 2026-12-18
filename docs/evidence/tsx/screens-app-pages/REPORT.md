# screens-app-pages report

Battery mode. Nothing was compiled, linked or run: no cargo, no nsh check/build/test/run, no tests executed. Only reading, editing and tsgo type checks were used. Every claim that needs a build or a test run is UNVERIFIED (battery).

Rust changes: none. Nothing under legacy/ or any Rust file was touched. Rust changes: not compiled (battery) — none made.

## Type check

Command: `/Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit` (run as tsgo-equivalent in this checkout). Result for my files: zero errors in src/pages/{home,items,sign_in,settings,diagnostics}, src/showcase/{errors,tutorial}, and tests/{home,items,sign_in,settings,diagnostics,errors,tutorial}.test.tsx. Whole project: 223 errors, all outside my areas (native_vs_app, gallery, ai_chat, audio, and others). Not fixed, per the brief.

Every file is well under 500 lines. No raw colours, no comments in my files. No new locale keys were needed: every t() call type-checks against existing keys in locales/*.en.yml. No locale file was edited.

Nex appearance redesign: not started. Settings is ported as it is, palette and interface style included.

nsh-form and nsh-query: read as "Sign In uses nsh-form, Items uses nsh-query".

## Per screen

### home (pages/home)
Ported: HomePage with a page-<key> NavTile per sidebar route and a NavRow per home row. Tests: tests/home.test.tsx (pre-existing, mine by ownership, not changed).
Planned breaks (none executed, battery):
- every_page_has_a_card_on_home: remove the testID page-${key} from the NavTile.
- a_card_opens_its_page_and_back_returns: make the NavTile onPress a no-op.
- the_rows_under_the_cards_are_listed: drop the NavRow Each.

### items (pages/items)
Ported: ItemsPage (list, empty, skeletons, error state, retry), ItemsDetailPage/ItemDetail (back button, badges), queries.ts (useItems, useItem, errorText), parts.tsx. Wide window presents the detail inline, narrow pushes the route.
Tests: tests/items.test.tsx, 5 tests with legacy names.
Planned breaks:
- a_row_opens_its_item_and_back_returns_to_the_list: remove the Back button (onBack).
- on_a_wide_window_the_list_presents_the_item_itself: skip the presented overlay.
- a_failed_load_shows_the_error_and_retry_loads_the_list: remove the retry Button in ErrorState.
- an_empty_answer_shows_the_empty_state: remove the items-empty branch.
- a_link_to_an_item_that_does_not_exist_says_so: map not_found to the failed text.
Omitted: none. Harness buttons ("Fail all", "Fail none", "Empty") are replaced by direct fakeApi setters (setFailEvery, setEmpty), because the TSX harness has no such buttons.

### sign_in (pages/sign_in)
Ported: email form on nsh-form (sign in / sign up mode, field validators on submit and dynamically, refusal banner), provider chooser (SOCIAL, availability, cancel while waiting), account card (signed in), providers.ts, account.tsx. Test ids: sign_in-email, sign_in-password, sign_in-confirm, sign_in-mode, sign_in-form, sign_in-providers, sign_in-provider-<id>, sign_in-account. "Sign in" submit button.
Tests: tests/sign_in.test.tsx, 7 tests with legacy names.
Planned breaks:
- a_bad_email_shows_its_field_error_and_signs_no_one_in: remove the email validator.
- a_new_account_signs_up_then_signs_in_and_a_wrong_password_is_refused: make onSubmit skip session.signUp.
- an_email_that_has_an_account_cannot_sign_up_again: drop the "taken" refusal mapping.
- an_unconfigured_provider_says_so_and_cannot_be_pressed: make availability always ready.
- the_oidc_flow_signs_in_with_pkce_and_revokes_on_sign_out: skip the revoke call on sign out.
- a_callback_with_another_state_is_refused: accept any state.
- settings_shows_the_provider_expiry_and_token_store_and_signs_out: remove the expiry row in settings/account.tsx (cross-check).
Omitted: none of the legacy behaviour. Provider label and availability come from src/services/auth/providers.ts.

### settings (pages/settings)
Ported: SettingsPage: AccountCard (signed in / out), NameCard (settings-name, settings-save, saved), LanguageCard (ChoiceButton per locale, name = native name), AppearanceCard (dark toggle), PalettePicker (settings-palette, placeholder Default; nex included), InterfaceStyleRow (Classic/Glass), TelemetryCard (Telemetry off|local|remote), UpdatesCard (every phase, progress, retry/restart/download/check test ids).
Tests: tests/settings.test.tsx, 11 tests with legacy names.
Planned breaks:
- the_name_saves_and_the_language_switches: skip config.update in the save handler.
- the_appearance_survives_a_relaunch: do not persist the dark toggle.
- a_palette_is_picked_saved_and_restored: drop setPalette in PalettePicker onChange.
- the_nex_palette_is_picked_and_becomes_the_ground: filter nex out of the palette list.
- the_interface_style_is_chosen_saved_and_restored: no-op the Glass choice.
- the_interface_style_undoes_and_redoes: remove the undo recording.
- telemetry_consent_starts_off_and_saves_each_choice: render the mode as "local" by default.
- the_old_telemetry_switch_migrates_to_local: render "off" always.
- appearance_and_palette_changes_undo_and_redo: remove undo labels.
- the_updates_card_walks_every_phase: remove the restart button.
- a_configured_feed_is_checked_at_launch_once_a_day: no-op the Check button.
Omitted: the Nex redesign (out of scope). Accessibility names kept in English as in legacy. Provider and store helpers come from src/services/auth/providers.ts.

### diagnostics (pages/diagnostics)
Ported: DiagnosticsPage in legacy order: ActionsCard (Copy all diagnostics, Reset first-run, Trigger test panic, Dismiss latest error, Open logs folder on desktop), AppCard, PathsCard, ConfigCard (lints, quarantine), CrashCard (Upload reports, Refresh reports, Copy/Delete per report), TelemetryCard (Send test event, Flush telemetry, Refresh telemetry), ConnectivityCard (Check connectivity), PlatformCard (notifications, secure storage, shortcut, undo), CapabilitiesCard, TasksCard (Start sample task, Cancel all), EventsCard (Publish test events, Send test error), LogCard (Clear log). summary.ts builds the copied text. Omitted from summary: arch (no equivalent in the TSX runtime; platform.os used instead).
Tests: tests/diagnostics.test.tsx, 12 tests with legacy names.
Planned breaks:
- config_migration_roundtrip: drop the v2 schema line in ConfigCard.
- migrate_maps_schema_zero_fields: test-side break (wrong expected schema, 1 instead of 2).
- event_bus_ordering: publish third before second.
- task_manager_cancel: no-op the Cancel button.
- task_manager_runs_to_done_and_drains: startSample does not spawn.
- error_surface_shows_and_dismisses: no-op Send test error.
- telemetry_modes_gate_and_export: make Send test event a no-op.
- connectivity_follows_the_network_and_the_probe: no-op Check connectivity.
- config_quarantine_and_lints: drop the quarantined row.
- diagnostics_actions_and_undo_labels: no-op Reset first-run.
- a_task_outlives_the_screen_that_started_it: cancel tasks on unmount (break the outlive expectation).
- crash_reports_across_launches: remove the Delete action.

### errors showcase (showcase/errors)
Ported: ErrorsPage with sections in legacy order: offline banner, banner (Network/Storage/Internal, queue count, Clear all), toasts (Copy failed, Save conflict), field validation (email/age, Validate, quiet until submit), error boundary (price widget, Divide by zero, Index out of bounds, Reset), render error page (Break the page, Reload page), filesystem error (Read a missing file, chain), retry with backoff (0.5/1/2 s, Always fail, Retry), timeout (2 s and 8 s calls), offline (Simulate offline, Sync now), crash report (Trigger test panic), structured error (chain, Raise the export error), error log (newest first, Clear log).
Modules: log.ts → record.ts (renamed to avoid the ts/tsx clash), log.tsx, surfaces.tsx, boundary.tsx, render.tsx, fs.tsx, async_ops.tsx, structured.tsx, crash.tsx, view.tsx. Panic-style faults are thrown errors with the legacy messages.
Tests: tests/errors.test.tsx: 14 integration tests with legacy names, plus pure tests for the 5 in-source legacy units (backoff, price, cause line, emails, ages, missing file: six, see file).
Planned breaks:
- an_app_error_shows_in_the_banner_and_dismisses: no-op the raise handler.
- a_toast_shows_the_failure_and_times_out: drop notify.
- field_errors_wait_for_validate_then_follow_edits: show errors before Validate.
- a_panicking_widget_falls_back_and_reset_recovers: fallback reset does nothing.
- a_failing_load_backs_off_and_then_loads: wait 0 instead of backoff.
- a_load_that_always_fails_gives_up_and_offers_retry: never give up.
- a_short_timeout_fires_and_a_long_one_gets_the_answer: no timeout log.
- offline_shows_a_banner_and_holds_sync: never show the banner.
- the_structured_error_shows_its_chain_and_raises: show only the head.
- the_log_lists_newest_first_and_clears: append instead of prepend.
- a_test_panic_writes_a_crash_report_and_the_app_runs_on: no-op Trigger test panic.
- divide_by_zero_and_out_of_bounds_are_caught_by_the_boundary: price does not throw.
- a_missing_file_shows_an_app_error_and_its_os_cause: resolve instead of reject.
- a_render_error_swaps_the_page_and_reload_brings_it_back: RenderTrigger does not throw.
- pure backoff, price, causeLine, emails, ages, missing file: change 500 to 400; drop the throw; reverse the chain.
Omitted: none. Note: the legacy harness drove the fault switches by button; the TSX test presses the same buttons. The fs test reads a real missing path under dataDir(), so it depends on a writable data dir.

### tutorial showcase (showcase/tutorial)
Ported: TutorialPage with the page intro, Take the tour, dashboard (search TextField, range TabBar, metrics, chart, Only active switch, Export, orders table, Restart tour), and the overlay (4 bands, ring, callout with Skip/Back/Next/Finish, Don't show again, step dots, arrow and escape keys). Files: tour.ts (pure), state.ts (signals), dashboard.tsx, overlay.tsx, view.tsx.
Tests: tests/tutorial.test.tsx: 10 integration tests plus 5 pure tests (legacy tour.rs unit tests).
Planned breaks:
- the_tour_starts_on_the_first_target: start at step 2.
- next_and_back_move_the_spotlight: back does nothing.
- arrows_step_and_escape_closes: remove the escape binding.
- the_last_step_scrolls_its_target_into_view_and_finishes: no reveal call.
- skip_closes_and_restart_begins_again: Skip does not close.
- dont_show_again_keeps_the_tour_closed_on_the_next_visit: setOptedOut does not write config.
- dont_show_again_survives_a_relaunch: same break.
- the_search_and_the_switch_narrow_the_orders: ignore the query.
- every_step_spotlights_its_own_target: swap the first two TARGETS entries.
- the_page_under_the_tour_takes_no_input_until_it_closes: drop disabled on PageScroll.
- pure tests: progress (nextProgress never ends), cutout (pad 0), bands (hole y off by one), placeCard (margin 0), the card test.
Omitted: the legacy "Toggle page" harness wrapper; the TSX test leaves and re-enters the page through the sidebar (id:nav-home, id:nav-tutorial).

## UNVERIFIED (battery)

Every test in the files above is unrun. Specific API guesses to confirm on the first build:
- keymap.bind key names (right, enter, left, escape) in tutorial/overlay.tsx.
- cleanup(fn) semantics inside effect in tutorial/overlay.tsx.
- View props accessibilityLiveRegion, role="alert" and reveal options ({vertical: "center", animated}).
- Clipboard, openPath, Notifications.permission in diagnostics (health.tsx).
- services/logging readFile import and fs/promises in errors/fs.tsx.
- App methods used in tests: layout(), enabled(), waitUntil(sync), keyboard.press, type, storage(), dispose(), count(), shows(), texts(), clock.runFor, modules option.
- The ids nav-home and nav-tutorial used by the tutorial remount helper.
- Crash native stub (tests/store/crashStub.ts) used by diagnostics and errors tests.
- No test has been seen to fail once on purpose, as the brief asks. That is deferred.

## Not written

- tests/vision/<name>.test.tsx for these screens (not in the assignment for battery mode).
- Screenshots and docs/evidence images (need a run).
- Locale additions: none needed.

## Files

- Screens: src/pages/{home,items,sign_in,settings,diagnostics}/, src/showcase/{errors,tutorial}/
- Tests: tests/{home,items,sign_in,settings,diagnostics,errors,tutorial}.test.tsx
- Requests: docs/evidence/tsx/screens-app-pages/REQUESTS.md


## Round 3 decisions (coordinator)

- vision/settings: the expectation "Mock User" was stale. MOCK_NAME was deleted in commit 9a759a5 (email backend). The email backend names a user by the part before the @ (legacy/rust-ui/src/services/auth/email.rs:309), and legacy's settings account row shows that display name (legacy/rust-ui/src/pages/settings/view.rs:43). The expectation is now "text:ada". No assertion is loosened.
- vision/diagnostics: the events card is right, as in legacy (legacy/rust-ui/src/pages/diagnostics/view/mod.rs:29, cards.rs events_card). Legacy's gone-check waits for the error surface text "raised to verify the central surface" (legacy/rust-ui/tests/diagnostics.rs:149-152), not the event row. The TSX gone-check is scoped to the surface: "role:alert >> text:/Test error from Diagnostics/" (src/shell/ErrorBanner.tsx role="alert").
- updater: the fake is stubbed through open(..., { modules: { "nsh/updater": ... } }) (test.d.ts:239). tests/settings_app.tsx is removed; nsh.json is unchanged. The update tests' configured phases also need services/updater's support() to report configured, which reads only nsh.json updater (src/services/manifest.ts updaterFeed). That is a services owner decision.
- errors: missingPath() no longer falls back to a relative "." path; with no data folder the read reports a settings.load error. Headless has no data folder, so the missing-file tests still fail there (for --target macos).
- items: the phone "Item 3" was not at start. The test's home() after the detail page pressed nav-home, which exists only with the sidebar; home() now backs out with app.back().

- Breaks run this round: settings 30-33 (4 of 9; the rest are in store/telemetry/undo or need the configured updater, see REQUESTS), diagnostics 34-38 (5 of 12; 2 store-side, crash is headless-blocked), errors 39-44 (6 of 20 integration; pure tests not run). Break 5 was reworded to the phone-visible mutation: on wide the old and the new code push the same route, so the wide test only fails once the push is removed (break-5.log notes this). Break 43 (no timeout log) is not caught: the short-timeout test does not check the log entry. Break 41 fails many tests at once: the boundary's reset() call is shared by all fallbacks.


## Dry work (battery: no nsh test, check, build or compile this round)

UNVERIFIED (dry), run once power is back:
- Updater relay: tests/settings_relay.ts (RelayUpdater, useForProcess at module level), tests/settings_app.tsx (imports the relay, then App), tests/settings.test.tsx (stub on modules nsh "host.call"; host.params per open, CONFIGURED_HOST). Command: /Users/hmziq/.local/bin/nsh test tests/settings.test.tsx
- The nsh/updater module stub is removed; the FakeUpdater assertions on fake.now() are unchanged.
- Timeout log check: tests/errors.test.tsx a_short_timeout_fires_and_a_long_one_gets_the_answer now waits for "text:The service did not answer within 2 s". Command: /Users/hmziq/.local/bin/nsh test tests/errors.test.tsx

Dry checks run: tsc (no errors), node scripts/rules.mjs (ok).

Breaks pending (dry), each: apply the edit, run the named file, save break-<n>.log, restore:
- break 43 (errors, no timeout log: src/showcase/errors/async_ops.tsx `props.log.record("timeout", ...)` -> `void limit;`), re-run with the new assertion. Overwrites break-43.log.
- break 45 (settings, restart is a no-op: src/pages/settings/updates.tsx `onPress={() => update.install()}` -> `onPress={() => undefined}`), test the_updates_card_walks_every_phase.
- break 46 (settings, check is a no-op: `onPress={() => update.check()}` -> `onPress={() => undefined}`), test the_updates_card_walks_every_phase.
- break 47 (errors pure, backoff: `return 500 * 2 ** (Math.min(Math.max(n - 1, 0), 8));` -> `return 500;`), test "pure: backoff doubles from half a second".
- Errors pure breaks for price, causeLine and emailProblem/ageProblem: anchors not yet read.
- Settings and diagnostics breaks that need store-owned files (appearance store, telemetry migrate, undo, eventBus, tasks), the crash break (headless-blocked) and the settings updater launch-check break (store/update): not run, owned elsewhere.


## Nex selector move (dry, battery)

UNVERIFIED (dry) in tests/settings.test.tsx, selectors only, no assertion changed:
- the_appearance_survives_a_relaunch (line 89): id:settings-scheme-dark.
- appearance_and_palette_changes_undo_and_redo (line 174): id:settings-scheme-dark.
- the_interface_style_is_chosen_saved_and_restored (lines 123, 131): role:radio[Glass].
- the_interface_style_undoes_and_redoes (lines 134, 140): role:radio[Classic] and role:radio[Glass].
Run once power is back: /Users/hmziq/.local/bin/nsh test tests/settings.test.tsx

Dry checks: node scripts/rules.mjs ok. tsc: 147 errors, none in tests/settings.test.tsx; they are in src/pages/settings/{theme,appearance,themes}, src/store/appearance and src/app/pages.ts, the in-progress Nex work.


## Powered round (nsh 0.10.1, ~/.local/bin/nsh, one file per run)

Logs: docs/evidence/tsx/screens-app-pages/powered/

Test files run this round:
- tests/home.test.tsx: 3/3 passed (powered/test-home.test.tsx.log)
- tests/items.test.tsx: 5/5 passed (powered/test-items.test.tsx.log)
- tests/sign_in.test.tsx: 7/7 passed (powered/test-sign_in.test.tsx.log)
- tests/tutorial.test.tsx: 15/15 passed (powered/test-tutorial.test.tsx.log)
- tests/errors.test.tsx: 18/20 passed, 2 failed in both the first run and the rerun (powered/test-errors.test.tsx.log, powered/test-errors.test.tsx.rerun.log):
  - a_missing_file_shows_an_app_error_and_its_os_cause: headless-blocked (no process.dataDir; the same limit recorded earlier).
  - a_test_panic_writes_a_crash_report_and_the_app_runs_on: the count text never appears. Root cause: src/store/crash.ts:64 refresh() leaves reports empty when dataDir() is null (src/store/crash.ts:40-41), and headless has no data directory. Earlier notes listed this test as passing; this round's logs do not show that, and I did not run --target macos (not asked).
- Updater tests in tests/settings.test.tsx, run with --filter: the_updates_card_walks_every_phase passed (powered/settings-updates-walk.log); a_configured_feed_is_checked_at_launch_once_a_day passed (powered/settings-updates-launch.log).
- Errors timeout assertion: a_short_timeout_fires_and_a_long_one_gets_the_answer passed with the new "The service did not answer within 2 s" assertion (powered/errors-short-timeout-unbroken.log).

Breaks run this round (each: copy, apply, run the named test, restore, diff confirmed RESTORED; logs in powered/break-<n>.log):
- break 43 (errors, timeout log not recorded: src/showcase/errors/async_ops.tsx `props.log.record("timeout", ...)` -> `void limit;`): caught by a_short_timeout_fires_and_a_long_one_gets_the_answer. Overwrote the earlier break-43.log.
- break 47 (errors pure, backoff always 500 ms): caught by "pure: backoff doubles from half a second".
- break 48 (updater, src/services/updater.ts FakeUpdater.installAndRestart no longer counts the install, `next.installs += 1` removed): caught by the_updates_card_walks_every_phase ("expected 0 to be 1"). Single run; file restored and diffed.
- break 49 (errors pure, price: missing-field fault does not throw, src/showcase/errors/boundary.tsx): caught by "pure: each fault is a real throw and none prices".
- break 50 (errors pure, causeLine includes the top error, src/showcase/errors/structured.tsx): caught by "pure: the cause line follows the chain inward".
- break 51 (errors pure, emailProblem accepts a domain without a dot, src/showcase/errors/surfaces.tsx): caught by "pure: emails need an at and a dotted domain".
- break 52 (errors pure, ageProblem accepts 121, src/showcase/errors/surfaces.tsx): caught by "pure: ages are whole years in range".

Not run here: break 45/46 (src/pages/settings/updates.tsx) belong to settings-nex and were not edited. Vision, diagnostics, settings (apart from the two updater tests) and the Nex selector tests were not run in this powered round; their verified status is as recorded above.

Gates: node scripts/rules.mjs ok. No source or test file over 500 lines in src/ or tests/. No raw hex, rgb( or hsl( literal in src/ outside the colour maths in src/ui/Tokens.ts (a function name, not a literal colour; the grep matched "toSrgb(" only through the hsl-like pattern, so this is a checked false positive).


## Breaks 45 and 46 (settings updates card, run after settings-nex finished)

- break 45: src/pages/settings/updates.tsx restart button `onPress={() => update.install()}` -> `onPress={() => undefined}`. Caught by the_updates_card_walks_every_phase. Log: powered/break-45.log. Restored, diff confirmed.
  warn a signal was written in an effect: it makes the graph run again from inside a run. For a value that follows another use `computed` or `linked_signal` (TS: `linkedSignal`); for a reaction to an ev
  warn a signal was written in an effect: it makes the graph run again from inside a run. For a value that follows another use `computed` or `linked_signal` (TS: `linkedSignal`); for a reaction to an ev
  ✗ tests/settings.test.tsx › the_updates_card_walks_every_phase (5.3s)
- break 46: src/pages/settings/updates.tsx check button `onPress={() => update.check()}` -> `onPress={() => undefined}`. Caught by the_updates_card_walks_every_phase. Log: powered/break-46.log. Restored, diff confirmed.
  → waiting for another nsh using .nsh/rust/.describe.lock
  warn a signal was written in an effect: it makes the graph run again from inside a run. For a value that follows another use `computed` or `linked_signal` (TS: `linkedSignal`); for a reaction to an ev
  warn a signal was written in an effect: it makes the graph run again from inside a run. For a value that follows another use `computed` or `linked_signal` (TS: `linkedSignal`); for a reaction to an ev

Both breaks move from "Breaks pending (dry)" to the verified list.
