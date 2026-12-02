//! The UI library's headless tests: the gallery renders its sections and
//! the key wrappers react, on a manual clock, through the UI only.

use std::time::{Duration, SystemTime};

use nsh_core::prelude::*;
use nsh_engine::{Clock, EngineConfig, Points, Size};
use nsh_starter::showcase::gallery::gallery_page;
use nsh_testing::Headless;

/// The gallery as a root: the page the shell mounts, alone in a view.
#[component]
fn GalleryRoot() -> impl IntoElement {
    view().flex_1().child(gallery_page())
}

fn start() -> Headless {
    Headless::start(EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<GalleryRoot>())
    })
    .unwrap()
}

/// Scrolls the gallery down by `points`, as a user flicks, so the next
/// section's controls are in the viewport (a press hit-tests in the root).
fn flick(app: &mut Headless, points: f32) -> Result<(), String> {
    use nsh_core::geometry::px;
    app.scroll("id:gallery-scroll", px(points))
}

/// The gallery as a desktop: pointer idioms get right-click context menus.
fn start_as_desktop() -> Headless {
    use nsh_core::platform::{Idiom, Os};
    Headless::start(EngineConfig {
        environment: nsh_engine::Environment {
            os: Os::MacOs,
            idiom: Idiom::Desktop,
            ..nsh_engine::Environment::default()
        },
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<GalleryRoot>())
    })
    .unwrap()
}

fn start_at_desktop_width() -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(Points(1200.0), Points(800.0)),
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<GalleryRoot>())
    })
    .unwrap()
}

#[test]
fn the_gallery_sections_render() -> Result<(), String> {
    let mut app = start();
    for section in [
        "Buttons",
        "Fields",
        "Controls",
        "Choices from a list",
        "Pickers",
        "Overlays",
        "Data views",
        "Surfaces",
    ] {
        app.wait_for(&format!("text:{section}"))?;
    }
    Ok(())
}

#[test]
fn the_native_controls_fall_back_to_the_apps_own() -> Result<(), String> {
    // Headless is an iOS phone on a macOS host: no UIKit, so the section
    // draws the app's controls and they drive the same state.
    let mut app = start();
    app.wait_for("text:Native presses: 0")?;
    app.press("role:button[Continue]")?;
    app.wait_for("text:Native presses: 1")?;
    app.press("role:button[Send]")?;
    app.wait_for("text:Native presses: 2")?;
    app.wait_for("text:Airplane mode off · range Week")?;
    app.press("role:switch[Airplane mode]")?;
    app.press("id:gallery-section-native-controls >> role:button[Month]")?;
    app.wait_for("text:Airplane mode on · range Month")?;
    Ok(())
}

#[test]
fn a_press_flips_the_switch() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Wi-Fi is on")?;
    flick(&mut app, 1100.0)?;
    app.press("role:switch[Wi-Fi]")?;
    app.wait_for("text:Wi-Fi is off")?;
    app.press("role:switch[Wi-Fi]")?;
    app.wait_for("text:Wi-Fi is on")?;
    Ok(())
}

#[test]
fn tabs_move_the_selection() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Showing Overview")?;
    app.press("role:tab[Activity]")?;
    app.wait_for("text:Showing Activity")?;
    app.press("role:tab[Logs]")?;
    app.wait_for("text:Showing Logs")?;
    Ok(())
}

#[test]
fn the_radio_group_picks_one() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:2 of 2 selected, plan Standard")?;
    flick(&mut app, 1200.0)?;
    app.press("role:radio[Pro]")?;
    app.wait_for("text:2 of 2 selected, plan Pro")?;
    Ok(())
}

#[test]
fn the_tri_state_checkbox_selects_all_or_none() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:2 of 2 selected, plan Standard")?;
    flick(&mut app, 1200.0)?;
    app.press("role:checkbox[Select all]")?;
    app.wait_for("text:0 of 2 selected, plan Standard")?;
    Ok(())
}

/// The gallery's inline command palette leaves the focus alone as it
/// mounts: on a device the focused search field scrolled the page to it.
#[test]
fn the_inline_palette_does_not_take_the_focus() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Type a command…")?;
    // A key goes to the focused input, if there is one.
    app.press_key("q")?;
    assert_eq!(
        app.screen().input_text("text:Type a command…"),
        Ok(Some("")),
        "the palette's search field took the key (its placeholder no longer shows)"
    );
    Ok(())
}

/// The mark shows only while checked: drawn always, it showed as a dim
/// check in the dark theme's empty box.
#[test]
fn a_checkbox_shows_its_mark_only_while_checked() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:2 of 2 selected, plan Standard")?;
    flick(&mut app, 1200.0)?;
    let marks = |app: &Headless| app.screen().count("text:✓");
    let before = marks(&app)?;
    app.press("role:checkbox[Subscribe to the changelog]")?;
    let after = marks(&app)?;
    assert_eq!(before.abs_diff(after), 1, "marks {before} then {after}");
    Ok(())
}

#[test]
fn the_dialog_card_opens_and_cancels() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Overlays")?;
    flick(&mut app, 2400.0)?;
    app.press("role:button[Open dialog]")?;
    app.wait_for("text:Delete the draft?")?;
    app.press("role:button[Cancel]")?;
    app.wait_for_gone("text:Delete the draft?", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn the_dialog_card_confirms_the_deletion() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Overlays")?;
    flick(&mut app, 2400.0)?;
    assert!(!app.screen().enabled("role:button[Delete draft…]")?);
    app.press("role:button[Open dialog]")?;
    app.wait_for("text:Delete the draft?")?;
    app.press("role:button[Delete]")?;
    app.wait_for_gone("text:Delete the draft?", Duration::from_secs(1))?;
    // The confirm enabled the destructive action of the overlays section.
    assert!(app.screen().enabled("role:button[Delete draft…]")?);
    Ok(())
}

#[test]
fn the_primary_button_counts_its_presses() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Primary pressed 0 times")?;
    app.press("role:button[Primary]")?;
    app.wait_for("text:Primary pressed 1 times")?;
    Ok(())
}

#[test]
fn a_notify_shows_a_toast_that_times_out() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Overlays")?;
    flick(&mut app, 2400.0)?;
    app.press("role:button[Notify]")?;
    app.run_for(Duration::from_millis(300))?;
    app.wait_for("text:Copied to the clipboard")?;
    // The toast lives 5 s on the manual clock; nothing moves but the test.
    app.run_for(Duration::from_secs(6))?;
    app.wait_for_gone("text:Copied to the clipboard", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn pagination_moves_the_page() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Page 2 of 12")?;
    flick(&mut app, 4200.0)?;
    app.press("role:button[3]")?;
    app.wait_for("text:Page 3 of 12")?;
    Ok(())
}

#[test]
fn typing_reaches_the_text_field() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Display name")?;
    app.type_text("text:Ada Lovelace", "Grace")?;
    app.wait_until(
        "the typed name reaches the caption",
        Duration::from_secs(2),
        |screen| screen.texts().iter().any(|text| text.starts_with("Grace ")),
    )?;
    Ok(())
}

#[test]
fn the_page_sheet_opens_and_closes_on_back() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Overlays")?;
    flick(&mut app, 2400.0)?;
    app.press("role:button[Open page sheet]")?;
    app.wait_for("text:Invite a teammate")?;
    app.back()?;
    app.wait_for_gone("text:Invite a teammate", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn the_context_menu_opens_on_a_right_click() -> Result<(), String> {
    let mut app = start_as_desktop();
    app.wait_for("text:Right-click (or hold) this card for its commands.")?;
    flick(&mut app, 2400.0)?;
    app.right_click("text:Right-click (or hold) this card for its commands.")?;
    app.wait_for("text:Duplicate card")?;
    Ok(())
}

#[test]
fn the_full_dialog_closes_from_its_own_button() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Overlays")?;
    flick(&mut app, 2400.0)?;
    app.press("role:button[Open full dialog]")?;
    app.wait_for("text:Review required")?;
    app.press("role:button[Done]")?;
    app.wait_for_gone("text:Review required", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn a_nav_row_press_selects_it() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:Navigation rows")?;
    app.wait_for("text:Home row selected")?;
    app.press("id:nav-inbox")?;
    app.wait_for("text:Inbox row selected")?;
    app.press("id:nav-reports")?;
    app.wait_for("text:Reports row selected")?;
    // The two-line record row is pressed by its title.
    app.press("role:button[Quarterly report]")?;
    app.wait_for("text:Record row selected")?;
    Ok(())
}

#[test]
fn the_gallery_renders_at_desktop_width() -> Result<(), String> {
    let mut app = start_at_desktop_width();
    for section in ["Buttons", "Controls", "Overlays", "Surfaces", "Data views"] {
        app.wait_for(&format!("text:{section}"))?;
    }
    // The heading is the phone header's large title; the summary is the page's.
    app.wait_for("text:/^Every control of the app's own library/")?;
    Ok(())
}

/// The gallery on a window tall enough that the later sections are in
/// view without scrolling, on a manual clock.
fn start_tall() -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(Points(1200.0), Points(16000.0)),
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(nsh_testing::windowed_root::<GalleryRoot>())
    })
    .unwrap()
}

#[test]
fn the_added_sections_render() -> Result<(), String> {
    let mut app = start_tall();
    for section in [
        "Layout",
        "Loading",
        "Messaging",
        "Media",
        "Markdown",
        "Theme",
    ] {
        app.wait_for(&format!("text:{section}"))?;
    }
    Ok(())
}

#[test]
fn loading_states_resolve_on_the_clock() -> Result<(), String> {
    let mut app = start_tall();
    app.wait_for("text:Loading profile…")?;
    app.wait_for("id:loading-skeleton")?;
    app.press("label:Save changes")?;
    app.wait_for("text:Saving…")?;
    app.press("text:Start upload")?;
    app.run_for(Duration::from_millis(2500))?;
    app.wait_for("text:Saved 1×")?;
    app.wait_for("text:Upload complete")?;
    app.wait_for("text:Profile loaded")?;
    app.wait_for("text:Rear admiral · compilers")?;
    app.press("text:Reload profile")?;
    app.wait_for("text:Loading profile…")?;
    app.press("text:Run a report")?;
    app.wait_for("text:1 report ready")?;
    Ok(())
}

#[test]
fn the_markdown_sample_renders_every_block_and_follows_edits() -> Result<(), String> {
    let mut app = start_tall();
    for shown in [
        "Release notes",
        "Highlights",
        "Recycled rows keep their state by id",
        "Run the tests",
        "Measure before you cache.",
        "let rows = virtual_list(count, row);",
        "Platform",
        "Shipped",
        "Thanks to everyone who filed issues.",
    ] {
        app.wait_for(&format!("id:markdown-preview >> text:{shown}"))?;
    }
    app.press("id:markdown-preview >> text:NSH docs")?;
    assert!(
        app.screen()
            .opened_urls()
            .iter()
            .any(|u| u == "https://nsh.dev"),
        "the link opens: {:?}",
        app.screen().opened_urls()
    );
    app.clear("id:markdown-source")?;
    app.type_text("id:markdown-source", "## Fresh title\n\n- one item")?;
    app.wait_for("id:markdown-preview >> text:Fresh title")?;
    app.wait_for("id:markdown-preview >> text:one item")?;
    app.wait_for_gone(
        "id:markdown-preview >> text:Highlights",
        Duration::from_secs(1),
    )?;
    Ok(())
}

#[test]
fn the_theme_section_names_every_token_and_follows_the_appearance() -> Result<(), String> {
    let mut app = start_tall();
    for token in [
        "background",
        "primary-foreground",
        "destructive-foreground",
        "success",
        "chart-5",
        "sidebar-ring",
    ] {
        app.wait_for(&format!("text:{token}"))?;
    }
    app.wait_for("text:Showing the light values")?;
    app.press("text:Toggle appearance")?;
    app.wait_for("text:Showing the dark values")?;
    app.wait_for("text:/^2xl · 24 pt/")?;
    Ok(())
}

#[test]
fn messaging_marks_read_reacts_and_gets_a_reply() -> Result<(), String> {
    let mut app = start_tall();
    app.wait_for("text:9+")?;
    app.wait_for("text:Ada Lovelace · 15 unread in all")?;
    app.press("label:Design")?;
    app.wait_for("text:Design · 3 unread in all")?;
    app.wait_for_gone("text:9+", Duration::from_secs(1))?;
    app.press("label:Like message 1")?;
    app.wait_for("text:👍 2")?;
    app.type_text("text:Write a message", "Hello team")?;
    app.press("id:messaging-thread >> text:Send")?;
    app.wait_for("id:messaging-thread >> text:Hello team")?;
    app.wait_for("text:Ada is typing…")?;
    app.run_for(Duration::from_millis(2000))?;
    app.wait_for("text:Got it, thanks!")?;
    app.wait_for_gone("text:Ada is typing…", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn media_selects_a_tile_and_removes_an_attachment() -> Result<(), String> {
    let mut app = start_tall();
    app.wait_for("text:Showing Square · 1 of 6 · ratio 1.00")?;
    app.press("label:Wide 16:9")?;
    app.wait_for("text:Showing Wide 16:9 · 3 of 6 · ratio 1.78")?;
    app.wait_for("text:3 attachments")?;
    app.press("label:Remove hero.png")?;
    app.wait_for("text:2 attachments")?;
    app.wait_for_gone("text:hero.png", Duration::from_secs(1))?;
    Ok(())
}

#[test]
fn the_breadcrumb_walks_back_up_the_path() -> Result<(), String> {
    let mut app = start_tall();
    app.wait_for("text:At Settings")?;
    app.press("id:layout-breadcrumb >> label:Projects")?;
    app.wait_for("text:At Projects")?;
    app.press("id:layout-breadcrumb >> label:Home")?;
    app.wait_for("text:At Home")?;
    app.wait_for("id:layout-grid >> text:$48.2k")?;
    Ok(())
}

#[test]
fn the_multiline_field_keeps_its_four_line_floor() -> Result<(), String> {
    let mut app = start();
    app.wait_for("text:A few lines about you")?;
    let field = app
        .screen()
        .layout("text:A few lines about you")?
        .ok_or("the bio field shows")?;
    assert!(field.bounds.size.height.0 >= 96.0, "{:?}", field.bounds);
    Ok(())
}

/// Filters the gallery to the sections matching `query`, as a user types
/// it into the navigator's search: they come up to the top.
fn find(app: &mut Headless, query: &str) -> Result<(), String> {
    app.wait_for("id:gallery-search")?;
    app.clear("id:gallery-search")?;
    app.type_text("id:gallery-search", query)
}

#[path = "gallery/buttons.rs"]
mod buttons;
#[path = "gallery/feedback.rs"]
mod feedback;
#[path = "gallery/inputs.rs"]
mod inputs;
#[path = "gallery/marks.rs"]
mod marks;
#[path = "gallery/navigator.rs"]
mod navigator;
#[path = "gallery/reading.rs"]
mod reading;
#[path = "gallery/tables.rs"]
mod tables;
#[path = "gallery/views.rs"]
mod views;
