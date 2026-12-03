use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};

use crate::error::AppError;
use crate::services::{http, manifest};

const MESSAGE_MAX: usize = 2048;
const BACKTRACE_MAX: usize = 8192;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct CrashReport {
    pub id: String,
    pub message: String,
    pub location: String,
    pub backtrace: String,
    pub app_version: String,
    pub phase: String,
    pub thread: String,
    pub timestamp: String,
    pub os: String,
    pub arch: String,
}

static DIR: Mutex<Option<PathBuf>> = Mutex::new(None);
static PHASE: Mutex<&'static str> = Mutex::new("Starting");
static SEQUENCE: AtomicU64 = AtomicU64::new(0);

thread_local! {
    static IN_HOOK: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

pub fn reports_dir(data_dir: &Path) -> PathBuf {
    data_dir.join("crash_reports")
}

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

pub fn set_phase(phase: &'static str) {
    if let Ok(mut slot) = PHASE.lock() {
        *slot = phase;
    }
}

fn write_from_hook(info: &std::panic::PanicHookInfo<'_>) {
    if IN_HOOK.with(|flag| flag.replace(true)) {
        return;
    }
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

pub fn scrub_home(text: &str, home: &str) -> String {
    if home.is_empty() {
        text.to_owned()
    } else {
        text.replace(home, "~")
    }
}

pub fn write(report: &CrashReport, data_dir: &Path) -> std::io::Result<()> {
    let dir = reports_dir(data_dir);
    std::fs::create_dir_all(&dir)?;
    let json = serde_json::to_string_pretty(report).map_err(std::io::Error::other)?;
    std::fs::write(dir.join(format!("{}.json", report.id)), json)
}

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

pub fn delete(data_dir: &Path, id: &str) -> std::io::Result<()> {
    if id.contains(['/', '\\']) {
        return Err(std::io::Error::other("not a report id"));
    }
    std::fs::remove_file(reports_dir(data_dir).join(format!("{id}.json")))
}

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

    #[test]
    fn scrubs_the_home_directory() {
        assert_eq!(
            scrub_home("/Users/ada/src/main.rs:1:1", "/Users/ada"),
            "~/src/main.rs:1:1"
        );
        assert_eq!(scrub_home("/x", ""), "/x");
    }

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
