use std::time::Duration;

use nsh_core::prelude::*;
use nsh_engine::{Clock, EngineConfig, Environment, Root, Size};
use nsh_testing::{DragOptions, Headless};

#[component]
fn MotionHarness() -> impl IntoElement {
    view()
        .flex_1()
        .child(nsh_starter::showcase::motion::motion_page())
}

fn start() -> Headless {
    start_with(Environment::default())
}

fn start_with(environment: Environment) -> Headless {
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(390.0), px(844.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        environment,
        ..EngineConfig::new(Root::of::<MotionHarness>())
    })
    .unwrap();
    app.first_render().unwrap();
    app.wait_for("text:Springs, tweens, layout animations and native gestures")
        .unwrap();
    app
}

fn on_screen(app: &Headless) -> String {
    app.screen().texts().join(" | ")
}

#[test]
fn the_page_shows_every_section() -> Result<(), String> {
    let mut app = start();
    for title in [
        "Reduced motion",
        "Spring and tween",
        "Composites",
        "Transitions",
        "Layout animations",
        "Swipe to dismiss",
        "Drag and drop",
        "Pan, pinch and rotation",
        "Scroll-linked header",
        "Pan activation",
        "Shared element",
    ] {
        app.wait_for(&format!("text:{title}"))?;
    }
    Ok(())
}

#[test]
fn a_spring_settles_at_its_target_and_stays() -> Result<(), String> {
    let mut app = start();
    app.press("text:Play to 240")?;
    app.wait_for("text:Rest 240 · finished")?;
    app.run_for(Duration::from_secs(2))?;
    assert!(app.shows("Rest 240 · finished"), "{}", on_screen(&app));
    app.press("text:Wobbly")?;
    app.press("text:Play to 0")?;
    app.wait_for("text:Rest 0 · finished")?;
    Ok(())
}

#[test]
fn a_tween_reports_the_same_settled_position() -> Result<(), String> {
    let mut app = start();
    app.press("text:Tween")?;
    app.press("text:Play to 240")?;
    app.wait_for("text:Rest 240 · finished")?;
    Ok(())
}

#[test]
fn a_swipe_recovers_and_a_fling_dismisses_the_row() -> Result<(), String> {
    let mut app = start();
    app.drag("id:Beta", point(px(30.0), px(0.0)), DragOptions::default())?;
    app.wait_for("text:/^Beta recovered/")?;
    assert!(app.shows("Beta"), "{}", on_screen(&app));
    app.drag(
        "id:Beta",
        point(px(-240.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^Beta dismissed/")?;
    app.wait_for_gone("id:Beta", Duration::from_secs(2))?;
    app.press("label:Delete Gamma")?;
    app.wait_for("text:/^Gamma dismissed/")?;
    app.wait_for_gone("id:Gamma", Duration::from_secs(2))?;
    Ok(())
}

#[test]
fn restoring_brings_the_dismissed_rows_back() -> Result<(), String> {
    let mut app = start();
    app.drag(
        "id:Alpha",
        point(px(-240.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^Alpha dismissed/")?;
    app.press("role:button[Restore rows]")?;
    app.wait_for("id:Alpha")?;
    Ok(())
}

#[test]
fn a_drop_moves_the_item_in_the_data() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Order: One · Two · Three · Four")?;
    app.drag("id:Two", point(px(0.0), px(64.0)), DragOptions::default())?;
    app.wait_for("text:Order: One · Three · Two · Four")?;
    app.drag("id:Two", point(px(0.0), px(-64.0)), DragOptions::default())?;
    app.wait_for("text:Order: One · Two · Three · Four")?;
    Ok(())
}

#[test]
fn the_layout_section_records_its_new_order() -> Result<(), String> {
    let mut app = start();
    app.press("role:button[Reverse]")?;
    app.wait_for("text:Reversed — order 5 · 4 · 3 · 2 · 1")?;
    app.press("role:button[Shuffle]")?;
    app.wait_for("text:Shuffled — order 1 · 2 · 3 · 5 · 4")?;
    Ok(())
}

#[test]
fn a_route_flip_leaves_after_the_exit_and_enters() -> Result<(), String> {
    let mut app = start();
    app.press("label:Route A — alpha")?;
    app.wait_for("text:Route B — beta")?;
    app.wait_for_gone("text:Route A — alpha", Duration::from_secs(2))?;
    app.press("label:Route B — beta")?;
    app.wait_for("text:Route A — alpha")?;
    Ok(())
}

#[test]
fn the_transform_readout_follows_the_drag_and_resets() -> Result<(), String> {
    let mut app = start();
    app.drag(
        "id:transform-card",
        point(px(40.0), px(-20.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:Drag 45 pt · scale 1.00× · angle 0°")?;
    app.press("role:button[Reset]")?;
    app.wait_for("text:Drag 0 pt · scale 1.00× · angle 0°")?;
    Ok(())
}

#[test]
fn the_header_demo_scrolls_to_rest_and_back() -> Result<(), String> {
    let mut app = start();
    app.scroll("id:header-scroll", px(600.0))?;
    app.wait_for("text:At rest at 600")?;
    app.scroll("id:header-scroll", px(-600.0))?;
    app.wait_for("text:At rest at 0")?;
    Ok(())
}

#[test]
fn pan_activation_hands_the_scrubber_the_horizontal_drag() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:0 grants · idle")?;
    app.drag_and_hold(
        "id:scrub-pad",
        point(px(80.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^1 grant · scrubbing at/")?;
    app.drop_held()?;
    app.wait_for("text:/^1 grant · scrubbed to/")?;
    app.drag(
        "id:scrub-pad",
        point(px(0.0), px(60.0)),
        DragOptions::default(),
    )?;
    app.wait_for("text:/^1 grant · scrubbed to/")?;
    Ok(())
}

#[test]
fn the_shared_card_swaps_its_two_ends() -> Result<(), String> {
    let mut app = start();
    app.press("text:Open the card")?;
    app.wait_for("text:Close the card")?;
    app.run_for(Duration::from_secs(2))?;
    assert!(!app.shows("Open the card"), "{}", on_screen(&app));
    app.press("text:Close the card")?;
    app.wait_for("text:Open the card")?;
    Ok(())
}

#[test]
fn a_composite_stagger_runs_to_its_end() -> Result<(), String> {
    let mut app = start();
    app.press("role:button[Stagger]")?;
    app.wait_for("text:Stagger finished")?;
    app.press("role:button[Sequence]")?;
    app.wait_for("text:Sequence finished")?;
    app.press("role:button[Pulse twice]")?;
    app.wait_for("text:Keyframes finished")?;
    Ok(())
}

#[test]
fn calm_motion_makes_the_composites_instant() -> Result<(), String> {
    let mut app = start();
    app.press("text:Calm motion on this page")?;
    for (button, name) in [
        ("Stagger", "Stagger"),
        ("Sequence", "Sequence"),
        ("Pulse twice", "Keyframes"),
    ] {
        app.press(&format!("role:button[{button}]"))?;
        assert!(
            app.screen().shows(&format!("{name} instant")),
            "{name} jumps to its end at once"
        );
    }
    Ok(())
}

#[test]
fn reduced_motion_swaps_the_springs_for_instant_states() -> Result<(), String> {
    let mut app = start_with(Environment {
        reduce_motion: true,
        ..Environment::default()
    });
    app.press("text:Reveal the drawer")?;
    app.wait_for("text:Instant 0")?;
    app.press("text:Play to 240")?;
    app.wait_for("text:Instant 240")?;
    assert!(!app.shows("Rest 240 · finished"));
    Ok(())
}

#[test]
fn the_calm_preference_swaps_the_springs_without_the_system_setting() -> Result<(), String> {
    let mut app = start();
    app.press("text:Calm motion on this page")?;
    app.press("text:Play to 240")?;
    app.wait_for("text:Instant 240")?;
    Ok(())
}
