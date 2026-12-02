//! The floating ui page's tests, on a manual clock: a drag moves a palette
//! and an edge drop docks it, collapse / close / reopen, the last press is
//! on top, the palettes drive the paint canvas, a saved layout comes back,
//! and at phone width the palettes are bottom sheets. On a desktop a
//! palette pops out into a window whose click-through and level switch
//! live.

use std::{sync::Arc, time::Duration};

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root, StorageBackend};
use nsh_starter::showcase::floating::floating_page;
use nsh_testing::{DragOptions, Headless, MemoryStorage, windowed_root};

#[component]
fn PageRoot() -> impl IntoElement {
    floating_page()
}

fn start(width: f32, storage: Option<Arc<MemoryStorage>>) -> Headless {
    let mut config = EngineConfig {
        viewport: Size::new(px(width), px(1600.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    };
    config.storage = storage.map(|s| s as Arc<dyn StorageBackend>);
    Headless::start(config).expect("the engine starts")
}

fn app() -> Headless {
    start(1024.0, None)
}

#[test]
fn the_page_opens_with_the_palettes_docked() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Tool palettes that float, dock and remember where they were.")?;
    app.wait_for("text:Tools: at 8, 8 · docked top left")?;
    app.wait_for("text:/^Colors: at \\d+, 8 · docked top right$/")?;
    app.wait_for("text:/^Layers: at \\d+, \\d+ · docked bottom right$/")?;
    app.wait_for("text:Front: Layers")?;
    Ok(())
}

#[test]
fn a_drag_moves_a_palette_and_clamps_it_to_the_workspace() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Tools: at 8, 8 · docked top left")?;
    app.drag(
        "id:floating-handle-tools",
        point(px(200.0), px(150.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Tools: at 208, 158")?;
    // Far past the left edge: held at the edge, where the drop docks it.
    app.drag(
        "id:floating-handle-tools",
        point(px(-600.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Tools: at 8, 158 · docked left")?;
    Ok(())
}

#[test]
fn a_drop_near_the_bottom_edge_snaps_and_docks() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Tools: at 8, 8 · docked top left")?;
    // The workspace is 520 tall and Tools 168: a drop 14 points above the
    // lowest place is within the snap distance.
    app.drag(
        "id:floating-handle-tools",
        point(px(200.0), px(330.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Tools: at 208, 344 · docked bottom")?;
    Ok(())
}

#[test]
fn a_palette_collapses_closes_and_reopens_from_the_toolbar() -> Result<(), String> {
    let mut app = app();
    app.wait_for("label:Collapse Tools")?;
    app.press("label:Collapse Tools")?;
    app.wait_for("text:Tools: at 8, 8 · docked top left · collapsed")?;
    app.press("label:Expand Tools")?;
    app.wait_for("text:Tools: at 8, 8 · docked top left")?;
    app.press("label:Close Tools")?;
    app.wait_for("text:Tools: closed")?;
    assert_eq!(app.screen().count("id:floating-panel-tools")?, 0);
    app.press("label:Toggle Tools")?;
    app.wait_for("text:Tools: at 8, 8 · docked top left")?;
    app.wait_for("id:floating-panel-tools")?;
    // Reopened, it comes back on top.
    app.wait_for("text:Front: Tools")?;
    Ok(())
}

#[test]
fn a_press_brings_a_palette_to_the_front() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Front: Layers")?;
    // A touch on the title bar that barely moves: the grant raises it.
    app.drag(
        "id:floating-handle-tools",
        point(px(2.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Front: Tools")?;
    // A press inside a palette's body counts too.
    app.press("label:Green")?;
    app.wait_for("text:Front: Colors")?;
    Ok(())
}

#[test]
fn the_palettes_choose_what_the_canvas_draws() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Pen · Indigo · on Sketch · 0 marks")?;
    app.press("label:Green")?;
    app.wait_for("text:Color: Green")?;
    app.press("label:Brush")?;
    app.press("label:Details")?;
    app.wait_for("text:Drawing on Details")?;
    app.wait_for("text:Brush · Green · on Details · 0 marks")?;
    app.drag(
        "id:floating-canvas",
        point(px(60.0), px(20.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Brush · Green · on Details · 1 marks · last in Green")?;
    // The HUD followed the pointer.
    assert!(!app.shows("x – · y –"));
    // The eraser over the same spot removes the mark.
    app.press("label:Eraser")?;
    app.drag(
        "id:floating-canvas",
        point(px(60.0), px(20.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Eraser · Green · on Details · 0 marks")?;
    Ok(())
}

#[test]
fn the_hud_counts_the_canvas_repaints() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:0 repaints/s")?;
    app.drag(
        "id:floating-canvas",
        point(px(80.0), px(40.0)),
        DragOptions::default(),
    )?;
    app.run_for(Duration::from_millis(1100))?;
    app.wait_for("text:/^[1-9]\\d* repaints\\/s$/")?;
    Ok(())
}

#[test]
fn a_saved_layout_is_where_the_palettes_open() -> Result<(), String> {
    let saved = r#"{"palettes":[{"id":"Tools","pos":{"x":300.0,"y":200.0},"dock":{"h":null,"v":null},"collapsed":true,"open":true}],"order":["Colors","Layers","Tools"]}"#;
    let storage = MemoryStorage::new([("floating.layout".to_owned(), saved.to_owned())]);
    let mut app = start(1024.0, Some(storage));
    app.wait_for("text:Tools: at 300, 200 · collapsed")?;
    app.wait_for("text:Front: Tools")?;
    // The palettes it did not name are repaired from the default.
    app.wait_for("text:/^Colors: at \\d+, 8 · docked top right$/")?;
    Ok(())
}

#[test]
fn at_phone_width_a_palette_opens_as_a_bottom_sheet() -> Result<(), String> {
    let mut app = start(390.0, None);
    app.wait_for("text:Pen · Indigo · on Sketch · 0 marks")?;
    assert_eq!(app.screen().count("id:floating-panel-colors")?, 0);
    app.press("label:Toggle Colors")?;
    app.wait_for("text:Done")?;
    app.press("label:Pink")?;
    app.wait_for("text:Pen · Pink · on Sketch · 0 marks")?;
    app.press("text:Done")?;
    app.wait_for_gone("text:Done", Duration::from_secs(2))?;
    Ok(())
}

/// The page in a macOS desktop's window, where Pop out opens windows.
fn desktop() -> Headless {
    // As nsh.json declares: click-through windows need `overlay`.
    let overlay = nsh_engine::parse_capabilities(r#"{"windows":{"overlay":true}}"#);
    let root = windowed_root::<PageRoot>().capabilities(overlay.expect("capabilities"));
    let mut config = EngineConfig::new(root);
    config.viewport = Size::new(px(1024.0), px(1600.0));
    config.environment.os = nsh_core::platform::Os::MacOs;
    config.environment.idiom = nsh_core::platform::Idiom::Desktop;
    config.clock = Clock::manual(std::time::SystemTime::UNIX_EPOCH);
    Headless::start(config).expect("the engine starts")
}

#[test]
fn a_popped_out_window_switches_click_through_and_level() -> Result<(), String> {
    let mut app = desktop();
    app.wait_for("label:Pop out Tools")?;
    app.press("label:Pop out Tools")?;
    app.wait_for("text:Tools: in its own window")?;
    assert!(app.window_ids()?.contains(&"floating-tools".to_owned()));
    app.wait_for("id:floating-windows >> text:Popped-out windows: take presses, above this app")?;
    app.press("role:switch[Click-through]")?;
    app.wait_for(
        "id:floating-windows >> text:Popped-out windows: presses pass through, above this app",
    )?;
    app.press("role:switch[Always on top]")?;
    app.wait_for(
        "id:floating-windows >> text:Popped-out windows: presses pass through, above every app",
    )?;
    // The window stays open through both changes.
    assert!(app.window_ids()?.contains(&"floating-tools".to_owned()));
    Ok(())
}

#[test]
fn a_phone_has_no_window_switches() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Front: Layers")?;
    assert_eq!(app.screen().count("role:switch[Click-through]")?, 0);
    Ok(())
}
