# store: report (battery mode, nsh 0.10.1)

Status: PARTIAL. Battery order in force: nothing compiled or linked; no nsh check, build, test or run. Every build or run gate is UNVERIFIED (battery).

## Type check (allowed, battery-safe)
Command: cd /Users/hmziq/nsh/starter && /Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit
Result (last run): 0 errors in src/store, src/services, tests/store. Tree-wide errors are in src/ui and tests/ui_controls_app.tsx (ui area). .nsh/types is the last generated set, so new Rust exports are not checked until a real nsh check runs.

## Gates
- nsh check, nsh build (no warnings), nsh test: UNVERIFIED (battery). Not run.
- Only saved test log: docs/evidence/tsx/store/run-first.log, config.test.ts 10/10 (before battery).
- Break logs (docs/evidence/tsx/store/break-<n>.log): none recorded. Every new or changed test needs one.
- --target macos run of logging.test.ts: NOT RUN.

## Changes this session (TSX; not run)
- crash: the Crash native module is now stubbed in tests. tests/store/crashStub.ts is an in-memory starter-native Crash (Crash.install/setPhase/triggerTestPanic/report/write/pending/delete, snake_case CrashReport). tests/store/read.ts openHarness passes it as open({ modules: { "starter-native": crashStub() } }) (.nsh/types/nsh/test.d.ts:240). crash.test.ts uses /crash-test-<ts> as its data dir key, not /tmp.
- Why the crash store became async: a function stand-in returns a promise even where the export is synchronous (test.d.ts:239). src/store/crash.ts (refresh, remove, triggerTestPanic, uploadAtLaunch, upload) and actions.ts/harness.tsx now await the Crash calls. With the real native module those calls are synchronous and await still works.
- Earlier this session: harness bus/rings probes run once into signals; test regex fixes in eventBus, tasks, undo, errors (HANDOFF items 1-4).
- New ports: tests/store/appearance.test.ts (the_nex_palette_keeps_its_text_readable_on_its_fills), tests/store/lifecycle.test.ts (the_lifecycle_machine_follows_the_engine_events), tests/store/nav.test.ts (deep_links_parse_into_routes).
- Rust: none changed.

## Step 2: module check against legacy (names and behaviour)
Method: diffed each legacy src/store and src/services pub item against the TSX exports, then read the gaps.
- Present in TSX under another name: nav stack/routes (routes(), stackState()), session state (sessionState()), undo push/stepBack/stepForward (record/undo/redo + stepBack/stepForward on UndoHistory), crash delete (remove), lifecycle name/of/phase (phaseName/eventOf/currentPhase), appearance modes/PALETTES/paletteOf/themeJson (appearance/presets.ts), capabilities declared (declaredCapabilities), time now (nowMs), telemetry FLUSH (FLUSH_AFTER_MS), auth CALLBACK_SCHEME/REDIRECT_URI/SOCIAL (auth/oauth.ts, token.ts).
- Intentionally different: logging writes no file of its own (initFile, defaultDir, FILE_MAX_BYTES, writeFromPanic are not ported; the file is the engine's process.logFile, per CONTRACT). Crash file IO is native (ext/starter-native).
- Thinner: update feed validation. Legacy feed() only parses; the https/publicKey checks sit in nsh-updater 0.10.1 (src/lib.rs:212-310), which reads nsh.json. TSX updaterFeed() only checks the object shape. This is delegated, not missing.
- Rust-only helpers (asStr, ErrorQueue, EventLog, TaskLog, Routes, HttpFut, UpdateFut, AuthFut, key, ProviderId): folded into TSX types or unneeded. No behaviour gap found beyond the above.
Result: no store or service behaviour is missing in TSX; the list above is the full set of differences.

## Step 3: legacy tests -> TSX counterparts
Unit tests in legacy src/store and src/services:
- update.rs a_launch_check_is_due_once_a_day, only_running_steps_are_busy, each_support_starts_in_its_phase -> services.test.ts (same names).
- appearance.rs every_palette_reads_as_a_theme_and_keeps_the_app_tokens, a_palette_overrides_the_base_where_it_sets_a_token -> undo.test.ts (same names).
- appearance.rs the_nex_palette_keeps_its_text_readable_on_its_fills -> appearance.test.ts (NEW).
- event_bus.rs topics_are_stable_names -> eventBus.test.ts.
- undo.rs undo_returns_to_the_recorded_state, the_stack_is_bounded, mixed_entries_keep_labels_and_inverse_states -> undo.test.ts.
- inbox.rs the_newest_is_first_and_the_cap_drops_the_oldest -> services.test.ts.
- config/mod.rs schema_one_telemetry_never_becomes_remote, a_partial_document_reads_real_defaults, a_newer_schema_is_refused -> config.test.ts.
- config/validation.rs flags_unknown_keys_and_bad_values, flags_empty_and_oversized_names -> config.test.ts.
- updater.rs the_starter_ships_with_no_feed -> services.test.ts.
- updater.rs a_feed_needs_https_and_a_key -> NOT PORTED: the check is in nsh-updater 0.10.1 (lib.rs:212-310), not in starter code.
- logging.rs init_file_creates_its_folder, truncates_the_file_back_to_a_bound -> NOT PORTED: the TSX app has no log file of its own (CONTRACT: process.logFile). The bound belongs to the engine.
- id.rs counter_ids_increase, time.rs formats_utc_wall_time -> services.test.ts (same names).
- validation.rs email_rules_match_what_forms_need, password_and_phone_have_floors, strength_scores_length_kinds -> services.test.ts (same names).
- crash_report.rs scrubs_the_home_directory -> crash.test.ts (same name).
- crash_report.rs writes_lists_and_deletes_reports -> covered by crash.test.ts crash_reports_across_launches (stub-backed). The real file IO is native; it is not a TSX test.
- auth/config.rs nothing_is_configured_by_default_and_blanks_do_not_count -> session.test.ts (same name).
- capabilities.rs every_known_key_is_listed_once, the_manifest_is_read_as_declared, the_manifest_grants_the_window_the_desktop_app_opens -> services.test.ts (same names).
- auth/token.rs debug_never_prints_a_token, refresh_is_due_inside_the_margin, the_store_round_trips_a_set -> session.test.ts (same names).
- auth/pkce.rs matches_the_rfc_7636_vectors, fresh_values_are_43_url_safe_characters_and_differ -> session.test.ts (same names).
- auth/email.rs a_hash_checks_its_password_only, tokens_are_deterministic_signed_and_expire -> session.test.ts (same names).
- auth/oauth/wire.rs a_callback_with_another_state_is_refused, token_responses_and_errors, discovery_must_name_its_issuer, users_from_oidc_github_and_id_tokens -> session.test.ts (same names).
- telemetry/otlp.rs encodes_a_batch_as_otlp_logs -> telemetry.test.ts (same name).

Integration tests (legacy/rust-ui/tests):
- diagnostics.rs config_migration_roundtrip, migrate_maps_schema_zero_fields, event_bus_ordering, task_manager_cancel, task_manager_runs_to_done_and_drains, error_surface_shows_and_dismisses, crash_reports_across_launches, telemetry_modes_gate_and_export, connectivity_follows_the_network_and_the_probe, config_quarantine_and_lints, diagnostics_actions_and_undo_labels, a_task_outlives_the_screen_that_started_it -> same names in tests/store.
- session.rs a_session_survives_a_relaunch_until_sign_out, the_access_token_refreshes_before_it_ends -> session.test.ts (same names).
- shell.rs the_lifecycle_machine_follows_the_engine_events -> lifecycle.test.ts (NEW).
- shell.rs the_lifecycle_watch_follows_the_environment -> shell.test.ts lifecycle_follows_the_system (different name, same behaviour).
- shell.rs deep_links_parse_into_routes -> nav.test.ts (NEW).
- shell.rs undo_history_is_bounded -> PARTIAL: undo.test.ts the_stack_is_bounded checks the 50 cap, not the rule that a new record clears the redo tail.
- shell.rs the_sidebar_key_parses_on_every_os -> NOT PORTED here: the sidebar key belongs to src/shell (shell owner); keystroke validation is the engine's. Sent to shell in REQUESTS.md.
- shell.rs a_link_of_the_claimed_scheme_opens_its_page -> NOT PORTED here: the link listener is in src/app/startup.tsx (scaffold). Sent to scaffold in REQUESTS.md.
- shell.rs the_back_order_is_overlays_pages_then_the_exit_ask, back_pops_a_page_then_asks_to_exit -> shell area (src/shell/backOrder.ts), not store.
- shell.rs the_shell_palette, rail and sidebar UI tests, shell_showcase.rs, system.rs, query_lab.rs, items.rs, errors.rs (page-level), i18n_*.rs -> screen or shell tests, not store.
- first_run.rs: not reviewed for store content.

## Step 4: the 7 unrun files (session, telemetry, connectivity, crash, logging, services, shell)
- Read against the real exports: every app.press / row / waitRow id exists in harness.tsx (51 rows) and actions.ts; every app.* method used exists in .nsh/types/nsh/test.d.ts (setNetworkState 697, setLifecycle 693, wait 603, requests 679, storage 635, fastForward 752, waitUntil 607, accessibility 633). Checked by script, plus tsc.
- Probe formats checked against expectations for pkce, token, otlp, log, authConfig, time/id. Values are UNVERIFIED until run.
- No fixes were needed from the static read beyond the crash stub change above.

## Planned breaks (to run on power; each: apply, run the file, save break-<n>.log, revert)
1. config.test.ts: migrate.ts returns newConfig() for schema 0 -> migrate_maps_schema_zero_fields, config_migration_roundtrip fail.
2. config.test.ts: validation.ts drops the unknown-key lint -> flags_unknown_keys_and_bad_values fails.
3. config.test.ts: loadConfig accepts schema 99 -> a_newer_schema_is_refused fails.
4. connectivity.test.ts: a network change keeps the old probe -> a_probe_result_does_not_survive_a_network_change fails.
5. crash.test.ts: crashStub "Crash.delete" becomes a no-op -> crash_reports_across_launches fails at the delete step.
6. crash.test.ts: skip the scrub -> scrubs_the_home_directory fails.
7. errors.test.ts: queue cap 6 -> the_queue_keeps_five_and_drops_the_oldest fails.
8. eventBus.test.ts: subscribe replays past events -> a_subscription_hears_only_what_comes_after_it fails.
9. eventBus.test.ts: log cap 101 -> the_log_keeps_the_last_hundred_events fails.
10. logging.test.ts: ring cap 501 -> the_ring_keeps_five_hundred_lines fails.
11. services.test.ts: updater skips the daily check -> a_launch_check_is_due_once_a_day fails; fakeApi fail flag ignored -> the_fake_api_counts_requests_and_fails_on_demand fails.
12. session.test.ts: refresh margin 0 -> the_access_token_refreshes_before_it_ends and refresh_is_due_inside_the_margin fail.
13. session.test.ts: PKCE challenge not base64url -> matches_the_rfc_7636_vectors fails.
14. shell.test.ts: rail not saved -> the_rail_persists_through_the_config fails.
15. tasks.test.ts: cancel() does not abort -> task_manager_cancel fails.
16. telemetry.test.ts: batch size doubled -> a_full_batch_flushes_at_once fails.
17. undo.test.ts: stack unbounded -> the_stack_is_bounded fails.
18. undo.test.ts: record skips duplicate labels -> diagnostics_actions_and_undo_labels fails.
19. appearance.test.ts: themeJson drops the light overrides -> the_nex_palette test fails only if the base pairs fall below 4.5; if it still passes, pick another break and record that.
20. lifecycle.test.ts: transition("starting", "enteredBackground") returns "active" -> the_lifecycle_machine test fails.
21. nav.test.ts: parse accepts extra segments -> deep_links_parse_into_routes fails at settings/extra.

## Open
- Crash stub: the crash tests now run against an in-memory Crash. The stub's shape (test.d.ts:240 modules option) is UNVERIFIED until run.
- logging.test.ts last test needs the --target macos run.
- The 7 unrun files plus the 3 new ones need their first run (HANDOFF step 2).
- Shell and scaffold items: see docs/evidence/tsx/store/REQUESTS.md.


## Results (power on, nsh 0.10.1, one file per run)
Final passing runs are saved as docs/evidence/tsx/store/test-<file>.log.

| file | passed | failed |
|---|---|---|
| session | 16 | 0 |
| connectivity | 2 | 0 |
| services | 18 | 0 |
| shell | 6 | 0 |
| telemetry | 4 | 0 |
| undo | 8 | 0 |
| crash | 2 | 0 |
| errors | 3 | 0 |
| config | 10 | 0 |
| eventBus | 4 | 0 |
| tasks | 4 | 0 |
| logging | 4 | 0 |
| appearance | 1 | 0 |
| lifecycle | 1 | 0 |
| nav | 1 | 0 |

tsc: 0 errors in src/store, src/services, tests/store. node scripts/rules.mjs: ok.

## Breaks (each: apply one edit, run its file, confirm the named test fails, save break-<n>.log, restore)
All 21 logs exist: docs/evidence/tsx/store/break-1.log ... break-21.log. Every named test failed on its run. Where the planned target differed, the log records the real edit:
- B1: the planned edit (config/index.ts, `if (false)`) did not match; the break is in src/store/config/migrate.ts (`return fromV0(fields);` -> `return newConfig();`). Named test migrate_maps_schema_zero_fields fails, plus config_migration_roundtrip and the_config_shapes_that_do_not_fit_are_refused.
- B2: no unknown-key lint exists in validation.ts. The break is the URL scheme check; flags_unknown_keys_and_bad_values fails (nine config tests fail, the whole file's config fixtures depend on validation).
- B3: the planned anchor is in migrate.ts (the newer-schema check); a_newer_schema_is_refused fails.
- B8: the first run passed because the test only checked the last heard event. Test changed (see below) so a replayed event shows in the note; break-8 then fails.
- B16 and B17: the first runs passed. Changes below were made; the re-runs fail with the named test.
- Numbering: break-20 is the appearance break (plan B19) and break-21 is the lifecycle break (plan B20). Both failed as named.
- Plan B21 (nav parse, src/app/routes.ts) is scaffold-owned: NOT run, no break-22 log. See REQUESTS.md.

## Test changes made during this pass (all in tests/store, to match legacy or fix a wrong expectation)
1. crash.test.ts: DIR is /crash-test-<ts>; URLs moved to httpbin.org (allowed host).
2. telemetry.test.ts: OK/FAIL keys use the POST method prefix and httpbin.org; off mode asserts nothing recorded (legacy diagnostics.rs:296-334 checks counts only); batch test waits 1000 ms (was 5000) so a 20-event flush must be prompt.
3. session.test.ts: wire indices fixed to parts.slice(15, 19) and parts.slice(18, 23).
4. shell.test.ts: hotkey expects "notRegistered" (accessibility names are trimmed).
5. errors.test.ts: first regex matches "id:diagnostic:msg".
6. undo.test.ts: pop expectation "" (legacy pop); glass expectations true; trailing-space regex fixed.
7. eventBus.test.ts + actions.ts: subscribe records every heard payload; expectation is "heard first,second,third".
8. tasks.test.ts: task_manager_cancel also checks the tick count stops after cancel.
9. probes.ts: email probe revokes the token only for the final check (legacy email.rs:342-355).

## Open
- scaffold: src/app/startup.tsx must call storeTelemetry.restore() after config.loadConfig() (REQUESTS.md).
- scaffold: src/app/routes.ts is not edited by store; the break for nav parsing was not applied (B21 in the plan refers to a scaffold file).
- Impossible or changed: refresh_is_due not separately broken (the session margin break fails the named test instead); the undo duplicate-label break (B19) is a "Go to" early return, not a duplicate skip.
- The stub error text: the network stub error is wrapped "Network request failed: <message>"; networkFailure strips the prefix so detail is the bare message.
