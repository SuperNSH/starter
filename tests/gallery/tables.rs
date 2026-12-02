//! The searchable, lazily loaded company list, the keyboard tree and the
//! bordered invoices table.

use super::*;

#[test]
fn the_company_list_filters_and_loads_its_next_page() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "lazy")?;
    app.wait_for("text:40 shown · 40 of 120 loaded")?;
    app.wait_for("text:Energy · 10")?;
    // Scrolled to its end, the list asks for the next page.
    app.scroll("id:company-list", px(4000.0))?;
    app.wait_for("text:40 shown · 40 of 120 loaded · loading more…")?;
    app.run_for(Duration::from_millis(700))?;
    app.wait_for("text:80 shown · 80 of 120 loaded")?;
    // Scrolled to the new end, it loads the last page, then stops.
    app.scroll("id:company-list", px(4000.0))?;
    app.run_for(Duration::from_millis(700))?;
    app.wait_for("text:Every company is loaded")?;
    app.type_text("id:company-search", "apex")?;
    app.wait_for("text:10 shown · 120 of 120 loaded")?;
    app.wait_for("text:Apex Systems")?;
    app.type_text("id:company-search", "zzz")?;
    app.wait_for("text:0 shown · 120 of 120 loaded")?;
    Ok(())
}

#[test]
fn the_tree_moves_with_the_arrow_keys() -> Result<(), String> {
    let mut app = start_as_desktop();
    find(&mut app, "tree keyboard")?;
    app.wait_for("text:Selected: src/main.rs · 2 open")?;
    app.press("text:main.rs")?;
    app.press_key("down")?;
    app.wait_for("text:Selected: src/gallery · 2 open")?;
    // Left closes the open folder; Right opens it again.
    app.press_key("left")?;
    app.wait_for("text:Selected: src/gallery · 1 open")?;
    assert_eq!(app.screen().count("text:page.rs")?, 0);
    app.press_key("right")?;
    app.wait_for("text:Selected: src/gallery · 2 open")?;
    app.press_key("down")?;
    app.wait_for("text:Selected: src/gallery/page.rs · 2 open")?;
    Ok(())
}

#[test]
fn the_invoices_table_has_its_total_and_caption() -> Result<(), String> {
    let mut app = start();
    find(&mut app, "caption")?;
    app.wait_for("text:INV005")?;
    app.wait_for("text:$1,750.00")?;
    app.wait_for("text:A list of your recent invoices.")?;
    Ok(())
}
