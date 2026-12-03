use std::time::{Duration, SystemTime};

use nsh_core::{ImageData, picker::PickedFile, prelude::*};
use nsh_engine::{Clock, Edges, EngineConfig, EnvironmentPins, Points, Root};
use nsh_testing::Headless;

#[component]
fn PlatformRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(nsh_starter::showcase::platform::platform_page())
}

#[component]
fn DeviceRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(nsh_starter::showcase::platform::platform_device_page())
}

fn start<C: Component<Props = ()>>() -> Headless {
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        ui_sets: vec![nsh_extra::registry()],
        ..EngineConfig::new(Root::of::<C>())
    };
    let mut app = Headless::start(config).unwrap();
    app.first_render().unwrap();
    app
}

fn pinned<C: Component<Props = ()>>() -> Headless {
    let safe = Edges {
        top: Points(47.0),
        right: Points(0.0),
        bottom: Points(34.0),
        left: Points(0.0),
    };
    let mut pins = EnvironmentPins::default();
    pins.safe_area = Some(safe);
    let mut config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        pinned: pins,
        ..EngineConfig::new(Root::of::<C>())
    };
    config.environment.safe_area = safe;
    let mut app = Headless::start(config).unwrap();
    app.first_render().unwrap();
    app
}

#[test]
fn locale_switch_re_renders_strings() -> Result<(), String> {
    let mut app = start::<PlatformRoot>();
    app.wait_for("Clipboard")?;
    app.press("中文")?;
    app.wait_for("剪贴板")?;
    app.wait_for("当前: zh-CN")?;
    rust_i18n::set_locale("en");
    Ok(())
}

#[test]
fn clipboard_roundtrips_through_the_ui() -> Result<(), String> {
    let mut app = start::<PlatformRoot>();
    app.wait_for("id:platform-clipboard-copy")?;
    app.type_text("id:platform-clipboard-draft", "Buy milk")?;
    app.press("id:platform-clipboard-copy")?;
    assert_eq!(app.screen().clipboard(), Some("Buy milk"));
    app.clear("id:platform-clipboard-draft")?;
    app.press("id:platform-clipboard-paste")?;
    app.wait_until(
        "the field pastes the copied text back",
        Duration::from_secs(2),
        |screen| {
            screen
                .input_text("id:platform-clipboard-draft")
                .ok()
                .flatten()
                == Some("Buy milk")
        },
    )?;
    Ok(())
}

#[test]
fn device_page_renders_its_sections() -> Result<(), String> {
    let mut app = pinned::<DeviceRoot>();
    app.wait_for("47 pt")?;
    assert!(app.shows("34 pt"));
    assert_eq!(app.screen().count("id:platform-device-model")?, 1);
    Ok(())
}

#[test]
fn picker_shows_the_picked_file_name() -> Result<(), String> {
    let mut app = start::<PlatformRoot>();
    app.wait_for("id:platform-picker-pick")?;
    app.on_pick(move |_| {
        vec![PickedFile::new(
            "trail-photo.jpg",
            "image/jpeg",
            ImageData::new(vec![0xFF, 0xD8, 0xFF, 0xE0]),
        )]
    });
    app.press("id:platform-picker-pick")?;
    app.wait_for("trail-photo.jpg · image/jpeg")?;
    Ok(())
}

#[test]
fn speech_transcribes_a_heard_phrase() -> Result<(), String> {
    let mut app = start::<PlatformRoot>();
    app.wait_for("id:platform-speech-start")?;
    app.press("id:platform-speech-start")?;
    app.call_fake("nsh-extra/speech", "hear", &["hello nsh".into()])?;
    app.call_fake("nsh-extra/speech", "end", &[])?;
    app.wait_for("hello nsh")?;
    Ok(())
}

#[test]
fn notifications_report_a_platform_that_shows_none() -> Result<(), String> {
    let mut app = start::<PlatformRoot>();
    app.wait_for("text:Notifications unavailable here")?;
    app.press("id:platform-notifications-send")?;
    app.wait_for("text:The system took none")?;
    app.wait_for("text:1 unread")?;
    app.wait_for("text:/shown as a toast/")?;
    app.press("id:platform-notifications-send")?;
    app.wait_for("text:2 unread")?;
    app.press("id:platform-inbox-read")?;
    app.wait_for("text:0 unread")?;
    app.press("id:platform-inbox-clear")?;
    app.wait_for("text:Nothing in the inbox yet.")?;
    Ok(())
}

#[test]
fn keyboard_height_updates_the_page() -> Result<(), String> {
    let mut app = start::<PlatformRoot>();
    app.wait_for("id:platform-keyboard-draft")?;
    app.set_environment("keyboard", |environment| {
        environment.keyboard_height = Points(320.0)
    })?;
    app.wait_for("320 pt")?;
    app.type_text("id:platform-keyboard-draft", "still visible")?;
    app.wait_for("still visible")?;
    Ok(())
}
