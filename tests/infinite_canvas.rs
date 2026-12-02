//! The infinite canvas page's tests, on a manual clock: the size picker,
//! panning by drag and by keys, the zoom buttons and the wheel, culling,
//! the tap that selects a note into the editor, delete, add, the minimap
//! jump, the fly-to that steps on the clock, and the HUD toggle.

use std::time::Duration;

use nsh_core::{Size, platform::Os, prelude::*};
use nsh_engine::{Clock, EngineConfig};
use nsh_starter::showcase::infinite_canvas::infinite_canvas_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    infinite_canvas_page()
}

/// A desktop window on Linux, where a focused view hears its keys.
fn app() -> Headless {
    let mut config = EngineConfig {
        viewport: Size::new(px(1024.0), px(768.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<PageRoot>())
    };
    config.environment.os = Os::Linux;
    config.environment.idiom = nsh_core::platform::Idiom::Desktop;
    let mut app = Headless::start(config).expect("the engine starts");
    app.wait_for("id:ic-count").expect("the HUD shows");
    app
}

/// The first text on screen `matches` accepts.
fn readout(app: &Headless, matches: impl Fn(&str) -> bool) -> String {
    app.screen()
        .texts()
        .into_iter()
        .find(|t| matches(t))
        .unwrap_or_else(|| panic!("no such readout on screen"))
        .to_owned()
}

/// The HUD's note and visible counts.
fn counts(app: &Headless) -> (usize, usize) {
    let line = readout(app, |t| t.ends_with(" visible")).replace(',', "");
    let mut nums = line
        .split(|c: char| !c.is_ascii_digit())
        .filter(|s| !s.is_empty())
        .map(|s| s.parse::<usize>().unwrap_or(0));
    (nums.next().unwrap_or(0), nums.next().unwrap_or(0))
}

fn center(app: &Headless) -> String {
    readout(app, |t| t.starts_with("center "))
}

#[test]
fn the_size_picker_switches_the_field() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^5,000 notes · /")?;
    app.press("text:20k")?;
    app.wait_for("text:/^20,000 notes · /")?;
    app.press("text:1k")?;
    app.wait_for("text:/^1,000 notes · /")?;
    Ok(())
}

#[test]
fn a_drag_on_the_empty_board_pans() -> Result<(), String> {
    let mut app = app();
    // The view opens on the origin, which the field leaves clear.
    app.wait_for("text:center 0, 0")?;
    app.drag(
        "id:ic-board",
        point(px(120.0), px(-40.0)),
        DragOptions::default(),
    )?;
    // The world moved with the finger: the center is now up-left of it,
    // by the drag over the 64 % zoom (-120 / 0.64, 40 / 0.64).
    app.wait_for("text:center -188, 63")?;
    assert_eq!(
        app.screen().count("id:ic-editor")?,
        0,
        "a pan selects nothing"
    );
    Ok(())
}

#[test]
fn the_zoom_buttons_step_the_zoom_and_reset_returns_home() -> Result<(), String> {
    let mut app = app();
    // Home is 64 %: four clusters' cards in view at once.
    app.wait_for("text:64%")?;
    app.press("label:Zoom in")?;
    app.wait_for("text:80%")?;
    app.wait_for("text:LOD cards · zoom 80%")?;
    // Zooming far out drops the detail to titles, then to dots.
    app.press("label:Zoom out")?;
    app.press("label:Zoom out")?;
    app.wait_for("text:LOD titles · zoom 51%")?;
    for _ in 0..4 {
        app.press("label:Zoom out")?;
    }
    app.wait_for("text:/^LOD dots/")?;
    app.press("label:Reset view")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:LOD cards · zoom 64%")?;
    Ok(())
}

#[test]
fn culling_draws_only_the_visible_notes_and_fit_shows_them_all() -> Result<(), String> {
    let mut app = app();
    let (total, visible) = counts(&app);
    assert_eq!(total, 5_000);
    assert!(
        visible > 0 && visible < total,
        "{visible} of {total} drawn at home"
    );
    app.press("label:Fit all")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:/^LOD dots/")?;
    let (_, all) = counts(&app);
    assert_eq!(all, total, "fit all draws every note");
    Ok(())
}

#[test]
fn fit_all_shows_every_note_of_the_largest_field() -> Result<(), String> {
    let mut app = app();
    app.press("text:20k")?;
    app.wait_for("text:/^20,000 notes · /")?;
    app.press("label:Fit all")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:/^LOD dots/")?;
    assert_eq!(counts(&app), (20_000, 20_000), "fit all draws every note");
    Ok(())
}

#[test]
fn a_tap_selects_a_note_into_the_editor_and_delete_removes_it() -> Result<(), String> {
    let mut app = app();
    // A tap on the empty origin selects nothing.
    app.press("id:ic-board")?;
    assert_eq!(app.screen().count("id:ic-editor")?, 0);
    // Fly to a note: the camera centers on it, stepping on the clock.
    app.press("text:Random note")?;
    app.run_for(Duration::from_millis(200))?;
    assert!(center(&app).ends_with("· flying"), "{}", center(&app));
    app.run_for(Duration::from_secs(1))?;
    assert!(!center(&app).contains("flying"));
    app.press("id:ic-board")?;
    app.wait_for("id:ic-editor")?;
    app.wait_for("text:/^Note #\\d+$/")?;
    let title = app
        .screen()
        .input_text("id:ic-title")?
        .unwrap_or_default()
        .to_owned();
    assert!(title.contains(' '), "a generated title: {title:?}");
    // Renaming writes through to the note.
    app.type_text("id:ic-title", " v2")?;
    let renamed = app
        .screen()
        .input_text("id:ic-title")?
        .unwrap_or_default()
        .to_owned();
    assert!(renamed.ends_with("v2"), "{renamed:?}");
    // The board took the focus with the tap: Delete removes the note.
    app.press("id:ic-board")?;
    app.press_key("delete")?;
    app.wait_for("text:/^4,999 notes · /")?;
    assert_eq!(app.screen().count("id:ic-editor")?, 0);
    Ok(())
}

#[test]
fn a_double_tap_and_the_button_add_notes() -> Result<(), String> {
    let mut app = app();
    app.press("label:Add note")?;
    app.wait_for("text:/^5,001 notes · /")?;
    app.wait_for("text:Note #5001")?;
    assert_eq!(
        app.screen().input_text("id:ic-title")?,
        Some("New note 5001")
    );
    app.press("label:Delete selected")?;
    app.wait_for("text:/^5,000 notes · /")?;
    // Two clicks on the empty origin add a note there.
    app.press("id:ic-board")?;
    app.press("id:ic-board")?;
    app.wait_for("text:/^5,001 notes · /")?;
    Ok(())
}

#[test]
fn a_drag_on_a_note_moves_it_and_not_the_camera() -> Result<(), String> {
    let mut app = app();
    app.press("text:Random note")?;
    app.run_for(Duration::from_secs(1))?;
    let before = center(&app);
    app.drag(
        "id:ic-board",
        point(px(90.0), px(30.0)),
        DragOptions::default(),
    )?;
    // The drag grabbed the note under the center: it is selected and the
    // camera stayed.
    app.wait_for("id:ic-editor")?;
    assert_eq!(center(&app), before);
    // The note left the center: a tap there now finds the empty board or
    // another note, never the moved one at its old place.
    let moved = readout(&app, |t| t.starts_with("Note #"));
    app.press("id:ic-board")?;
    let after = app
        .screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with("Note #"))
        .map(str::to_owned);
    assert_ne!(after, Some(moved));
    Ok(())
}

#[test]
fn keys_on_the_focused_board_zoom_and_pan() -> Result<(), String> {
    let mut app = app();
    // A tap on the empty board focuses it.
    app.press("id:ic-board")?;
    app.press_key("plus")?;
    app.wait_for("text:80%")?;
    app.press_key("minus")?;
    app.wait_for("text:64%")?;
    // An arrow pans 80 points: 125 world units at 64 %.
    app.press_key("left")?;
    app.wait_for("text:center -125, 0")?;
    app.press_key("down")?;
    app.wait_for("text:center -125, 125")?;
    app.press_key("0")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:center 0, 0")?;
    Ok(())
}

#[test]
fn control_wheel_zooms_about_the_pointer_and_the_wheel_pans() -> Result<(), String> {
    let mut app = app();
    // 50 points of wheel pan are 78 world units at 64 %.
    app.wheel("id:ic-board", point(px(0.0), px(50.0)))?;
    app.wait_for("text:center 0, 78")?;
    app.hold_keys("ctrl", true)?;
    app.wheel("id:ic-board", point(px(0.0), px(-50.0)))?;
    app.hold_keys("ctrl", false)?;
    // 64 % × e^0.5 ≈ 106 %, about the pointer at the view's center.
    app.wait_for("text:106%")?;
    app.wait_for("text:center 0, 78")?;
    Ok(())
}

#[test]
fn a_press_on_the_minimap_moves_the_camera() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:center 0, 0")?;
    app.press_at("id:ic-minimap", point(px(12.0), px(12.0)))?;
    let moved = center(&app);
    assert_ne!(moved, "center 0, 0");
    // The top-left of the map is up and to the left of the origin.
    let nums: Vec<i32> = moved
        .trim_start_matches("center ")
        .split(", ")
        .filter_map(|n| n.parse().ok())
        .collect();
    assert!(nums.len() == 2 && nums[0] < 0 && nums[1] < 0, "{moved}");
    app.wait_for("text:64%")?;
    Ok(())
}

#[test]
fn next_cluster_frames_a_cluster_and_the_hud_toggles() -> Result<(), String> {
    let mut app = app();
    app.press("text:Next cluster")?;
    app.run_for(Duration::from_secs(1))?;
    let (total, visible) = counts(&app);
    assert!(visible >= 10 && visible < total, "{visible} of {total}");
    assert_ne!(center(&app), "center 0, 0");
    app.press("text:HUD")?;
    app.wait_for_gone("id:ic-hud", Duration::from_secs(1))?;
    app.press("text:HUD")?;
    app.wait_for("id:ic-hud")?;
    Ok(())
}

#[test]
fn select_mode_drags_out_a_box_that_selects_notes() -> Result<(), String> {
    let mut app = app();
    app.press("text:Select")?;
    app.press("label:Zoom out")?;
    app.press("label:Zoom out")?;
    app.press("label:Zoom out")?;
    app.drag(
        "id:ic-board",
        point(px(450.0), px(350.0)),
        DragOptions::default(),
    )?;
    // At least two: "0 notes selected" is not a selection.
    app.wait_for("text:/^([2-9]|[1-9]\\d+) notes selected$/")?;
    Ok(())
}
