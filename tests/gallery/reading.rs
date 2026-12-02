//! Descriptions and markers, the focus trap, the large-text editor and
//! streaming markdown.

use super::*;

fn bounds(app: &Headless, selector: &str) -> Result<nsh_core::Bounds<nsh_core::Points>, String> {
    Ok(app
        .screen()
        .layout(selector)?
        .ok_or_else(|| format!("{selector} is laid out"))?
        .bounds)
}

#[test]
fn the_description_list_stacks_and_the_marker_retries() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "description list")?;
    app.wait_for("text:NSH starter")?;
    let across = bounds(&app, "id:fact-0")?;
    app.press("role:switch[Stacked]")?;
    let stacked = bounds(&app, "id:fact-0")?;
    // Stacked, the value sits under its label, at the row's start.
    assert!(
        stacked.origin.x.0 < across.origin.x.0,
        "{stacked:?} {across:?}"
    );
    assert!(
        stacked.origin.y.0 > across.origin.y.0,
        "{stacked:?} {across:?}"
    );
    app.press("role:button[Retry]")?;
    app.wait_for("text:Delivered")?;
    app.wait_for_gone(
        "text:The message could not be sent.",
        Duration::from_secs(1),
    )?;
    Ok(())
}

#[test]
fn the_line_budget_clamps_the_text_until_show_more() -> Result<(), String> {
    let mut app = start_at_desktop_width();
    find(&mut app, "clamp")?;
    app.wait_for("text:Show more")?;
    let height = |app: &Headless| bounds(app, "id:clamped-text").map(|b| b.size.height.0);
    let two = height(&app)?;
    app.press("role:button[Budget 1 line]")?;
    let one = height(&app)?;
    app.press("role:button[Show more]")?;
    let all = height(&app)?;
    assert!(
        one < two && two < all,
        "1 line {one}, 2 lines {two}, all {all}"
    );
    app.press("role:button[Show less]")?;
    assert_eq!(height(&app)?, one);
    Ok(())
}

#[test]
fn the_focus_trap_keeps_tab_inside_while_it_is_on() -> Result<(), String> {
    let mut app = start_as_desktop();
    find(&mut app, "focus trap")?;
    app.wait_for("text:The focus is free")?;
    app.press("role:switch[Trap the focus]")?;
    app.wait_for("text:Trapped: press Tab")?;
    app.press_key("tab")?;
    app.wait_for("text:Trapped on Trap button 1")?;
    app.press_key("tab")?;
    app.press_key("tab")?;
    app.press_key("tab")?;
    // Past the last stop it wraps to the first, never outside.
    app.wait_for("text:Trapped on Trap button 1")?;
    app.press_key("shift+tab")?;
    app.wait_for("text:Trapped on Trap button 3")?;
    app.press("role:switch[Trap the focus]")?;
    app.wait_for("text:The focus is free")?;
    Ok(())
}

#[test]
fn go_to_line_moves_the_caret_in_ten_thousand_lines() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "go to line")?;
    app.wait_for("text:Ln 1, Col 1 · 10000 lines")?;
    app.type_text("id:editor-line", "5000")?;
    app.press("role:button[Go to line]")?;
    app.wait_for("text:Ln 5000, Col 1 · 10000 lines")?;
    app.clear("id:editor-line")?;
    app.type_text("id:editor-line", "10001")?;
    app.press("role:button[Go to line]")?;
    app.wait_for("text:No line 10001 in 1 to 10000")?;
    Ok(())
}

#[test]
fn the_markdown_streams_on_the_clock_fading_the_block_being_written() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "stream")?;
    app.wait_for("text:Press Replay to stream the document")?;
    app.press("role:button[Replay the stream]")?;
    app.run_for(Duration::from_millis(500))?;
    app.wait_for("text:Release notes")?;
    let streaming = app
        .screen()
        .texts()
        .iter()
        .any(|t| t.starts_with("Streaming… "));
    assert!(streaming, "the stream is under way");
    // Only the block being written is faded.
    let opacity = |app: &Headless, at: usize| {
        app.screen()
            .view_style(&format!("id:stream-block-{at}"))
            .map(|s| s.map(|s| s.opacity))
    };
    let blocks = (0..)
        .take_while(|at| opacity(&app, *at).is_ok_and(|o| o.is_some()))
        .count();
    assert!(blocks >= 2, "{blocks} blocks so far");
    let last = blocks - 1;
    for at in 0..last {
        assert_eq!(opacity(&app, at)?, Some(1.0), "block {at}");
    }
    assert_eq!(opacity(&app, last)?, Some(0.45));
    app.press("role:switch[Fade in streamed text]")?;
    assert_eq!(opacity(&app, last)?, Some(1.0));
    app.run_for(Duration::from_secs(30))?;
    app.wait_for("text:Thanks to everyone who filed issues.")?;
    assert!(
        app.screen()
            .texts()
            .iter()
            .any(|t| t.starts_with("Streamed "))
    );
    app.press("role:button[Copy block 1]")?;
    assert_eq!(app.screen().clipboard(), Some("# Release notes"));
    Ok(())
}
