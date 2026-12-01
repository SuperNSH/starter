//! Where the app's own update stands: checking, up to date, a release
//! available, downloading, ready to install, or failed with what to retry.
//! The steps run in tasks of no screen, so leaving Settings does not stop
//! a download. A launch check goes out at most once a day.

use nsh_core::prelude::*;

use super::tasks;
use crate::error::AppError;
use crate::services::{time, updater};
pub use updater::{Release, Support};

/// The storage key of the last check's time, in Unix milliseconds.
pub const CHECKED_KEY: &str = "app.update.checked_at";

/// The least time between two launch checks.
pub const CHECK_EVERY_MS: f64 = 24.0 * 60.0 * 60.0 * 1000.0;

/// What a failed step tries again.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Retry {
    Check,
    Download,
    Install,
}

/// Where the update stands.
#[derive(Clone, Debug, PartialEq)]
pub enum UpdatePhase {
    NotConfigured,
    /// This platform updates another way: why.
    Unsupported(&'static str),
    /// Configured, not checked yet.
    Idle,
    Checking,
    UpToDate,
    Available(Release),
    Downloading {
        version: String,
        received: u64,
        total: Option<u64>,
    },
    /// Downloaded and verified: this version installs on a restart.
    Ready(String),
    Installing,
    Failed {
        message: String,
        retry: Retry,
    },
}

impl UpdatePhase {
    /// Whether a step is running, so another must wait.
    pub fn busy(&self) -> bool {
        matches!(
            self,
            UpdatePhase::Checking | UpdatePhase::Downloading { .. } | UpdatePhase::Installing
        )
    }
}

/// The phase, and the release the last check found.
#[derive(Clone, Default, PartialEq)]
struct Update {
    phase: Option<UpdatePhase>,
    release: Option<Release>,
}

/// Where the update stands now. Tracked.
pub fn phase() -> UpdatePhase {
    global::<Update>()
        .get()
        .phase
        .unwrap_or_else(|| initial(updater::service().support()))
}

/// The version that runs now.
pub fn current_version() -> String {
    updater::service().current_version()
}

fn initial(support: Support) -> UpdatePhase {
    match support {
        Support::Configured => UpdatePhase::Idle,
        Support::NotConfigured => UpdatePhase::NotConfigured,
        Support::Unsupported(why) => UpdatePhase::Unsupported(why),
    }
}

fn set(phase: UpdatePhase) {
    global::<Update>().update(|u| u.phase = Some(phase));
}

fn failed(error: AppError, retry: Retry) -> UpdatePhase {
    let message = match &error.detail {
        Some(detail) => format!("{}: {detail}", error.message),
        None => error.message.to_string(),
    };
    UpdatePhase::Failed { message, retry }
}

/// Runs `future` as a task no screen owns.
fn run(name: &'static str, future: impl std::future::Future<Output = ()> + 'static) {
    Owner::detached().run(|| tasks::spawn_task(name, future));
}

/// Whether a step may start now: configured and nothing running.
fn may_start() -> bool {
    let now = untracked(phase);
    !now.busy()
        && !matches!(
            now,
            UpdatePhase::NotConfigured | UpdatePhase::Unsupported(_)
        )
}

/// Asks the feed for a newer version.
pub fn check() {
    if !may_start() {
        return;
    }
    set(UpdatePhase::Checking);
    let _ = nsh_core::storage::Storage::set_item(CHECKED_KEY, time::now_ms().to_string());
    run("Update check", async {
        let next = match updater::service().check().await {
            Ok(Some(release)) => {
                global::<Update>().update(|u| u.release = Some(release.clone()));
                UpdatePhase::Available(release)
            }
            Ok(None) => UpdatePhase::UpToDate,
            Err(error) => failed(error, Retry::Check),
        };
        set(next);
    });
}

/// Downloads the release the last check found.
pub fn download() {
    let Some(release) = global::<Update>().with_untracked(|u| u.release.clone()) else {
        return;
    };
    if !may_start() {
        return;
    }
    let version = release.version.clone();
    set(UpdatePhase::Downloading {
        version: version.clone(),
        received: 0,
        total: release.size,
    });
    run("Update download", async move {
        let progress = {
            let version = version.clone();
            move |received, total| {
                set(UpdatePhase::Downloading {
                    version: version.clone(),
                    received,
                    total,
                })
            }
        };
        let next = match updater::service().download(Box::new(progress)).await {
            Ok(()) => UpdatePhase::Ready(version),
            Err(error) => failed(error, Retry::Download),
        };
        set(next);
    });
}

/// Installs the download and restarts into it.
pub fn install() {
    if !matches!(untracked(phase), UpdatePhase::Ready(_))
        && !matches!(
            untracked(phase),
            UpdatePhase::Failed {
                retry: Retry::Install,
                ..
            }
        )
    {
        return;
    }
    set(UpdatePhase::Installing);
    run("Update install", async {
        if let Err(error) = updater::service().install_and_restart().await {
            set(failed(error, Retry::Install));
        }
    });
}

/// Tries the failed step again.
pub fn retry() {
    let UpdatePhase::Failed { retry, .. } = untracked(phase) else {
        return;
    };
    match retry {
        Retry::Check => {
            set(UpdatePhase::Idle);
            check();
        }
        Retry::Download => {
            set(UpdatePhase::Idle);
            download();
        }
        Retry::Install => install(),
    }
}

/// Whether a launch check is due: never checked, or `CHECK_EVERY_MS` ago
/// (a clock set back counts as due).
pub fn due(last_ms: Option<f64>, now_ms: f64) -> bool {
    last_ms.is_none_or(|last| now_ms - last >= CHECK_EVERY_MS || now_ms < last)
}

/// The check at launch: only with a feed, and at most once a day.
pub fn check_at_launch() {
    let last = nsh_core::storage::Storage::get_item(CHECKED_KEY).and_then(|v| v.parse().ok());
    if untracked(phase) == UpdatePhase::Idle && due(last, time::now_ms()) {
        check();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_launch_check_is_due_once_a_day() {
        assert!(due(None, 0.0));
        assert!(!due(Some(1_000.0), 1_000.0 + CHECK_EVERY_MS - 1.0));
        assert!(due(Some(1_000.0), 1_000.0 + CHECK_EVERY_MS));
        // A clock set back does not hold checks off for good.
        assert!(due(Some(5_000.0), 1_000.0));
    }

    #[test]
    fn only_running_steps_are_busy() {
        assert!(UpdatePhase::Checking.busy());
        assert!(UpdatePhase::Installing.busy());
        assert!(!UpdatePhase::Ready("1.1.0".into()).busy());
        assert!(!UpdatePhase::UpToDate.busy());
    }

    #[test]
    fn each_support_starts_in_its_phase() {
        assert_eq!(initial(Support::Configured), UpdatePhase::Idle);
        assert_eq!(initial(Support::NotConfigured), UpdatePhase::NotConfigured);
        assert_eq!(
            initial(Support::Unsupported("why")),
            UpdatePhase::Unsupported("why")
        );
    }
}
