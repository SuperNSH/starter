//! The canvas group's screens in Chinese: each screen starts headless, the
//! language switches to zh-CN and its labels redraw translated, then it
//! switches back and the English returns. One test, because the language
//! is one value for the whole process.
//!
//! Seen to fail: dropping `canvas.sketch.title` from the zh-CN file failed
//! at the canvas screen's wait for its Chinese heading.

use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::SystemTime;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::{
    ai_chat::ai_chat_page, canvas::canvas_page, image_editor::image_editor_page,
    infinite_canvas::infinite_canvas_page, music::music_page, shaders::shaders_page,
};
use nsh_starter::store::locale;
use nsh_testing::{Headless, MemoryStorage};

/// The screen the root shows, an index into `SCREENS`.
static SCREEN: AtomicUsize = AtomicUsize::new(0);

/// Each screen with an English text it shows and the Chinese that
/// replaces it.
const SCREENS: [(&str, &[(&str, &str)]); 6] = [
    ("canvas", &[("Sketch", "手绘"), ("New data", "新数据")]),
    (
        "image_editor",
        &[("Adjustments", "调整"), ("Open image", "打开图片")],
    ),
    ("ai_chat", &[("How can I help?", "有什么可以帮你？")]),
    ("music", &[("Up next", "接下来播放"), ("Albums", "专辑")]),
    ("infinite_canvas", &[("Random note", "随机便签")]),
    ("shaders", &[("Shader lab", "着色器实验室")]),
];

/// The screen under test, with two switches that run inside the engine,
/// where the language signal lives.
#[component]
fn ScreenRoot() -> impl IntoElement {
    let page = match SCREEN.load(Ordering::SeqCst) {
        0 => canvas_page().into_element(),
        1 => image_editor_page().into_element(),
        2 => ai_chat_page().into_element(),
        3 => music_page().into_element(),
        4 => infinite_canvas_page().into_element(),
        _ => shaders_page().into_element(),
    };
    view()
        .flex_1()
        .child(
            view()
                .flex_row()
                .child(
                    nsh_base::button()
                        .test_id("to-zh")
                        .on_press(|_: &()| locale::set_app_locale("zh-CN"))
                        .child(text("zh")),
                )
                .child(
                    nsh_base::button()
                        .test_id("to-en")
                        .on_press(|_: &()| locale::set_app_locale("en"))
                        .child(text("en")),
                ),
        )
        .child(page)
}

fn start() -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(3200.0)),
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(MemoryStorage::new([])),
        ..EngineConfig::new(Root::of::<ScreenRoot>())
    })
    .expect("the engine starts")
}

#[test]
fn the_canvas_screens_switch_to_chinese_and_back() -> Result<(), String> {
    for (i, (name, texts)) in SCREENS.iter().enumerate() {
        SCREEN.store(i, Ordering::SeqCst);
        let mut app = start();
        let check = |app: &mut Headless, chinese: bool| {
            texts.iter().try_for_each(|pair| {
                app.wait_for(&format!("text:{}", if chinese { pair.1 } else { pair.0 }))
                    .map_err(|e| format!("{name}: {e}"))
            })
        };
        check(&mut app, false)?;
        app.press("id:to-zh")?;
        let chinese = check(&mut app, true);
        // Back to English before any failure returns: the language is
        // process-wide.
        app.press("id:to-en")?;
        chinese?;
        check(&mut app, false)?;
    }
    Ok(())
}
