//! The gallery's own strings follow the app language: switched to
//! Simplified Chinese they redraw in place, and back in English again.
//! One test: the locale is one value for the whole process.

use std::time::SystemTime;

use nsh_core::prelude::*;
use nsh_engine::{Clock, EngineConfig};
use nsh_starter::showcase::gallery::gallery_page;
use nsh_starter::store::locale::set_app_locale;
use nsh_starter::ui::button;
use nsh_testing::Headless;

/// The gallery under two buttons that switch the language: a switch runs
/// on the engine thread, where the strings' signal lives.
#[component]
fn GalleryRoot() -> impl IntoElement {
    let switch = |code: &'static str| {
        button::button(code, move || set_app_locale(code)).test_id(&format!("to-{code}"))
    };
    view()
        .flex_1()
        .child(view().flex_row().child(switch("en")).child(switch("zh-CN")))
        .child(gallery_page())
}

fn start() -> Headless {
    Headless::start(EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<GalleryRoot>())
    })
    .unwrap()
}

#[test]
fn the_gallery_redraws_in_the_chosen_language() -> Result<(), String> {
    let mut app = start();
    app.wait_for("id:to-en")?;
    app.press("id:to-en")?;
    app.wait_for("text:Page 2 of 12")?;
    app.wait_for("text:Tab: Account")?;

    app.press("id:to-zh-CN")?;
    // A page line, a chip, a template with a value, the toolbar's line and a
    // wrapper that takes its text once (the palette, made again).
    app.wait_for("text:第 2 页，共 12 页")?;
    app.wait_for("role:button[工具栏]")?;
    app.wait_for("text:标签页：账户")?;
    app.wait_for("text:评分 3/5")?;
    app.wait_for("text:就绪 · 字体 inter · 市场 all")?;
    app.wait_for("text:输入命令…")?;

    app.press("id:to-en")?;
    app.wait_for("text:Page 2 of 12")?;
    app.wait_for("role:button[Toolbar]")?;
    app.wait_for("text:Tab: Account")?;
    app.wait_for("text:Rated 3 of 5")?;
    app.wait_for("text:Ready · font inter · market all")?;
    app.wait_for("text:Type a command…")?;
    Ok(())
}
