//! The analytics page's tests, on a manual clock: filters, sorting, paging,
//! the detail sheet, the state previews and the export, through the UI.
//! Expected figures come from the page's own model over the same fixture.

use std::time::Duration;

use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::analytics::analytics_page;
use nsh_starter::showcase::analytics::model::{self, Filter, Range, Sort, SortKey};
use nsh_testing::Headless;

#[component]
fn PageRoot() -> impl IntoElement {
    analytics_page()
}

fn app_at(width: f32) -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(width), px(1600.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts")
}

fn app() -> Headless {
    let mut app = app_at(1024.0);
    app.wait_for("text:Revenue").unwrap();
    app
}

/// The ids of the default view's rows, in the table's order.
fn rows(filter: &Filter, sort: Sort) -> Vec<u32> {
    let orders = model::fixture();
    model::sorted(&orders, filter, sort)
        .iter()
        .map(|o| o.id)
        .collect()
}

fn kpi(filter: &Filter, at: usize) -> String {
    model::kpis(&model::fixture(), filter)[at].value.clone()
}

#[test]
fn the_page_opens_with_the_default_range() -> Result<(), String> {
    let mut app = app();
    app.wait_for(&format!("text:{}", kpi(&Filter::default(), 0)))?;
    app.wait_for(&format!("text:{}", kpi(&Filter::default(), 1)))?;
    let first = rows(&Filter::default(), Sort::default())[0];
    app.wait_for(&format!("label:Order {first}"))?;
    Ok(())
}

#[test]
fn a_range_change_recomputes_the_kpis() -> Result<(), String> {
    let mut app = app();
    let week = Filter {
        range: Range::D7,
        ..Filter::default()
    };
    let orders_week = kpi(&week, 1);
    assert_ne!(orders_week, kpi(&Filter::default(), 1));
    app.press("7d")?;
    app.wait_for(&format!("id:analytics-kpi-orders >> text:{orders_week}"))?;
    let quarter = Filter {
        range: Range::D90,
        ..Filter::default()
    };
    app.press("90d")?;
    app.wait_for(&format!(
        "id:analytics-kpi-revenue >> text:{}",
        kpi(&quarter, 0)
    ))?;
    Ok(())
}

#[test]
fn search_narrows_the_kpis_and_the_table() -> Result<(), String> {
    let mut app = app();
    app.type_text("label:Search orders", "Acme")?;
    let acme = Filter {
        search: "Acme".into(),
        ..Filter::default()
    };
    app.wait_for(&format!(
        "id:analytics-kpi-orders >> text:{}",
        kpi(&acme, 1)
    ))?;
    let ids = rows(&acme, Sort::default());
    app.wait_for(&format!("label:Order {}", ids[0]))?;
    let other = rows(&Filter::default(), Sort::default())
        .into_iter()
        .find(|id| !ids.contains(id))
        .unwrap();
    assert_eq!(app.screen().count(&format!("label:Order {other}"))?, 0);
    Ok(())
}

#[test]
fn a_header_press_sorts_and_a_second_flips_the_order() -> Result<(), String> {
    let mut app = app();
    let ascending = Sort::default().pressed(SortKey::Amount);
    let cheapest = rows(&Filter::default(), ascending)[0];
    app.press("label:Sort by Amount")?;
    app.wait_for(&format!("label:Order {cheapest}"))?;
    app.wait_for("text:Amount ↑")?;
    let dearest = rows(&Filter::default(), ascending.pressed(SortKey::Amount))[0];
    app.press("label:Sort by Amount")?;
    app.wait_for(&format!("label:Order {dearest}"))?;
    app.wait_for("text:Amount ↓")?;
    assert_eq!(app.screen().count(&format!("label:Order {cheapest}"))?, 0);
    Ok(())
}

#[test]
fn the_pager_moves_through_the_rows() -> Result<(), String> {
    let mut app = app();
    let ids = rows(&Filter::default(), Sort::default());
    let pages = ids.len().div_ceil(8);
    app.wait_for(&format!("text:Page 1 of {pages}"))?;
    assert!(!app.screen().enabled("label:Previous page")?);
    app.press("label:Next page")?;
    app.wait_for(&format!("text:Page 2 of {pages}"))?;
    app.wait_for(&format!("label:Order {}", ids[8]))?;
    assert_eq!(app.screen().count(&format!("label:Order {}", ids[0]))?, 0);
    // A new filter starts from the first page again.
    app.press("7d")?;
    app.wait_for("text:/^Page 1 of/")?;
    Ok(())
}

#[test]
fn a_row_press_opens_its_detail_sheet() -> Result<(), String> {
    let mut app = app();
    let id = rows(&Filter::default(), Sort::default())[2];
    let order = model::fixture().into_iter().find(|o| o.id == id).unwrap();
    app.press(&format!("label:Order {id}"))?;
    app.wait_for(&format!("text:Order #{id}"))?;
    app.wait_for(&format!("text:{}", model::cents(order.cents)))?;
    app.wait_for("label:Customer order history")?;
    app.press("label:Close details")?;
    app.wait_for_gone(&format!("text:Order #{id}"), Duration::from_secs(2))?;
    Ok(())
}

#[test]
fn the_previews_force_loading_and_error_and_retry_recovers() -> Result<(), String> {
    let mut app = app();
    app.press("label:Loading")?;
    app.wait_for("id:analytics-loading")?;
    assert!(!app.screen().enabled("label:Export CSV")?);
    app.press("label:Error")?;
    app.wait_for("text:Could not load analytics")?;
    app.press("Retry")?;
    app.wait_for("id:analytics-loading")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("id:analytics-kpi-revenue")?;
    Ok(())
}

#[test]
fn an_empty_result_offers_to_clear_the_filters() -> Result<(), String> {
    let mut app = app();
    app.type_text("label:Search orders", "nobody")?;
    app.wait_for("text:No orders match")?;
    app.press("Clear filters")?;
    app.wait_for("id:analytics-kpi-revenue")?;
    app.press("label:Empty")?;
    app.wait_for("id:analytics-empty")?;
    Ok(())
}

#[test]
fn export_copies_the_filtered_rows_as_csv() -> Result<(), String> {
    let mut app = app();
    app.press("7d")?;
    app.press("label:Export CSV")?;
    let week = Filter {
        range: Range::D7,
        ..Filter::default()
    };
    let count = rows(&week, Sort::default()).len();
    app.wait_for(&format!("text:Copied {count} rows as CSV"))?;
    let csv = app.screen().clipboard().unwrap_or_default().to_owned();
    assert!(csv.starts_with("order,date,customer"));
    assert_eq!(csv.lines().count(), count + 1);
    Ok(())
}

#[test]
fn a_phone_width_keeps_the_identifying_columns() -> Result<(), String> {
    let mut app = app_at(390.0);
    app.wait_for("label:Sort by Amount")?;
    app.wait_until("narrow table", Duration::from_secs(2), |screen| {
        screen.count("label:Sort by Region") == Ok(0)
    })?;
    let mut wide = app_at(1024.0);
    wide.wait_for("label:Sort by Region")?;
    Ok(())
}

#[test]
fn the_density_switch_changes_the_row_height() -> Result<(), String> {
    let mut app = app();
    let first = rows(&Filter::default(), Sort::default())[0];
    let row = format!("label:Order {first}");
    let height = |app: &Headless| {
        app.screen()
            .layout(&row)
            .ok()
            .flatten()
            .map(|l| l.bounds.size.height.0)
            .unwrap_or_default()
    };
    let comfortable = height(&app);
    app.press("Compact")?;
    app.run_for(Duration::from_millis(50))?;
    let compact = height(&app);
    assert!(
        compact < comfortable,
        "compact {compact} is shorter than comfortable {comfortable}"
    );
    app.press("Comfortable")?;
    app.run_for(Duration::from_millis(50))?;
    assert_eq!(height(&app), comfortable);
    Ok(())
}

/// A desktop window, where the focused table hears its keys.
fn desktop() -> Headless {
    let mut config = EngineConfig {
        viewport: Size::new(px(1024.0), px(1600.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<PageRoot>())
    };
    config.environment.os = nsh_core::platform::Os::MacOs;
    config.environment.idiom = nsh_core::platform::Idiom::Desktop;
    let mut app = Headless::start(config).expect("the engine starts");
    app.wait_for("text:Revenue").unwrap();
    app
}

#[test]
fn arrow_keys_move_the_highlight_and_return_opens_it() -> Result<(), String> {
    let mut app = desktop();
    let ids = rows(&Filter::default(), Sort::default());
    let order = |at: usize| format!("label:Order {}", ids[at]);
    let sheet = |at: usize| format!("text:Order #{}", ids[at]);
    app.press(&order(0))?;
    app.wait_for(&sheet(0))?;
    // Escape closes the sheet; the focus goes back to the row it came from.
    app.press_key("escape")?;
    app.wait_for_gone(&sheet(0), Duration::from_secs(2))?;
    assert!(app.screen().selected(&order(0))?);
    app.press_key("down")?;
    app.press_key("down")?;
    assert!(app.screen().selected(&order(2))?);
    assert!(!app.screen().selected(&order(0))?);
    app.press_key("enter")?;
    app.wait_for(&sheet(2))?;
    app.press_key("escape")?;
    app.wait_for_gone(&sheet(2), Duration::from_secs(2))?;
    // Page Down crosses onto the next page; Escape drops the highlight.
    app.press_key("pagedown")?;
    app.wait_for("text:/^Page 2 of/")?;
    assert!(app.screen().selected(&order(10))?);
    app.press_key("escape")?;
    assert!(!app.screen().selected(&order(10))?);
    Ok(())
}
