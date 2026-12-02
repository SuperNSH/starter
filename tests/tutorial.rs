//! The tutorial page's tests, on a manual clock: the tour starts on the
//! page's first layout, spotlights each target, and moves by buttons and
//! keys.

use std::time::Duration;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::tutorial::tutorial_page;
use nsh_testing::Headless;

/// The page, with a switch that unmounts and mounts it again (a later
/// visit in the same session).
#[component]
fn PageRoot() -> impl IntoElement {
    let shown = signal(true);
    view()
        .flex_1()
        .child(
            nsh_base::button()
                .accessibility_label("Toggle page")
                .on_press(move || shown.update(|s| *s = !*s))
                .child(text("Toggle page")),
        )
        .child(
            view()
                .flex_1()
                .child(when(move || shown.get(), tutorial_page)),
        )
}

fn app_of(width: f32, height: f32) -> Headless {
    let mut app = Headless::start(EngineConfig {
        viewport: Size::new(px(width), px(height)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts");
    app.wait_for("text:Step 1 of 6").unwrap();
    app
}

fn app() -> Headless {
    app_of(1024.0, 800.0)
}

/// Waits until the ring is drawn around `target` and that target is in
/// view (not cut by the scroll).
fn spotlit(app: &mut Headless, target: &str) -> Result<(), String> {
    let target_id = format!("id:{target}");
    app.wait_until(target, Duration::from_secs(5), |screen| {
        let (Ok(Some(ring)), Ok(Some(spot))) =
            (screen.layout("id:tutorial-ring"), screen.layout(&target_id))
        else {
            return false;
        };
        let (r, t) = (ring.bounds, spot.bounds);
        !spot.clipped
            && r.origin.x <= t.origin.x
            && r.origin.y <= t.origin.y
            && r.origin.x.0 + r.size.width.0 >= t.origin.x.0 + t.size.width.0 - 0.5
            && r.origin.y.0 + r.size.height.0 >= t.origin.y.0 + t.size.height.0 - 0.5
    })
}

#[test]
fn the_tour_starts_on_the_first_target() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Search everything")?;
    spotlit(&mut app, "tutorial-search")?;
    assert!(!app.screen().enabled("Back")?, "no step before the first");
    Ok(())
}

#[test]
fn next_and_back_move_the_spotlight() -> Result<(), String> {
    let mut app = app();
    app.press("Next")?;
    app.wait_for("text:Step 2 of 6")?;
    app.wait_for("text:Pick a time range")?;
    spotlit(&mut app, "tutorial-range")?;
    app.press("Next")?;
    spotlit(&mut app, "tutorial-metrics")?;
    app.press("Back")?;
    app.wait_for("text:Step 2 of 6")?;
    spotlit(&mut app, "tutorial-range")?;
    Ok(())
}

#[test]
fn arrows_step_and_escape_closes() -> Result<(), String> {
    let mut app = app();
    app.press_key("right")?;
    app.wait_for("text:Step 2 of 6")?;
    app.press_key("right")?;
    app.wait_for("text:Step 3 of 6")?;
    app.press_key("left")?;
    app.wait_for("text:Step 2 of 6")?;
    app.press_key("escape")?;
    app.wait_for_gone("id:tutorial-callout", Duration::from_secs(2))?;
    assert_eq!(app.screen().count("id:tutorial-ring")?, 0);
    Ok(())
}

#[test]
fn the_last_step_scrolls_its_target_into_view_and_finishes() -> Result<(), String> {
    let mut app = app_of(390.0, 700.0);
    for step in 2..=6 {
        app.press("Next")?;
        app.wait_for(&format!("text:Step {step} of 6"))?;
    }
    app.wait_for("text:Come back any time")?;
    app.wait_for("text:Finish")?;
    spotlit(&mut app, "tutorial-restart")?;
    app.press("Finish")?;
    app.wait_for_gone("id:tutorial-callout", Duration::from_secs(2))?;
    Ok(())
}

#[test]
fn skip_closes_and_restart_begins_again() -> Result<(), String> {
    let mut app = app();
    app.press("Next")?;
    app.press("label:Skip the tour")?;
    app.wait_for_gone("id:tutorial-callout", Duration::from_secs(2))?;
    app.press("Take the tour")?;
    app.wait_for("text:Step 1 of 6")?;
    spotlit(&mut app, "tutorial-search")?;
    Ok(())
}

#[test]
fn dont_show_again_keeps_the_tour_closed_on_the_next_visit() -> Result<(), String> {
    let mut app = app();
    // Without the opt-out, a new visit starts the tour again.
    app.press("label:Skip the tour")?;
    app.press("label:Toggle page")?;
    app.press("label:Toggle page")?;
    app.wait_for("text:Step 1 of 6")?;
    app.press("label:Don't show again")?;
    app.press("label:Skip the tour")?;
    app.press("label:Toggle page")?;
    app.press("label:Toggle page")?;
    app.wait_for("text:Take the tour")?;
    app.run_for(Duration::from_millis(500))?;
    assert_eq!(app.screen().count("id:tutorial-callout")?, 0);
    Ok(())
}

/// Seen to fail: the overlay's effect skipping `config::save` failed at the
/// second launch, whose tour started again.
#[test]
fn dont_show_again_survives_a_relaunch() -> Result<(), String> {
    let storage = nsh_testing::MemoryStorage::new([]);
    let start = |storage: std::sync::Arc<nsh_testing::MemoryStorage>| {
        Headless::start(EngineConfig {
            viewport: Size::new(px(1024.0), px(800.0)),
            clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
            storage: Some(storage),
            ..EngineConfig::new(Root::of::<PageRoot>())
        })
        .expect("the engine starts")
    };
    let mut app = start(storage.clone());
    app.wait_for("text:Step 1 of 6")?;
    app.press("label:Don't show again")?;
    app.press("label:Skip the tour")?;
    app.wait_for("text:Take the tour")?;
    drop(app);

    let mut again = start(storage);
    again.wait_for("text:Take the tour")?;
    again.run_for(Duration::from_millis(500))?;
    assert_eq!(again.screen().count("id:tutorial-callout")?, 0);
    Ok(())
}

#[test]
fn the_search_and_the_switch_narrow_the_orders() -> Result<(), String> {
    let mut app = app();
    app.press("label:Skip the tour")?;
    app.wait_for("text:Ada Lovelace")?;
    assert!(
        !app.screen().shows("Alan Turing"),
        "an inactive customer shows"
    );
    app.press("role:switch[Only active customers]")?;
    app.wait_for("text:Alan Turing")?;
    app.type_text("text:Search customers, orders, metrics", "grace")?;
    app.wait_for_gone("text:Ada Lovelace", std::time::Duration::from_secs(1))?;
    assert!(app.screen().shows("Grace Hopper"));
    Ok(())
}

#[test]
fn every_step_spotlights_its_own_target() -> Result<(), String> {
    let mut app = app();
    let targets = [
        "tutorial-search",
        "tutorial-range",
        "tutorial-metrics",
        "tutorial-chart",
        "tutorial-filters",
        "tutorial-restart",
    ];
    for (step, target) in targets.into_iter().enumerate() {
        app.wait_for(&format!("text:Step {} of 6", step + 1))?;
        spotlit(&mut app, target)?;
        app.press_key("right")?;
    }
    Ok(())
}

#[test]
fn the_page_under_the_tour_takes_no_input_until_it_closes() -> Result<(), String> {
    let mut app = app();
    app.wait_for("id:tutorial-callout")?;
    let switch = "role:switch[Only active customers]";
    assert!(
        !app.screen().enabled(switch)?,
        "the page is inert under the tour"
    );
    app.press("label:Skip the tour")?;
    app.wait_for_gone("id:tutorial-callout", Duration::from_secs(2))?;
    assert!(app.screen().enabled(switch)?);
    Ok(())
}
