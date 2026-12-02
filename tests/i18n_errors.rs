//! The errors group's screens in Simplified Chinese and back: errors,
//! multiuser, native_vs_app and tutorial. One test, since `rust-i18n`'s
//! locale is one value for the whole process.
//!
//! Seen to fail: the errors screen's `errors.retry.load` dropped from
//! `i18n/errors.zh-CN.yml` failed at `加载报表`.

use std::time::SystemTime;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::store::locale::set_app_locale;
use nsh_testing::{Headless, MemoryStorage};

/// Two buttons that switch the app's language, beside the page under test.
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
fn ErrorsRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::errors::errors_page())
}

#[component]
fn MultiuserRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::multiuser::multiuser_page())
}

#[component]
fn TutorialRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::tutorial::tutorial_page())
}

#[component]
fn NativeVsAppRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(switches())
        .child(nsh_starter::showcase::native_vs_app::native_vs_app_page())
}

fn start(root: Root, height: f32) -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(height)),
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        // The language choice is saved to the config: keep it in memory.
        storage: Some(MemoryStorage::new([])),
        ..EngineConfig::new(root)
    })
    .expect("the engine starts")
}

/// Switches to Chinese, waits for `zh`, back to English, waits for `en`.
fn round_trip(app: &mut Headless, zh: &[&str], en: &[&str]) -> Result<(), String> {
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

#[test]
fn the_screens_switch_to_chinese_and_back() -> Result<(), String> {
    let mut errors = start(Root::of::<ErrorsRoot>(), 1600.0);
    round_trip(
        &mut errors,
        &[
            "触发各种错误，看每个界面如何处理。",
            "应用错误横幅",
            "加载报表",
            "没有排队的错误",
            "尚未触发任何错误。",
        ],
        &[
            "Raise every kind of error and watch each surface handle it.",
            "App error banner",
            "Load report",
            "No errors queued",
            "Nothing raised yet.",
        ],
    )?;
    drop(errors);

    let mut multiuser = start(Root::of::<MultiuserRoot>(), 2400.0);
    round_trip(
        &mut multiuser,
        &[
            "共享白板：实时协作者、光标和无冲突编辑。",
            "运行冲突演示",
            "网络",
            "全部 4 个副本一致",
            "实时同步",
        ],
        &[
            "A shared whiteboard with live peers, cursors and conflict-free edits.",
            "Run conflict demo",
            "Network",
            "All 4 replicas agree",
            "Live sync",
        ],
    )?;
    drop(multiuser);

    // The tour starts on the page's first layout: its callout is up.
    let mut tutorial = start(Root::of::<TutorialRoot>(), 800.0);
    round_trip(
        &mut tutorial,
        &["第 1 步，共 6 步", "搜索一切", "下一步", "跳过", "收入"],
        &[
            "Step 1 of 6",
            "Search everything",
            "Next",
            "Skip",
            "Revenue",
        ],
    )?;
    drop(tutorial);

    let mut native = start(Root::of::<NativeVsAppRoot>(), 1600.0);
    round_trip(
        &mut native,
        &[
            "左边是应用自己的控件，右边是系统控件，二者共享同一个值。改动任意一边，两边都会跟着变。",
            "开关",
            "复选框",
            "应用",
            "系统",
        ],
        &[
            "The app's control on the left, the system's on the right, sharing one value. Change either and both follow.",
            "Switch",
            "Checkbox",
            "App",
            "System",
        ],
    )?;
    Ok(())
}
