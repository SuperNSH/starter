//! `Crash`: the panic hook that writes a report per crash, and the reports
//! on disk for the Diagnostics page.

use std::{
    io,
    path::{Path, PathBuf},
    sync::{
        LazyLock, Mutex, Once,
        atomic::{AtomicU64, Ordering},
    },
};

use nsh_core::prelude::*;
use serde::{Deserialize, Serialize};

const MESSAGE_MAX: usize = 2048;
const BACKTRACE_MAX: usize = 8192;

/// A crash report, as it is written and uploaded.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, JsObject)]
pub struct CrashReport {
    /// `crash-<ms>-<pid>-<sequence>`.
    pub id: String,
    /// The panic's message.
    pub message: String,
    /// Where it panicked (`src/lib.rs:1:1`).
    pub location: String,
    /// The backtrace, when the build captures one; empty otherwise.
    pub backtrace: String,
    /// The app's version.
    #[prop(rename = "app_version")]
    pub app_version: String,
    /// What the app was doing (the phase `setPhase` named).
    pub phase: String,
    /// The thread's name.
    pub thread: String,
    /// When it happened, as RFC 3339.
    pub timestamp: String,
    /// The operating system (`"macos"`).
    pub os: String,
    /// The architecture (`"aarch64"`).
    pub arch: String,
}

static DIR: Mutex<Option<PathBuf>> = Mutex::new(None);
static VERSION: Mutex<String> = Mutex::new(String::new());
static PHASE: LazyLock<Mutex<String>> = LazyLock::new(|| Mutex::new("Starting".to_owned()));
static SEQUENCE: AtomicU64 = AtomicU64::new(0);

thread_local! {
    #[allow(
        clippy::missing_const_for_thread_local,
        reason = "it is const; clippy misreads Android's expansion"
    )]
    static IN_HOOK: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}

/// The panic hook, the phase it names in its reports, and the reports
/// waiting on disk.
#[module]
pub struct Crash;

#[module]
impl Crash {
    /// Installs the panic hook (once; a later call only changes where
    /// reports go and their version): a panic then logs `panic on <thread>`
    /// and, with a `dataDir`, writes `<dataDir>/crash_reports/<id>.json`.
    /// The hook installed before stays, run after this one.
    pub fn install(data_dir: Option<String>, app_version: String) {
        if cfg!(target_arch = "wasm32") {
            return;
        }
        if let Some(dir) = data_dir
            && let Ok(mut slot) = DIR.lock()
        {
            *slot = Some(PathBuf::from(dir));
        }
        if let Ok(mut slot) = VERSION.lock() {
            *slot = app_version;
        }
        static ONCE: Once = Once::new();
        ONCE.call_once(|| {
            let previous = std::panic::take_hook();
            std::panic::set_hook(Box::new(move |info| {
                write_from_hook(info);
                previous(info);
            }));
        });
    }

    /// Names what the app is doing, for the reports written from now on
    /// (`"Starting"`, `"Running"`).
    pub fn set_phase(phase: String) {
        if let Ok(mut slot) = PHASE.lock() {
            *slot = phase;
        }
    }

    /// Panics on a thread named `crash-test`, to see a report written: the
    /// thread is joined first, so the report is on disk when this returns.
    /// Does nothing where threads cannot be spawned (the web).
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

    /// A report of a panic, without writing it: `message` (`"Test panic"`),
    /// `location`, `backtrace` and the `thread`'s name as given, the phase
    /// from `setPhase`, `appVersion` as the app's.
    pub fn report(
        message: String,
        location: String,
        backtrace: String,
        thread: String,
        app_version: String,
    ) -> CrashReport {
        new_report(
            &message,
            &location,
            &backtrace,
            &thread,
            app_version,
            phase(),
        )
    }

    /// Writes `report` to `<dataDir>/crash_reports/<id>.json` (the folder
    /// is made); throws with the file system's reason when it cannot.
    pub fn write(report: CrashReport, data_dir: String) -> Result<(), String> {
        write(&report, Path::new(&data_dir)).map_err(|e| e.to_string())
    }

    /// Every report in `<dataDir>/crash_reports`, newest first; none when
    /// there is no such folder.
    pub fn pending(data_dir: String) -> Vec<CrashReport> {
        pending(Path::new(&data_dir))
    }

    /// Deletes report `id` from `<dataDir>/crash_reports`; throws when the
    /// id could name another file (`/`, `\`) or the file is missing.
    pub fn delete(data_dir: String, id: String) -> Result<(), String> {
        delete(Path::new(&data_dir), &id).map_err(|e| e.to_string())
    }
}

/// The folder the reports of `data_dir` wait in.
pub fn reports_dir(data_dir: &Path) -> PathBuf {
    data_dir.join("crash_reports")
}

fn phase() -> String {
    PHASE.try_lock().map(|p| p.clone()).unwrap_or_default()
}

fn write_from_hook(info: &std::panic::PanicHookInfo<'_>) {
    if IN_HOOK.with(|flag| flag.replace(true)) {
        return;
    }
    let dir = DIR.try_lock().ok().and_then(|dir| dir.clone());
    let thread = std::thread::current()
        .name()
        .unwrap_or("unnamed")
        .to_owned();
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
        let version = VERSION.try_lock().map(|v| v.clone()).unwrap_or_default();
        let report = new_report(&message, &location, &backtrace, &thread, version, phase());
        let _ = write(&report, &dir);
    }
    log::error!(
        "panic on {thread}: {}",
        scrub(&info.to_string(), MESSAGE_MAX)
    );
    IN_HOOK.with(|flag| flag.set(false));
}

fn new_report(
    message: &str,
    location: &str,
    backtrace: &str,
    thread: &str,
    app_version: String,
    phase: String,
) -> CrashReport {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default();
    let seq = SEQUENCE.fetch_add(1, Ordering::Relaxed);
    CrashReport {
        id: format!("crash-{}-{}-{seq}", now.as_millis(), std::process::id()),
        message: scrub(message, MESSAGE_MAX),
        location: scrub(location, MESSAGE_MAX),
        backtrace: scrub(backtrace, BACKTRACE_MAX),
        app_version,
        phase,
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

/// `text` with the home directory written as `~`.
pub fn scrub_home(text: &str, home: &str) -> String {
    if home.is_empty() {
        text.to_owned()
    } else {
        text.replace(home, "~")
    }
}

fn write(report: &CrashReport, data_dir: &Path) -> io::Result<()> {
    let dir = reports_dir(data_dir);
    std::fs::create_dir_all(&dir)?;
    let json = serde_json::to_string_pretty(report).map_err(io::Error::other)?;
    std::fs::write(dir.join(format!("{}.json", report.id)), json)
}

fn pending(data_dir: &Path) -> Vec<CrashReport> {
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

fn delete(data_dir: &Path, id: &str) -> io::Result<()> {
    if id.contains(['/', '\\']) {
        return Err(io::Error::other("not a report id"));
    }
    std::fs::remove_file(reports_dir(data_dir).join(format!("{id}.json")))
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
        let mut older = new_report(
            "first",
            "a.rs:1:1",
            "",
            "t",
            "1.0".into(),
            "Starting".into(),
        );
        older.timestamp = "2026-01-01T00:00:00+00:00".into();
        let newer = new_report(
            "second",
            "b.rs:2:2",
            "",
            "t",
            "1.0".into(),
            "Starting".into(),
        );
        assert!(older.id.starts_with("crash-") && newer.id != older.id);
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

    #[test]
    fn the_hook_logs_and_writes_a_report_for_a_panic_on_a_thread() {
        let dir = std::env::temp_dir().join(format!(
            "nsh-starter-crash-hook-{}-{}",
            std::process::id(),
            SEQUENCE.load(Ordering::Relaxed)
        ));
        let _ = std::fs::remove_dir_all(&dir);
        Crash::install(Some(dir.to_string_lossy().into_owned()), "1.2.3".into());
        Crash::set_phase("Testing".into());
        Crash::trigger_test_panic();
        let reports: Vec<CrashReport> = pending(&dir)
            .into_iter()
            .filter(|report| report.thread == "crash-test")
            .collect();
        assert_eq!(reports.len(), 1, "one report per test panic");
        let report = &reports[0];
        assert_eq!(report.thread, "crash-test");
        assert_eq!(report.phase, "Testing");
        assert_eq!(report.app_version, "1.2.3");
        assert!(report.message.contains("Test panic from the app"));
        assert!(report.timestamp.contains('T'), "{}", report.timestamp);
        assert_eq!(
            *PHASE.try_lock().unwrap(),
            "Testing",
            "the phase stays for the app's later reports"
        );
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
