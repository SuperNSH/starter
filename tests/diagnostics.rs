use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime};

use nsh_core::element::{HttpRequest, HttpResponse};
use nsh_core::platform::{HttpBody, Network, NetworkKind};
use nsh_engine::{EngineConfig, Root};
use nsh_starter::error::AppError;
use nsh_starter::services::crash_report;
use nsh_starter::services::http::{HttpFut, HttpService};
use nsh_starter::services::logging::RING_MAX;
use nsh_starter::services::telemetry::TelemetryMode;
use nsh_testing::{Headless, MemoryStorage};

const START: SystemTime = SystemTime::UNIX_EPOCH;

fn app_with(entries: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: nsh_core::time::Clock::manual(START),
        storage: Some(entries.clone()),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    Headless::start(config).unwrap()
}

fn app() -> Headless {
    app_with(MemoryStorage::new([]))
}

fn open_diagnostics(app: &mut Headless) {
    app.wait_for("text:Home").unwrap();
    app.press("id:page-diagnostics").unwrap();
    app.wait_for("text:/Capabilities/").unwrap();
}

#[test]
fn config_migration_roundtrip() {
    let storage = MemoryStorage::new([(
        "app.config".to_owned(),
        r#"{"name":"Ada","dark":true}"#.to_owned(),
    )]);
    let mut app = app_with(storage.clone());
    app.wait_for("text:Home").unwrap();
    open_diagnostics(&mut app);

    app.wait_for("text:Ada").unwrap();
    app.wait_for("text:dark").unwrap();
    app.wait_for("text:v2").unwrap();

    app.wait_for("text:app.config").unwrap();
    assert!(
        nsh_starter::services::logging::log_tail(RING_MAX)
            .iter()
            .any(|line| line.message == "config saved (app.config) for Ada"),
        "the subscription did not log: {:?}",
        nsh_starter::services::logging::log_tail(RING_MAX)
    );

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

#[test]
fn migrate_maps_schema_zero_fields() {
    let migrated = nsh_starter::store::config::migrate(r#"{"name":"Bo","dark":false}"#).unwrap();
    assert_eq!(migrated.schema_version, 2);
    assert_eq!(migrated.display_name, "Bo");
    assert_eq!(migrated.theme, "system");
    assert_eq!(migrated.telemetry_mode, TelemetryMode::Off);
}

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

#[test]
fn task_manager_cancel() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Start sample task]").unwrap();
    app.wait_for("text:/running/").unwrap();

    app.press("role:button[Cancel]").unwrap();
    app.wait_for("text:/cancelled/").unwrap();

    app.run_for(Duration::from_secs(6)).unwrap();
    let done_rows = app.screen().count("text:/#[0-9]+ (done|running)/").unwrap();
    assert_eq!(done_rows, 0, "task finished despite cancel");
    let cancelled_rows = app.screen().count("text:/#[0-9]+ cancelled/").unwrap();
    assert!(cancelled_rows >= 1, "no cancelled row on screen");
}

#[test]
fn task_manager_runs_to_done_and_drains() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Start sample task]").unwrap();
    app.run_for(Duration::from_secs(6)).unwrap();
    app.wait_for("text:done sample").unwrap();

    app.press("role:button[Start sample task]").unwrap();
    app.press("role:button[Start sample task]").unwrap();
    app.press("role:button[Cancel all]").unwrap();
    app.run_for(Duration::from_secs(6)).unwrap();
    let running = app.screen().count("text:/#[0-9]+ running/").unwrap();
    assert_eq!(running, 0, "drain left a task running");
    let cancelled = app.screen().count("text:/#[0-9]+ cancelled/").unwrap();
    assert!(cancelled >= 2, "drain did not cancel both: {cancelled}");
}

#[test]
fn error_surface_shows_and_dismisses() {
    let mut app = app();
    open_diagnostics(&mut app);

    app.press("role:button[Send test error]").unwrap();
    app.wait_for("text:Test error from Diagnostics. Dismiss it when read.")
        .unwrap();
    app.wait_for("text:/raised to verify the central surface/")
        .unwrap();

    app.press("role:button[Dismiss]").unwrap();
    app.wait_for_gone(
        "text:/raised to verify the central surface/",
        Duration::from_secs(2),
    )
    .unwrap();

    let recorded = nsh_starter::services::monitoring::sink().errors();
    assert!(
        recorded.iter().all(|r| r.error.code != "diagnostic"),
        "monitoring kept a raise while Off: {recorded:?}"
    );
}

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

fn http() -> Arc<FakeHttp> {
    static FAKE: OnceLock<Arc<FakeHttp>> = OnceLock::new();
    FAKE.get_or_init(|| {
        let fake = Arc::new(FakeHttp::default());
        nsh_starter::services::http::use_client_for_process(fake.clone());
        fake
    })
    .clone()
}

fn sent_to(prefix: &str) -> Vec<(String, String)> {
    let sent = http().sent.lock().unwrap().clone();
    sent.into_iter()
        .filter(|(url, _)| url.starts_with(prefix))
        .collect()
}

fn config_with(fields: &str) -> Arc<MemoryStorage> {
    let doc = format!(
        r#"{{"schema_version":2,"display_name":"Ada","theme":"system","palette":"default"{fields}}}"#
    );
    MemoryStorage::new([("app.config".to_owned(), doc)])
}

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
    app.wait_for("text:/^1 uploaded$/").unwrap();
    assert!(crash_report::pending(&dir).is_empty());
    let posted = sent_to("https://crash.test/ok");
    assert!(posted[0].1.contains(&report.id), "{posted:?}");
    drop(app);
    let _ = std::fs::remove_dir_all(&dir);
}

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
