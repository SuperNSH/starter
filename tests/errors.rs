//! The error playground's tests, on a manual clock: each trigger lands on
//! its surface, and each surface recovers. The page is mounted with the
//! shell's error banner and the app's toast host, as the app mounts it.

use std::time::Duration;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::shell::error_surface::error_surface;
use nsh_starter::showcase::errors::errors_page;
use nsh_starter::ui::toast::toast_host;
use nsh_testing::Headless;

#[component]
fn PageRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(errors_page())
        .child(error_surface())
        .child(toast_host())
}

fn app() -> Headless {
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(1600.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts");
    app.wait_for("text:Raise every kind of error and watch each surface handle it.")
        .unwrap();
    app
}

const SECOND: Duration = Duration::from_secs(1);

#[test]
fn an_app_error_shows_in_the_banner_and_dismisses() -> Result<(), String> {
    let mut app = app();
    app.press("Network error")?;
    app.wait_for("role:alert >> text:Could not reach the server")?;
    app.wait_for("text:network · GET /reports: connection reset")?;
    app.press("Storage error")?;
    app.wait_for("role:alert >> text:The app's storage is full")?;
    app.wait_for("text:2 errors queued (the banner shows the newest)")?;
    app.press("label:Dismiss")?;
    app.wait_for("role:alert >> text:Could not reach the server")?;
    app.press("Internal error")?;
    app.press("label:Clear all queued errors")?;
    app.wait_for_gone("role:alert", SECOND)?;
    app.wait_for("text:No errors queued")?;
    Ok(())
}

#[test]
fn a_toast_shows_the_failure_and_times_out() -> Result<(), String> {
    let mut app = app();
    app.press("Copy failed")?;
    app.wait_for("label:Could not copy: the clipboard is busy")?;
    app.run_for(Duration::from_secs(7))?;
    app.wait_for_gone("label:Could not copy: the clipboard is busy", SECOND)?;
    // The log keeps it after the toast goes.
    assert!(app.shows("clipboard.busy"));
    Ok(())
}

#[test]
fn field_errors_wait_for_validate_then_follow_edits() -> Result<(), String> {
    let mut app = app();
    app.type_text("id:errors-age", "300")?;
    assert!(
        !app.shows("Enter an age from 1 to 120."),
        "quiet before Validate"
    );
    app.press("Validate")?;
    app.wait_for("text:Enter an email address.")?;
    app.wait_for("text:Enter an age from 1 to 120.")?;
    app.type_text("id:errors-email", "ada@example.com")?;
    app.wait_for_gone("text:Enter an email address.", SECOND)?;
    app.clear("id:errors-age")?;
    app.type_text("id:errors-age", "36")?;
    app.wait_for_gone("text:Enter an age from 1 to 120.", SECOND)?;
    app.press("Validate")?;
    app.wait_for("text:Looks good.")?;
    Ok(())
}

#[test]
fn a_panicking_widget_falls_back_and_reset_recovers() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Price: $12.00")?;
    app.press("Crash the widget")?;
    app.wait_for("text:This part of the page failed.")?;
    app.wait_for("text:/missing field `price`/")?;
    assert_eq!(app.screen().count("text:Price: $12.00")?, 0);
    // The rest of the page goes on.
    app.press("Network error")?;
    app.wait_for("role:alert >> text:Could not reach the server")?;
    app.press("label:Reset the widget")?;
    app.wait_for("text:Price: $12.00")?;
    assert_eq!(app.screen().count("id:errors-fallback")?, 0);
    Ok(())
}

#[test]
fn a_failing_load_backs_off_and_then_loads() -> Result<(), String> {
    let mut app = app();
    app.press("Load report")?;
    app.wait_for("text:Loading, attempt 1 of 4…")?;
    app.run_for(Duration::from_millis(450))?;
    app.wait_for("text:Attempt 1 failed. Retrying in 0.5 s…")?;
    app.run_for(Duration::from_millis(1000))?;
    app.wait_for("text:Attempt 2 failed. Retrying in 1.0 s…")?;
    app.run_for(Duration::from_secs(3))?;
    app.wait_for("text:Loaded 128 rows after 3 attempts.")?;
    Ok(())
}

#[test]
fn a_load_that_always_fails_gives_up_and_offers_retry() -> Result<(), String> {
    let mut app = app();
    app.press("label:Always fail")?;
    app.press("Load report")?;
    app.run_for(Duration::from_secs(10))?;
    app.wait_for("text:Gave up after 4 attempts.")?;
    app.press("label:Always fail")?;
    app.press("Retry")?;
    app.run_for(Duration::from_secs(5))?;
    app.wait_for("text:Loaded 128 rows after 3 attempts.")?;
    Ok(())
}

#[test]
fn a_short_timeout_fires_and_a_long_one_gets_the_answer() -> Result<(), String> {
    let mut app = app();
    app.press("Call, 2 s timeout")?;
    app.wait_for("text:Waiting for the service (gives up after 2 s)…")?;
    app.run_for(Duration::from_millis(2100))?;
    app.wait_for("text:Timed out after 2 s. Try a longer timeout.")?;
    app.press("Call, 8 s timeout")?;
    app.run_for(Duration::from_secs(6))?;
    app.wait_for("text:The service answered in 5 s.")?;
    // The first call's answer arriving later changes nothing.
    app.run_for(Duration::from_secs(4))?;
    assert!(app.shows("The service answered in 5 s."));
    Ok(())
}

#[test]
fn offline_shows_a_banner_and_holds_sync() -> Result<(), String> {
    let mut app = app();
    assert_eq!(app.screen().count("id:errors-offline-banner")?, 0);
    app.press("label:Simulate offline")?;
    app.wait_for("id:errors-offline-banner")?;
    app.press("Sync now")?;
    app.wait_for("text:Not synced: you are offline. Your changes are kept.")?;
    app.press("label:Simulate offline")?;
    app.wait_for_gone("id:errors-offline-banner", SECOND)?;
    app.press("Sync now")?;
    app.wait_for("text:Synced at 00:00:00.")?;
    Ok(())
}

#[test]
fn the_structured_error_shows_its_chain_and_raises() -> Result<(), String> {
    let mut app = app();
    app.wait_for("id:errors-chain >> text:report.export")?;
    assert_eq!(app.screen().count("id:errors-chain >> text:Caused by")?, 2);
    app.wait_for("text:Context: os error 28")?;
    app.press("label:Raise the export error")?;
    app.wait_for("role:alert >> text:Could not export the November report")?;
    app.wait_for(
        "text:report.export · storage: The app's storage is full ← io: No space left on device",
    )?;
    Ok(())
}

#[test]
fn the_log_lists_newest_first_and_clears() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Nothing raised yet.")?;
    app.press("Network error")?;
    app.press("Copy failed")?;
    app.wait_for("text:2 entries")?;
    let texts: Vec<String> = app.screen().texts().iter().map(|t| t.to_string()).collect();
    let at = |code: &str| texts.iter().rposition(|t| t == code).unwrap();
    assert!(
        at("clipboard.busy") < at("network"),
        "newest first: {texts:?}"
    );
    app.press("Clear log")?;
    app.wait_for("text:Nothing raised yet.")?;
    Ok(())
}

/// A test panic on a background thread: the app's panic hook writes a
/// crash report into the data folder, the page counts it, the log keeps
/// the trigger, and the app runs on.
///
/// Seen to fail: `crash_report::trigger_test_panic` spawned the thread
/// without joining it — the count was read before the report existed and
/// the test failed at the count line.
#[test]
fn a_test_panic_writes_a_crash_report_and_the_app_runs_on() -> Result<(), String> {
    use nsh_starter::services::crash_report;
    let dir = std::env::temp_dir().join(format!("nsh-starter-errors-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    crash_report::install(Some(dir.clone()));
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(1600.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        data_dir: Some(dir.clone()),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts");
    // The boundary test of this binary panics too, in parallel, and the
    // process's one hook may file that report here as well.
    app.wait_for("text:/^(No crash reports|[0-9]+ crash reports) on this device/")?;
    app.press("Trigger test panic")?;
    app.wait_for("text:/^[1-9][0-9]* crash reports on this device \\(see Diagnostics\\)\\.$/")?;
    app.wait_for("text:Test panic on a background thread")?;
    let reports = crash_report::pending(&dir);
    assert!(
        reports.iter().any(|r| r.thread == "crash-test"),
        "{reports:?}"
    );
    // The engine survived the panic: another trigger still answers.
    app.press("Network error")?;
    app.wait_for("role:alert >> text:Could not reach the server")?;
    std::fs::remove_dir_all(&dir).unwrap();
    Ok(())
}

#[test]
fn divide_by_zero_and_out_of_bounds_are_caught_by_the_boundary() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Price: $12.00")?;
    app.press("Divide by zero")?;
    app.wait_for("id:errors-fallback >> text:/attempt to divide by zero/")?;
    app.press("label:Reset the widget")?;
    app.wait_for("text:Price: $12.00")?;
    app.press("Index out of bounds")?;
    app.wait_for(
        "id:errors-fallback >> text:/index out of bounds: the len is 1 but the index is 3/",
    )?;
    app.press("label:Reset the widget")?;
    app.wait_for("text:Price: $12.00")?;
    app.wait_for("text:/attempt to divide by zero/")?;
    Ok(())
}

#[test]
fn a_missing_file_shows_an_app_error_and_its_os_cause() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Nothing read yet.")?;
    app.press("Read a missing file")?;
    app.wait_for("id:errors-fs-chain >> text:Could not load the saved settings")?;
    app.wait_for("id:errors-fs-chain >> text:settings.load")?;
    app.wait_for("id:errors-fs-chain >> text:entity not found")?;
    app.wait_for(
        "id:errors-fs-chain >> text:/^Context: while reading .*missing-settings\\.json$/",
    )?;
    Ok(())
}

#[test]
fn a_render_error_swaps_the_page_and_reload_brings_it_back() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:The page renders.")?;
    app.press("Break the page")?;
    app.wait_for("id:errors-render-page >> text:This page could not render")?;
    app.wait_for("text:/section that does not exist/")?;
    assert_eq!(app.screen().count("text:Price: $12.00")?, 0);
    app.press("Reload page")?;
    app.wait_for("text:The page renders.")?;
    app.wait_for("text:Price: $12.00")?;
    // The log outlived the page it was raised on.
    app.wait_for("text:/section that does not exist/")?;
    assert_eq!(app.screen().count("id:errors-render-page")?, 0);
    Ok(())
}
