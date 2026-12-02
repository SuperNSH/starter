//! The overlays, query lab, floating UI and remote screen pages in zh-CN:
//! each page switches to Chinese and back, its strings following live.
//!
//! The locale is process-wide, so every switch lives in the one test.
//! Not yet run or seen to fail: dropping `overlays.dialog.open` from
//! `overlays.zh-CN.yml` should leave the English fallback and fail it.

use std::time::Duration;

use nsh_core::{
    Size,
    platform::{Idiom, Os},
    prelude::*,
};
use nsh_engine::{Clock, EngineConfig};
use nsh_starter::showcase::{
    floating::floating_page, overlays::overlays_page, query_lab::query_lab_page,
    remote_screen::remote_screen_page,
};
use nsh_starter::store::locale::set_app_locale;
use nsh_testing::{Headless, windowed_root};

/// The two buttons that switch the language from inside the engine, where
/// the locale's signal lives, above `page`.
fn switcher(page: AnyElement) -> impl IntoElement {
    view()
        .flex_1()
        .child(
            view()
                .flex_row()
                .child(
                    view()
                        .test_id("to-zh")
                        .label("To Chinese")
                        .on_press(|| set_app_locale("zh-CN"))
                        .child(text("zh")),
                )
                .child(
                    view()
                        .test_id("to-en")
                        .label("To English")
                        .on_press(|| set_app_locale("en"))
                        .child(text("en")),
                ),
        )
        .child(page)
}

#[component]
fn OverlaysRoot() -> impl IntoElement {
    switcher(overlays_page().into_element())
}

#[component]
fn QueryLabRoot() -> impl IntoElement {
    switcher(query_lab_page().into_element())
}

#[component]
fn FloatingRoot() -> impl IntoElement {
    switcher(floating_page().into_element())
}

#[component]
fn RemoteScreenRoot() -> impl IntoElement {
    switcher(remote_screen_page().into_element())
}

/// A tall desktop window on the manual clock, so page headings draw.
fn start<C: Component + Default + 'static>() -> Headless
where
    C::Props: Default,
{
    let mut config = EngineConfig {
        viewport: Size::new(px(1280.0), px(4000.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(windowed_root::<C>())
    };
    config.environment.os = Os::MacOs;
    config.environment.idiom = Idiom::Desktop;
    Headless::start(config).expect("the engine starts")
}

/// Switches `app` to Chinese and waits for `zh`, then back to English and
/// waits for `en`, the Chinese gone.
fn round_trip(app: &mut Headless, zh: &[&str], en: &[&str]) -> Result<(), String> {
    for line in en {
        app.wait_for(&format!("text:{line}"))?;
    }
    app.press("id:to-zh")?;
    for line in zh {
        app.wait_for(&format!("text:{line}"))?;
    }
    app.press("id:to-en")?;
    for line in en {
        app.wait_for(&format!("text:{line}"))?;
    }
    app.wait_for_gone(&format!("text:{}", zh[0]), Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn the_pages_switch_to_chinese_and_back() -> Result<(), String> {
    let mut app = start::<OverlaysRoot>();
    round_trip(
        &mut app,
        &["重命名文件…", "警告对话框", "尚无警告"],
        &["Rename file…", "Alert dialog", "No alert yet"],
    )?;
    drop(app);

    let mut app = start::<QueryLabRoot>();
    round_trip(
        &mut app,
        &["过期时间与重新获取", "带退避的重试"],
        &["Stale time and refetch", "Retries with backoff"],
    )?;
    drop(app);

    let mut app = start::<FloatingRoot>();
    round_trip(
        &mut app,
        &["工作区", "重置布局"],
        &["Workspace", "Reset layout"],
    )?;
    drop(app);

    let mut app = start::<RemoteScreenRoot>();
    round_trip(&mut app, &["分发状态"], &["Delivery status"])?;
    Ok(())
}
