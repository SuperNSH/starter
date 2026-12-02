//! Keys, tags, circular progress and spinners.

use super::*;

#[test]
fn keys_read_in_the_platforms_notation_and_tags_show_every_tone() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "kbd")?;
    // Headless is an iOS phone: Apple's symbols.
    app.wait_for("text:⌘⇧P")?;
    app.wait_for("text:Esc")?;
    for tone in ["Tag", "Secondary", "Danger", "Success", "Warning", "Info"] {
        assert_eq!(app.screen().count(&format!("text:{tone}"))?, 4, "{tone}");
    }
    app.wait_for("text:Research")?;
    Ok(())
}

#[test]
fn the_ring_follows_its_value_and_the_install_runs_on_the_clock() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "circular")?;
    app.wait_for("text:Analyzing project · 0 %")?;
    app.press("role:button[Ring at 100]")?;
    app.wait_for("text:Analysis complete")?;
    app.press("role:button[Install update]")?;
    app.wait_for("text:Installing… 0 %")?;
    assert!(!app.screen().enabled("role:button[Install update]")?);
    app.run_for(Duration::from_millis(1300))?;
    app.wait_for("text:Installing… 50 %")?;
    app.run_for(Duration::from_millis(1500))?;
    app.wait_for("text:Install update")?;
    assert!(app.screen().enabled("role:button[Install update]")?);
    Ok(())
}
