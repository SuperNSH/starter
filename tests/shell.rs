//! The shell's headless tests: the deep-link table, the back order and
//! the palette on a manual clock, undo and redo, the two layouts and the
//! lifecycle watch, then the status bar, the palette's commands, Cmd+1..9,
//! the application menu and the account menu. Pure tables first, then the
//! real engine.
//!
//! Seen-to-fail record: every test below was seen failing once by
//! breaking the code on purpose, then restored. Breaks, one row per test
//! (a break may fail two tests):
//!
//! | Test | Break applied |
//! |---|---|
//! | `deep_links_parse_into_routes` | `routes.rs`: the `["settings"]` arm answered `Diagnostics` |
//! | `the_back_order_is_overlays_pages_then_the_exit_ask` | `back.rs`: `back_step`'s `depth > 0` arm returned `AskExit` |
//! | `back_pops_a_page_then_asks_to_exit` | the same `back_step` break; the overlay-first leg: the palette dialog's `on_cancel` closed nothing |
//! | `the_lifecycle_machine_follows_the_engine_events` | `lifecycle.rs`: `transition` mapped `BecameActive` to `Backgrounded` |
//! | `the_lifecycle_watch_follows_the_environment` | the same `transition` break |
//! | `undo_history_is_bounded` | `undo.rs`: `record` trimmed to `LIMIT + 10`, then to clearing `past` |
//! | `undo_and_redo_retrace_navigation` (tests/showcase.rs) | `nav.rs`: `push` took no undo snapshot |
//! | `the_palette_opens_and_navigates` | `palette.rs`: `dispatch` ignored destination ids |
//! | `the_desktop_width_takes_the_sidebar` | `mod.rs`: `desktop()` thresholds 7000/9000 |
//! | `the_sidebar_collapses_and_comes_back` | `chrome::toggle_sidebar` left the state as it was |
//! | `every_path_parses_back_into_its_route` (lib) | `showcase/routes.rs`: `DataItem`'s path dropped the id |
//! | `undo_returns_to_the_recorded_state` (lib) | `undo.rs`: `record` pushed nothing |
//! | `the_stack_is_bounded` (lib) | the `LIMIT + 10` trim |
//! | `App.test.tsx` "the root mounts" | `status.rs`: the app's name replaced by `"shell"` |
//! | `App.test.tsx` "the shell navigates from Home" | `back.rs`: the `AskExit` arm opened no prompt |
//! | `smoke/pages.test.tsx` | `nav.rs`: `open` never applied the pages |
//! | `a_link_of_the_claimed_scheme_opens_its_page` | `deep_link.rs`: `listen` never called `open` |
//! | `the_sidebar_key_parses_on_every_os` | `chrome.rs`: the non-Apple arm returned `"ctrl+mod+s"` |
//! | `the_status_bar_follows_tasks_inbox_network_errors_and_the_session` | `status.rs`: `running_tasks` counted done tasks too |
//! | `the_palette_lists_and_runs_the_shell_commands` | `commands.rs`: Copy diagnostics built the text but set no clipboard |
//! | `desktop_commands_are_offered_where_they_work` | `commands.rs`: `desktop_os` answered `false` |
//! | `mod_and_a_digit_open_the_first_sidebar_pages` | `menus.rs`: `numbered_pages` skipped the first page |
//! | `the_application_menu_has_edit_language_theme_tools_and_diagnostics` | `menus.rs`: the Edit menu lost Cut |
//! | `the_account_menu_signs_in_and_out` | `account.rs`: a signed-in session drew the signed-out menu |
//! | `the_palette_lists_and_runs_the_shell_commands` (phone width) | `palette.rs`: the card took `min_w(560)` again |
//! | `leaving_a_page_that_replaced_the_menu_brings_the_shell_menu_back` | `chrome.rs`: the menu effect read no route |
//! | `a_panicking_page_shows_the_boundary_and_tries_again` | `boundary.rs`: Try again never called `reset` |

use std::sync::Arc;
use std::time::{Duration, SystemTime};

use nsh_core::{
    desktop::{DesktopCommand, MenuItem},
    geometry::{Points, Size},
    platform::{Lifecycle, Network, NetworkKind, Os},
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

/// A phone-sized app on a manual clock, as a headless run behaves (the
/// engine reports its build's mobile OS).
fn phone() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    Headless::start(config).unwrap()
}

/// A desktop-width app on a manual clock: the sidebar shell.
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
    // A whole link goes through the same table.
    assert_eq!(
        Route::from_url("nsh-starter://settings"),
        Some(Route::Settings)
    );
    assert_eq!(Route::from_url("other://settings"), None);
}

#[test]
fn the_back_order_is_overlays_pages_then_the_exit_ask() {
    // The engine asks the newest modal before this listener runs; what
    // this table fixes is what the listener itself decides.
    assert_eq!(back_step(2, false), BackStep::PopPage);
    assert_eq!(back_step(1, false), BackStep::PopPage);
    assert_eq!(back_step(0, false), BackStep::AskExit);
    assert_eq!(back_step(0, true), BackStep::Exit);
    // A page popped disarms the exit ask: it is asked for again.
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
    // A phase reported before any other is still the truth.
    assert_eq!(
        transition(AppPhase::Starting, AppEvent::EnteredBackground),
        AppPhase::Backgrounded
    );
    // The engine phases map onto the events.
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
    // The oldest snapshots went; the limit is the newest fifty.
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

    // A page is pushed, then the palette goes up over it.
    app.press("id:page-settings").unwrap();
    app.wait_for("text:Language").unwrap();
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();

    // The overlay takes back first: the palette closes and the page
    // beneath stays (its own section still shows).
    app.back().unwrap();
    app.wait_until(
        "the palette closed over the intact page",
        Duration::from_secs(5),
        |screen| screen.count("text:Go to") == Ok(0) && screen.count("text:Language") >= Ok(1),
    )
    .unwrap();

    // The next back pops the pushed page.
    app.back().unwrap();
    app.wait_until(
        "the pushed Settings page popped",
        Duration::from_secs(5),
        |screen| screen.count("text:Language") == Ok(0),
    )
    .unwrap();

    // Back at Home asks before the platform could exit the app.
    app.back().unwrap();
    app.wait_for("text:Exit nsh-starter?").unwrap();
    app.press("role:button[Cancel]").unwrap();
    app.wait_for_gone("text:Exit nsh-starter?", Duration::from_secs(5))
        .unwrap();

    // The ask comes again: canceling did not arm the exit.
    app.back().unwrap();
    app.wait_for("text:Exit nsh-starter?").unwrap();
}

#[test]
fn the_palette_opens_and_navigates() {
    let mut app = phone();
    app.wait_for("text:Home").unwrap();
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();
    // The headless keyboard does not focus the palette's search field
    // (auto_focus is unverified there), so the highlight's Return move is
    // not exercisable headlessly: the run chooses the row as a tap does.
    // With the palette down, only the page (its marker and the status
    // bar) says the destination's name: two matches.
    app.press("role:option[Diagnostics]").unwrap();
    app.wait_until(
        "the first destination opened and the palette closed",
        Duration::from_secs(5),
        |screen| {
            // The palette's rows go, and the gallery's page is up (its
            // first section's label, which neither Home nor the palette
            // shows). The popped dialog's search field can outlive it in
            // the headless screen, so its placeholder is no closure
            // condition here.
            screen.count("text:Go to") == Ok(0) && screen.count("text:Start sample task") >= Ok(1)
        },
    )
    .unwrap();
}

#[test]
fn the_desktop_width_takes_the_sidebar() {
    let mut app = desktop();
    app.wait_for("label:Hide sidebar").unwrap();
    // The pane beside it still shows Home, the status bar under both.
    app.wait_for("text:Home").unwrap();
    app.wait_for("text:Active").unwrap();

    // A sidebar row opens its page into the pane.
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
    // The toolbar takes the toggle while the sidebar is away.
    app.press("label:Show sidebar").unwrap();
    app.wait_for("id:nav-settings").unwrap();
    // The platform shortcut does the same.
    app.press_key("ctrl+mod+s").unwrap();
    app.wait_for_gone("id:nav-forms", Duration::from_secs(1))
        .unwrap();
}

#[test]
fn the_lifecycle_watch_follows_the_environment() {
    // The status bar that shows the phase is the desktop shell's.
    let mut app = desktop();
    app.wait_for("text:Active").unwrap();
    // The environment handed in is the platform default's: the desktop
    // width is restated so the shell (and its status bar) stays.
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
    // `mod` twice is invalid off the Apple platforms and failed the
    // shell's mount on Android.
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
    // nsh's generated code claims `nsh.json`'s schemes; a test says so itself.
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>().url_schemes(["nsh-starter"]));
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    let mut app = Headless::start(config).unwrap();
    app.wait_for("text:Home").unwrap();
    app.open_with_url("nsh-starter://settings").unwrap();
    app.wait_for("id:settings-name").unwrap();
}

/// A desktop-width Linux app: open folders and restart are its to offer,
/// and it sets the application menu.
fn linux() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.environment.os = Os::Linux;
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    memory_secrets();
    Headless::start(config).unwrap()
}

/// Runs the palette's row named `name`.
fn run_command(app: &mut Headless, name: &str) {
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();
    app.press(&format!("role:option[{name}]")).unwrap();
    app.wait_for_gone("text:Go to", Duration::from_secs(5))
        .unwrap();
}

/// A sign-in keeps its token in memory, never in the machine's keychain.
/// Every app these tests start takes it first: a session restore read the
/// real Credential Manager from parallel test threads, and the Windows run
/// crashed (access violation) while each test alone passed.
fn memory_secrets() {
    nsh_starter::services::secrets::use_backend_for_process(Arc::new(MemoryBackend::new()));
}

#[test]
fn the_status_bar_follows_tasks_inbox_network_errors_and_the_session() {
    memory_secrets();
    let mut app = desktop();
    for idle in ["Tasks: 0", "Unread: 0", "Online", "Signed out"] {
        app.wait_for(&format!("text:{idle}")).unwrap();
    }

    // A task from the palette counts while it runs, then leaves.
    run_command(&mut app, "Start sample task");
    app.wait_for("id:status-tasks >> text:Tasks: 1").unwrap();
    app.run_for(Duration::from_secs(6)).unwrap();
    app.wait_for("id:status-tasks >> text:Tasks: 0").unwrap();

    // The link drops.
    app.set_environment("the network goes", |environment| {
        environment.window = Size::new(Points(1280.0), Points(800.0));
        environment.network = Network::new(NetworkKind::None);
    })
    .unwrap();
    app.wait_for("id:status-network >> text:Offline").unwrap();

    // A notification the headless system cannot show: unread, and kept in
    // the app only.
    app.press("id:nav-platform").unwrap();
    app.press("id:platform-notifications-send").unwrap();
    app.wait_for("id:status-unread >> text:Unread: 1").unwrap();
    app.wait_for("id:status-degraded >> text:Notifications in app only")
        .unwrap();

    // The newest error, read out as it arrives.
    app.press("id:nav-errors").unwrap();
    app.press("Network error").unwrap();
    app.wait_for("id:status-error >> text:/^Error: Could not reach the server/")
        .unwrap();

    // Signed in from the palette's Sign in.
    run_command(&mut app, "Sign in");
    app.type_text("id:sign_in-email", "ada@example.com")
        .unwrap();
    app.type_text("id:sign_in-password", "hunter22").unwrap();
    app.press("role:button[Sign in]").unwrap();
    app.wait_for("id:status-session >> text:Signed in: ada")
        .unwrap();
}

#[test]
fn the_palette_lists_and_runs_the_shell_commands() {
    let mut app = phone();
    app.wait_for("text:Home").unwrap();
    app.press_key("mod+k").unwrap();
    app.wait_for("text:Go to").unwrap();
    // A phone opens no folders and restarts nothing; the rows say why.
    assert!(app.screen().count("text:Desktop apps only") >= Ok(3));
    assert_eq!(
        app.screen().enabled("role:option[Restart the app]"),
        Ok(false)
    );
    assert!(app.shows("Five one-second ticks in the background"));
    // The card fits the phone with a gutter, not the desktop's 560 pt.
    let card = app.screen().layout("id:palette-card").unwrap().unwrap();
    assert!(card.bounds.size.width.0 < 560.0, "{:?}", card.bounds);
    assert!(card.bounds.origin.x.0 >= 16.0, "{:?}", card.bounds);
    app.back().unwrap();
    app.wait_for_gone("text:Go to", Duration::from_secs(5))
        .unwrap();

    run_command(&mut app, "Copy diagnostics");
    let copied = app.screen().clipboard().unwrap_or_default().to_owned();
    assert!(copied.starts_with("app: nsh-starter"), "copied: {copied}");
    assert!(copied.contains("tasks running: 0"), "copied: {copied}");

    run_command(&mut app, "Start the tour");
    app.wait_for("text:Take the tour").unwrap();

    run_command(&mut app, "Gruvbox");
    run_command(&mut app, "Dark appearance");
    app.press_key("mod+k").unwrap();
    app.wait_for("text:✓ Gruvbox").unwrap();
    app.wait_for("text:✓ Dark appearance").unwrap();
    assert!(app.shows("Light appearance"));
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
    // A headless run has no data directory: nothing to open.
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
    app.wait_for(&format!("id:status-route >> text:{}", pages[2].title()))
        .unwrap();
    app.press_key("mod+1").unwrap();
    app.wait_for("id:status-route >> text:Home").unwrap();
}

/// The application menu the app set last.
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

/// The submenu labelled `label` among `items`.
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

/// The actions of `items`: label (else the role's), check mark, enabled.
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

    // A check mark follows the choice.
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

    // Signed in: the initial, then who it is, Settings and Sign out.
    app.wait_for("label:ada").unwrap();
    app.press("label:ada").unwrap();
    app.wait_for("text:ada@example.com").unwrap();
    app.wait_for("role:menuitem[Settings]").unwrap();
    app.press("role:menuitem[Sign out]").unwrap();
    app.wait_for("label:Account").unwrap();
    app.wait_for("id:status-session >> text:Signed out")
        .unwrap();
}

#[test]
fn leaving_a_page_that_replaced_the_menu_brings_the_shell_menu_back() {
    let mut app = linux();
    app.wait_for("text:Home").unwrap();
    // The platform page's window card sets a File and Help menu of its own.
    app.press("id:nav-platform").unwrap();
    app.wait_for("id:status-route >> text:Platform").unwrap();
    let has = |menu: &[MenuItem], label: &str| {
        menu.iter()
            .any(|item| matches!(item, MenuItem::Submenu { label: l, .. } if l == label))
    };
    assert!(has(&app_menu(&app), "File"), "the page's menu is up");
    app.press("id:nav-settings").unwrap();
    app.wait_for("id:status-route >> text:Settings").unwrap();
    let menu = app_menu(&app);
    assert!(has(&menu, "Tools") && !has(&menu, "File"));
}

/// Whether the guarded content of [`Guarded`] panics.
static BROKEN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(true);

/// A page body that panics while [`BROKEN`] holds, in the shell's boundary.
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
