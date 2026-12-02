//! The gallery's first sections in Simplified Chinese and back. One test,
//! since `rust-i18n`'s locale is one value for the whole process.
//!
//! Seen to fail: `gallery.native.presses` dropped from
//! `i18n/gallery-1.zh-CN.yml` failed at `原生按钮按下次数：0`.

use std::time::SystemTime;

use nsh_core::prelude::*;
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::gallery::gallery_page;
use nsh_starter::store::locale::set_app_locale;
use nsh_testing::{Headless, MemoryStorage};

/// Two buttons that switch the app's language, above the gallery.
fn switches() -> impl IntoElement {
    view()
        .flex_row()
        .child(
            nsh_base::button()
                .test_id("lang-zh")
                .on_press(|| set_app_locale("zh-CN"))
                .child(text("zh")),
        )
        .child(
            nsh_base::button()
                .test_id("lang-en")
                .on_press(|| set_app_locale("en"))
                .child(text("en")),
        )
}

#[component]
fn GalleryRoot() -> impl IntoElement {
    view().flex_1().child(switches()).child(gallery_page())
}

fn start() -> Headless {
    Headless::start(EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        // The language choice is saved to the config: keep it in memory.
        storage: Some(MemoryStorage::new([])),
        ..EngineConfig::new(Root::of::<GalleryRoot>())
    })
    .expect("the engine starts")
}

#[test]
fn the_gallery_switches_to_chinese_and_back() -> Result<(), String> {
    let mut app = start();
    let en = [
        "Primary pressed 0 times",
        "Native presses: 0",
        "Airplane mode off · range Week",
        "Wi-Fi is on",
        "Showing Overview",
    ];
    let zh = [
        "主要按钮已按下 0 次",
        "原生按钮按下次数：0",
        "飞行模式关 · 范围：周",
        "Wi-Fi 已开启",
        "正在显示概览",
    ];
    for line in en {
        app.wait_for(&format!("text:{line}"))?;
    }
    app.press("id:lang-zh")?;
    for line in zh {
        app.wait_for(&format!("text:{line}"))?;
    }
    app.press("id:lang-en")?;
    for line in en {
        app.wait_for(&format!("text:{line}"))?;
    }
    Ok(())
}
