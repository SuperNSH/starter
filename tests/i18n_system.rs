//! The system, forms, lists and data screens in Simplified Chinese: each
//! starts headless, switches to zh-CN, shows its translated strings, and
//! reads English again after switching back.
//!
//! Seen to fail: dropping `system.bluetooth.ask` from
//! `i18n/system.zh-CN.yml` failed at the Chinese button label.

use std::time::{Duration, SystemTime};

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::store::locale::set_app_locale;
use nsh_testing::{Headless, MemoryStorage};

/// The two language switches a test presses: the locale signal is set on
/// the engine's thread, as a real language picker sets it.
fn switches() -> View {
    view()
        .flex_row()
        .child(
            nsh_base::button()
                .test_id("to-zh")
                .on_press(|| set_app_locale("zh-CN"))
                .child(text("zh")),
        )
        .child(
            nsh_base::button()
                .test_id("to-en")
                .on_press(|| set_app_locale("en"))
                .child(text("en")),
        )
}

#[component]
fn FormsRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::forms::forms_page())
}

#[component]
fn ListsRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::lists::lists_page())
}

#[component]
fn DataRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::data::data_devtools_page())
}

#[component]
fn SystemRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::system::system_page())
}

fn start(root: Root) -> Headless {
    let config = EngineConfig {
        // Tall, so the system page's sections all lay out at once.
        viewport: Size::new(px(1024.0), px(3600.0)),
        clock: Clock::manual(SystemTime::UNIX_EPOCH + Duration::from_secs(1_793_188_800)),
        storage: Some(MemoryStorage::new([])),
        ..EngineConfig::new(root)
    };
    let mut app = Headless::start(config).expect("the engine starts");
    app.first_render().expect("a first frame");
    app
}

/// Switches to `code` (`zh` or `en`), then waits for every text in `texts`.
fn reads(app: &mut Headless, code: &str, texts: &[&str]) -> Result<(), String> {
    app.press(&format!("id:to-{code}"))?;
    for text in texts {
        app.wait_for(&format!("text:{text}"))?;
    }
    Ok(())
}

/// One test, in order: `rust-i18n`'s locale is one value for the process.
#[test]
fn the_screens_read_in_chinese_and_back_in_english() -> Result<(), String> {
    let mut forms = start(Root::of::<FormsRoot>());
    reads(
        &mut forms,
        "zh",
        &["账户", "个人资料", "创建账户", "我接受条款"],
    )?;
    reads(
        &mut forms,
        "en",
        &["Account", "Profile", "Create account", "I accept the terms"],
    )?;
    drop(forms);

    let mut lists = start(Root::of::<ListsRoot>());
    reads(&mut lists, "zh", &["最近订单", "通讯录", "待处理"])?;
    lists.press("id:lists-tab-calendar")?;
    reads(
        &mut lists,
        "zh",
        &["2026年11月", "已选择 2026-11-12。周末不可选。"],
    )?;
    reads(
        &mut lists,
        "en",
        &["November 2026", "Selected 2026-11-12. Weekends are off."],
    )?;
    lists.press("id:lists-tab-orders")?;
    reads(&mut lists, "en", &["Recent orders", "Directory", "Pending"])?;
    drop(lists);

    let mut data = start(Root::of::<DataRoot>());
    reads(&mut data, "zh", &["模拟 API", "查询缓存", "延迟", "从不"])?;
    reads(
        &mut data,
        "en",
        &["Fake API", "Query cache", "Latency", "Never"],
    )?;
    drop(data);

    // Never the machine's own volume, brightness or radios.
    nsh_starter::services::system::use_simulated_for_process();
    let mut system = start(Root::of::<SystemRoot>());
    reads(
        &mut system,
        "zh",
        &["控制", "小组件", "需要授权", "显示蓝牙"],
    )?;
    reads(
        &mut system,
        "en",
        &["Controls", "Widgets", "Needs access", "Show Bluetooth"],
    )?;
    drop(system);
    Ok(())
}
