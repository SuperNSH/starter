use std::time::Duration;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::canvas::canvas_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn CanvasRoot() -> impl IntoElement {
    canvas_page()
}

fn app() -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(390.0), px(3200.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<CanvasRoot>())
    })
    .expect("the engine starts")
}

fn tick_of(app: &mut Headless) -> Option<u32> {
    app.screen()
        .texts()
        .into_iter()
        .find_map(|t| t.strip_prefix("tick ")?.parse().ok())
}

#[test]
fn a_dragged_stroke_stays_and_undo_removes_it() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^0 strokes/")?;
    app.drag(
        "id:sketch",
        point(px(90.0), px(50.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^1 strokes/")?;
    app.press("text:Undo")?;
    app.wait_for("text:/^0 strokes/")?;
    Ok(())
}

#[test]
fn the_drawing_survives_a_re_layout() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Sketch")?;
    app.drag(
        "id:sketch",
        point(px(40.0), px(30.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^1 strokes/")?;
    app.set_viewport(Size::new(px(760.0), px(3200.0)))?;
    app.wait_for("text:/^1 strokes/")?;
    assert_eq!(app.screen().count("text:/^1 strokes/")?, 1);
    Ok(())
}

#[test]
fn the_charts_redraw_when_the_data_changes() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^batch #7 ·/")?;
    app.press("text:New data")?;
    app.wait_for("text:/^batch #8 ·/")?;
    Ok(())
}

#[test]
fn the_frame_loop_advances_on_the_manual_clock_and_a_pause_holds_it() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^tick /")?;
    app.press("id:sim-toggle >> text:Pause")?;
    app.press("id:frame-loop-reset >> text:Reset")?;
    app.wait_for("text:tick 0")?;
    app.press("id:sim-toggle >> text:Play")?;
    app.run_for(Duration::from_millis(1000))?;
    let played = tick_of(&mut app).unwrap_or_else(|| panic!("the tick readout is on screen"));
    assert!(played >= 25, "a second of clock ticks the loop: {played}");
    app.press("id:sim-toggle >> text:Pause")?;
    app.run_for(Duration::from_millis(1000))?;
    let paused = tick_of(&mut app).unwrap_or_else(|| panic!("the tick readout is on screen"));
    assert_eq!(paused, played, "a paused loop holds its tick");
    Ok(())
}

#[test]
fn the_shader_compiles_and_its_children_draw_over_it() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Aurora — WGSL over this box")?;
    assert!(!app.shows("Shader unavailable"));
    app.press("id:shader-pause >> text:Pause")?;
    app.wait_for("text:Resume")?;
    Ok(())
}

#[test]
fn posting_to_the_web_view_page_records_the_message() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Post to the page")?;
    app.press("id:post-to-page >> text:Post to the page")?;
    app.wait_for("text:hi #1")?;
    Ok(())
}

#[test]
fn the_world_board_pans_zooms_and_selects_a_node_at_zoom() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^world 100% · pan 0, 0$/")?;
    app.drag(
        "id:world-board",
        point(px(60.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^world 100% · pan 60, 0$/")?;
    app.press("text:Zoom in")?;
    app.wait_for("text:/^world 125% · pan 75, 0$/")?;
    app.drag(
        "id:world-board",
        point(px(-100.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^center 20, 0 · under: Notes$/")?;
    app.press("text:Zoom in")?;
    app.wait_for("text:/^world 156% · pan -31, 0$/")?;
    app.wait_for("text:/^center 20, 0 · under: Notes$/")?;
    app.drag(
        "id:world-board",
        point(px(30.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^selected: Notes · 89, 0$/")?;
    Ok(())
}

#[test]
fn zooming_past_the_limit_keeps_the_center_on_its_world_point() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^world 100% · pan 0, 0$/")?;
    app.drag(
        "id:world-board",
        point(px(60.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^center -60, 0 /")?;
    for _ in 0..7 {
        app.press("text:Zoom in")?;
    }
    app.wait_for("text:/^world 400% /")?;
    app.wait_for("text:/^center -60, 0 /")?;
    Ok(())
}

fn peer_tick_of(app: &mut Headless) -> Option<u32> {
    app.screen().texts().into_iter().find_map(|t| {
        if !t.contains("demo peers") {
            return None;
        }
        let ix = t.rfind("· tick ")?;
        t[ix + "· tick ".len()..].parse().ok()
    })
}

fn field_tick_of(app: &mut Headless) -> Option<u32> {
    app.screen()
        .texts()
        .into_iter()
        .find_map(|t| t.strip_prefix("48 dots · tick ")?.parse().ok())
}

#[test]
fn the_shape_editor_selects_moves_and_resizes() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:selected bounds: none")?;
    app.drag(
        "id:shape-edit",
        point(px(40.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:selected bounds: 54, 90 · 150 × 84")?;
    app.drag(
        "id:shape-edit",
        point(px(0.0), px(18.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:selected bounds: 54, 108 · 150 × 84")?;
    app.drag(
        "id:shape-edit",
        point(px(-40.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:selected bounds: 14, 108 · 150 × 84")?;
    app.drag(
        "id:shape-edit",
        point(px(40.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:selected bounds: 14, 108 · 190 × 84")?;
    app.press("id:shape-edit-reset >> text:Reset")?;
    app.wait_for("text:selected bounds: none")?;
    Ok(())
}

#[test]
fn a_drag_off_the_bezier_handles_scrolls_the_page() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:c1 164, 120 · c2 250, 190")?;
    app.drag(
        "id:bezier",
        point(px(80.0), px(0.0)),
        DragOptions::default(),
    )?;
    let top = |app: &Headless| {
        let layout = app.screen().layout("id:bezier").ok().flatten();
        layout.map(|l| l.bounds.origin.y.0)
    };
    let before = top(&app);
    let readout = app
        .screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with("c1 "));
    let readout = readout.map(str::to_owned);
    app.drag(
        "id:bezier",
        point(px(0.0), px(-150.0)),
        DragOptions::default(),
    )?;
    assert_ne!(top(&app), before, "the page scrolled under the finger");
    let after = app
        .screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with("c1 "));
    assert_eq!(after.map(str::to_owned), readout);
    Ok(())
}

#[test]
fn the_bezier_editor_drags_a_control_point_and_reset_restores_it() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:c1 164, 120 · c2 250, 190")?;
    app.drag(
        "id:bezier",
        point(px(30.0), px(-20.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:c1 194, 100 · c2 250, 190")?;
    app.press("id:bezier-reset >> text:Reset")?;
    app.wait_for("text:c1 164, 120 · c2 250, 190")?;
    Ok(())
}

#[test]
fn the_node_graph_moves_a_node_and_marquee_selects_two() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:0 selected")?;
    app.drag(
        "id:node-graph",
        point(px(30.0), px(10.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:1 selected")?;
    app.wait_for("text:first node 146, 130")?;
    app.drag(
        "id:node-graph",
        point(px(-100.0), px(40.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:first node 46, 170")?;
    app.drag(
        "id:node-graph",
        point(px(180.0), px(-80.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:2 selected")?;
    app.press("id:node-graph-reset >> text:Reset")?;
    app.wait_for("text:0 selected")?;
    app.wait_for("text:first node 116, 120")?;
    Ok(())
}

#[test]
fn the_particle_field_advances_on_the_clock_and_a_pause_holds_it() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^48 dots · tick /")?;
    app.press("id:particles-toggle >> text:Pause")?;
    app.press("id:particles-reset >> text:Reset")?;
    app.wait_for("text:48 dots · tick 0")?;
    app.press("id:particles-toggle >> text:Play")?;
    app.run_for(Duration::from_millis(1000))?;
    let played =
        field_tick_of(&mut app).unwrap_or_else(|| panic!("the field readout is on screen"));
    assert!(played >= 25, "a second of clock ticks the field: {played}");
    app.press("id:particles-toggle >> text:Pause")?;
    app.run_for(Duration::from_millis(1000))?;
    let paused =
        field_tick_of(&mut app).unwrap_or_else(|| panic!("the field readout is on screen"));
    assert_eq!(paused, played, "a paused field holds its tick");
    Ok(())
}

#[test]
fn the_text_and_image_specimens_draw_and_report_their_canvas() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:glyphs shape through the engine; the rules mark their baselines")?;
    app.wait_for("text:/^128 × 64 drawn at 1×, 2× and as a right-half crop · canvas \\d+ × 300$/")?;
    Ok(())
}

#[test]
fn the_shared_board_peers_ride_the_clock_and_a_drag_selects_a_card() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^2 demo peers orbit the board; peer 1 nudges its card · tick /")?;
    app.drag(
        "id:collab-board",
        point(px(25.0), px(10.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:selected: Plan")?;
    app.run_for(Duration::from_millis(2000))?;
    let moved = peer_tick_of(&mut app).unwrap_or_else(|| panic!("the peers readout is on screen"));
    assert!(moved >= 30, "two seconds of clock move the peers: {moved}");
    Ok(())
}
