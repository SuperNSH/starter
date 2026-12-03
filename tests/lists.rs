use std::time::{Duration, SystemTime};

use nsh_base::{DataTableSort, DataTableSortDirection};
use nsh_core::{Size, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::lists::{
    calendar_view::CalendarDemo,
    chat::{ChatDemo, WINDOW_BOTTOM, WINDOW_TOP},
    grid::GridDemo,
    pager::PagerDemo,
    quotes::{QuotesDemo, quote_rows, sort_quotes},
};
use nsh_testing::Headless;

fn noonish() -> SystemTime {
    SystemTime::UNIX_EPOCH + Duration::from_secs(1_794_355_200)
}

fn start<C: Component<Props = ()>>() -> Headless {
    let config = EngineConfig {
        viewport: Size::new(px(600.0), px(844.0)),
        clock: Clock::manual(noonish()),
        ..EngineConfig::new(Root::of::<C>())
    };
    let mut app = Headless::start(config).expect("the engine starts");
    app.first_render().unwrap();
    app
}

fn expected_first(key: &str, direction: DataTableSortDirection) -> String {
    let mut sort = DataTableSort::default();
    sort.key = key.to_owned().into();
    sort.direction = direction;
    let mut rows = quote_rows(3000);
    sort_quotes(&mut rows, &sort);
    rows[0].symbol.clone()
}

fn visible_msgs(app: &Headless) -> Vec<u32> {
    let mut ids: Vec<u32> = app
        .screen()
        .texts()
        .iter()
        .filter_map(|t| t.strip_prefix("msg ").and_then(|n| n.parse().ok()))
        .collect();
    ids.sort_unstable();
    ids.dedup();
    ids
}

#[test]
fn chat_pages_stay_contiguous_with_the_window() {
    use nsh_starter::showcase::lists::chat::{OLDEST, PAGE, newer_page, older_page};

    let mut window: Vec<u32> = (240..=280).rev().collect();
    let (mut newer_until, mut older_until) = (280_u32, 240_u32);
    let mut received = 300_u32;

    macro_rules! load_newer {
        () => {{
            let page = newer_page(newer_until, received);
            newer_until = page[0];
            window.splice(0..0, page);
        }};
    }
    macro_rules! load_older {
        () => {{
            let page = older_page(older_until);
            older_until = page[page.len() - 1];
            window.extend(page);
        }};
    }

    load_newer!();
    load_newer!();
    load_older!();
    load_older!();
    received += 1;
    load_newer!();
    load_older!();
    received += 1;
    load_newer!();

    for pair in window.windows(2) {
        assert_eq!(pair[0], pair[1] + 1, "a gap or duplicate at {}", pair[1]);
    }
    assert_eq!(window.first(), Some(&newer_until), "the top drifted");
    assert_eq!(window.last(), Some(&older_until), "the bottom drifted");
    assert!(window.first().unwrap() <= &received, "above the room");
    assert!(window.last().unwrap() >= &OLDEST, "below the room's floor");
    assert_eq!(newer_until, received, "not caught up to the room");
    assert_eq!(older_until, 240 - 3 * PAGE, "older pages drifted");
}

#[test]
fn sorting_a_column_orders_the_rows() {
    let mut app = start::<QuotesDemo>();
    app.wait_for("text:AAPL").unwrap();

    app.press("id:sort:price").unwrap();
    let cheapest = expected_first("price", DataTableSortDirection::Ascending);
    app.wait_for(&format!("text:{cheapest}")).unwrap();
    assert!(
        app.screen().count("text:AAPL") == Ok(0),
        "the unsorted first row should have left the screen"
    );

    app.press("id:sort:price").unwrap();
    let priciest = expected_first("price", DataTableSortDirection::Descending);
    app.wait_for(&format!("text:{priciest}")).unwrap();
    assert!(
        app.screen().count(&format!("text:{cheapest}")) == Ok(0),
        "the cheapest row should have left the screen"
    );
}

#[test]
fn the_grid_header_counts_cards_from_one_and_a_star_says_it_is_on() {
    let mut app = start::<GridDemo>();
    app.wait_for("text:Card 1").unwrap();
    app.wait_for("text:/^Cards 1–\\d+$/").unwrap();
    assert_eq!(app.screen().selected("label:Star 2"), Ok(false));
    app.press("label:Star 2").unwrap();
    assert_eq!(app.screen().selected("label:Star 2"), Ok(true));
}

#[test]
fn a_scroll_past_the_screen_keeps_the_stars_with_their_cards() {
    let mut app = start::<GridDemo>();
    app.wait_for("text:Card 1").unwrap();

    app.press("label:Star 2").unwrap();
    assert_eq!(app.screen().count("text:★"), Ok(1));
    assert_eq!(
        app.screen().count("text:1 starred"),
        Ok(1),
        "the star lives in the cell, not in the card's data"
    );

    app.scroll("id:grid", px(4000.0)).unwrap();
    app.scroll("id:grid", px(2000.0)).unwrap();
    app.wait_for("text:Card 145").unwrap();
    app.scroll("id:grid", px(-600.0)).unwrap();
    app.wait_for("text:Card 135").unwrap();
    assert_eq!(
        app.screen().count("text:★"),
        Ok(1),
        "a star travelled with a cell"
    );
    assert_eq!(app.screen().selected("label:Star 2"), Ok(true));

    app.scroll("id:grid", px(-5200.0)).unwrap();
    app.wait_for("text:Card 2").unwrap();
    assert_eq!(app.screen().count("text:★"), Ok(1));
    assert!(
        app.screen().count("label:Star 2") != Ok(0),
        "the star is not on card 2"
    );
}

#[test]
fn the_start_loader_brings_new_messages_without_jumping() {
    let mut app = start::<ChatDemo>();
    app.wait_for("text:msg 280").unwrap();

    app.scroll("id:chat-list", px(-800.0)).unwrap();
    app.scroll("id:chat-list", px(2000.0)).unwrap();
    app.wait_for("text:msg 300").unwrap();

    app.scroll("id:chat-list", px(-1600.0)).unwrap();
    let before = visible_msgs(&app);

    app.press("label:Receive a message").unwrap();
    app.scroll("id:chat-list", px(800.0)).unwrap();
    app.scroll("id:chat-list", px(-800.0)).unwrap();
    let after = visible_msgs(&app);

    let kept = WINDOW_BOTTOM..=(WINDOW_TOP - 5);
    let missing: Vec<u32> = before
        .iter()
        .copied()
        .filter(|id| kept.contains(id) && !after.contains(id))
        .collect();
    assert!(
        missing.is_empty(),
        "the visible messages shifted when the newer one joined: \\
         {before:?} -> {after:?}, missing {missing:?}"
    );
    assert!(
        app.screen().count("text:msg 301") == Ok(0),
        "the arrival landed in the visible rows"
    );

    app.press("label:Latest message").unwrap();
    app.wait_for("text:msg 301").unwrap();
}

#[test]
fn a_sent_message_brings_the_unloaded_newer_ones_with_it() {
    let mut app = start::<ChatDemo>();
    app.wait_for("text:msg 280").unwrap();
    app.type_text("id:chat-draft", "Shipping now").unwrap();
    app.press("label:Send").unwrap();
    app.wait_for("text:msg 301").unwrap();
    app.wait_for("text:msg 300").unwrap();
    let ids = visible_msgs(&app);
    let span = ids.last().unwrap_or(&0) - ids.first().unwrap_or(&0) + 1;
    assert_eq!(span, ids.len() as u32, "a gap opened: {ids:?}");
}

#[test]
fn loading_older_messages_appends_at_the_top() {
    let mut app = start::<ChatDemo>();
    app.wait_for("text:msg 280").unwrap();

    app.scroll("id:chat-list", px(-1200.0)).unwrap();
    app.wait_for("text:msg 226").unwrap();
    assert!(
        app.screen().count("text:msg 239") != Ok(0),
        "the page left a gap at the window's bottom"
    );

    app.scroll("id:chat-list", px(-2000.0)).unwrap();
    app.scroll("id:chat-list", px(-600.0)).unwrap();
    app.wait_for("text:msg 170").unwrap();

    let ids = visible_msgs(&app);
    let span = ids.last().unwrap_or(&0) - ids.first().unwrap_or(&0) + 1;
    assert_eq!(
        span,
        ids.len() as u32,
        "the mounted messages have a gap or duplicate: {ids:?}"
    );
}

#[test]
fn picking_a_day_selects_it_and_weekends_refuse() {
    let mut app = start::<CalendarDemo>();
    app.wait_for("text:November 2026").unwrap();
    app.wait_for("text:Selected 2026-11-12. Weekends are off.")
        .unwrap();

    app.press("label:2026-11-18").unwrap();
    app.wait_for("text:Selected 2026-11-18. Weekends are off.")
        .unwrap();

    app.press("label:2026-11-14").unwrap_err();
    assert!(
        app.screen()
            .count("text:Selected 2026-11-18. Weekends are off.")
            != Ok(0),
        "a refused press changed the selection"
    );
}

#[test]
fn choosing_a_page_shows_its_rows() {
    let mut app = start::<PagerDemo>();
    app.wait_for("text:Archive 1").unwrap();
    app.wait_for("text:Page 1 of 50").unwrap();

    app.press("text:3").unwrap();
    app.wait_for("text:Page 3 of 50").unwrap();
    app.wait_for("text:Archive 21").unwrap();
    assert!(
        app.screen().count("text:Archive 1") == Ok(0),
        "the first page's rows lingered"
    );
}

#[component]
fn ListsRoot() -> impl IntoElement {
    view()
        .flex_1()
        .child(nsh_starter::showcase::lists::lists_page())
}

#[test]
fn a_switcher_chip_opens_its_view_by_test_id() {
    let mut app = start::<ListsRoot>();
    app.press("id:lists-tab-quotes").unwrap();
    app.wait_for("text:3000 rows, in table order. Titles sort.")
        .unwrap();
}
