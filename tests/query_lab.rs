//! The query lab's tests, on a manual clock against the lab's fake server:
//! each card's feature driven through the UI.

use std::time::Duration;

use nsh_core::element::{HttpRequest, HttpResponse};
use nsh_core::{
    Size,
    platform::{Idiom, Os},
    prelude::*,
};
use nsh_engine::{Clock, EngineConfig};
use nsh_starter::error::AppError;
use nsh_starter::services::http::{HttpFut, HttpService, use_client_for_process};
use nsh_starter::showcase::query_lab::query_lab_page;
use nsh_testing::{Headless, windowed_root};

#[component]
fn PageRoot() -> impl IntoElement {
    query_lab_page()
}

/// A desktop window: the prefetch card's hover needs a mouse.
fn app() -> Headless {
    let mut config = EngineConfig {
        viewport: Size::new(px(1280.0), px(4000.0)),
        clock: Clock::manual(
            std::time::SystemTime::UNIX_EPOCH + Duration::from_secs(1_767_258_000),
        ),
        ..EngineConfig::new(windowed_root::<PageRoot>())
    };
    config.environment.os = Os::MacOs;
    config.environment.idiom = Idiom::Desktop;
    let mut app = Headless::start(config).expect("the engine starts");
    app.wait_for("text:Stale time and refetch").unwrap();
    app
}

fn settle(app: &mut Headless, ms: u64) {
    app.run_for(Duration::from_millis(ms)).unwrap();
}

#[test]
fn a_fresh_cache_serves_a_remount_and_a_stale_one_loads_again() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    app.wait_for("text:Server read #1")?;
    app.press("label:Observer mounted")?;
    app.wait_for_gone("text:Server read #1", Duration::from_secs(1))?;
    app.press("label:Observer mounted")?;
    settle(&mut app, 1000);
    app.wait_for("text:Server read #1")?;
    app.wait_for("text:The server served 1 clock reads")?;
    // With no stale time every mount loads again.
    app.press("label:0 s")?;
    settle(&mut app, 1000);
    app.wait_for("text:Server read #2")?;
    app.press("label:Observer mounted")?;
    app.press("label:Observer mounted")?;
    settle(&mut app, 1000);
    app.wait_for("text:Server read #3")?;
    Ok(())
}

#[test]
fn data_turns_stale_after_its_stale_time() -> Result<(), String> {
    let mut app = app();
    app.press("label:5 s")?;
    settle(&mut app, 1000);
    app.wait_for("id:query_lab-stale >> text:fresh")?;
    settle(&mut app, 6000);
    app.wait_for("id:query_lab-stale >> text:stale")?;
    Ok(())
}

#[test]
fn a_retry_recovers_after_n_failures() -> Result<(), String> {
    let mut app = app();
    app.press("label:More failures")?;
    app.press("label:More failures")?;
    app.wait_for("text:Failures before success: 2")?;
    app.press("label:Run flaky query")?;
    settle(&mut app, 5000);
    app.wait_for("text:Succeeded on attempt 3")?;
    app.wait_for("text:/^Attempt 1 failed/")?;
    app.wait_for("text:/^Attempt 2 failed/")?;
    app.wait_for("text:/^Attempt 3 succeeded/")?;
    Ok(())
}

#[test]
fn a_retry_gives_up_after_its_last_attempt() -> Result<(), String> {
    let mut app = app();
    for _ in 0..4 {
        app.press("label:More failures")?;
    }
    app.press("label:Run flaky query")?;
    settle(&mut app, 8000);
    app.wait_for("text:Gave up: attempt 4 refused")?;
    assert!(!app.screen().shows("Attempt 5 succeeded"));
    Ok(())
}

#[test]
fn polling_refetches_on_its_interval_until_turned_off() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 500);
    app.wait_for("text:The server answered 1 polls")?;
    app.press("label:Polling")?;
    settle(&mut app, 3500);
    let polled = |app: &Headless| {
        app.screen()
            .texts()
            .iter()
            .find_map(|t| {
                t.strip_prefix("The server answered ")?
                    .strip_suffix(" polls")?
                    .parse::<u32>()
                    .ok()
            })
            .unwrap_or(0)
    };
    let on = polled(&app);
    assert!(on >= 4, "polled {on} times");
    app.press("label:Polling")?;
    settle(&mut app, 500);
    let off = polled(&app);
    settle(&mut app, 4000);
    assert_eq!(polled(&app), off);
    Ok(())
}

#[test]
fn the_dependent_query_waits_for_its_user() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Waiting for the user")?;
    settle(&mut app, 1000);
    app.wait_for("text:Ada's Atlas, Ada's Beacon, Ada's Compass")?;
    app.press("label:Linus")?;
    app.wait_for("text:Waiting for the user")?;
    settle(&mut app, 1000);
    app.wait_for("text:Linus's Atlas, Linus's Beacon, Linus's Compass")?;
    Ok(())
}

#[test]
fn pagination_keeps_the_previous_page_while_the_next_loads() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    app.wait_for("text:Row 1, Row 2, Row 3, Row 4, Row 5")?;
    app.press("label:Next lab page")?;
    app.wait_for("text:Showing page 1 while page 2 loads")?;
    assert!(app.screen().shows("Row 1, Row 2, Row 3, Row 4, Row 5"));
    settle(&mut app, 1000);
    app.wait_for("text:Row 6, Row 7, Row 8, Row 9, Row 10")?;
    app.wait_for("text:Page 2 of 5")?;
    Ok(())
}

#[test]
fn the_infinite_query_loads_more_until_the_end() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    app.wait_for("text:1 pages, 5 entries")?;
    for _ in 0..3 {
        app.press("label:Load more entries")?;
        settle(&mut app, 1000);
    }
    app.wait_for("text:4 pages, 20 entries · the end")?;
    app.wait_for("text:Entry 20")?;
    assert!(!app.screen().enabled("label:Load more entries")?);
    Ok(())
}

#[test]
fn an_optimistic_add_rolls_back_when_the_server_refuses() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    app.wait_for("text:Write the brief")?;
    app.press("label:Force failure")?;
    app.type_text("label:New todo", "Ship it")?;
    app.press("label:Add todo")?;
    app.wait_for("text:Ship it")?;
    app.wait_for("id:query_lab-mutation >> text:Saving")?;
    settle(&mut app, 2000);
    app.wait_for("text:Rolled back: the server refused “Ship it”")?;
    assert!(!app.screen().shows("Ship it"));
    assert!(app.screen().shows("Write the brief"));
    Ok(())
}

#[test]
fn an_optimistic_add_is_kept_when_the_server_accepts() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    app.type_text("label:New todo", "Ship it")?;
    app.press("label:Add todo")?;
    app.wait_for("text:Saving")?;
    settle(&mut app, 2000);
    app.wait_for("text:Mutation saved")?;
    app.wait_for("text:Ship it")?;
    assert!(!app.screen().shows("Saving"));
    Ok(())
}

#[test]
fn invalidation_refetches_the_shown_details() -> Result<(), String> {
    let mut app = app();
    app.press("label:Item 2")?;
    settle(&mut app, 1000);
    app.wait_for("text:Item 2, read #1")?;
    app.press("label:Invalidate details")?;
    settle(&mut app, 1000);
    app.wait_for("text:Item 2, read #2")?;
    Ok(())
}

#[test]
fn a_hover_prefetches_so_the_press_shows_at_once() -> Result<(), String> {
    let mut app = app();
    app.hover("label:Item 3")?;
    settle(&mut app, 1000);
    app.wait_for("text:Item 3 · cached")?;
    app.wait_for("text:The server read 1 details")?;
    app.press("label:Item 3")?;
    app.wait_for("text:Item 3, read #1")?;
    settle(&mut app, 1000);
    app.wait_for("text:The server read 1 details")?;
    Ok(())
}

#[test]
fn cancel_drops_a_running_load() -> Result<(), String> {
    let mut app = app();
    app.press("label:Start slow load")?;
    settle(&mut app, 1000);
    app.wait_for("text:Loading for 1 s")?;
    app.press("label:Cancel slow load")?;
    app.wait_for("id:query_lab-cancel >> text:Cancelled")?;
    settle(&mut app, 4000);
    app.wait_for("text:Loads the server finished: 0")?;
    app.wait_for("text:No report yet")?;
    Ok(())
}

#[test]
fn the_inspector_lists_keys_and_removes_one() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    app.wait_for("text:lab::todos")?;
    app.wait_for("text:lab::feed")?;
    app.wait_for("text:lab::clock::30s")?;
    app.hover("label:Item 1")?;
    settle(&mut app, 1000);
    app.wait_for("text:lab::detail::1")?;
    app.press("label:Remove lab::detail::1")?;
    app.wait_for_gone("text:lab::detail::1", Duration::from_secs(1))?;
    app.wait_for("text:Item 1")?;
    Ok(())
}

/// The top edge of the first view `selector` matches.
fn top(app: &Headless, selector: &str) -> f32 {
    app.screen()
        .layout(selector)
        .ok()
        .flatten()
        .map(|l| l.bounds.origin.y.0)
        .unwrap_or_else(|| panic!("{selector} is laid out"))
}

#[test]
fn the_devtools_count_filter_and_sort_the_registry() -> Result<(), String> {
    let mut app = app();
    for _ in 0..4 {
        app.press("label:More failures")?;
    }
    app.press("label:Run flaky query")?;
    settle(&mut app, 8000);
    app.wait_for("text:Gave up: attempt 4 refused")?;
    app.wait_for("id:query_lab-failed >> text:1")?;
    app.wait_for("id:query_lab-fetching >> text:0")?;
    let flaky = "id:query_lab-registry >> text:lab::flaky";
    let todos = "id:query_lab-registry >> text:lab::todos";
    // By key, flaky comes first; by status, the failure goes after success.
    assert!(top(&app, flaky) < top(&app, todos));
    app.press("label:Sort by status")?;
    assert!(top(&app, flaky) > top(&app, todos));
    app.press("label:Show failed")?;
    app.wait_for_gone(todos, Duration::from_secs(1))?;
    app.wait_for(flaky)?;
    app.press("label:Show success")?;
    app.wait_for_gone(flaky, Duration::from_secs(1))?;
    app.wait_for(todos)?;
    app.press("label:Show all statuses")?;
    app.wait_for(flaky)?;
    Ok(())
}

#[test]
fn the_devtools_list_mutations_and_the_bulk_actions_clear_them() -> Result<(), String> {
    let mut app = app();
    settle(&mut app, 1000);
    // The card's mutation is cached from its mount, idle until it runs.
    app.wait_for("id:query_lab-mutation-log >> text:anonymous: idle, 0 retries")?;
    app.type_text("label:New todo", "Ship it")?;
    app.press("label:Add todo")?;
    settle(&mut app, 2000);
    app.wait_for("text:Mutation saved")?;
    app.wait_for("id:query_lab-mutations >> text:1")?;
    app.wait_for("id:query_lab-mutation-log >> text:/succeeded, 0 retries$/")?;
    app.press("label:Reset all lab keys")?;
    app.wait_for("id:query_lab-mutation-log >> text:No mutation cached")?;
    app.wait_for("id:query_lab-mutations >> text:0")?;
    app.press("label:Cancel all lab loads")?;
    app.press("label:Invalidate all lab keys")?;
    settle(&mut app, 1000);
    app.wait_for("text:lab::todos")?;
    app.press("label:Remove all lab keys")?;
    app.wait_for_gone("text:lab::todos", Duration::from_secs(1))?;
    app.wait_for("id:query_lab-total >> text:0")?;
    Ok(())
}

/// The process's HTTP: httpbin's answers, scripted; nothing leaves the machine.
struct FakeHttp;

impl HttpService for FakeHttp {
    fn send(&self, request: HttpRequest) -> HttpFut<'_> {
        Box::pin(async move {
            let mut response = HttpResponse::default();
            match request.url.as_str() {
                "https://httpbin.org/json" => {
                    response.head.status = 200;
                    response.body =
                        br#"{"slideshow":{"author":"Yours Truly","title":"Sample"}}"#.to_vec();
                }
                "https://httpbin.org/uuid" => {
                    return Err(AppError::new("network", "The request could not be made"));
                }
                _ => response.head.status = 500,
            }
            Ok(response)
        })
    }
}

#[test]
fn the_http_card_fetches_through_the_seam_and_shows_failures() -> Result<(), String> {
    static INSTALLED: std::sync::Once = std::sync::Once::new();
    INSTALLED.call_once(|| use_client_for_process(std::sync::Arc::new(FakeHttp)));
    let mut app = app();
    app.wait_for("id:query_lab-http >> text:Not fetched yet")?;
    app.press("label:Fetch JSON")?;
    settle(&mut app, 100);
    app.wait_for("id:query_lab-http >> text:HTTP 200 · 55 bytes")?;
    app.wait_for("id:query_lab-http >> text:/\"author\": \"Yours Truly\"/")?;
    app.press("label:Fetch a failing status")?;
    settle(&mut app, 100);
    app.wait_for("id:query_lab-http >> text:Failed: HTTP 500 from https://httpbin.org/status/500")?;
    app.press("label:Fetch a UUID")?;
    settle(&mut app, 100);
    app.wait_for("id:query_lab-http >> text:Failed: network: The request could not be made")?;
    Ok(())
}
