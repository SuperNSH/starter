//! The Settings page's tests, through the real app on a manual clock.
//!
//! Seen to fail: `name_card`'s save skipping `config::save` failed at the
//! stored name; `locale::text` not reading the locale signal failed at
//! the language switch.

use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, SystemTime};

use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_starter::services::updater::{self, FakeUpdater, Release, Support};
use nsh_testing::{Headless, MemoryStorage};

/// Held by every test in this file: `rust-i18n`'s locale and the fake
/// updater (which each launch's update check reaches) are per process.
static LANGUAGE: Mutex<()> = Mutex::new(());

fn open_settings(storage: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    let mut app = Headless::start(config).unwrap();
    app.wait_for("text:Home").unwrap();
    app.press("id:page-settings").unwrap();
    app.wait_for("text:Language").unwrap();
    app
}

/// One test, in order: the language is process-global in `rust-i18n`, so
/// two tests switching it in parallel would read each other's language.
#[test]
fn the_name_saves_and_the_language_switches() {
    let _language = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.type_text("id:settings-name", "Ada").unwrap();
    app.press("role:button[Save]").unwrap();
    app.wait_for("text:Saved").unwrap();
    let stored = storage
        .entries()
        .get("app.config")
        .cloned()
        .unwrap_or_default();
    assert!(
        stored.contains(r#""display_name":"Ada""#),
        "stored: {stored}"
    );

    app.press("role:button[中文]").unwrap();
    app.wait_for("text:语言").unwrap();
    app.press("role:button[English]").unwrap();
    app.wait_for("text:Language").unwrap();
}

/// Seen to fail: `set_palette` skipping `config::save` failed at the stored
/// palette; `restore` left out of `startup::install` failed at the relaunch.
#[test]
fn a_palette_is_picked_saved_and_restored() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.press("role:combobox[Palette]").unwrap();
    app.press("role:option[Gruvbox]").unwrap();
    app.wait_until(
        "the choice is saved",
        std::time::Duration::from_secs(5),
        |_| {
            storage
                .entries()
                .get("app.config")
                .is_some_and(|stored| stored.contains(r#""palette":"gruvbox""#))
        },
    )
    .unwrap();
    drop(app);

    let mut again = open_settings(storage.clone());
    again.wait_for("text:Gruvbox").unwrap();
}

/// The fake every update of this process goes to: no test reaches a feed.
fn fake_updater() -> Arc<FakeUpdater> {
    static FAKE: LazyLock<Arc<FakeUpdater>> = LazyLock::new(|| {
        let fake = Arc::new(FakeUpdater::default());
        updater::use_for_process(fake.clone());
        fake
    });
    FAKE.clone()
}

/// Waits until the Updates card's status line reads `status`.
fn status(app: &mut Headless, status: &str) -> Result<(), String> {
    app.wait_for(&format!("id:settings-updates-status >> text:{status}"))
}

/// One test, in order: the fake is the process's, so each phase's script
/// follows the last.
///
/// Seen to fail: `store::update::retry` not checking again failed at the
/// available release; the download's progress not reaching the phase
/// failed at "0.4 MB / 1.0 MB"; `install` refusing the Ready phase failed at
/// "Installing…".
#[test]
fn the_updates_card_walks_every_phase() -> Result<(), String> {
    let _language = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let fake = fake_updater();
    // The fake lives for the process: count from where this test starts.
    let base = fake.now().checks;
    fake.script(|s| s.support = Support::NotConfigured);
    let mut app = open_settings(MemoryStorage::new([]));
    status(&mut app, "Updates not configured")?;
    assert_eq!(app.screen().count("role:button[Check for updates]")?, 0);
    drop(app);

    fake.script(|s| {
        s.support = Support::Configured;
        s.current = "1.0.0".into();
        s.check = Err("offline".into());
    });
    // A check "just now" keeps the launch check (startup) from running first.
    let checked = || {
        MemoryStorage::new([(
            nsh_starter::store::update::CHECKED_KEY.to_owned(),
            "0".to_owned(),
        )])
    };
    let mut app = open_settings(checked());
    app.wait_for("id:settings-updates >> text:Version 1.0.0")?;
    status(&mut app, "Not checked yet")?;
    app.press("role:button[Check for updates]")?;
    status(&mut app, "The update failed: The check failed: offline")?;

    fake.script(|s| {
        s.check = Ok(Some(Release {
            version: "1.1.0".into(),
            notes: Some("Faster sync".into()),
            size: Some(1_000_000),
        }));
        s.chunks = vec![400_000, 600_000];
        s.step = Duration::from_millis(100);
    });
    app.press("role:button[Retry]")?;
    status(&mut app, "Version 1.1.0 is available")?;
    app.wait_for("id:settings-updates-notes >> text:Faster sync")?;
    app.press("role:button[Download and install]")?;
    status(&mut app, "Downloading 1.1.0: 0.0 MB / 1.0 MB")?;
    app.run_for(Duration::from_millis(100))?;
    status(&mut app, "Downloading 1.1.0: 0.4 MB / 1.0 MB")?;
    app.wait_for("id:settings-updates-progress")?;
    app.run_for(Duration::from_millis(100))?;
    status(&mut app, "Version 1.1.0 is ready to install")?;
    app.press("role:button[Restart to install]")?;
    status(&mut app, "Installing…")?;
    assert_eq!(fake.now().installs, 1);
    assert_eq!(fake.now().checks, base + 2);
    drop(app);

    fake.script(|s| s.check = Ok(None));
    let mut app = open_settings(checked());
    app.press("role:button[Check for updates]")?;
    status(&mut app, "You're up to date")?;
    Ok(())
}

/// Seen to fail: `update::check_at_launch` left out of `startup::install`
/// failed at the available version.
#[test]
fn a_configured_feed_is_checked_at_launch_once_a_day() -> Result<(), String> {
    let _language = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let fake = fake_updater();
    fake.script(|s| {
        s.support = Support::Configured;
        s.current = "1.0.0".into();
        s.check = Ok(Some(Release {
            version: "1.1.0".into(),
            notes: None,
            size: None,
        }));
    });
    let checks = fake.now().checks;
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    status(&mut app, "Version 1.1.0 is available")?;
    assert_eq!(fake.now().checks, checks + 1);
    drop(app);

    // The same day: the stored check time holds the next launch's check off.
    let mut again = open_settings(storage);
    again.wait_for("id:settings-updates >> text:Version 1.0.0")?;
    again.run_for(Duration::from_millis(200))?;
    assert_eq!(fake.now().checks, checks + 1);
    Ok(())
}
