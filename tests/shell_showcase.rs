//! The shell's tests that pass through showcase pages: the status bar
//! counting a notification from Platform and an error from Errors, the
//! palette's commands including the tour, and a page's own menu (Platform)
//! giving way to the shell's. A new app (scripts/new-app.sh) has no
//! showcase, so this file goes with it; tests/shell.rs keeps the rest.
//! Seen-to-fail breaks for these are recorded in tests/shell.rs.

use std::sync::Arc;
use std::time::{Duration, SystemTime};

use nsh_core::{
    desktop::{DesktopCommand, MenuItem},
    geometry::{Points, Size},
    platform::{Network, NetworkKind, Os},
    time::Clock,
};
use nsh_engine::{EngineConfig, Root};
use nsh_secure_storage::MemoryBackend;
use nsh_testing::Headless;

/// A sign-in keeps its token in memory, never in the machine's keychain.
fn memory_secrets() {
    nsh_starter::services::secrets::use_backend_for_process(Arc::new(MemoryBackend::new()));
}

/// A phone-sized app on a manual clock.
fn phone() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    // The modules the app installs (nsh.json), whose fakes answer: without
    // them the Platform page's speech card asked the real WinRT recognizer
    // from test threads, and the Windows run crashed (access violation).
    config.ui_sets = vec![nsh_extra::registry()];
    memory_secrets();
    Headless::start(config).unwrap()
}

/// A desktop-width app on a manual clock: the sidebar shell.
fn desktop() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    // The modules the app installs (nsh.json), whose fakes answer: without
    // them the Platform page's speech card asked the real WinRT recognizer
    // from test threads, and the Windows run crashed (access violation).
    config.ui_sets = vec![nsh_extra::registry()];
    memory_secrets();
    Headless::start(config).unwrap()
}

/// A desktop-width Linux app, which sets the application menu.
fn linux() -> Headless {
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>());
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.environment.os = Os::Linux;
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    // The modules the app installs (nsh.json), whose fakes answer: without
    // them the Platform page's speech card asked the real WinRT recognizer
    // from test threads, and the Windows run crashed (access violation).
    config.ui_sets = vec![nsh_extra::registry()];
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
