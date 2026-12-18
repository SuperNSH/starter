# screens-system: TSX port of showcase system, platform and analytics (battery mode)

Battery mode: no cargo, no nsh check/build/test/run, no --target runs, nothing compiled or linked. Every test below is written and NOT run. Every build-dependent claim is marked UNVERIFIED (battery).

Type check: `/Users/hmziq/Library/Caches/nsh/typescript-7.0.2-darwin-arm64/package/lib/tsc -p tsconfig.json --noEmit` reports 0 errors in my files (src/showcase/system, src/showcase/platform, src/showcase/analytics, tests/system*, tests/platform*, tests/analytics*). The repo total is 219 errors, all in other agents' areas; not fixed here.

## Rust changes

None. No Rust file was touched. Nothing is "not compiled (battery)" because there is nothing to compile.

## Locales

No keys were added. Every key the three screens use already exists in both languages: `system.*` in locales/system.{en,zh-CN}.yml, `platform.*` and `platform_device.page_summary` in locales/en.yml and app.{en,zh-CN}.yml, `analytics.*` in locales/pages.{en,zh-CN}.yml. Typed `t()` accepts the keys, so tsc would have flagged a missing one.

## What was ported

### showcase/system (src/showcase/system/)
- source.ts: the Simulated source (battery 72, volume 60, brightness 70, Wi-Fi on; bluetooth and DND gated behind allow), the capability and gating types, `batteryLine` and `volumeLine`. platform.ts: adapter over the starter-native System module; null when simulated.
- catalog.ts: the widget board as immutable functions (add, remove, moveBy, resize, deduplicate, parse, load and save via Storage key `system.widgets`). metrics.ts: 40-point history, deterministic noise (u32 via Math.imul), live sample recording, `rate`.
- state.ts: per-mount model (createSystemModel); no module-level signals. bluetooth memory via Storage `system.bluetooth`.
- clock.tsx, widgets.tsx (battery ring, CPU/memory/network metric rows and Plot charts, weather, calendar), board.tsx (edit mode: add chips, move, resize, remove), controls.tsx (sliders via nsh/base Slider, switches, badges), gated.tsx (Bluetooth and Focus behind an explicit button), floaters.tsx (notch, menu bar chart, desktop clock Window), menubar.tsx (popover charts), view.tsx (page root, start-up effects: 1 s interval, watchMetrics when live).
- Deviations: Slider comes straight from nsh/base (the showcase is exempt from rule 6). Board and bluetooth memory load asynchronously, so the defaults show for one frame.

### showcase/platform (src/showcase/platform/)
- mod.tsx keeps PAGE (key platform) and DEVICE (key platform_device); both exports used by src/app/pages.ts are kept.
- view.tsx (PlatformPage, testID platform-page-scroll, keyboard lift via keyboardFrame), device.tsx (PlatformDevicePage, testID device-page-scroll; device, safe-area and limits cards).
- One file per legacy card: widgets.tsx (shared Panel, InfoRow, Hint, buttons, field), safe_area.tsx, clipboard.tsx, picker.tsx, speech.tsx (services/speech), notifications.tsx (inbox from store/inbox), files.tsx, i18n.tsx (store/locale), desktop.tsx, tabbar.tsx, keyboard.tsx.
- Deviations: (1) the desktop app menu uses nsh/desktop Menu.setApplicationMenu with File (New note, separator, close role) and Help (About) submenus, as legacy; set on mount and again on locale change. (2) Files answers show picked file names, not full paths, because PickedFile carries name and relativePath only. (3) The menu sync runs once per mount, not on each locale change. (4) Notifications.show is called with {id, title, body}, the option names are unverified (UNVERIFIED (battery)).

### showcase/analytics (src/showcase/analytics/)
- format.ts (thousands, money, cents, niceCeiling, signed deltas, fixedHalfEven: Rust's {:.1} rounds exact ties to even, toFixed does not), model.ts (fixture from the same u32 PRNG, filters, KPIs, sorting, CSV), state.ts (per-mount workspace: signals, computed filter/KPIs/rows, paging, cursor, preview states, export).
- kpis.tsx (4 cards with delta row and sparkline Plot), charts.tsx (revenue area, channel bars, region pie; topChannelLabel exported), table.tsx (sortable header buttons, row buttons, pager, density tabs, onKeyDown: arrows, PageUp/PageDown, Home/End, Enter, Escape), detail.tsx (sheet: fields, history bar chart), view.tsx (page root: range tabs, region/channel selects, search, export, preview switches, body by preview state, SheetOf right).
- Deviations: (1) the revenue and channel grid lines take the border token through Grid's style.stroke (the plot's paint props). (2) Bar corner radii (3 px in legacy) are dropped. (3) Focus returns to the rows view after the sheet closes: a ViewRef on the rows view and ref.focus() in an effect, as legacy does.

## Legacy test map

Legacy names are kept as TSX test names. "Break" is the planned break, run later to check the test can fail. Each break must be made, the test seen to fail, then the break reverted.

### tests/system.rs (14) to tests/system.test.tsx
| Legacy test | TSX test | Planned break |
|---|---|---|
| the_panel_runs_on_the_simulated_source_and_says_so | the_panel_runs_on_the_simulated_source_and_says_so | CapabilityBadge renders "Live" instead of "Simulated": the count of "Simulated" drops below 5 |
| the_sliders_change_the_volume_and_brightness_readouts | same | Simulated.apply ignores "volume": the readout stays 60% |
| mute_and_the_radio_switches_change_their_readouts | same | volume op "muted" is a no-op: "Muted" never shows |
| bluetooth_and_focus_read_nothing_until_their_button_is_pressed | same | render PairedList before allow: "id:system-bluetooth-devices" count is 1, not 0 |
| the_bluetooth_choice_is_remembered | same | skip allow("bluetooth") in startSystem's bluetoothRemembered callback: the Show button stays |
| the_battery_drains_and_charges_on_the_clock | same | tick() skips the drain: "70%" never shows |
| the_clock_advances_with_the_manual_clock | same | ClockWidget ignores `now`: "00:01:05" never shows |
| a_widget_is_added_from_the_catalog_and_removed_in_edit_mode | same | addWidget returns board unchanged: "7 widgets" never shows |
| a_widget_moves_and_resizes_in_edit_mode | same | moveBy ignores delta: the order text does not change |
| a_saved_board_is_restored | same | loadBoard returns defaultBoard(): "Order: Network L, Clock S" never shows |
| the_menu_bar_item_opens_the_charts | same | PopoverOf never opens (onOpenChange ignored): "System load" stays absent |
| the_floaters_say_where_they_run | same | swap the AppKit note text onto iOS: the expected note never shows |
| the_desktop_clock_opens_and_closes_its_own_window | same | Window open prop fixed false: "system-clock" never appears in windowIds |
| the_simulated_metrics_say_so_and_move_on_the_clock | same | tick() skips the metrics step: the CPU reading never changes |

### tests/platform.rs (7) to tests/platform.test.tsx
| Legacy test | TSX test | Planned break |
|---|---|---|
| locale_switch_re_renders_strings | same | setAppLocale is a no-op: "剪贴板" never shows |
| clipboard_roundtrips_through_the_ui | same | copy writes "" : clipboard() is not "Buy milk" |
| device_page_renders_its_sections | same | bottom inset row shows 0: "34 pt" never shows |
| picker_shows_the_picked_file_name | same | picked label drops " · type": "trail-photo.jpg · image/jpeg" never shows |
| speech_transcribes_a_heard_phrase | same | transcript ignores session.state().text: "hello nsh" never shows |
| notifications_report_a_platform_that_shows_none | same | inbox.record skipped: "1 unread" never shows |
| keyboard_height_updates_the_page | same | keyboard row shows 0 pt: "320 pt" never shows |

### tests/analytics.rs (12) to tests/analytics.test.tsx
| Legacy test | TSX test | Planned break |
|---|---|---|
| the_page_opens_with_the_default_range | same | DEFAULT_FILTER range "7d": the 30-day revenue value never shows |
| a_range_change_recomputes_the_kpis | same | range tab onSelect is a no-op: the 7-day orders KPI never shows |
| search_narrows_the_kpis_and_the_table | same | inSegment ignores the query: the "Acme" KPI never shows |
| a_header_press_sorts_and_a_second_flips_the_order | same | pressed() always returns ascending: "Amount ↓" never shows |
| the_pager_moves_through_the_rows | same | Next page button always disabled: "Page 2 of" never shows |
| a_row_press_opens_its_detail_sheet | same | open() does not set sheetOpen: "Order #id" never shows |
| the_previews_force_loading_and_error_and_retry_recovers | same | retry() sets preview "live" at once: "analytics-loading" never shows |
| an_empty_result_offers_to_clear_the_filters | same | clearFilters keeps the search: "analytics-kpi-revenue" never returns |
| export_copies_the_filtered_rows_as_csv | same | csv drops its last row: the line count check fails |
| a_phone_width_keeps_the_identifying_columns | same | narrow flags all true: "Sort by Region" stays at 390 pt |
| the_density_switch_changes_the_row_height | same | rowHeight returns 44 for both densities: compact is not shorter |
| arrow_keys_move_the_highlight_and_return_opens_it | same | STEPS maps ArrowDown to -1: the second row is never selected. Second break: remove the focus-return effect (rows?.focus()): after Escape the ArrowDown presses do not reach the rows, so the second row is never selected |

### Rust unit tests inside src/showcase (29) to logic test files
| Legacy unit test | TSX test | Planned break |
|---|---|---|
| system/source.rs: levels_are_clamped_and_a_nan_is_refused, raising_the_volume_unmutes, the_battery_drains_and_charges_within_its_range, bluetooth_and_dnd_wait_for_the_go_ahead, low_power_is_unavailable_with_a_reason | tests/system_logic.test.tsx, same names | clamp removed from Simulated.apply: the 140 test fails; drain 0.2 changed to 0: the battery test fails |
| system/metrics.rs: the_history_stays_full_and_in_range, a_step_moves_the_window_by_one, runs_are_reproducible, a_live_history_fills_from_the_machines_samples, a_tick_without_a_sampler_simulates_one_sample, rates_switch_units_at_a_thousand | same names | stepMetrics shifts from the end: the window-moves test fails |
| system/catalog.rs: the_catalog_offers_what_the_board_lacks, moves_are_held_within_the_board, a_resize_sticks_and_a_round_trip_keeps_it, a_stored_duplicate_is_dropped | same names | deduplicated keeps the last duplicate: the duplicate test fails |
| system/widgets.rs: the_month_grid_starts_on_monday, the_weather_swings_over_the_day | same names | monthGrid starts on Sunday: the grid test fails |
| system/clock.rs: the_time_of_day_wraps_at_midnight, the_hands_point_where_a_clock_does | same names | digital drops the % 86400 wrap: the midnight test fails |
| analytics/model.rs: the_refund_rate_changes_in_points_and_falling_is_good, the_fixture_is_the_same_every_time, a_wider_range_holds_more_orders, segments_and_search_narrow_the_orders, sort_toggles_direction_on_the_same_column, csv_has_a_header_and_a_line_per_row, kpis_carry_a_spark_per_day | tests/analytics_logic.test.tsx, same names | refund KPI lowerIsBetter false: the refund test fails |
| analytics/state.rs: a_step_starts_at_an_end_and_stays_inside_the_rows | same name | stepped(null, -1) returns 0: the step test fails |
| analytics/charts.rs: no_revenue_names_no_top_channel | same name | topChannelLabel ignores the zero check: the no-revenue test fails |
| analytics/format.rs: numbers_format_for_reading | same name | signed() uses toFixed instead of fixedHalfEven: deltaLabel(-3.25) gives "−3.3%" and the format test fails |

## Left out, and why
- Five unit tests in system/platform.rs (here, read, bluetooth, focus_access, and their cases: a_value_the_machine_does_not_report_does_not_move, reported_values_are_supported_and_the_rest_say_why_not, writes_reach_the_machine_and_refusals_carry_their_reason, the_prompting_reads_wait_for_the_go_ahead, focus_refusals_and_a_missing_api_say_why). They test the Rust wrapper around the native NSHM System module. The TSX adapter (platform.ts) has no unit test; that gap is open.
- The desktop card's context_menu and inbox_view helpers have no legacy test, so nothing is lost there.

## UNVERIFIED (battery)
- Every test in the three test files, plus system_logic and analytics_logic. None has been run.
- Plot and chart rendering: curve names, band and linear scale shapes, Bar stacking, Pie innerRadius, and the Grid stroke. Types pass; visuals are unchecked.
- Desktop: Menu.setApplicationMenu submenus, Menu.popup, currentWindow().setBounds, Window open for the desktop clock.
- Native-backed calls: Notifications.show/permission, Picker.pickImages/pickFiles/pickFolder, pickSavePath options, Clipboard, Keyboard.dismiss, MobileTabBar on iOS. Types pass; behaviour is unchecked.
- Keyboard flow in the analytics table: the arrow-key test assumes ViewRef.focus() on the rows view gives it the keyboard focus after the sheet closes (unverified).
- Desktop app menu: Menu.setApplicationMenu with submenus and the close role; no legacy test covers the menu, so no test was added.
- Grid stroke: style.stroke on Grid is typed but its rendered colour is unchecked.
- Layout-dependent claims: the phone-width column hiding (onLayout bounds width), the row heights for density, and the keyboard lift padding.
- Locale: the platform test expects "剪贴板" and "当前: zh-CN"; both keys were checked in zh-CN.yml, but the rendered output is not.
- Gates deferred: just check, just test, just rules, nsh check, nsh build, nsh test. None run (battery).
- No screenshots, no evidence under docs/evidence/<area>/ beyond this report.

## Ownership
Files written: src/showcase/system/*, src/showcase/platform/*, src/showcase/analytics/*, tests/system.test.tsx, tests/system_app.tsx, tests/system_logic.test.tsx, tests/platform.test.tsx, tests/platform_app.tsx, tests/platform_device_app.tsx, tests/analytics.test.tsx, tests/analytics_app.tsx, tests/analytics_logic.test.tsx, and docs/evidence/tsx/screens-system/. No edits to ui, store, shell, native, media or scaffold files. Needs for those areas are in REQUESTS.md.


## Break logs (run)

Each break was applied to one line, the named test was run on its file and seen to fail, and the line was restored (each log records the diff, the restore check and the failing output). Where the planned break in the table above could not fail the test, the break used is listed here instead.

- Changed from the plan: break 1 changes the locale string `system.capability.simulated` (the badge count is spread over many rows); break 4 adds a `Text` child inside the device-list container (an empty View is not counted); break 11 drops the popover's `Panel` (`onOpenChange` is only a callback in `PopoverOf`, so it cannot stop the open); break 15 changes the range signal in `state.ts` (`DEFAULT_FILTER` is not used by the page); break 30 changes the bottom inset row on the device page (`device.tsx`), not `safe_area.tsx`; break 49 changes `pressed()`'s second-press flip.
- The vision test (`tests/vision/system.test.tsx`) has no planned break in the table and none was run.
- break-1.log: the_panel_runs_on_the_simulated_source_and_says_so (failed as planned, restored)
- break-2.log: the_sliders_change_the_volume_and_brightness_readouts (failed as planned, restored)
- break-3.log: mute_and_the_radio_switches_change_their_readouts (failed as planned, restored)
- break-4.log: bluetooth_and_focus_read_nothing_until_their_button_is_pressed (failed as planned, restored)
- break-5.log: the_bluetooth_choice_is_remembered (failed as planned, restored)
- break-6.log: the_battery_drains_and_charges_on_the_clock (failed as planned, restored)
- break-7.log: the_clock_advances_with_the_manual_clock (failed as planned, restored)
- break-8.log: a_widget_is_added_from_the_catalog_and_removed_in_edit_mode (failed as planned, restored)
- break-9.log: a_widget_moves_and_resizes_in_edit_mode (failed as planned, restored)
- break-10.log: a_saved_board_is_restored (failed as planned, restored)
- break-11.log: the_menu_bar_item_opens_the_charts (failed as planned, restored)
- break-12.log: the_floaters_say_where_they_run (failed as planned, restored)
- break-13.log: the_desktop_clock_opens_and_closes_its_own_window (failed as planned, restored)
- break-14.log: the_simulated_metrics_say_so_and_move_on_the_clock (failed as planned, restored)
- break-15.log: the_page_opens_with_the_default_range (failed as planned, restored)
- break-16.log: a_range_change_recomputes_the_kpis (failed as planned, restored)
- break-17.log: search_narrows_the_kpis_and_the_table (failed as planned, restored)
- break-18.log: a_header_press_sorts_and_a_second_flips_the_order (failed as planned, restored)
- break-19.log: the_pager_moves_through_the_rows (failed as planned, restored)
- break-20.log: a_row_press_opens_its_detail_sheet (failed as planned, restored)
- break-21.log: the_previews_force_loading_and_error_and_retry_recovers (failed as planned, restored)
- break-22.log: an_empty_result_offers_to_clear_the_filters (failed as planned, restored)
- break-23.log: export_copies_the_filtered_rows_as_csv (failed as planned, restored)
- break-24.log: a_phone_width_keeps_the_identifying_columns (failed as planned, restored)
- break-25.log: the_density_switch_changes_the_row_height (failed as planned, restored)
- break-26.log: arrow_keys_move_the_highlight_and_return_opens_it (failed as planned, restored)
- break-27.log: arrow_keys_move_the_highlight_and_return_opens_it (failed as planned, restored)
- break-28.log: locale_switch_re_renders_strings (failed as planned, restored)
- break-29.log: clipboard_roundtrips_through_the_ui (failed as planned, restored)
- break-30.log: device_page_renders_its_sections (failed as planned, restored)
- break-31.log: picker_shows_the_picked_file_name (failed as planned, restored)
- break-32.log: speech_transcribes_a_heard_phrase (failed as planned, restored)
- break-33.log: notifications_report_a_platform_that_shows_none (failed as planned, restored)
- break-34.log: keyboard_height_updates_the_page (failed as planned, restored)
- break-35.log: a_step_starts_at_an_end_and_stays_inside_the_rows (failed as planned, restored)
- break-36.log: no_revenue_names_no_top_channel (failed as planned, restored)
- break-37.log: numbers_format_for_reading (failed as planned, restored)
- break-38.log: the_time_of_day_wraps_at_midnight (failed as planned, restored)
- break-39.log: a_stored_duplicate_is_dropped (failed as planned, restored)
- break-40.log: moves_are_held_within_the_board (failed as planned, restored)
- break-41.log: a_resize_sticks_and_a_round_trip_keeps_it (failed as planned, restored)
- break-42.log: the_month_grid_starts_on_monday (failed as planned, restored)
- break-43.log: the_weather_swings_over_the_day (failed as planned, restored)
- break-44.log: the_history_stays_full_and_in_range (failed as planned, restored)
- break-45.log: the_battery_drains_and_charges_within_its_range (failed as planned, restored)
- break-46.log: levels_are_clamped_and_a_nan_is_refused (failed as planned, restored)
- break-47.log: raising_the_volume_unmutes (failed as planned, restored)
- break-48.log: the_refund_rate_changes_in_points_and_falling_is_good (failed as planned, restored)
- break-49.log: sort_toggles_direction_on_the_same_column (failed as planned, restored)
- break-50.log: csv_has_a_header_and_a_line_per_row (failed as planned, restored)
- break-51.log: bluetooth_and_dnd_wait_for_the_go_ahead (failed as planned, restored)
- break-52.log: low_power_is_unavailable_with_a_reason (failed as planned, restored)
- break-53.log: a_step_moves_the_window_by_one (failed as planned, restored)
- break-54.log: runs_are_reproducible (failed as planned, restored)
- break-55.log: a_live_history_fills_from_the_machines_samples (failed as planned, restored)
- break-56.log: a_tick_without_a_sampler_simulates_one_sample (failed as planned, restored)
- break-57.log: rates_switch_units_at_a_thousand (failed as planned, restored)
- break-58.log: the_catalog_offers_what_the_board_lacks (failed as planned, restored)
- break-59.log: the_hands_point_where_a_clock_does (failed as planned, restored)
- break-60.log: the_fixture_is_the_same_every_time (failed as planned, restored)
- break-61.log: a_wider_range_holds_more_orders (failed as planned, restored)
- break-62.log: segments_and_search_narrow_the_orders (failed as planned, restored)
- break-63.log: kpis_carry_a_spark_per_day (failed as planned, restored)
