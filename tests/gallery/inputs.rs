//! Rating and sliders, input groups, the stepper, the token input and
//! the limited and grouped pickers.

use super::*;

#[test]
fn the_rating_sets_and_clears_and_the_locked_one_holds() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "rating")?;
    app.wait_for("text:Rated 3 of 5")?;
    app.press("role:button[Rating: 5 of 5]")?;
    app.wait_for("text:Rated 5 of 5")?;
    assert!(app.screen().selected("role:button[Rating: 4 of 5]")?);
    // Pressing the last lit star again clears the rating.
    app.press("role:button[Rating: 5 of 5]")?;
    app.wait_for("text:Rated 0 of 5")?;
    assert!(!app.screen().enabled("role:button[Locked rating: 1 of 5]")?);
    Ok(())
}

#[test]
fn the_range_and_vertical_sliders_follow_drags() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "range slider")?;
    app.wait_for("text:Price $20 to $80")?;
    let drag = |app: &mut Headless, name: &str, x: f32, y: f32| {
        app.drag(
            &format!("label:{name}"),
            point(px(x), px(y)),
            nsh_testing::DragOptions::default(),
        )
    };
    drag(&mut app, "Highest price", 1000.0, 0.0)?;
    app.wait_for("text:Price $20 to $100 · released at $20 to $100")?;
    // The thumbs never cross: the start stops at the end.
    drag(&mut app, "Lowest price", 2000.0, 0.0)?;
    app.wait_for("text:Price $100 to $100 · released at $100 to $100")?;
    app.wait_for("text:Level 40")?;
    // A vertical slider has its minimum at the bottom.
    drag(&mut app, "Level", 0.0, -1000.0)?;
    app.wait_for("text:Level 100")?;
    Ok(())
}

#[test]
fn the_input_groups_edit_through_their_add_ons() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "input group")?;
    app.wait_for("text:https://nsh.dev.com · $12.50 · copied 0× · password hidden")?;
    app.clear("id:group-site")?;
    app.type_text("id:group-site", "example")?;
    app.press("role:button[Copy the key]")?;
    app.press("role:button[Show or hide the password]")?;
    app.wait_for("text:https://example.com · $12.50 · copied 1× · password shown")?;
    Ok(())
}

#[test]
fn the_stepper_walks_forward_and_back_within_its_steps() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "stepper")?;
    app.wait_for("text:Step 2 of 4: Shipping")?;
    app.press("role:button[Next]")?;
    app.press("role:button[Next]")?;
    app.wait_for("text:Step 4 of 4: Finish")?;
    assert!(!app.screen().enabled("role:button[Next]")?);
    // Both layouts follow one step: the vertical one goes back.
    app.press("role:button[Back a step]")?;
    app.wait_for("text:Step 3 of 4: Preview")?;
    // Done steps show a check.
    assert_eq!(app.screen().count("text:✓")?, 4);
    Ok(())
}

#[test]
fn the_token_input_counts_references_and_sends() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "token")?;
    app.wait_for("text:2 references")?;
    app.press("role:button[Insert command]")?;
    app.wait_for("text:3 references")?;
    app.type_text("id:token-composer", "and $nsh")?;
    app.wait_for("text:4 references")?;
    app.press("role:button[Send message]")?;
    app.wait_for(
        "text:Sent “Ask @alice to review [Image 1] 🙂 /commit-pr and $nsh” with 4 references",
    )?;
    assert!(!app.screen().enabled("role:button[Send message]")?);
    Ok(())
}

#[test]
fn the_combobox_stops_at_three_and_the_select_groups_its_items() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "combobox limit")?;
    app.wait_for("text:1 of 3 chosen: astro")?;
    app.press("role:combobox[Frameworks]")?;
    for name in ["Next.js", "Remix", "SvelteKit"] {
        app.press(&format!("role:option[{name}]"))?;
    }
    app.wait_for("text:3 of 3 chosen: astro, next, remix · limit reached")?;
    app.press("role:combobox[Groceries]")?;
    app.wait_for("text:Vegetables")?;
    app.press("role:option[Broccoli]")?;
    app.wait_for("text:Groceries: broccoli")?;
    Ok(())
}
