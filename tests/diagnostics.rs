//! The Diagnostics page's tests, on a manual clock, through the real app:
//! the config migration, the event bus, the task manager and the central
//! error surface, each driven from the page's own buttons.
//!
//! Each test was seen to fail once by breaking the code on purpose; the
//! break used is named in the test's doc comment.

use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime};

use nsh_core::element::{HttpRequest, HttpResponse};
use nsh_core::platform::{HttpBody, Network, NetworkKind};
use nsh_core::prelude::*;
use nsh_engine::{EngineConfig, Root};
use nsh_starter::error::AppError;
use nsh_starter::services::crash_report;
use nsh_starter::services::http::{HttpFut, HttpService};
use nsh_starter::services::logging::RING_MAX;
use nsh_starter::services::telemetry::TelemetryMode;
use nsh_testing::{Headless, MemoryStorage};

/// The wall time every test's clock starts at: the Unix epoch, so ids and
/// timestamps are reproducible.
const START: SystemTime = SystemTime::UNIX_EPOCH;

/// Starts the app with `entries` preloaded into its storage and the clock
/// standing at [`START`].
fn app_with(entries: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: nsh_core::time::Clock::manual(START),
        storage: Some(entries.clone()),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    Headless::start(config).unwrap()
}

/// An app with nothing stored.
fn app() -> Headless {
    app_with(MemoryStorage::new([]))
}

/// Opens Diagnostics from its card on Home.
fn open_diagnostics(app: &mut Headless) {
    app.wait_for("text:Home").unwrap();
    app.press("id:page-diagnostics").unwrap();
    app.wait_for("text:/Capabilities/").unwrap();
}

/// The config migration roundtrip, through the Diagnostics page: a schema-0
/// document ("Ada", dark) migrates to the current schema, shows migrated on
/// screen, and is saved back so the stored form converges.
///
/// Break seen: `config::migrate` mapped `v0.dark` to `"system"` always —
/// the test failed at `wait_for("text:dark")`.
#[test]
fn config_migration_roundtrip() {
    let storage = MemoryStorage::new([(
        "app.config".to_owned(),
        r#"{"name":"Ada","dark":true}"#.to_owned(),
    )]);
    let mut app = app_with(storage.clone());
    app.wait_for("text:Home").unwrap();
    // The logging ring is process-global and parallel tests share it, so
    // this test never clears it (that raced the crash test's log check).
    // The line names this engine's saved config ("Ada"): no other test's
    // engine saves a config with that name, so only this engine's
    // subscription (`startup::install`) can produce the asserted string.
    open_diagnostics(&mut app);

    // The migrated fields the config card shows.
    app.wait_for("text:Ada").unwrap();
    app.wait_for("text:dark").unwrap();
    app.wait_for("text:v2").unwrap();

    // The save-back travelled the bus: the events card shows the
    // `app.config` publish (its effect runs after the page's build, so the
    // log card's snapshot cannot hold the line).
    app.wait_for("text:app.config").unwrap();
    assert!(
        nsh_starter::services::logging::log_tail(RING_MAX)
            .iter()
            .any(|line| line.message == "config saved (app.config) for Ada"),
        "the subscription did not log: {:?}",
        nsh_starter::services::logging::log_tail(RING_MAX)
    );

    // The migration was saved back in the current schema.
    let stored = storage
        .entries()
        .get("app.config")
        .expect("config saved")
        .clone();
    assert!(stored.contains(r#""schema_version":2"#), "stored: {stored}");
    assert!(
        stored.contains(r#""display_name":"Ada""#),
        "stored: {stored}"
    );
    assert!(stored.contains(r#""theme":"dark""#), "stored: {stored}");
}

/// The schema-0 migrator is pure: every field lands where the v1 config
/// keeps it. (No UI, no clock; the UI roundtrip above proves load and
/// save.)
///
/// Break seen: `config::migrate` mapped `v0.dark` to `"dark"` always (the
/// opposite break of the roundtrip's) — the test failed on the
/// `theme == "system"` assertion.
#[test]
fn migrate_maps_schema_zero_fields() {
    let migrated = nsh_starter::store::config::migrate(r#"{"name":"Bo","dark":false}"#).unwrap();
    assert_eq!(migrated.schema_version, 2);
    assert_eq!(migrated.display_name, "Bo");
    assert_eq!(migrated.theme, "system");
    // Schema 0 asked nothing about telemetry: no consent, so Off.
    assert_eq!(migrated.telemetry_mode, TelemetryMode::Off);
}

/// The event bus keeps publish order: three events published in one batch
/// appear on the Diagnostics page first, second, third.
///
/// Break seen: `publish_test_events` published `"third"`, `"second"`,
/// `"first"` — the test failed on the order assertion at `first < second`.
#[test]
fn event_bus_ordering() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Publish test events]").unwrap();
    app.wait_for("text:first").unwrap();

    let texts = app.screen().texts();
    let at = |needle: &str| {
        texts
            .iter()
            .position(|text| *text == needle)
            .unwrap_or_else(|| panic!("{needle} not on screen: {texts:?}"))
    };
    let (first, second, third) = (at("first"), at("second"), at("third"));
    assert!(first < second && second < third, "order: {texts:?}");
}

/// The task manager cancels a running task: its future stops, the state
/// reads Cancelled, and moving the clock afterwards brings no "done".
///
/// Break seen: `tasks::cancel` recorded Cancelled but
/// `std::mem::forget(spawned)` kept the future alive — the task ran to the
/// end, and the test failed on "task finished despite cancel".
#[test]
fn task_manager_cancel() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Start sample task]").unwrap();
    app.wait_for("text:/running/").unwrap();

    // Cancel while the first tick (one second out) is still pending.
    app.press("role:button[Cancel]").unwrap();
    app.wait_for("text:/cancelled/").unwrap();

    // The cancelled task stays cancelled no matter how far time moves.
    app.run_for(Duration::from_secs(6)).unwrap();
    // Task rows read "#<id> <state>"; event rows are history and are
    // allowed to mention anything.
    let done_rows = app.screen().count("text:/#[0-9]+ (done|running)/").unwrap();
    assert_eq!(done_rows, 0, "task finished despite cancel");
    let cancelled_rows = app.screen().count("text:/#[0-9]+ cancelled/").unwrap();
    assert!(cancelled_rows >= 1, "no cancelled row on screen");
}

/// A task that runs to its end reads Done on the bus's task events, and
/// Cancel all empties the running set (the drain-on-quit path).
///
/// Break seen: `tasks::cancel_all` took the live handles but
/// `std::mem::forget(spawned)` kept them running — the test failed on
/// "drain did not cancel both: 0".
#[test]
fn task_manager_runs_to_done_and_drains() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Start sample task]").unwrap();
    // Five ticks, one second apart, then the task ends by itself.
    app.run_for(Duration::from_secs(6)).unwrap();
    app.wait_for("text:done sample").unwrap();

    // Two samples running; Cancel all (drain on quit) ends both.
    app.press("role:button[Start sample task]").unwrap();
    app.press("role:button[Start sample task]").unwrap();
    app.press("role:button[Cancel all]").unwrap();
    app.run_for(Duration::from_secs(6)).unwrap();
    let running = app.screen().count("text:/#[0-9]+ running/").unwrap();
    assert_eq!(running, 0, "drain left a task running");
    let cancelled = app.screen().count("text:/#[0-9]+ cancelled/").unwrap();
    assert!(cancelled >= 2, "drain did not cancel both: {cancelled}");
}

/// The central error surface: a raised error shows with its detail, and
/// Dismiss clears it; with telemetry Off, monitoring keeps nothing.
///
/// Break seen: `error_surface`'s `when` condition was hardcoded to
/// `false` — the banner never appeared, and the test failed at
/// `wait_for` of the message.
#[test]
fn error_surface_shows_and_dismisses() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Send test error]").unwrap();
    app.wait_for("text:Test error from Diagnostics. Dismiss it when read.")
        .unwrap();
    // The detail line rides along.
    app.wait_for("text:/raised to verify the central surface/")
        .unwrap();

    app.press("role:button[Dismiss]").unwrap();
    // The banner's detail line is unique to it: the events card keeps the
    // payload as history, so it cannot say whether the banner went.
    app.wait_for_gone(
        "text:/raised to verify the central surface/",
        Duration::from_secs(2),
    )
    .unwrap();

    // Telemetry is Off until the user chooses: the monitoring sink kept
    // nothing of the raise (`telemetry_modes_gate_and_export` covers Local).
    let recorded = nsh_starter::services::monitoring::sink().errors();
    assert!(
        recorded.iter().all(|r| r.error.code != "diagnostic"),
        "monitoring kept a raise while Off: {recorded:?}"
    );
}

// --- Crash reports, telemetry, connectivity and config checks ---

/// The process's HTTP: every request is recorded, none leaves the machine.
/// A URL containing `/fail` is refused as if the network were down.
#[derive(Default)]
struct FakeHttp {
    sent: Mutex<Vec<(String, String)>>,
}

impl HttpService for FakeHttp {
    fn send(&self, request: HttpRequest) -> HttpFut<'_> {
        let body = match &request.body {
            HttpBody::Bytes(bytes) => String::from_utf8_lossy(bytes).into_owned(),
            _ => String::new(),
        };
        let url = request.url.clone();
        self.sent.lock().unwrap().push((url.clone(), body));
        Box::pin(async move {
            if url.contains("/fail") {
                return Err(AppError::new("network", "refused by the test"));
            }
            let mut response = HttpResponse::default();
            response.head.status = 200;
            Ok(response)
        })
    }
}

/// The fake every engine of this test binary sends through.
fn http() -> Arc<FakeHttp> {
    static FAKE: OnceLock<Arc<FakeHttp>> = OnceLock::new();
    FAKE.get_or_init(|| {
        let fake = Arc::new(FakeHttp::default());
        nsh_starter::services::http::use_client_for_process(fake.clone());
        fake
    })
    .clone()
}

/// What the fake saw sent to URLs starting with `prefix`.
fn sent_to(prefix: &str) -> Vec<(String, String)> {
    let sent = http().sent.lock().unwrap().clone();
    sent.into_iter()
        .filter(|(url, _)| url.starts_with(prefix))
        .collect()
}

/// A stored schema-2 config for "Ada" with `fields` added.
fn config_with(fields: &str) -> Arc<MemoryStorage> {
    let doc = format!(
        r#"{{"schema_version":2,"display_name":"Ada","theme":"system","palette":"default"{fields}}}"#
    );
    MemoryStorage::new([("app.config".to_owned(), doc)])
}

/// The app on `storage`, keeping its files in `dir`, on Diagnostics.
fn launch(storage: Arc<MemoryStorage>, dir: Option<PathBuf>) -> Headless {
    http();
    let mut app = Headless::start(EngineConfig {
        clock: nsh_core::time::Clock::manual(START),
        storage: Some(storage),
        data_dir: dir,
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    })
    .unwrap();
    open_diagnostics(&mut app);
    app
}

/// Three launches over one data folder. First: a report from an earlier
/// run is listed, copied and deleted; a test panic on a background thread
/// writes a new one (scrubbed, named after its thread) and the app runs
/// on; with no endpoint the upload stays local. Second: that report is
/// listed at launch; a failing endpoint is tried four times, 1, 2 and 4 s
/// apart, and the report stays. Third: a working endpoint takes it. The
/// process has one panic hook, so the crash steps share this one test.
///
/// Break seen: the hook's `write_from_hook` returned before writing — the
/// test failed at `wait_for` of the test panic's message.
#[test]
fn crash_reports_across_launches() {
    let dir = std::env::temp_dir().join(format!("nsh-starter-diag-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    let earlier = crash_report::new_report("Earlier crash", "src/a.rs:1:1", "", "main");
    crash_report::write(&earlier, &dir).unwrap();

    let mut app = launch(config_with(""), Some(dir.clone()));
    app.wait_for("text:Earlier crash").unwrap();
    app.wait_for("text:1 waiting").unwrap();
    app.press("role:button[Copy]").unwrap();
    let copied = app.screen().clipboard().unwrap_or_default().to_owned();
    assert!(copied.contains("Earlier crash") && copied.contains("app_version"));
    app.press("role:button[Delete]").unwrap();
    app.wait_for_gone("text:Earlier crash", Duration::from_secs(1))
        .unwrap();

    app.press("role:button[Trigger test panic]").unwrap();
    app.wait_for("text:Test panic from the app (background thread)")
        .unwrap();
    let report = crash_report::pending(&dir)[0].clone();
    assert_eq!(report.thread, "crash-test");
    assert!(report.location.contains("crash_report.rs"));
    let home = std::env::var("HOME").unwrap_or_default();
    assert!(home.is_empty() || !report.location.contains(&home));
    // The hook also left a line in the log, and the log file is under the
    // data folder.
    let logged = nsh_starter::services::logging::log_tail(RING_MAX);
    assert!(
        logged
            .iter()
            .any(|l| l.message.starts_with("panic on crash-test:")),
        "{logged:?}"
    );
    assert!(dir.join("logs").join("app.log").is_file());
    app.press("role:button[Upload reports]").unwrap();
    app.wait_for("text:/No endpoint set: reports stay on this device/")
        .unwrap();
    drop(app);

    let mut app = launch(
        config_with(r#","crash_report_endpoint":"https://crash.test/fail""#),
        Some(dir.clone()),
    );
    app.wait_for("text:Test panic from the app (background thread)")
        .unwrap();
    app.press("role:button[Upload reports]").unwrap();
    app.wait_for("text:/Attempt 1; .*refused by the test; retry at/")
        .unwrap();
    app.run_for(Duration::from_millis(1100)).unwrap();
    app.wait_for("text:/Attempt 2/").unwrap();
    app.run_for(Duration::from_secs(7)).unwrap();
    app.wait_for("text:/^Idle; .*refused by the test$/")
        .unwrap();
    assert_eq!(sent_to("https://crash.test/fail").len(), 4);
    assert_eq!(
        crash_report::pending(&dir).len(),
        1,
        "a failed upload keeps it"
    );
    drop(app);

    let mut app = launch(
        config_with(r#","crash_report_endpoint":"https://crash.test/ok""#),
        Some(dir.clone()),
    );
    // No press: the launch sends what an earlier run left.
    app.wait_for("text:/^1 uploaded$/").unwrap();
    assert!(crash_report::pending(&dir).is_empty());
    let posted = sent_to("https://crash.test/ok");
    assert!(posted[0].1.contains(&report.id), "{posted:?}");
    std::fs::remove_dir_all(&dir).unwrap();
}

/// Local keeps events on the device and sends nothing; Remote batches them
/// to the collector after the batch delay (OTLP JSON on `/v1/logs`); a
/// failing collector keeps the batch queued and says why; Off records
/// nothing. Pages opened are tracked like the test event.
///
/// Break seen: `services::telemetry::admit` returned before queueing under
/// Remote — the test failed at `wait_for` of `/[1-9][0-9]* queued/`.
#[test]
fn telemetry_modes_gate_and_export() {
    let mut app = launch(config_with(r#","telemetry_mode":"local""#), None);
    app.wait_for("text:local").unwrap();
    app.press("role:button[Send test event]").unwrap();
    app.wait_for("text:/^test_event, page_open/").unwrap();
    app.wait_for("text:0 queued, 0 sent").unwrap();
    drop(app);

    let collector = r#","telemetry_mode":"remote","telemetry_endpoint":"https://otel.test/ok""#;
    let mut app = launch(config_with(collector), None);
    app.press("role:button[Send test event]").unwrap();
    app.wait_for("text:/^[1-9][0-9]* queued, 0 sent$/").unwrap();
    assert!(
        sent_to("https://otel.test/ok").is_empty(),
        "sent before the batch delay"
    );
    app.run_for(Duration::from_secs(6)).unwrap();
    app.press("role:button[Refresh telemetry]").unwrap();
    app.wait_for("text:/^0 queued, [1-9][0-9]* sent$/").unwrap();
    let posted = sent_to("https://otel.test/ok");
    assert_eq!(posted[0].0, "https://otel.test/ok/v1/logs");
    assert!(posted[0].1.contains("resourceLogs") && posted[0].1.contains("test_event"));
    drop(app);

    let failing = r#","telemetry_mode":"remote","telemetry_endpoint":"https://otel.test/fail""#;
    let mut app = launch(config_with(failing), None);
    app.press("role:button[Send test event]").unwrap();
    app.press("role:button[Flush telemetry]").unwrap();
    app.wait_for("text:/queued, 0 sent; .*refused by the test/")
        .unwrap();
    drop(app);

    let mut app = launch(config_with(""), None);
    app.wait_for("text:off").unwrap();
    app.press("role:button[Send test event]").unwrap();
    app.wait_for("text:0 queued, 0 sent").unwrap();
}

/// The platform's network report drives the status (Unknown counts as
/// online, None is offline); the probe is off without a URL, reaches a
/// working one, and a refused one turns the status offline. The Data
/// feed's banner shows when the device is offline, switch or not.
///
/// Break seen: `connectivity::status` ignored an Unreachable probe — the
/// test failed at the last `wait_for("text:Offline")`.
#[test]
fn connectivity_follows_the_network_and_the_probe() {
    let mut app = launch(config_with(""), None);
    app.wait_for("text:Online").unwrap();
    app.press("role:button[Check connectivity]").unwrap();
    app.wait_for("text:Off (no probe URL in the config)")
        .unwrap();
    app.set_environment("offline", |env| {
        env.network = Network::new(NetworkKind::None);
    })
    .unwrap();
    app.wait_for("text:Offline").unwrap();
    drop(app);

    let mut app = launch(
        config_with(r#","connectivity_probe_url":"https://probe.test/ok""#),
        None,
    );
    app.press("role:button[Check connectivity]").unwrap();
    app.wait_for("text:/^Reachable in/").unwrap();
    drop(app);

    let mut app = launch(
        config_with(r#","connectivity_probe_url":"https://probe.test/fail""#),
        None,
    );
    app.wait_for("text:Online").unwrap();
    app.press("role:button[Check connectivity]").unwrap();
    app.wait_for("text:/^Unreachable: .*refused by the test/")
        .unwrap();
    app.wait_for("text:Offline").unwrap();
    assert_eq!(sent_to("https://probe.test/").len(), 2);
}

#[component]
fn FeedOnly() -> impl IntoElement {
    nsh_starter::showcase::data::data_page()
}

/// The Data feed's offline banner also shows when the device is offline.
///
/// Break seen: the banner's `when` read only the manual switch — the test
/// failed at `wait_for` of the no-network line.
#[test]
fn the_feed_banner_shows_when_the_device_is_offline() {
    let mut app = Headless::start(EngineConfig {
        clock: nsh_core::time::Clock::manual(START),
        ..EngineConfig::new(Root::of::<FeedOnly>())
    })
    .unwrap();
    app.wait_for("label:Post 1, Shipping a Rust shell").unwrap();
    assert_eq!(app.screen().count("text:/^Offline/"), Ok(0));
    app.set_environment("offline", |env| {
        env.network = Network::new(NetworkKind::None);
    })
    .unwrap();
    app.wait_for("text:Offline — the device has no network connection")
        .unwrap();
}

/// A config from a newer schema is set aside under its own key, the
/// defaults run, the stored document is not overwritten, and Diagnostics
/// says so. A readable config's problems are listed as lints.
///
/// Break seen: `config::load` saved the defaults over a quarantined
/// document — the test failed on the stored document still holding 99.
#[test]
fn config_quarantine_and_lints() {
    let newer = r#"{"schema_version":99,"display_name":"Zed","hologram":true}"#;
    let storage = MemoryStorage::new([("app.config".to_owned(), newer.to_owned())]);
    let mut app = launch(storage.clone(), None);
    app.wait_for("text:/set aside; defaults in use: schema 99 is newer than this build's 2/")
        .unwrap();
    app.wait_for("text:(not set)").unwrap();
    let entries = storage.entries();
    assert_eq!(entries.get("app.config").map(String::as_str), Some(newer));
    assert!(entries["app.config.quarantine"].contains("hologram"));
    drop(app);

    let odd = r#"{"schema_version":2,"display_name":"","theme":"sepia","palette":"neon"}"#;
    let storage = MemoryStorage::new([("app.config".to_owned(), odd.to_owned())]);
    let mut app = launch(storage, None);
    app.wait_for(r#"text:warning: Unknown palette "neon"; drawing with Default (palette)"#)
        .unwrap();
    app.wait_for(r#"text:warning: Unknown theme "sepia"; following the system (theme)"#)
        .unwrap();
    app.wait_for("text:info: No display name is set (display_name)")
        .unwrap();
}

/// The top actions: Copy all diagnostics, Reset first-run, Dismiss latest
/// error; and the undo history's labels.
///
/// Break seen: `config::reset_first_run` removed a different key — the
/// test failed on the first-run marker still stored.
#[test]
fn diagnostics_actions_and_undo_labels() {
    let doc = r#"{"schema_version":2,"display_name":"Ada"}"#.to_owned();
    let storage = MemoryStorage::new([
        ("app.config".to_owned(), doc),
        ("app.first_run_done".to_owned(), "done".to_owned()),
    ]);
    let mut app = launch(storage.clone(), None);
    app.wait_for("text:/^Go to Diagnostics/").unwrap();
    app.wait_for("text:1 to undo, 0 to redo").unwrap();

    app.press("role:button[Copy all diagnostics]").unwrap();
    let copied = app.screen().clipboard().unwrap_or_default().to_owned();
    assert!(
        copied.contains("config: v2") && copied.contains("telemetry: off"),
        "{copied}"
    );

    app.press("role:button[Reset first-run]").unwrap();
    app.wait_for("text:The welcome shows at the next launch")
        .unwrap();
    assert!(!storage.entries().contains_key("app.first_run_done"));

    app.press("role:button[Send test error]").unwrap();
    app.wait_for("text:/raised to verify the central surface/")
        .unwrap();
    app.press("role:button[Dismiss latest error]").unwrap();
    app.wait_for_gone(
        "text:/raised to verify the central surface/",
        Duration::from_secs(2),
    )
    .unwrap();
}

/// A task outlives the screen that started it: leave Diagnostics while the
/// sample runs, and it still finishes.
///
/// Break seen: `spawn_task` spawned under the pressing owner — leaving the
/// page dropped the future and the test failed at `wait_for` of the done row.
#[test]
fn a_task_outlives_the_screen_that_started_it() {
    let mut app = app();
    open_diagnostics(&mut app);
    app.press("role:button[Start sample task]").unwrap();
    app.wait_for("text:/#[0-9]+ running/").unwrap();
    app.press_key("mod+z").unwrap();
    app.wait_for_gone("text:/Capabilities/", Duration::from_secs(1))
        .unwrap();
    app.run_for(Duration::from_secs(6)).unwrap();
    open_diagnostics(&mut app);
    app.wait_for("text:/#[0-9]+ done/").unwrap();
}
