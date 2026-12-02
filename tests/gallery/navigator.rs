//! The section navigator: the search filters the sections and their
//! chips, and a chip brings its section into view.

use super::*;

#[test]
fn the_search_keeps_only_the_matching_sections() -> Result<(), String> {
    let mut app = start();
    app.wait_for("role:button[Keys and tags]")?;
    find(&mut app, "kbd")?;
    app.wait_for("text:Kbd")?;
    app.wait_for_gone("text:Primary pressed 0 times", Duration::from_secs(1))?;
    assert_eq!(app.screen().count("role:button[Buttons]")?, 0);
    // A query that matches nothing says so and offers to clear it.
    find(&mut app, "zzz")?;
    app.wait_for("text:No matching sections")?;
    app.press("role:button[Clear search]")?;
    app.wait_for("text:Primary pressed 0 times")?;
    app.wait_for("text:Kbd")?;
    Ok(())
}

#[test]
fn a_chip_reveals_its_section() -> Result<(), String> {
    let mut app = start();
    app.wait_for("role:button[Progress and spinners]")?;
    let top = |app: &Headless| -> Result<f32, String> {
        Ok(app
            .screen()
            .layout("id:gallery-section-progress-and-spinners")?
            .ok_or("the section is mounted")?
            .bounds
            .origin
            .y
            .0)
    };
    assert!(top(&app)? > 2000.0, "the section starts far down the page");
    app.press("role:button[Progress and spinners]")?;
    app.run_for(Duration::from_secs(1))?;
    assert!(
        top(&app)? < 400.0,
        "the chip scrolled its section to the top"
    );
    app.press("role:button[Ring at 75]")?;
    app.wait_for("text:Analyzing project · 75 %")?;
    Ok(())
}
