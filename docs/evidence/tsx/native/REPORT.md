# native (ext/starter-native): report, battery mode

Status: **PARTIAL**. Battery mode: nothing compiled, linked or run. Every claim that needs a build is UNVERIFIED (battery).

## Gates

| Gate | Result | Log |
|---|---|---|
| tsc, root tsconfig (`tsc -p tsconfig.json --noEmit`) | exit 0 (ran) | `docs/evidence/tsx/native/tsc-battery.log` |
| tsc, native tests via scratch config extending root | exit 0 (ran) | same log |
| `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` | UNVERIFIED (battery) | none |
| `nsh check`, `nsh build`, `nsh test` | UNVERIFIED (battery) | none |
| Cross-target clippy (ios, wasm, android, windows, linux) | UNVERIFIED (battery) | none |
| Break logs `break-<n>.log` | NOT RUN (battery). Plans below | none |

Note: the root `tsconfig.json` excludes `ext/`, so `nsh check`/tsc never type-check the native tests. They are checked by the scratch config (`/private/tmp/native-agent-scratch/tsconfig.native.json`), which extends the root one and includes `ext/starter-native/tests`.

## Changes this session

- Added `ext/starter-native/tests/native_app.tsx` and `native.test.tsx`: a headless render-time check of `Native.onMacOs()`, `Native.onIos()`, `System.platform()` (run on the macOS host with `platform: "macos"`; expects `mac:true ios:false platform:macOS`).
- Added `ext/starter-native/tests/system_app.tsx` and `system.test.tsx`: `System.watch` ticks once at start, once per second on the manual clock; `System.watchMetrics` samples where `METRICS_SUPPORTED`.
- No Rust file changed (battery). **Rust changes: none.**
- The test API was taken from `.nsh/types/nsh/test.d.ts` (`app.texts()`, `app.clock!.runFor`; no `app.text` or `app.close`) and the tsc errors from the first draft were fixed.
- Not ported: `legacy/rust-ui/src/native/entropy.rs`. It is a wasm32-only `getrandom` custom backend (`__getrandom_v03_custom`, using `crypto.getRandomValues`). The NSHM's `Cargo.lock` has no `getrandom`, and no code in the crate draws random numbers, so the port would be dead code (AGENTS.md: dead code is deleted). Legacy used it for PKCE in its auth service (`legacy/rust-ui/src/services/auth/pkce.rs`), which is not part of this NSHM. If the web build of the root app needs it, that is for the auth/services owner, not this crate.

## Ported legacy tests (native-related) and their counterparts

Unit tests (same names unless noted):

| Legacy test | Counterpart in the crate |
|---|---|
| `legacy/rust-ui/src/native/notch/geometry.rs`: folded_it_covers_the_notch_and_open_it_hangs_centered_below, without_a_notch_it_is_a_pill_under_the_menu_bar, the_cpu_load_is_the_busy_share_of_the_ticks_between (3) | `src/notch/geometry.rs`, same 3 names |
| `legacy/rust-ui/src/native/system/display.rs`: a_missing_symbol_is_a_reason_not_a_crash, levels_are_clamped_and_refusals_carry_their_reason (2) | `src/native/sys/display.rs`, same 2 |
| `legacy/rust-ui/src/native/system/metrics.rs`: the_average_is_the_mean_of_each_series, rates_and_percentages_guard_against_nothing, the_sampler_reads_the_machine_off_the_callers_thread (3) | `src/system/metrics.rs`, same 3 |
| `legacy/rust-ui/src/native/system/linux.rs`: a_battery_reads_its_capacity_and_status, a_backlight_reads_as_a_percentage_of_its_maximum (2) | `src/native/sys/linux.rs`, same 2 |
| `legacy/rust-ui/src/native/system/bluetooth.rs`: only_the_on_state_is_powered (1) | `src/native/sys/bluetooth.rs`, same 1 |
| `legacy/rust-ui/src/native/command_bar/rank.rs`: a_prefix_ranks_above_a_word_start_and_letters_in_order, an_empty_query_keeps_the_list_order (2) | `src/command_bar/rank.rs`, same 2 |
| `legacy/rust-ui/src/services/crash_report.rs`: scrubs_the_home_directory, writes_lists_and_deletes_reports (2) | `src/crash.rs`, same 2, plus the_hook_logs_and_writes_a_report_for_a_panic_on_a_thread (new) |

Integration tests (`legacy/rust-ui/tests/`). The screen tests are owned by screen agents; the native side is covered only where noted:

| Legacy test | Counterpart |
|---|---|
| `tests/system.rs`: the_panel_runs_on_the_simulated_source_and_says_so, the_sliders_change_the_volume_and_brightness_readouts, mute_and_the_radio_switches_change_their_readouts, bluetooth_and_focus_read_nothing_until_their_button_is_pressed, the_bluetooth_choice_is_remembered, the_battery_drains_and_charges_on_the_clock, the_clock_advances_with_the_manual_clock, a_widget_is_added_from_the_catalog_and_removed_in_edit_mode, a_widget_moves_and_resizes_in_edit_mode, a_saved_board_is_restored, the_menu_bar_item_opens_the_charts, the_floaters_say_where_they_run, the_desktop_clock_opens_and_closes_its_own_window, the_simulated_metrics_say_so_and_move_on_the_clock (14) | Screen (system): `tests/system.test.tsx` not yet written by the screen owner. Native side: `ext/starter-native/tests/system.test.tsx` (2 tests: live reading, live metrics). |
| `tests/native_vs_app.rs`: every_comparison_shows_both_sides, both_sides_share_one_value, the_pickers_start_on_the_engines_today (3) | Screen (native_vs_app): not yet ported by its owner. Uses the components here. |
| `tests/diagnostics.rs`: crash_reports_across_launches | Screen (diagnostics) for the page; crate side: the crash unit tests above. |

Not native: `tests/floating.rs` (the palettes, a UI layer) and `tests/platform.rs`. The Native platform check in `src/platform.rs` is new (no legacy counterpart).

## Export list (TSX signatures)

Source: `.nsh/types/starter-native.d.ts` (generated 14:20). **Stale**: the crate changed at 14:33 (crash.rs), and the d.ts lists `bluetooth(): Bluetooth`, `setVolume(): void`, `write(): void` where the Rust returns `Result<_, String>`. The regenerated file on power decides how nsh maps `Result` (throws or a value). A copy is in `docs/evidence/tsx/native/starter-native.d.ts`.

Components (all `ComponentHostProps` extended; each has a doc comment):
- `SoftEdges`: `font?: string | null; edge?: SoftEdge; height?: number`
- `NativeButton`: `title: string; variant?: NativeButtonStyle; symbol?: string | null; tint?: string | null; onPress?: () => void`
- `NativeSwitch`: `on: boolean; tint?: string | null; onChange?: (event: { on: boolean }) => void`
- `NativeSegmented`: `items: string[]; selected: number; tint?: string | null; onChange?: (event: { index: number }) => void`
- `NativeSlider`: `value: number; min?: number; max?: number; tint?: string | null; onChange?: (event: { value: number }) => void`
- `NativeCheckbox`: `title: string; on: boolean; onChange?: (event: { on: boolean }) => void`
- `NativeRadioGroup`: `items: string[]; selected?: number | null; onChange?: (event: { index: number }) => void`
- `NativePopup`: `items: string[]; selected?: number; tint?: string | null; onChange?: (event: { index: number }) => void`
- `NativeStepper`: `value: number; min?: number; max?: number; step?: number; tint?: string | null; onChange?: (event: { value: number }) => void`
- `NativeProgress`: `value: number; tint?: string | null`
- `NativeSpinner`: no own props
- `NativeDatePicker`: `look?: DatePickerStyle; value?: number | null; tint?: string | null; onChange?: (event: { value: number }) => void`
- `NativeColorWell`: `value?: string | null; onChange?: (event: { color: string }) => void`
- `NativeTextField`: `value: string; placeholder: string; tint?: string | null; onChange?: (event: { text: string }) => void`
- `NativeSearchField`: `value: string; placeholder: string; tint?: string | null; onChange?: (event: { text: string }) => void`
- `NativeTabs`: `items: string[]; bodies: string[]; selected: number; onChange?: (event: { index: number }) => void`
- `NativeGlassButton`: `title: string; symbol: string; prominent?: boolean; tint?: string | null; onPress?: () => void`
- `NativeIconButton`: `symbol: string; text: string; onPress?: () => void`
- `NativeGlassBar`: `symbols: string[]; labels: string[]; clear?: boolean; onChange?: (event: { index: number }) => void`
- `NativeMaterial`: `material: MaterialStyle`
- `CommandBar`: `items: CommandItem[]; open: number; onRun?: (event: { id: string }) => void`
- `NotchFloater`: `shown: boolean`
- `MenuBarChart`: `shown: boolean`

Modules:
- `Native: NativeModule`: `onMacOs(): boolean; onIos(): boolean; commandBarAvailable(): boolean; notchAvailable(): boolean; menubarChartAvailable(): boolean; notchShown(): boolean; menubarChartShown(): boolean; readonly COMMAND_BAR_HOTKEY: string`
- `System: SystemModule`: `platform(): string | null; read(): Reading; setVolume(level: number): void; setMuted(muted: boolean): void; setBrightness(level: number): void; setWifi(on: boolean): void; whyNot(value: SystemValue): string; privateApi(value: SystemValue): string | null; bluetooth(): Bluetooth; focusAccess(): FocusAccess; askFocus(): void; focused(): boolean | null; metricsWhyNot(): string; watch(listener: (reading: Reading) => void): () => void; watchMetrics(listener: (sample: Sample) => void): () => void; readonly METRICS_SUPPORTED: boolean; readonly BLUETOOTH_PROMPTS: boolean`
- `Crash: CrashModule`: `install(dataDir: string | null, appVersion: string): void; setPhase(phase: string): void; triggerTestPanic(): void; report(message, location, backtrace, thread, appVersion: string): CrashReport; write(report: CrashReport, dataDir: string): void; pending(dataDir: string): CrashReport[]; delete(dataDir: string, id: string): void`

Types: `CommandItem` {id, title, group, symbol, shortcut: string; front: boolean}; `CrashReport` {id, message, location, backtrace, app_version, phase, thread, timestamp, os, arch: string}; `Reading` {battery?: Battery|null, volume?: Volume|null, brightness?: number|null, wifi?: boolean|null, lowPower?: boolean|null}; `Battery` {level: number, charging: boolean}; `Volume` {level: number, muted: boolean}; `Bluetooth` {powered: boolean, devices: Paired[]}; `Paired` {name: string, connected: boolean}; `Sample` {cpu, memory, down, up: number}; `FocusAccess` = "notAsked" | "allowed" | "denied" | "restricted" | "missing"; `SystemValue` = "battery" | "volume" | "brightness" | "wifi" | "lowPower"; `NativeButtonStyle` = "filled" | "tinted" | "gray" | "plain" | "glass"; `MaterialStyle` = "titlebar" | "sidebar" | "window" | "underPage"; `SoftEdge` = "top" | "bottom"; `DatePickerStyle` = "compact" | "calendar".

## Break plans (to run on power, one log each: `break-<n>.log`)

Rust (unit tests, `cargo test` in the crate). Each break is applied, the test seen failing, then the code restored:

| # | File | Test | Planned break |
|---|---|---|---|
| B1 | `src/menubar_chart.rs` | `the_sparkline_maps_each_sample_to_a_bar_and_clamps` | drop the clamp in the sample-to-bar mapping, so a value above the top is not capped |
| B2 | `src/crash.rs` | `scrubs_the_home_directory` | make scrub_home return text unchanged (skip the replace) |
| B3 | `src/crash.rs` | `writes_lists_and_deletes_reports` | make delete accept ids with / or \ (drop the check) |
| B4 | `src/crash.rs` | `the_hook_logs_and_writes_a_report_for_a_panic_on_a_thread` | return early in write_from_hook before the report is written |
| B5 | `src/lib.rs` | `every_export_has_a_doc_comment` | remove the doc comment of CommandBar |
| B6 | `src/lib.rs` | `the_components_are_declared_with_their_props_and_events` | rename the onRun prop of CommandBarProps to onRunItem |
| B7 | `src/lib.rs` | `the_modules_are_declared_with_sync_readers_and_live_sources` | make System::read return Promise-like (wrap in an async fn) |
| B8 | `src/lib.rs` | `the_reading_types_keep_their_fields` | rename Reading.wifi to Reading.wifiOn (rename attribute) |
| B9 | `src/platform.rs` | `the_host_os_falls_back_to_the_build_target` | make host_os fall back to Os::Web for every target |
| B10 | `src/platform.rs` | `the_module_answers_with_no_reactive_runtime_entered` | make Native::command_bar_available return false |
| B11 | `src/notch/geometry.rs` | `folded_it_covers_the_notch_and_open_it_hangs_centered_below` | shift the folded frame's x by 10 points |
| B12 | `src/notch/geometry.rs` | `without_a_notch_it_is_a_pill_under_the_menu_bar` | make the no-notch pill height 0 |
| B13 | `src/notch/geometry.rs` | `the_cpu_load_is_the_busy_share_of_the_ticks_between` | compute busy share over total+1 ticks |
| B14 | `src/json.rs` | `tints_cross_as_unit_rgb_and_back` | return the tint channels as 0..255 instead of 0..1 |
| B15 | `src/json.rs` | `numbers_json_cannot_hold_are_null` | send NaN as a number instead of null |
| B16 | `src/json.rs` | `strings_cross_as_a_json_array` | wrap the string list in an object |
| B17 | `src/native/props.rs` | `props_start_at_their_defaults_and_take_what_the_components_send` | change one prop default |
| B18 | `src/native/props.rs` | `every_kind_has_one_name_and_every_name_one_kind` | give two kinds the same name constant |
| B19 | `src/native/sys/display.rs` | `a_missing_symbol_is_a_reason_not_a_crash` | panic instead of returning the reason on a missing symbol |
| B20 | `src/native/sys/display.rs` | `levels_are_clamped_and_refusals_carry_their_reason` | remove the clamp of brightness to 0..100 |
| B21 | `src/native/sys/bluetooth.rs` | `only_the_on_state_is_powered` | treat the 'connecting' state as powered |
| B22 | `src/native/sys/linux.rs` | `a_battery_reads_its_capacity_and_status` | read charging from the wrong status string |
| B23 | `src/native/sys/linux.rs` | `a_backlight_reads_as_a_percentage_of_its_maximum` | divide by 2x the maximum |
| B24 | `src/system/metrics.rs` | `the_average_is_the_mean_of_each_series` | divide the sum by n+1 |
| B25 | `src/system/metrics.rs` | `rates_and_percentages_guard_against_nothing` | remove the zero-elapsed guard |
| B26 | `src/system/metrics.rs` | `the_sampler_reads_the_machine_off_the_callers_thread` | run sample_until on the caller's thread |
| B27 | `src/command_bar/rank.rs` | `a_prefix_ranks_above_a_word_start_and_letters_in_order` | rank word-start matches above prefixes |
| B28 | `src/command_bar/rank.rs` | `an_empty_query_keeps_the_list_order` | sort the empty-query list by title |

TSX (`nsh test ext/starter-native/tests`):

| # | File | Test | Planned break | Expected failure |
|---|---|---|---|---|
| T1 | `ext/starter-native/tests/native.test.tsx` | `render_time_calls_answer_on_macos_without_a_reactive_runtime` | src/platform.rs on_mac_os returns false | texts() lacks 'mac:true ios:false platform:macOS' (it shows mac:false) |
| T2 | `ext/starter-native/tests/system.test.tsx` | `the_live_reading_ticks_every_second_on_the_manual_clock` | src/system/mod.rs watch: timer(Duration::from_secs(1)) becomes from_secs(2) | after 1000 ms ticks is 1, expected 2 |
| T3 | `ext/starter-native/tests/system.test.tsx` | `the_live_metrics_arrive_every_half_second_where_they_are_read` | src/system/mod.rs watch_metrics: timer(Duration::from_millis(500)) becomes from_millis(5000) | after 2000 ms samples is 0, expected >= 3 |

## Still open (needs a build or a run)

1. Every gate above (fmt, clippy on each target, cargo test, nsh check, nsh build, nsh test) is UNVERIFIED (battery).
2. Run the 3 TSX tests and the 28 Rust tests; record `docs/evidence/tsx/native/` logs; apply each break and save `break-<n>.log`.
3. Regenerate `.nsh/types/starter-native.d.ts` (nsh check). Compare the `Result` signatures above, then recopy it to the evidence folder.
4. Metric test (T3): the expected sample count is a prediction (one sample per 500 ms). Confirm on the run.
5. The iOS path (`Native.onIos`, `System.platform() == "iOS"`) cannot be tested on a macOS build: `cfg!(target_os = "ios")` is false here. Needs `nsh test --target ios`, not battery.
6. Live watch and the test teardown: whether a live `CallCx::start` task slows `settle` in headless runs (the handoff's open question) is unverified.
7. No `REQUESTS.md` was needed: nothing was addressed to native (grep of `to native:` found nothing).


## Shaders (added in battery mode, not compiled)

Status: not compiled (battery). Written against nsh-core 0.10.1: `Shader::compile` at `src/shader.rs:665` (feature `shader`, :654-666), `ShaderError` (pub fields `message`, `line`, `column`) at :454, reached as `nsh_core::shader::Shader` (`src/lib.rs:71`). `ext/starter-native/Cargo.toml` now enables `features = ["shader"]` on `nsh-core`. `Cargo.lock` will gain `naga` on the next cargo build (not run).

- Export: `Shaders.check(source: string): ShaderFault | null`. `ShaderFault` = `{ message: string; line: number; column: number }` (line and column are f64 on the Rust side, from 1; 0 when there is no place).
- Source: `ext/starter-native/src/shaders.rs`, registered in `src/lib.rs` (`mod shaders`, `pub use`, `.module::<Shaders>()`).
- Legacy counterpart: `legacy/rust-ui/src/showcase/shaders/demos.rs:207` `a_broken_body_is_reported`. The Rust test here uses the same body, `fn shade(uv: vec2f) -> vec4f { return 1; }`, without the legacy `with_uniforms!` wrapper.

| # | Test | Planned break | Expected failure |
|---|---|---|---|
| S1 | `src/shaders.rs` `a_valid_body_compiles_with_no_fault` | make `check` return `Some(ShaderFault { message: "x".into(), line: 1.0, column: 1.0 })` for every source | `assert!(... .is_none())` fails: Some |
| S2 | `src/shaders.rs` `a_broken_body_is_reported` | make `check` drop the error: `.err().filter(|_| false)` | `.expect("a fault")` panics: None |
| S3 | `src/shaders.rs` `a_broken_body_is_reported` | set `line: 0.0` in `check` | `assert!(fault.line > 0.0)` fails with `ShaderFault { line: 0.0 ... }` |

Still open: `cargo fmt`, `clippy`, `cargo test`, cross-target clippy, `nsh check` (regenerates the d.ts with `Shaders`), and the break runs. All UNVERIFIED (battery).


## Verification on power (supersedes the battery-mode status above)

Run: battery mode is over. Each break was applied, its named test run, the failure seen, then the file restored byte-for-byte (`restored: true` in every log).

| File | Result | Log |
|---|---|---|
| `ext/starter-native/tests/native.test.tsx` | 1 passed, 0 failed | `test-native.test.tsx.log` |
| `ext/starter-native/tests/system.test.tsx` | 2 passed, 0 failed | `test-system.test.tsx.log` |
| crate `cargo test` (ext/starter-native) | 30 passed, 0 failed (28 earlier + 2 shader) | `cargo-test.log` |
| `cargo clippy --all-targets -- -D warnings` | exit 0 | `cargo-clippy.log` |
| `cargo fmt --check` | exit 0 | `cargo-fmt.log` |
| `node scripts/rules.mjs` | rules: ok | (run output, shown in the session) |
| tsc, native tests (scratch config extending the root) | exit 0 | `tsc-battery.log` (earlier) |
| tsc, root tsconfig | exit 1: 2 errors, both in other areas (`src/showcase/gallery/view/theme_tokens.tsx`, `src/showcase/overlays/view/dialog.tsx`). None in native files | not native's to fix |

Test fix (one test, not an assertion): `the_live_metrics_arrive_every_half_second_where_they_are_read` failed with `expected 1 to be greater than or equal to 3` (`samples:1`). The sampler thread reads the machine in real time (`src/system/metrics.rs`, `INTERVAL` 500 ms), but on a manual clock the `watch_metrics` timer delivers a sample only when the clock moves, so two clock seconds in one step delivered only what had been read by then. The test now pauses the clock and alternates 600 ms of real waiting (`app.wait`, `clock.pause()`, `test.d.ts:603,756`) with `clock.runFor(500)`, six rounds. The assertion (≥ 3 samples) is unchanged.

### Break results (34)

Numbering: break-1..3 are T1–T3 (TSX), break-4..31 are B1–B28 (Rust unit tests), break-32..34 are S1–S3 (Shaders). Each log holds the test, the diff, and the failing output. All 34 showed the named test failing. Four Rust logs of the sparkline/crash/doc/props family contain `error: test failed`, which is cargo's line for a failed test, not a build error.

| Break | Kind | Test | File | Break applied |
|---|---|---|---|---|
| 1 | TSX | `render_time_calls_answer_on_macos_without_a_reactive_runtime` | `ext/starter-native/src/platform.rs` | `pub fn on_mac_os() -> bool {` → `pub fn on_mac_os() -> bool {` |
| 2 | TSX | `the_live_reading_ticks_every_second_on_the_manual_clock` | `ext/starter-native/src/system/mod.rs` | `timer(Duration::from_secs(1)).await;` → `timer(Duration::from_secs(2)).await;` |
| 3 | TSX | `the_live_metrics_arrive_every_half_second_where_they_are_read` | `ext/starter-native/src/system/mod.rs` | `timer(Duration::from_millis(500)).await;` → `timer(Duration::from_millis(5000)).await;` |
| 4 | Rust | `the_sparkline_maps_each_sample_to_a_bar_and_clamps` | `ext/starter-native/src/menubar_chart.rs` | `let level = (s.clamp(0.0, 100.0) / 100.0` → `let level = (*s / 100.0` |
| 5 | Rust | `scrubs_the_home_directory` | `ext/starter-native/src/crash.rs` | `text.replace(home, "~")` → `text.to_owned()` |
| 6 | Rust | `writes_lists_and_deletes_reports` | `ext/starter-native/src/crash.rs` | `std::fs::remove_file(reports_dir(data_dir).join(format!("{id` → `{ let _ = reports_dir(data_dir); Ok(()) }` |
| 7 | Rust | `the_hook_logs_and_writes_a_report_for_a_panic_on_a_thread` | `ext/starter-native/src/crash.rs` | `if let Some(dir) = dir {` → `if let Some(dir) = dir.filter(|_| false) {` |
| 8 | Rust | `every_export_has_a_doc_comment` | `ext/starter-native/src/command_bar/mod.rs` | remove the doc comment of CommandBar |
| 9 | Rust | `the_components_are_declared_with_their_props_and_events` | `ext/starter-native/src/command_bar/mod.rs` | `pub open: Prop<f64>,` → `pub opened: Prop<f64>,`; `props.open.get() as u64` → `props.opened.get() as u64` |
| 10 | Rust | `the_modules_are_declared_with_sync_readers_and_live_sources` | `ext/starter-native/src/system/mod.rs` | `/// Reads the machine now: each field null where the machine` → `/// Promise: reads the machine now: each field null where th` |
| 11 | Rust | `the_reading_types_keep_their_fields` | `ext/starter-native/src/system/mod.rs` | `pub wifi: Option<bool>,` → `#[prop(rename = "wifiOn")]` |
| 12 | Rust | `the_host_os_falls_back_to_the_build_target` | `ext/starter-native/src/platform.rs` | `"macos" => Os::MacOs,` → `"macos" => Os::Web,` |
| 13 | Rust | `the_module_answers_with_no_reactive_runtime_entered` | `ext/starter-native/src/platform.rs` | `pub fn command_bar_available() -> bool {` → `pub fn command_bar_available() -> bool {` |
| 14 | Rust | `folded_it_covers_the_notch_and_open_it_hangs_centered_below` | `ext/starter-native/src/notch/geometry.rs` | `x: left,` → `x: left + 10.0,` |
| 15 | Rust | `without_a_notch_it_is_a_pill_under_the_menu_bar` | `ext/starter-native/src/notch/geometry.rs` | `w: PILL_W,` → `w: PILL_W,` |
| 16 | Rust | `the_cpu_load_is_the_busy_share_of_the_ticks_between` | `ext/starter-native/src/notch/geometry.rs` | `busy as f32 * 100.0 / total as f32` → `busy as f32 * 100.0 / (total as f32 + 100.0)` |
| 17 | Rust | `tints_cross_as_unit_rgb_and_back` | `ext/starter-native/src/json.rs` | `JsonValue::from(vec![r, g, b])` → `JsonValue::from(vec![r * 255.0, g * 255.0, b * 255.0])` |
| 18 | Rust | `numbers_json_cannot_hold_are_null` | `ext/starter-native/src/json.rs` | `map_or(JsonValue::Null, JsonValue::Number)` → `map_or(JsonValue::from(0.0), JsonValue::Number)` |
| 19 | Rust | `strings_cross_as_a_json_array` | `ext/starter-native/src/json.rs` | `.map(|s| s.to_string()).collect::<Vec<_>>()` → `.map(|s| s.to_string()).skip(1).collect::<Vec<_>>()` |
| 20 | Rust | `props_start_at_their_defaults_and_take_what_the_components_send` | `ext/starter-native/src/native/props.rs` | `max: 1.0,` → `max: 2.0,` |
| 21 | Rust | `every_kind_has_one_name_and_every_name_one_kind` | `ext/starter-native/src/native/props.rs` | `(KIT_CHECKBOX, Kind::Checkbox),` → `(KIT_SLIDER, Kind::Checkbox),` |
| 22 | Rust | `a_missing_symbol_is_a_reason_not_a_crash` | `ext/starter-native/src/native/sys/display.rs` | `return Err(NO_SYMBOL);` → `panic!("missing");` |
| 23 | Rust | `levels_are_clamped_and_refusals_carry_their_reason` | `ext/starter-native/src/native/sys/display.rs` | `Ok(percent.clamp(0.0, 100.0) / 100.0)` → `Ok(percent / 100.0)` |
| 24 | Rust | `only_the_on_state_is_powered` | `ext/starter-native/src/native/sys/bluetooth.rs` | `state as u32 == BluetoothHCIPowerState::ON.0` → `state as u32 != BluetoothHCIPowerState::OFF.0` |
| 25 | Rust | `a_battery_reads_its_capacity_and_status` | `ext/starter-native/src/native/sys/linux.rs` | `matches!(status.trim(), "Charging" | "Full")` → `matches!(status.trim(), "Full")` |
| 26 | Rust | `a_backlight_reads_as_a_percentage_of_its_maximum` | `ext/starter-native/src/native/sys/linux.rs` | `(now * 100.0 / max)` → `(now * 100.0 / (2.0 * max))` |
| 27 | Rust | `the_average_is_the_mean_of_each_series` | `ext/starter-native/src/system/metrics.rs` | `sum::<f64>() / n` → `sum::<f64>() / (n + 1.0)` |
| 28 | Rust | `rates_and_percentages_guard_against_nothing` | `ext/starter-native/src/system/metrics.rs` | `if seconds <= 0.0 {` → `if seconds < -1.0 {` |
| 29 | Rust | `the_sampler_reads_the_machine_off_the_callers_thread` | `ext/starter-native/src/system/metrics.rs` | `.spawn(move || sample_until(&out, &stopped))` → `.spawn(move || { let _ = (&out, &stopped); })` |
| 30 | Rust | `a_prefix_ranks_above_a_word_start_and_letters_in_order` | `ext/starter-native/src/command_bar/rank.rs` | `return Some(300);` → `return Some(500);` |
| 31 | Rust | `an_empty_query_keeps_the_list_order` | `ext/starter-native/src/command_bar/rank.rs` | `.then(a.1.cmp(&b.1))` → `.then(b.1.cmp(&a.1))` |
| 32 | Rust | `a_valid_body_compiles_with_no_fault` | `ext/starter-native/src/shaders.rs` | `.err()` → `.err().or(Some(nsh_core::shader::ShaderError::default()))` |
| 33 | Rust | `a_broken_body_is_reported` | `ext/starter-native/src/shaders.rs` | `.err()` → `.err().filter(|_| false)` |
| 34 | Rust | `a_broken_body_is_reported` | `ext/starter-native/src/shaders.rs` | `line: f64::from(error.line),` → `line: 0.0 * f64::from(error.line),` |

Notes on breaks: B7 changes a doc comment, since the Promise assertion reads the generated declarations text. B5 removes the doc block of `CommandBar` with a transform. B9 renames the Rust field `open` to `opened`, so the declaration changes.


## Native switch: role, label, checked state, press (screens-live request)

- `NativeSwitch` (`src/controls.rs`) now registers its own accessibility: `role` = switch (`AccessibilityRole::Switch`, as `nsh-base`'s `Switch` does, `nsh-base-0.10.1/src/switch.rs:109`), its `label` prop (new, optional: TS `label?: string | null`), and `accessibility_state.checked` from `on`. A press (`on_press`) emits `Change` with the toggled value; the native `change` event still does the same on a device.
- Size: the native element had no size, so its layout box was 0 high, and the headless selector counts only views with a visible area (`screen.rs` `by_layer`, `layout` returns null for it). It is now 51×31 on iOS and 38×22 elsewhere.
- Diagnosis: `probe-switch.log` shows the accessibility tree had both switches with `role: switch`, `label: Wi-Fi`, `checked: true`, while `count("role:switch")` was 0 for both. Zero-height views are not on screen.
- Results (power on): `tests/native_vs_app.test.tsx` 3 passed, 0 failed (`test-native_vs_app.test.tsx.log`), including `both_sides_share_one_value` (count 2, press nth=1, nth=0). New `tests/native_switch.test.tsx`: 2 passed (`test-native_switch.test.tsx.log`), fixture `tests/native_switch_app.tsx`.
- Gates: `cargo fmt --check` exit 0, `cargo clippy --all-targets -- -D warnings` exit 0, `cargo test` 30 passed (`cargo-*.log`), tsc native scratch exit 0, `rules` ok.
- Breaks: `break-35.log` removes `.role(AccessibilityRole::Switch)` (both tests fail, the first at `expected 0 to be 1`); `break-36.log` removes `.on_press(...)` (press test fails). Files restored.

### Control families: role, label, state, size and presses

Every control now reports the same parts through `src/access.rs` (`reported`, `sized`, `tall`, `checked`, `chosen`, `number_value`, `text_value`), so each control adds only its own role, name, state and size. The roles are the ones `nsh-core-0.10.1/src/props.rs` names: checkbox `Checkbox`; radio group, segmented `Radiogroup`; popup `Combobox`; tabs `Tablist`; stepper `Spinbutton`; slider `Adjustable` (the enum has no slider); progress `Progressbar`; date picker and text field `Textbox`; search field `Search` (the enum has no searchbox); colour well, icon button and glass button `Button`; glass bar `Toolbar`.

- Tests: `tests/native_controls.test.tsx` (renamed from `native_switch.test.tsx`), fixture `tests/native_controls_app.tsx`, 17 tests: 17 passed (`test-native_controls.test.tsx.log`). Each control is found by role and label, has a non-zero `app.layout`, and reaches `onChange`/`onPress` by a press or a `nativeEvent`. Progress has no event: it is checked for role and size only. Material (a background view, no role or event) and the spinner are not covered.
- Presses: checkbox, glass button and icon button gained `on_press` (as the switch has), so `app.press` reaches them. Each also keeps its native event, so on a device a click may report twice; check on a device before relying on a single report.
- Breaks: `break-37.log` (toggles: checkbox and radio roles, 2 fail), `break-38.log` (choices: segmented, popup, tabs roles, 3 fail), `break-39.log` (values: stepper, slider, progress, date, colour roles, 5 fail), `break-40.log` (text fields, 2 fail), `break-41.log` (glass: press handlers and toolbar role, 3 fail). Each family's sources were restored and checked.
- Gates: `cargo-fmt.log`, `cargo-clippy.log` (`-D warnings`), `cargo-test.log` (30 passed), `tsc-native.log`, `rules.log`: all exit 0. `test-native_vs_app.test.tsx.log`: 3 passed.
- Not changed: `native_switch.test.tsx` and `native_switch_app.tsx` (deleted, their two tests moved into `native_controls.test.tsx`). The earlier `test-native_switch.test.tsx.log` stays as history.
