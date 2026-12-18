use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, SystemTime};

use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_starter::services::updater::{self, FakeUpdater, Release, Support};
use nsh_testing::{Headless, MemoryStorage};

static LANGUAGE: Mutex<()> = Mutex::new(());

fn reopen_settings(storage: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    let mut app = Headless::start(config).unwrap();
    app.wait_for("id:settings-appearance").unwrap();
    app
}

fn open_settings(storage: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    let mut app = Headless::start(config).unwrap();
    app.wait_for("id:page-settings").unwrap();
    app.press("id:page-settings").unwrap();
    app.wait_for("id:settings-appearance").unwrap();
    app
}

#[test]
fn the_name_saves_and_the_language_switches() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.type_text("id:settings-name", "Ada").unwrap();
    app.press("role:button[Save]").unwrap();
    app.wait_for("text:Saved").unwrap();
    let saved = stored(&storage);
    assert!(saved.contains(r#""display_name":"Ada""#), "stored: {saved}");

    app.press("role:button[中文]").unwrap();
    app.wait_for("text:语言").unwrap();
    assert!(stored(&storage).contains(r#""locale":"zh-CN""#));
    drop(app);

    rust_i18n::set_locale("en");
    let mut app = Headless::start(EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage.clone()),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    })
    .unwrap();
    app.wait_for("id:settings-appearance").unwrap();
    app.wait_for("text:语言").unwrap();
    app.press("role:button[English]").unwrap();
    app.wait_for("text:Language").unwrap();
    assert!(stored(&storage).contains(r#""locale":"en""#));
}

#[test]
fn the_appearance_survives_a_relaunch() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.press("id:settings-appearance >> role:button").unwrap();
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
    assert!(stored(&storage).contains(r#""theme":"dark""#));
    drop(app);
    let mut app = reopen_settings(storage);
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
}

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

    let mut again = reopen_settings(storage.clone());
    again.wait_for("text:Gruvbox").unwrap();
}

#[test]
fn the_nex_palette_is_picked_and_becomes_the_ground() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    let before = app
        .screen()
        .view_style("id:shell-root")
        .unwrap()
        .unwrap()
        .background_color;
    app.press("role:combobox[Palette]").unwrap();
    app.press("role:option[Nex]").unwrap();
    app.wait_until("the palette is saved", Duration::from_secs(5), |_| {
        stored(&storage).contains(r#""palette":"nex""#)
    })
    .unwrap();
    app.wait_until(
        "the ground takes the palette",
        Duration::from_secs(5),
        |screen| {
            screen
                .view_style("id:shell-root")
                .is_ok_and(|style| style.is_some_and(|style| style.background_color != before))
        },
    )
    .unwrap();
    app.wait_for("text:Nex").unwrap();
}

#[test]
fn the_interface_style_is_chosen_saved_and_restored() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.press("id:settings-interface-style >> role:button[Glass]")
        .unwrap();
    app.wait_until("the style is saved", Duration::from_secs(5), |_| {
        stored(&storage).contains(r#""interface_style":"glass""#)
    })
    .unwrap();
    drop(app);

    let mut again = reopen_settings(storage.clone());
    again.wait_for("id:settings-interface-style").unwrap();
    again
        .wait_until(
            "Glass comes back selected",
            Duration::from_secs(5),
            |screen| {
                screen
                    .accessibility(Some("id:settings-interface-style >> role:button[Glass]"))
                    .is_ok_and(|node| node.is_some_and(|node| node.selected))
            },
        )
        .unwrap();
    again
        .press("id:settings-interface-style >> role:button[Classic]")
        .unwrap();
    again
        .wait_until(
            "the restored glass gives way to classic",
            Duration::from_secs(5),
            |_| stored(&storage).contains(r#""interface_style":"classic""#),
        )
        .unwrap();
}

#[test]
fn the_interface_style_undoes_and_redoes() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    let saved = |key: &str| stored(&storage).contains(key);
    app.press("id:settings-interface-style >> role:button[Glass]")
        .unwrap();
    app.wait_until("glass is saved", Duration::from_secs(5), |_| {
        saved(r#""interface_style":"glass""#)
    })
    .unwrap();
    app.press_key("mod+z").unwrap();
    app.wait_until("undone to classic", Duration::from_secs(5), |_| {
        saved(r#""interface_style":"classic""#)
    })
    .unwrap();
    app.press_key("mod+shift+z").unwrap();
    app.wait_until("redone to glass", Duration::from_secs(5), |_| {
        saved(r#""interface_style":"glass""#)
    })
    .unwrap();
    app.press_key("mod+z").unwrap();
    app.wait_until("undone once more", Duration::from_secs(5), |_| {
        saved(r#""interface_style":"classic""#)
    })
    .unwrap();
}

fn stored(storage: &MemoryStorage) -> String {
    storage
        .entries()
        .get("app.config")
        .cloned()
        .unwrap_or_default()
}

#[test]
fn telemetry_consent_starts_off_and_saves_each_choice() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.wait_for("text:/^(Nothing is recorded|什么都不记录)/")
        .unwrap();
    app.press("role:button[Telemetry local]").unwrap();
    app.wait_for("text:/(kept in memory on this device|只保存在本设备)/")
        .unwrap();
    assert!(stored(&storage).contains(r#""telemetry_mode":"local""#));
    app.press("role:button[Telemetry remote]").unwrap();
    app.wait_for("text:/(also sent, in batches|分批发送)/")
        .unwrap();
    assert!(stored(&storage).contains(r#""telemetry_mode":"remote""#));
}

#[test]
fn the_old_telemetry_switch_migrates_to_local() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let v1 =
        r#"{"schema_version":1,"display_name":"Bo","theme":"system","telemetry_enabled":true}"#;
    let storage = MemoryStorage::new([("app.config".to_owned(), v1.to_owned())]);
    let mut app = open_settings(storage.clone());
    app.wait_for("text:/(kept in memory on this device|只保存在本设备)/")
        .unwrap();
    let saved = stored(&storage);
    assert!(saved.contains(r#""schema_version":2"#), "{saved}");
    assert!(saved.contains(r#""telemetry_mode":"local""#), "{saved}");
    assert!(!saved.contains("telemetry_enabled"), "{saved}");
}

#[test]
fn appearance_and_palette_changes_undo_and_redo() {
    let _serial = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.wait_for("text:/^(The app is light.|当前为浅色。)$/")
        .unwrap();
    app.press("id:settings-appearance >> role:button").unwrap();
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
    app.press("role:combobox[Palette]").unwrap();
    app.press("role:option[Flexoki]").unwrap();
    app.wait_until("the palette is saved", Duration::from_secs(5), |_| {
        stored(&storage).contains(r#""palette":"flexoki""#)
    })
    .unwrap();

    app.press_key("mod+z").unwrap();
    app.wait_until("the palette is undone", Duration::from_secs(5), |_| {
        stored(&storage).contains(r#""palette":"default""#)
    })
    .unwrap();
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
    app.press_key("mod+z").unwrap();
    app.wait_for("text:/^(The app is light.|当前为浅色。)$/")
        .unwrap();
    app.press_key("mod+shift+z").unwrap();
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
}

fn fake_updater() -> Arc<FakeUpdater> {
    static FAKE: LazyLock<Arc<FakeUpdater>> = LazyLock::new(|| {
        let fake = Arc::new(FakeUpdater::default());
        updater::use_for_process(fake.clone());
        fake
    });
    FAKE.clone()
}

fn status(app: &mut Headless, status: &str) -> Result<(), String> {
    app.wait_for(&format!("id:settings-updates-status >> text:{status}"))
}

#[test]
fn the_updates_card_walks_every_phase() -> Result<(), String> {
    let _language = LANGUAGE.lock().unwrap_or_else(|e| e.into_inner());
    let fake = fake_updater();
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

    let mut again = reopen_settings(storage);
    again.wait_for("id:settings-updates >> text:Version 1.0.0")?;
    again.run_for(Duration::from_millis(200))?;
    assert_eq!(fake.now().checks, checks + 1);
    Ok(())
}
