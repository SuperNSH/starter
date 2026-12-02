//! The theme color browser, shimmer, empty states, alerts, the alert
//! dialog's modes and hover card timing.

use nsh_testing::DialogAnswer;

use super::*;

#[test]
fn the_color_browser_filters_its_tree_and_shows_the_chosen_token() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "color browser")?;
    app.wait_for("text:41 colors · showing primary")?;
    app.type_text("id:theme-color-search", "chart")?;
    app.wait_for("text:5 colors · showing primary")?;
    app.press("role:button[Expand all]")?;
    app.press("text:chart-3")?;
    app.wait_for("text:5 colors · showing chart-3")?;
    app.press("role:button[Copy name]")?;
    assert_eq!(app.screen().clipboard(), Some("chart-3"));
    Ok(())
}

#[test]
fn the_shimmer_sweeps_on_the_clock_and_once_stops() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "shimmer")?;
    let weight = |app: &Headless| {
        app.screen()
            .span_style("text:single")
            .map(|s| s.font_weight)
    };
    app.wait_for("text:Once: a single sweep, then it stops")?;
    assert_eq!(weight(&app)?, 400, "nothing lit at the start");
    app.run_for(Duration::from_millis(1000))?;
    assert_eq!(
        weight(&app)?,
        500,
        "the band is mid-line after half the sweep"
    );
    app.run_for(Duration::from_millis(3000))?;
    assert_eq!(weight(&app)?, 400, "the single sweep ended");
    app.press("role:button[Replay the sweep]")?;
    app.run_for(Duration::from_millis(1000))?;
    assert_eq!(weight(&app)?, 500, "the replay sweeps again");
    Ok(())
}

#[test]
fn the_empty_states_offer_the_step_that_fills_them() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "empty state")?;
    app.press("role:button[Create project]")?;
    app.wait_for("text:Untitled project")?;
    app.press("role:button[Reset example]")?;
    app.wait_for("text:No projects yet")?;
    app.press("role:button[Upload files…]")?;
    app.wait_for("text:Uploads asked: 1")?;
    app.press("role:button[Refresh]")?;
    app.wait_for("text:Refreshed 1×")?;
    app.press("role:button[Message Alex]")?;
    app.wait_for("text:Message draft opened for Alex")?;
    app.wait_for("text:No pages match")?;
    app.press("role:button[Clear search]")?;
    app.wait_for("text:Design system · Website · Mobile app")?;
    Ok(())
}

#[test]
fn banners_close_and_come_back() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "banner")?;
    app.wait_for("text:Scheduled maintenance")?;
    for name in [
        "Close info",
        "Close success",
        "Close warning",
        "Close error",
    ] {
        app.press(&format!("role:button[{name}]"))?;
    }
    app.wait_for_gone(
        "text:Live updates are disconnected.",
        Duration::from_secs(1),
    )?;
    app.press("role:button[Show the banners again]")?;
    app.wait_for("text:Live updates are disconnected.")?;
    Ok(())
}

fn alert(app: &mut Headless, trigger: &str) -> Result<(), String> {
    app.press(&format!("role:button[{trigger}]"))?;
    app.wait_until("the alert", Duration::from_secs(2), |screen| {
        !screen.dialogs().is_empty()
    })
}

#[test]
fn the_alert_dialog_confirms_insists_dismisses_and_takes_text() -> Result<(), String> {
    let mut app = start();
    app.answer_dialogs_myself();
    find(&mut app, "alert dialog")?;
    alert(&mut app, "Discard draft…")?;
    app.answer_dialog(DialogAnswer::Press("Discard".to_owned()))?;
    app.wait_for("text:Answered discard")?;
    // The permission alert cannot be dismissed: only its buttons close it.
    alert(&mut app, "Request permission…")?;
    assert!(app.answer_dialog(DialogAnswer::Dismiss).is_err());
    app.answer_dialog(DialogAnswer::Press("Allow".to_owned()))?;
    app.wait_for("text:Answered allow")?;
    alert(&mut app, "Share options…")?;
    app.answer_dialog(DialogAnswer::Dismiss)?;
    app.wait_for("text:Closed without a choice")?;
    alert(&mut app, "Rename…")?;
    app.answer_dialog(DialogAnswer::TypeAndPress {
        text: "Annual report".to_owned(),
        button: "Rename".to_owned(),
    })?;
    app.wait_for("text:Answered rename with “Annual report”")?;
    Ok(())
}

#[test]
fn the_hover_cards_open_after_their_delays() -> Result<(), String> {
    let mut app = start_as_desktop();
    find(&mut app, "hover card timing")?;
    // Counted at once: a wait would let the manual clock run on.
    let shown = |app: &Headless, ms: u32| {
        app.screen()
            .count(&format!("text:This card opened after {ms} ms"))
    };
    app.hover("id:hover-200")?;
    app.run_for(Duration::from_millis(100))?;
    assert_eq!(shown(&app, 200)?, 0, "not yet at 100 ms");
    app.run_for(Duration::from_millis(200))?;
    assert_eq!(shown(&app, 200)?, 1, "open at 300 ms");
    app.hover("id:hover-1000")?;
    app.run_for(Duration::from_millis(600))?;
    assert_eq!(shown(&app, 1000)?, 0, "not yet at 600 ms");
    app.run_for(Duration::from_millis(600))?;
    assert_eq!(shown(&app, 1000)?, 1, "open at 1200 ms");
    Ok(())
}
