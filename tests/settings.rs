//! The Settings page's tests, through the real app on a manual clock.
//!
//! Seen to fail: `name_card`'s save skipping `config::save` failed at the
//! stored name; `locale::text` not reading the locale signal failed at
//! the language switch.

use std::sync::Arc;
use std::time::{Duration, SystemTime};

use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_testing::{Headless, MemoryStorage};

fn open_settings(storage: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    let mut app = Headless::start(config).unwrap();
    // Ids, not texts: the language test switches the process's locale.
    app.wait_for("id:page-settings").unwrap();
    app.press("id:page-settings").unwrap();
    app.wait_for("id:settings-appearance").unwrap();
    app
}

/// One test, in order: the language is process-global in `rust-i18n`, so
/// two tests switching it in parallel would read each other's language.
/// The choice is saved and comes back at the next launch.
#[test]
fn the_name_saves_and_the_language_switches() {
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

    // The language survives a relaunch: set back to the default first, so
    // only the restore can bring Chinese back.
    rust_i18n::set_locale("en");
    let mut app = Headless::start(EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage.clone()),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    })
    .unwrap();
    app.wait_for("id:page-settings").unwrap();
    app.press("id:page-settings").unwrap();
    app.wait_for("text:语言").unwrap();
    app.press("role:button[English]").unwrap();
    app.wait_for("text:Language").unwrap();
    assert!(stored(&storage).contains(r#""locale":"en""#));
}

/// The light or dark choice survives a relaunch.
///
/// Seen to fail: `appearance::set_dark` not saving the theme — the test
/// failed at the dark note after the relaunch.
#[test]
fn the_appearance_survives_a_relaunch() {
    let storage = MemoryStorage::new([]);
    let mut app = open_settings(storage.clone());
    app.press("id:settings-appearance >> role:button").unwrap();
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
    assert!(stored(&storage).contains(r#""theme":"dark""#));
    drop(app);
    let mut app = open_settings(storage);
    app.wait_for("text:/^(The app is dark.|当前为深色。)$/")
        .unwrap();
}

/// Seen to fail: `set_palette` skipping `config::save` failed at the stored
/// palette; `restore` left out of `startup::install` failed at the relaunch.
#[test]
fn a_palette_is_picked_saved_and_restored() {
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

/// The config's stored document, or empty.
fn stored(storage: &MemoryStorage) -> String {
    storage
        .entries()
        .get("app.config")
        .cloned()
        .unwrap_or_default()
}

/// Telemetry is Off until the user chooses; each choice is saved and
/// explained. Texts match either language: the language test of this
/// file switches the process's locale while this one runs.
///
/// Seen to fail: `telemetry::set_mode` skipping `config::save` failed at
/// the stored `"local"`.
#[test]
fn telemetry_consent_starts_off_and_saves_each_choice() {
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

/// A schema-1 config that had telemetry on (the old default, never asked)
/// becomes Local, never Remote, and is saved back as schema 2.
///
/// Seen to fail: the schema-1 arm mapped `true` to Remote — the test
/// failed at the Local note.
#[test]
fn the_old_telemetry_switch_migrates_to_local() {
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

/// The appearance and the palette are undoable steps: Cmd+Z takes the
/// palette back, then the theme; Cmd+Shift+Z redoes the theme.
///
/// Seen to fail: `appearance::toggle` not recording an undo entry — the
/// test failed at the light note after the second Cmd+Z.
#[test]
fn appearance_and_palette_changes_undo_and_redo() {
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
