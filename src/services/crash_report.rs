//! Crash reports: a panic hook that writes one JSON file per panic under
//! `<data dir>/crash_reports`, before chaining to the hook it replaced, and
//! the reads, deletes and uploads the app does with those files later.
//! The home directory is scrubbed to `~` in everything a report keeps, and
//! each panic also leaves a line in the log.
//! Not on the web: there is no data directory there, and the hook stays off.

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};

use crate::error::AppError;
use crate::services::{http, manifest};

/// Caps keep a report (and its upload) bounded.
const MESSAGE_MAX: usize = 2048;
const BACKTRACE_MAX: usize = 8192;

/// One panic, as its file keeps it.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct CrashReport {
    pub id: String,
    pub message: String,
    /// `file:line:column` of the panic.
    pub location: String,
    /// Empty unless `RUST_BACKTRACE` asked for one.
    pub backtrace: String,
    pub app_version: String,
    /// The app's lifecycle phase when it panicked (`store::lifecycle`).
    pub phase: String,
    /// The thread that panicked.
    pub thread: String,
    /// RFC 3339, UTC, from the wall clock (the hook may run on any thread).
    pub timestamp: String,
    pub os: String,
    pub arch: String,
}

static DIR: Mutex<Option<PathBuf>> = Mutex::new(None);
static PHASE: Mutex<&'static str> = Mutex::new("Starting");
static SEQUENCE: AtomicU64 = AtomicU64::new(0);

thread_local! {
    // Set while the hook runs: a panic inside it writes nothing.
    static IN_HOOK: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

/// The folder reports go to under the app's data directory.
pub fn reports_dir(data_dir: &Path) -> PathBuf {
    data_dir.join("crash_reports")
}

/// Points reports at `data_dir` (when the host has one) and installs the
/// hook, once per process; the hook it replaces still runs after it.
pub fn install(data_dir: Option<PathBuf>) {
    if cfg!(target_arch = "wasm32") {
        return;
    }
    if let Some(dir) = data_dir
        && let Ok(mut slot) = DIR.lock()
    {
        *slot = Some(dir);
    }
    static ONCE: std::sync::Once = std::sync::Once::new();
    ONCE.call_once(|| {
        let previous = std::panic::take_hook();
        std::panic::set_hook(Box::new(move |info| {
            write_from_hook(info);
            previous(info);
        }));
    });
}

/// Records the lifecycle phase the next report names.
pub fn set_phase(phase: &'static str) {
    if let Ok(mut slot) = PHASE.lock() {
        *slot = phase;
    }
}

fn write_from_hook(info: &std::panic::PanicHookInfo<'_>) {
    if IN_HOOK.with(|flag| flag.replace(true)) {
        return;
    }
    // `try_lock`: a panic while the slot is held must not deadlock here.
    let dir = DIR.try_lock().ok().and_then(|dir| dir.clone());
    if let Some(dir) = dir {
        let message = info
            .payload()
            .downcast_ref::<&str>()
            .map(|s| (*s).to_owned())
            .or_else(|| info.payload().downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "(a panic with no message)".to_owned());
        let location = info
            .location()
            .map(|at| format!("{}:{}:{}", at.file(), at.line(), at.column()))
            .unwrap_or_default();
        let backtrace = std::backtrace::Backtrace::capture();
        let backtrace = match backtrace.status() {
            std::backtrace::BacktraceStatus::Captured => backtrace.to_string(),
            _ => String::new(),
        };
        let thread = std::thread::current()
            .name()
            .unwrap_or("unnamed")
            .to_owned();
        let report = new_report(&message, &location, &backtrace, &thread);
        let _ = write(&report, &dir);
    }
    let wall_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0.0, |d| d.as_secs_f64() * 1000.0);
    let line = format!(
        "panic on {}: {}",
        std::thread::current().name().unwrap_or("unnamed"),
        scrub(&info.to_string(), MESSAGE_MAX)
    );
    crate::services::logging::write_from_panic(&line, wall_ms);
    IN_HOOK.with(|flag| flag.set(false));
}

/// A report of a panic now, scrubbed and capped.
pub fn new_report(message: &str, location: &str, backtrace: &str, thread: &str) -> CrashReport {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default();
    let seq = SEQUENCE.fetch_add(1, Ordering::Relaxed);
    let phase = PHASE.try_lock().map(|p| *p).unwrap_or("unknown");
    CrashReport {
        id: format!("crash-{}-{}-{seq}", now.as_millis(), std::process::id()),
        message: scrub(message, MESSAGE_MAX),
        location: scrub(location, MESSAGE_MAX),
        backtrace: scrub(backtrace, BACKTRACE_MAX),
        app_version: manifest::info().2.to_string(),
        phase: phase.to_owned(),
        thread: thread.to_owned(),
        timestamp: chrono::DateTime::from_timestamp(now.as_secs() as i64, now.subsec_nanos())
            .map(|at| at.to_rfc3339())
            .unwrap_or_default(),
        os: std::env::consts::OS.to_owned(),
        arch: std::env::consts::ARCH.to_owned(),
    }
}

fn scrub(text: &str, max: usize) -> String {
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_default();
    scrub_home(text, &home).chars().take(max).collect()
}

/// `text` with `home` replaced by `~`.
pub fn scrub_home(text: &str, home: &str) -> String {
    if home.is_empty() {
        text.to_owned()
    } else {
        text.replace(home, "~")
    }
}

/// Writes `report` under `data_dir`'s reports folder.
pub fn write(report: &CrashReport, data_dir: &Path) -> std::io::Result<()> {
    let dir = reports_dir(data_dir);
    std::fs::create_dir_all(&dir)?;
    let json = serde_json::to_string_pretty(report).map_err(std::io::Error::other)?;
    std::fs::write(dir.join(format!("{}.json", report.id)), json)
}

/// Every report waiting under `data_dir`, newest first. Unreadable files
/// are skipped.
pub fn pending(data_dir: &Path) -> Vec<CrashReport> {
    let Ok(entries) = std::fs::read_dir(reports_dir(data_dir)) else {
        return Vec::new();
    };
    let mut reports: Vec<CrashReport> = entries
        .flatten()
        .filter(|entry| entry.path().extension().is_some_and(|ext| ext == "json"))
        .filter_map(|entry| std::fs::read_to_string(entry.path()).ok())
        .filter_map(|body| serde_json::from_str(&body).ok())
        .collect();
    reports.sort_by(|a, b| b.timestamp.cmp(&a.timestamp).then(b.id.cmp(&a.id)));
    reports
}

/// Deletes the report `id` under `data_dir`.
pub fn delete(data_dir: &Path, id: &str) -> std::io::Result<()> {
    // An id is a file name the hook made; anything with a separator is not.
    if id.contains(['/', '\\']) {
        return Err(std::io::Error::other("not a report id"));
    }
    std::fs::remove_file(reports_dir(data_dir).join(format!("{id}.json")))
}

/// POSTs `report` as JSON to `endpoint` through the HTTP seam.
pub async fn upload(endpoint: &str, report: &CrashReport) -> Result<(), AppError> {
    let body = serde_json::to_vec(report).map_err(|e| {
        AppError::new("internal", "The crash report could not be encoded").detail(e.to_string())
    })?;
    let request = nsh_core::element::HttpRequest::post(endpoint, body)
        .header("Content-Type", "application/json");
    let response = http::client().send(request).await?;
    if response.ok() {
        Ok(())
    } else {
        Err(AppError::new("network", "The crash report was refused")
            .detail(format!("status {}", response.status())))
    }
}

/// Panics on a thread of its own and waits for it to end, so the report is
/// on disk when this returns. Not on the web, which has no threads.
pub fn trigger_test_panic() {
    #[cfg(not(target_arch = "wasm32"))]
    {
        let thread = std::thread::Builder::new()
            .name("crash-test".into())
            .spawn(|| panic!("Test panic from the app (background thread)"));
        if let Ok(thread) = thread {
            let _ = thread.join();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Break seen: `scrub_home` returned `text` unchanged — failed on the `~` path.
    #[test]
    fn scrubs_the_home_directory() {
        assert_eq!(
            scrub_home("/Users/ada/src/main.rs:1:1", "/Users/ada"),
            "~/src/main.rs:1:1"
        );
        assert_eq!(scrub_home("/x", ""), "/x");
    }

    // Break seen: `pending` sorted oldest first — failed on the order assertion.
    #[test]
    fn writes_lists_and_deletes_reports() {
        let dir = std::env::temp_dir().join(format!("nsh-starter-crash-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let mut older = new_report("first", "a.rs:1:1", "", "t");
        older.timestamp = "2026-01-01T00:00:00+00:00".into();
        let newer = new_report("second", "b.rs:2:2", "", "t");
        write(&older, &dir).unwrap();
        write(&newer, &dir).unwrap();
        let listed = pending(&dir);
        assert_eq!(listed.len(), 2);
        assert_eq!(listed[0].message, "second");
        delete(&dir, &older.id).unwrap();
        assert_eq!(pending(&dir).len(), 1);
        assert!(delete(&dir, "../x").is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
