use std::sync::Arc;
use std::time::{Duration, SystemTime};

use nsh_core::{
    desktop::{DesktopCommand, MenuItem},
    geometry::{Points, Size},
    platform::{Lifecycle, Os},
    time::Clock,
};
use nsh_engine::{EngineConfig, Root};
use nsh_secure_storage::MemoryBackend;
use nsh_starter::routes::Route;
use nsh_starter::shell::back::{BackStep, back_step};
use nsh_starter::store::{
    lifecycle::{AppEvent, AppPhase, transition},
    undo::UndoHistory,
};
use nsh_testing::Headless;

fn phone() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    Headless::start(config).unwrap()
}

fn desktop() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    Headless::start(config).unwrap()
}

#[test]
fn deep_links_parse_into_routes() {
    assert_eq!(Route::parse(&[]), Some(Route::Home));
    assert_eq!(Route::parse(&["settings"]), Some(Route::Settings));
    assert_eq!(Route::parse(&["diagnostics"]), Some(Route::Diagnostics));
    assert_eq!(Route::parse(&["nope"]), None);
    assert_eq!(Route::parse(&["settings", "extra"]), None);
    assert_eq!(
        Route::from_url("nsh-starter://settings"),
        Some(Route::Settings)
    );
    assert_eq!(Route::from_url("other://settings"), None);
}

#[test]
fn the_back_order_is_overlays_pages_then_the_exit_ask() {
    assert_eq!(back_step(2, false), BackStep::PopPage);
    assert_eq!(back_step(1, false), BackStep::PopPage);
    assert_eq!(back_step(0, false), BackStep::AskExit);
    assert_eq!(back_step(0, true), BackStep::Exit);
    assert_eq!(back_step(1, true), BackStep::PopPage);
}

#[test]
fn the_lifecycle_machine_follows_the_engine_events() {
    assert_eq!(
        transition(AppPhase::Starting, AppEvent::BecameActive),
        AppPhase::Active
    );
    assert_eq!(
        transition(AppPhase::Active, AppEvent::ResignedActive),
        AppPhase::Inactive
    );
    assert_eq!(
        transition(AppPhase::Inactive, AppEvent::EnteredBackground),
        AppPhase::Backgrounded
    );
    assert_eq!(
        transition(AppPhase::Backgrounded, AppEvent::BecameActive),
        AppPhase::Active
    );
    assert_eq!(
        transition(AppPhase::Starting, AppEvent::EnteredBackground),
        AppPhase::Backgrounded
    );
    assert_eq!(
        AppEvent::of(Lifecycle::Background),
        AppEvent::EnteredBackground
    );
}

#[test]
fn undo_history_is_bounded() {
    let mut history = UndoHistory::default();
    assert_eq!(history.undo(Vec::new()), None, "nothing recorded yet");
    for depth in 0..60_usize {
        history.record(vec![Route::Diagnostics; depth]);
    }
    assert_eq!(
        history.undo(vec![Route::Home]),
        Some(vec![Route::Diagnostics; 59])
    );
    assert_eq!(history.redo(vec![Route::Home]), Some(vec![Route::Home]));
    assert_eq!(
        history.redo(vec![Route::Home]),
        None,
        "the redo tail went on record"
    );
}

#[test]
fn back_pops_a_page_then_asks_to_exit() {
    let mut app = phone();
    app.wait_for("text:Home").unwrap();

    app.press("id:page-settings").unwrap();
    app.wait_for("text:Language").unwrap();
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();

    app.back().unwrap();
    app.wait_until(
        "the palette closed over the intact page",
        Duration::from_secs(5),
        |screen| screen.count("text:Go to") == Ok(0) && screen.count("text:Language") >= Ok(1),
    )
    .unwrap();

    app.back().unwrap();
    app.wait_until(
        "the pushed Settings page popped",
        Duration::from_secs(5),
        |screen| screen.count("text:Language") == Ok(0),
    )
    .unwrap();

    app.back().unwrap();
    app.wait_for("text:Exit nsh-starter?").unwrap();
    app.press("role:button[Cancel]").unwrap();
    app.wait_for_gone("text:Exit nsh-starter?", Duration::from_secs(5))
        .unwrap();

    app.back().unwrap();
    app.wait_for("text:Exit nsh-starter?").unwrap();
}

#[test]
fn the_palette_opens_and_navigates() {
    let mut app = phone();
    app.wait_for("text:Home").unwrap();
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();
    app.press("role:option[Diagnostics]").unwrap();
    app.wait_until(
        "the first destination opened and the palette closed",
        Duration::from_secs(5),
        |screen| {
            screen.count("text:Go to") == Ok(0) && screen.count("text:Start sample task") >= Ok(1)
        },
    )
    .unwrap();
}

#[test]
fn the_desktop_width_takes_the_sidebar() {
    let mut app = desktop();
    app.wait_for("label:Hide sidebar").unwrap();
    app.wait_for("text:Home").unwrap();
    app.wait_for("text:Active").unwrap();

    app.press("id:nav-settings").unwrap();
    app.wait_for("text:Language").unwrap();

    let mut narrow = phone();
    narrow.wait_for("text:Home").unwrap();
    assert_eq!(
        narrow.screen().count("label:Hide sidebar"),
        Ok(0),
        "the phone shell has no sidebar"
    );
}

#[test]
fn the_sidebar_collapses_and_comes_back() {
    let mut app = desktop();
    app.wait_for("id:nav-settings").unwrap();
    app.press("label:Hide sidebar").unwrap();
    app.wait_for_gone("id:nav-forms", Duration::from_secs(1))
        .unwrap();
    app.press("label:Show sidebar").unwrap();
    app.wait_for("id:nav-settings").unwrap();
    app.press_key("ctrl+mod+s").unwrap();
    app.wait_for_gone("id:nav-forms", Duration::from_secs(1))
        .unwrap();
}

#[test]
fn the_lifecycle_watch_follows_the_environment() {
    let mut app = desktop();
    app.wait_for("text:Active").unwrap();
    app.set_environment("the app backgrounds", |environment| {
        environment.window = Size::new(Points(1280.0), Points(800.0));
        environment.lifecycle = Lifecycle::Background;
    })
    .unwrap();
    app.wait_for("text:Backgrounded").unwrap();
    app.set_environment("the app activates", |environment| {
        environment.window = Size::new(Points(1280.0), Points(800.0));
        environment.lifecycle = Lifecycle::Active;
    })
    .unwrap();
    app.wait_for("text:Active").unwrap();
}

#[test]
fn the_sidebar_key_parses_on_every_os() {
    use nsh_core::{keymap::Keystroke, platform::Os};
    use nsh_starter::shell::chrome::sidebar_key_on;
    for os in [
        Os::Ios,
        Os::Android,
        Os::MacOs,
        Os::Windows,
        Os::Linux,
        Os::Web,
    ] {
        let key = sidebar_key_on(os);
        assert!(
            Keystroke::parse(key, os).is_ok(),
            "{key:?} is not a valid keystroke on {os:?}"
        );
    }
}

#[test]
fn a_link_of_the_claimed_scheme_opens_its_page() {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>().url_schemes(["nsh-starter"]));
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    let mut app = Headless::start(config).unwrap();
    app.wait_for("text:Home").unwrap();
    app.open_with_url("nsh-starter://settings").unwrap();
    app.wait_for("id:settings-name").unwrap();
}

fn linux() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.environment.os = Os::Linux;
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    Headless::start(config).unwrap()
}

fn run_command(app: &mut Headless, name: &str) {
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();
    app.press(&format!("role:option[{name}]")).unwrap();
    app.wait_for_gone("text:Go to", Duration::from_secs(5))
        .unwrap();
}

fn memory_secrets() {
    nsh_starter::services::secrets::use_backend_for_process(Arc::new(MemoryBackend::new()));
}

#[test]
fn desktop_commands_are_offered_where_they_work() {
    let mut app = linux();
    app.wait_for("text:Home").unwrap();
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();
    assert_eq!(
        app.screen().enabled("role:option[Restart the app]"),
        Ok(true)
    );
    assert!(app.shows("This platform keeps no files for the app"));
    assert_eq!(
        app.screen().enabled("role:option[Open config folder]"),
        Ok(false)
    );
}

#[test]
fn mod_and_a_digit_open_the_first_sidebar_pages() {
    let pages = nsh_starter::pages::sidebar();
    let mut app = desktop();
    app.wait_for("id:status-route >> text:Home").unwrap();
    app.press_key("mod+3").unwrap();
    app.wait_for(&format!(
        "id:status-route >> text:{}",
        pages[2].page().title
    ))
    .unwrap();
    app.press_key("mod+1").unwrap();
    app.wait_for("id:status-route >> text:Home").unwrap();
}

fn app_menu(app: &Headless) -> Vec<MenuItem> {
    app.screen()
        .commands()
        .iter()
        .rev()
        .find_map(|(_, command)| match command {
            nsh_core::Command::Desktop(desktop) => match &**desktop {
                DesktopCommand::SetMenu(Some(items)) => Some(items.to_vec()),
                _ => None,
            },
            _ => None,
        })
        .expect("the app set a menu")
}

fn submenu<'a>(items: &'a [MenuItem], label: &str) -> &'a [MenuItem] {
    items
        .iter()
        .find_map(|item| match item {
            MenuItem::Submenu {
                label: l, items, ..
            } if l == label => Some(items.as_slice()),
            _ => None,
        })
        .unwrap_or_else(|| panic!("no {label} menu"))
}

fn actions(items: &[MenuItem]) -> Vec<(String, Option<bool>, bool)> {
    items
        .iter()
        .filter_map(|item| match item {
            MenuItem::Action(a) => Some((
                a.role
                    .map_or_else(|| a.label.clone(), |r| r.label().to_owned()),
                a.checked,
                a.enabled,
            )),
            _ => None,
        })
        .collect()
}

#[test]
fn the_application_menu_has_edit_language_theme_tools_and_diagnostics() {
    let mut app = linux();
    app.wait_for("text:Home").unwrap();
    let menu = app_menu(&app);

    let edit: Vec<String> = actions(submenu(&menu, "Edit"))
        .into_iter()
        .map(|(label, ..)| label)
        .collect();
    assert_eq!(edit, ["Undo", "Redo", "Cut", "Copy", "Paste", "Select All"]);

    let view = submenu(&menu, "View");
    let languages = actions(submenu(view, "Language"));
    assert!(languages.contains(&("English".into(), Some(true), true)));
    assert!(languages.contains(&("中文".into(), Some(false), true)));
    let themes = actions(submenu(view, "Theme"));
    assert_eq!(themes.len(), nsh_starter::store::appearance::PALETTES.len());
    assert_eq!(themes[0], ("Default".into(), Some(true), true));

    let tools = actions(submenu(&menu, "Tools"));
    assert!(tools.contains(&("Start sample task".into(), None, true)));
    assert!(tools.contains(&("Restart the app".into(), None, true)));
    assert!(tools.contains(&("Sign out".into(), None, false)));

    let window = actions(submenu(&menu, "Window"));
    assert!(window.iter().any(|(label, ..)| label == "Diagnostics"));
    let go = actions(submenu(&menu, "Go"));
    assert!(go[0].0.starts_with("Home"), "{go:?}");
    assert!(
        go[0].0.ends_with('1'),
        "the first page shows its key: {go:?}"
    );

    run_command(&mut app, "Gruvbox");
    let themes = actions(submenu(submenu(&app_menu(&app), "View"), "Theme"));
    assert!(themes.contains(&("Gruvbox".into(), Some(true), true)));
    assert!(themes.contains(&("Default".into(), Some(false), true)));
}

#[test]
fn the_account_menu_signs_in_and_out() {
    memory_secrets();
    let mut app = desktop();
    app.wait_for("id:account-menu").unwrap();
    app.press("label:Account").unwrap();
    app.press("role:menuitem[Sign in]").unwrap();
    app.type_text("id:sign_in-email", "ada@example.com")
        .unwrap();
    app.type_text("id:sign_in-password", "hunter22").unwrap();
    app.press("role:button[Sign in]").unwrap();

    app.wait_for("label:ada").unwrap();
    app.press("label:ada").unwrap();
    app.wait_for("text:ada@example.com").unwrap();
    app.wait_for("role:menuitem[Settings]").unwrap();
    app.press("role:menuitem[Sign out]").unwrap();
    app.wait_for("label:Account").unwrap();
    app.wait_for("id:status-session >> text:Signed out")
        .unwrap();
}

static BROKEN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(true);

#[nsh_core::prelude::component]
fn Guarded() -> impl nsh_core::prelude::IntoElement {
    use nsh_core::prelude::*;
    view()
        .flex_1()
        .child(nsh_starter::shell::boundary::page_boundary(|| {
            assert!(
                !BROKEN.load(std::sync::atomic::Ordering::SeqCst),
                "the page read a missing field"
            );
            text("The page drew").into_element()
        }))
}

#[test]
fn a_panicking_page_shows_the_boundary_and_tries_again() {
    let mut config = EngineConfig::new(Root::of::<Guarded>());
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    let mut app = Headless::start(config).unwrap();
    app.wait_for("id:page-failed >> text:This page failed")
        .unwrap();
    app.wait_for("text:/the page read a missing field/")
        .unwrap();
    BROKEN.store(false, std::sync::atomic::Ordering::SeqCst);
    app.press("role:button[Try again]").unwrap();
    app.wait_for("text:The page drew").unwrap();
}
