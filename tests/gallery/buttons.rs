//! Split and dropdown buttons, button groups, icons, labels and the
//! toolbar with mixed controls.

use super::*;

#[test]
fn the_split_button_saves_or_opens_its_menu() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "split")?;
    app.wait_for("text:Last action: Nothing yet")?;
    app.press("role:button[Save]")?;
    app.wait_for("text:Last action: Saved the document")?;
    app.press("role:button[More save options]")?;
    app.press("role:menuitem[Save as template…]")?;
    app.wait_for("text:Last action: Saved as a template")?;
    app.press("role:button[Export]")?;
    app.press("role:menuitem[Download report (.pdf)]")?;
    app.wait_for("text:Last action: Exported as PDF")?;
    app.press("role:button[Bottom]")?;
    app.wait_for("text:Last action: Aligned to the bottom")?;
    Ok(())
}

#[test]
fn the_selection_groups_pick_one_or_several() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "split")?;
    app.wait_for("text:Aligned left · marks Bold")?;
    app.press("role:button[Right]")?;
    app.press("role:button[Italic]")?;
    app.press("role:button[Bold]")?;
    app.wait_for("text:Aligned right · marks Italic")?;
    assert!(app.screen().selected("role:button[Right]")?);
    assert!(!app.screen().selected("role:button[Left]")?);
    Ok(())
}

#[test]
fn labels_highlight_the_search_and_the_balance_unmasks() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "highlight")?;
    // A marked run is set semibold; the rest of the label is not.
    let weight = |app: &Headless, at: &str| app.screen().span_style(at).map(|s| s.font_weight);
    app.wait_for("text:Design system documentation")?;
    assert_eq!(weight(&app, "text:docs")?, 600);
    assert_eq!(weight(&app, "text:Document")?, 600);
    assert_eq!(weight(&app, "text:history")?, 400);
    app.clear("id:label-search")?;
    app.type_text("id:label-search", "中文")?;
    assert_eq!(weight(&app, "text:中文")?, 600);
    assert_eq!(weight(&app, "text:docs")?, 400);
    app.wait_for("text:••••••")?;
    app.press("role:button[Show or hide the balance]")?;
    app.wait_for("text:$9,182.10")?;
    app.press("role:button[Like]")?;
    app.wait_for("text:Liked")?;
    Ok(())
}

#[test]
fn the_toolbar_reports_every_control() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "toolbar mixed")?;
    app.wait_for("text:Ready · font inter · market all")?;
    app.press("role:button[Undo]")?;
    app.press("role:button[B]")?;
    app.type_text("id:toolbar-search", "AAPL")?;
    app.wait_for("text:Undid · bold · font inter · market all · search “AAPL”")?;
    Ok(())
}
