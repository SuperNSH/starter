//! Tab styles and carousels, and the charts.

use super::*;

#[test]
fn every_tab_style_moves_the_one_selection() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "underline")?;
    app.wait_for("text:Tab: Account")?;
    app.press("role:tab[Documents (pill)]")?;
    app.wait_for("text:Tab: Documents")?;
    for style in ["underline", "outline", "segmented"] {
        assert!(
            app.screen()
                .selected(&format!("role:tab[Documents ({style})]"))?
        );
    }
    app.press("role:tab[Settings (segmented)]")?;
    app.wait_for("text:Tab: Settings")?;
    Ok(())
}

#[test]
fn the_carousels_go_down_and_loop_round() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "carousel vertical")?;
    app.wait_for("text:Vertical slide 1")?;
    assert!(
        !app.screen()
            .enabled("id:carousel-vertical >> role:button[Previous]")?
    );
    app.press("id:carousel-vertical >> role:button[Next]")?;
    app.wait_for("text:Vertical slide 2")?;
    app.wait_for("text:Looping slide 1: Mountains")?;
    // Looping, Previous is live on the first slide (it goes round).
    assert!(
        app.screen()
            .enabled("id:carousel-looping >> role:button[Previous]")?
    );
    app.press("id:carousel-looping >> role:button[Next]")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:Looping slide 2: Coast")?;
    Ok(())
}

#[test]
fn the_charts_draw_and_sum_their_data() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "candlestick")?;
    app.wait_for("text:6 of 10 days closed higher")?;
    app.wait_for("text:Scores 75 on average · best: Tests")?;
    app.wait_for("text:Feb leads with 565 visits")?;
    for label in ["Daily prices", "Review scores", "Visits by device"] {
        app.wait_for(&format!("label:{label}"))?;
    }
    Ok(())
}
