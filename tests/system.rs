//! The system widgets page's tests, on a manual clock: the panel runs on
//! the simulated source and says so, the sliders and switches change the
//! readouts, the battery moves with the clock, the clock ticks on it, the
//! board adds, removes, moves, resizes and restores its widgets, and the
//! menu bar item opens its charts. Bluetooth and do not disturb read
//! nothing until their button is pressed, and the Bluetooth choice is
//! remembered. The floaters say where they run, and on a desktop the clock
//! opens and closes a window of its own. The process stays on the simulated
//! source: no test reads or sets the host's volume, Bluetooth or Focus.

use std::{sync::Arc, time::Duration};

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root, StorageBackend};
use nsh_starter::showcase::system::system_page;
use nsh_testing::{DragOptions, Headless, MemoryStorage, windowed_root};

#[component]
fn PageRoot() -> impl IntoElement {
    system_page()
}

fn start(storage: Option<Arc<MemoryStorage>>) -> Headless {
    nsh_starter::services::system::use_simulated_for_process();
    let mut config = EngineConfig {
        viewport: Size::new(px(1024.0), px(3600.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    };
    config.storage = storage.map(|s| s as Arc<dyn StorageBackend>);
    Headless::start(config).expect("the engine starts")
}

fn app() -> Headless {
    start(None)
}

/// Waits until the readout `id` reads `value`.
fn reads(app: &mut Headless, id: &str, value: &str) -> Result<(), String> {
    app.wait_for(&format!("id:{id} >> text:{value}"))
}

#[test]
fn the_panel_runs_on_the_simulated_source_and_says_so() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Battery, volume and brightness controls and desktop-style widgets.")?;
    // Battery, volume, brightness, Wi-Fi and the source's own badge.
    assert!(app.screen().count("text:Simulated")? >= 5);
    assert_eq!(app.screen().count("text:Needs access")?, 2);
    app.wait_for("text:Unavailable")?;
    app.wait_for("text:No system API reports power mode, and it has no stand-in")?;
    // Appearance is read from the environment, not simulated.
    reads(&mut app, "system-appearance", "Light")?;
    Ok(())
}

#[test]
fn the_sliders_change_the_volume_and_brightness_readouts() -> Result<(), String> {
    let mut app = app();
    reads(&mut app, "system-volume", "60%")?;
    app.drag(
        "label:Volume",
        point(px(-1000.0), px(0.0)),
        DragOptions::default(),
    )?;
    reads(&mut app, "system-volume", "Muted")?;
    app.drag(
        "label:Volume",
        point(px(1000.0), px(0.0)),
        DragOptions::default(),
    )?;
    reads(&mut app, "system-volume", "100%")?;
    reads(&mut app, "system-brightness", "70%")?;
    app.drag(
        "label:Brightness",
        point(px(-1000.0), px(0.0)),
        DragOptions::default(),
    )?;
    reads(&mut app, "system-brightness", "0%")?;
    Ok(())
}

#[test]
fn mute_and_the_radio_switches_change_their_readouts() -> Result<(), String> {
    let mut app = app();
    reads(&mut app, "system-volume", "60%")?;
    app.press("role:switch[Mute]")?;
    reads(&mut app, "system-volume", "Muted")?;
    app.press("role:switch[Mute]")?;
    reads(&mut app, "system-volume", "60%")?;
    reads(&mut app, "system-wifi", "On")?;
    app.press("role:switch[Wi-Fi]")?;
    reads(&mut app, "system-wifi", "Off")?;
    Ok(())
}

#[test]
fn bluetooth_and_focus_read_nothing_until_their_button_is_pressed() -> Result<(), String> {
    let mut app = app();
    reads(&mut app, "system-bluetooth", "Not read")?;
    reads(&mut app, "system-dnd", "Not read")?;
    assert_eq!(app.screen().count("role:switch[Bluetooth]")?, 0);
    assert_eq!(app.screen().count("id:system-bluetooth-devices")?, 0);
    app.press("label:Show Bluetooth")?;
    reads(&mut app, "system-bluetooth", "Off")?;
    app.wait_for("id:system-bluetooth-devices >> text:AirPods Pro")?;
    app.wait_for("id:system-bluetooth-devices >> text:Connected")?;
    app.press("role:switch[Bluetooth]")?;
    reads(&mut app, "system-bluetooth", "On")?;
    app.press("label:Allow Focus status")?;
    reads(&mut app, "system-dnd", "Off")?;
    app.press("role:switch[Do not disturb]")?;
    reads(&mut app, "system-dnd", "On")?;
    assert_eq!(app.screen().count("text:Needs access")?, 0);
    Ok(())
}

#[test]
fn the_bluetooth_choice_is_remembered() -> Result<(), String> {
    let storage = MemoryStorage::new([("system.bluetooth".to_owned(), "shown".to_owned())]);
    let mut app = start(Some(storage));
    app.wait_for("id:system-bluetooth-devices >> text:Magic Keyboard")?;
    assert_eq!(app.screen().count("label:Show Bluetooth")?, 0);
    // Focus access is the system's to remember, not the page's.
    app.wait_for("label:Allow Focus status")?;
    Ok(())
}

#[test]
fn the_battery_drains_and_charges_on_the_clock() -> Result<(), String> {
    let mut app = app();
    reads(&mut app, "system-battery", "72%")?;
    app.run_for(Duration::from_secs(10))?;
    reads(&mut app, "system-battery", "70%")?;
    app.press("role:switch[Plugged in]")?;
    reads(&mut app, "system-battery", "70% · Charging")?;
    app.run_for(Duration::from_secs(5))?;
    reads(&mut app, "system-battery", "75% · Charging")?;
    // The ring widget shows the same source.
    app.wait_for("id:system-widget-battery")?;
    assert!(app.shows("75% · Charging"));
    Ok(())
}

#[test]
fn the_clock_advances_with_the_manual_clock() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:00:00:00")?;
    app.run_for(Duration::from_secs(65))?;
    app.wait_for("text:00:01:05")?;
    app.wait_for("text:January 1, 1970")?;
    Ok(())
}

#[test]
fn a_widget_is_added_from_the_catalog_and_removed_in_edit_mode() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:6 widgets")?;
    assert_eq!(app.screen().count("id:system-widget-network")?, 0);
    app.press("label:Add Network")?;
    app.wait_for("text:7 widgets")?;
    app.wait_for("id:system-widget-network")?;
    app.wait_for("text:Every widget is on the board")?;
    app.press("label:Edit widgets")?;
    app.press("label:Remove Clock")?;
    app.wait_for("text:6 widgets")?;
    app.wait_for_gone("id:system-widget-clock", Duration::from_secs(1))?;
    app.wait_for("label:Add Clock")?;
    Ok(())
}

#[test]
fn a_widget_moves_and_resizes_in_edit_mode() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Order: Clock M, Battery S, CPU S, Memory S, Weather M, Calendar M")?;
    assert_eq!(app.screen().count("label:Move Clock later")?, 0);
    app.press("label:Edit widgets")?;
    app.press("label:Move Clock later")?;
    app.wait_for("text:Order: Battery S, Clock M, CPU S, Memory S, Weather M, Calendar M")?;
    app.press("label:CPU size L")?;
    app.wait_for("text:Order: Battery S, Clock M, CPU L, Memory S, Weather M, Calendar M")?;
    // The clock at S drops its digital readout.
    app.press("label:Clock size S")?;
    app.wait_for_gone("id:system-clock-digital", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn a_saved_board_is_restored() -> Result<(), String> {
    let saved = r#"{"widgets":[{"kind":"Network","size":"L"},{"kind":"Clock","size":"S"}]}"#;
    let storage = MemoryStorage::new([("system.widgets".to_owned(), saved.to_owned())]);
    let mut app = start(Some(storage));
    app.wait_for("text:Order: Network L, Clock S")?;
    app.wait_for("text:2 widgets")?;
    app.wait_for("label:Add Battery")?;
    Ok(())
}

#[test]
fn the_menu_bar_item_opens_the_charts() -> Result<(), String> {
    let mut app = app();
    app.wait_for("label:Menu bar CPU")?;
    assert!(!app.shows("System load"));
    app.press("label:Menu bar CPU")?;
    app.wait_for("text:System load")?;
    app.wait_for("label:CPU load")?;
    app.wait_for("label:Memory in use")?;
    Ok(())
}

#[test]
fn the_floaters_say_where_they_run() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:The notch floater is an AppKit panel: macOS only.")?;
    app.wait_for("text:The desktop clock is a window of its own: desktops only.")?;
    assert_eq!(app.screen().count("role:switch[Desktop clock]")?, 0);
    Ok(())
}

/// The page in a macOS desktop's window, where windows of its own open.
fn desktop() -> Headless {
    nsh_starter::services::system::use_simulated_for_process();
    // As nsh.json declares: click-through windows need `overlay`.
    let overlay = nsh_engine::parse_capabilities(r#"{"windows":{"overlay":true}}"#);
    let root = windowed_root::<PageRoot>().capabilities(overlay.expect("capabilities"));
    let mut config = EngineConfig::new(root);
    config.viewport = Size::new(px(1024.0), px(3600.0));
    config.environment.os = nsh_core::platform::Os::MacOs;
    config.environment.idiom = nsh_core::platform::Idiom::Desktop;
    config.clock = Clock::manual(std::time::SystemTime::UNIX_EPOCH);
    Headless::start(config).expect("the engine starts")
}

#[test]
fn the_desktop_clock_opens_and_closes_its_own_window() -> Result<(), String> {
    let mut app = desktop();
    reads(&mut app, "system-desktop-clock", "Closed")?;
    assert!(!app.window_ids()?.contains(&"system-clock".to_owned()));
    app.press("role:switch[Desktop clock]")?;
    reads(
        &mut app,
        "system-desktop-clock",
        "Open: borderless, transparent, click-through, above other windows",
    )?;
    assert!(app.window_ids()?.contains(&"system-clock".to_owned()));
    app.wait_for("text:UTC · clicks pass through")?;
    app.press("role:switch[Desktop clock]")?;
    reads(&mut app, "system-desktop-clock", "Closed")?;
    assert!(!app.window_ids()?.contains(&"system-clock".to_owned()));
    Ok(())
}

/// The menu bar item's reading: "CPU 32%".
fn menubar_cpu(app: &Headless) -> Option<String> {
    app.screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with("CPU ") && t.ends_with('%'))
        .map(str::to_owned)
}

/// Seen to fail: `Metrics::capability` answering Supported for simulated
/// samples failed at the CPU badge; `Metrics::tick` adding nothing without
/// a sampler failed at the moving reading.
#[test]
fn the_simulated_metrics_say_so_and_move_on_the_clock() -> Result<(), String> {
    let mut app = app();
    app.wait_for("id:system-widget-cpu-source >> text:Simulated")?;
    app.wait_for("id:system-widget-memory-source >> text:Simulated")?;
    let before = menubar_cpu(&app).ok_or("no CPU reading in the menu bar")?;
    let mut seen = vec![before.clone()];
    for _ in 0..5 {
        app.run_for(Duration::from_secs(1))?;
        seen.push(menubar_cpu(&app).ok_or("the CPU reading went")?);
    }
    assert!(
        seen.iter().any(|now| *now != before),
        "the CPU stayed: {seen:?}"
    );
    app.press("label:Menu bar CPU")?;
    app.wait_for("id:system-menubar-source >> text:Simulated")?;
    app.wait_for("text:Simulated metrics, one sample a second")?;
    Ok(())
}
