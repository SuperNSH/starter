//! The shell's commands beyond the destinations: what the palette, the
//! macOS command bar and the Tools menu list, each with whether it can run
//! now and, when not, why. [`run`] carries one out by id.

use std::time::Duration;

use nsh_core::{element::desktop::restart, platform::Os, prelude::*};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::{
    error::AppError,
    pages,
    routes::Route,
    services::{logging, manifest},
    store::{appearance, errors, event_bus, hotkey, inbox, locale, nav, session, tasks, undo},
};

/// The page key of the guided tour, found through the page table so the
/// shell names no page.
const TOUR_KEY: &str = "tutorial";

/// One command: what the palette row and the menu item show.
pub struct Command {
    /// What [`run`] takes: `action:<name>` or `theme:<palette key>`.
    pub id: String,
    pub title: String,
    pub subtitle: Option<String>,
    /// The palette section it shows under.
    pub group: String,
    /// The SF Symbol the macOS command bar shows.
    pub symbol: &'static str,
    /// The keymap keystroke that runs it too (bound in `startup`).
    pub shortcut: Option<&'static str>,
    /// Why it cannot run now; `None` when it can.
    pub reason: Option<String>,
    /// It is the one in effect (the appearance, the theme).
    pub checked: bool,
}

impl Command {
    fn new(id: &str, title: &str, group: &str, symbol: &'static str) -> Self {
        Self {
            id: id.to_owned(),
            title: t!(title).to_string(),
            subtitle: None,
            group: t!(group).to_string(),
            symbol,
            shortcut: None,
            reason: None,
            checked: false,
        }
    }

    fn subtitle(mut self, key: &str) -> Self {
        self.subtitle = Some(t!(key).to_string());
        self
    }

    fn shortcut(mut self, keys: &'static str) -> Self {
        self.shortcut = Some(keys);
        self
    }

    /// Disabled with the reason under `key` when `off`.
    fn unless(mut self, off: bool, key: &str) -> Self {
        if off {
            self.reason = Some(t!(key).to_string());
        }
        self
    }

    fn checked(mut self, checked: bool) -> Self {
        self.checked = checked;
        self
    }

    /// It can run now.
    pub fn enabled(&self) -> bool {
        self.reason.is_none()
    }
}

/// The OSes whose apps open folders and restart themselves.
fn desktop_os() -> bool {
    matches!(os(), Os::MacOs | Os::Windows | Os::Linux)
}

/// The folder the log file goes to, once one was written.
fn logs_dir() -> Option<std::path::PathBuf> {
    logging::default_dir().filter(|dir| dir.is_dir())
}

/// The route of the guided tour, if the app has one.
fn tour() -> Option<Route> {
    pages::sidebar()
        .iter()
        .copied()
        .find(|route| route.page().key == TOUR_KEY)
}

/// The actions, in palette order. Tracked: the session, the appearance,
/// the palette and the language.
pub fn actions() -> Vec<Command> {
    locale::app_locale();
    let signed_in = session::user().is_some();
    let desktop = desktop_os();
    let mut list = vec![
        Command::new(
            "action:undo",
            "shell.command.undo",
            "shell.palette.actions",
            "arrow.uturn.backward",
        )
        .shortcut("mod+z"),
        Command::new(
            "action:redo",
            "shell.command.redo",
            "shell.palette.actions",
            "arrow.uturn.forward",
        )
        .shortcut("mod+shift+z"),
        Command::new(
            "action:sample_task",
            "shell.command.sample_task",
            "shell.palette.actions",
            "play",
        )
        .subtitle("shell.command.sample_task_sub"),
        Command::new(
            "action:copy_diagnostics",
            "shell.command.copy_diagnostics",
            "shell.palette.actions",
            "doc.on.clipboard",
        )
        .subtitle("shell.command.copy_diagnostics_sub"),
        Command::new(
            "action:open_logs",
            "shell.command.open_logs",
            "shell.palette.actions",
            "folder",
        )
        .unless(!desktop, "shell.reason.desktop_only")
        .unless(desktop && logs_dir().is_none(), "shell.reason.no_logs"),
        Command::new(
            "action:open_config",
            "shell.command.open_config",
            "shell.palette.actions",
            "folder.badge.gearshape",
        )
        .unless(!desktop, "shell.reason.desktop_only")
        .unless(desktop && data_dir().is_none(), "shell.reason.no_files"),
        Command::new(
            "action:restart",
            "shell.command.restart",
            "shell.palette.actions",
            "arrow.clockwise",
        )
        .unless(!desktop, "shell.reason.desktop_only"),
        Command::new(
            "action:tour",
            "shell.command.tour",
            "shell.palette.actions",
            "sparkles",
        )
        .subtitle("shell.command.tour_sub")
        .unless(tour().is_none(), "shell.reason.no_tour"),
        Command::new(
            "action:sign_in",
            "shell.command.sign_in",
            "shell.palette.actions",
            "person.crop.circle",
        )
        .unless(signed_in, "shell.reason.signed_in"),
        Command::new(
            "action:sign_out",
            "shell.command.sign_out",
            "shell.palette.actions",
            "rectangle.portrait.and.arrow.right",
        )
        .unless(!signed_in, "shell.reason.signed_out"),
    ];
    let is_dark = dark();
    list.push(
        Command::new(
            "action:light",
            "shell.command.light",
            "shell.palette.appearance",
            "sun.max",
        )
        .checked(!is_dark),
    );
    list.push(
        Command::new(
            "action:dark",
            "shell.command.dark",
            "shell.palette.appearance",
            "moon",
        )
        .checked(is_dark),
    );
    list.extend(themes());
    list
}

/// One command per palette, the current one checked. Tracked.
pub fn themes() -> Vec<Command> {
    let current = appearance::palette();
    appearance::PALETTES
        .iter()
        .map(|p| Command {
            id: format!("theme:{}", p.key),
            title: p.name.to_owned(),
            subtitle: Some(t!("shell.command.theme_sub").to_string()),
            group: t!("shell.palette.themes").to_string(),
            symbol: "paintpalette",
            shortcut: None,
            reason: None,
            checked: p.key == current,
        })
        .collect()
}

/// The owner the commands run under: the app's, not the palette's or the
/// menu's, which go as the command runs and would end its tasks.
#[derive(Clone, Copy, PartialEq)]
struct AppOwner(Owner);

impl Default for AppOwner {
    fn default() -> Self {
        Self(Owner::detached())
    }
}

/// Takes the current owner (the window's, from `startup`) for [`run`].
pub fn install() {
    global::<AppOwner>().set(AppOwner(Owner::current()));
}

/// Carries out the action `id` names; an unknown id, or one that cannot
/// run now, does nothing.
pub fn run(id: &str) {
    let owner = global::<AppOwner>().get_untracked().0;
    owner.run(|| run_here(id));
}

fn run_here(id: &str) {
    if let Some(key) = id.strip_prefix("theme:") {
        appearance::set_palette(key);
        return;
    }
    let runnable = actions().into_iter().any(|c| c.id == id && c.enabled());
    if !runnable {
        return;
    }
    match id {
        "action:undo" => undo::undo(),
        "action:redo" => undo::redo(),
        "action:sample_task" => start_sample_task(),
        "action:copy_diagnostics" => drop(set_clipboard(diagnostics_text())),
        "action:open_logs" => open_folder(logs_dir()),
        "action:open_config" => open_folder(data_dir()),
        "action:restart" => restart(),
        "action:tour" => {
            if let Some(route) = tour() {
                nav::open(route);
            }
        }
        "action:sign_in" => nav::open(Route::SignIn),
        "action:sign_out" => session::sign_out(),
        "action:light" => set_color_scheme(Appearance::Light),
        "action:dark" => set_color_scheme(Appearance::Dark),
        _ => {}
    }
}

/// Five ticks a second apart, so a person can watch the status bar count it.
fn start_sample_task() {
    tasks::spawn_task("sample", async {
        for _ in 0..5 {
            timer(Duration::from_secs(1)).await;
            event_bus::publish(event_bus::TOPIC_TASK, "sample tick");
        }
    });
}

/// Opens `dir` in the file manager; a refusal lands in the error surface.
fn open_folder(dir: Option<std::path::PathBuf>) {
    let Some(dir) = dir else { return };
    let answer = open_path(dir);
    spawn(async move {
        if let Err(detail) = answer.await {
            errors::report_error(
                AppError::new("unavailable", t!("shell.error.open_folder").to_string())
                    .detail(detail),
            );
        }
    });
}

/// What Copy diagnostics puts on the clipboard: the app, the platform and
/// the state the status bar shows, then the log's tail.
pub fn diagnostics_text() -> String {
    untracked(|| {
        let (name, id, version) = manifest::info();
        let running = tasks::tasks().with(|log| {
            log.0
                .iter()
                .filter(|t| t.state == tasks::TaskState::Running)
                .count()
        });
        let (key, status) = hotkey::status();
        let mut lines = vec![
            format!("app: {name} {version} ({id})"),
            format!("os: {} {:?}", os().name(), os_version()),
            format!("route: {}", nav::current().path()),
            format!("network: {}", network().kind.name()),
            format!(
                "session: {}",
                if session::user().is_some() {
                    "signed in"
                } else {
                    "signed out"
                }
            ),
            format!("tasks running: {running}"),
            format!("unread: {}", inbox::unread()),
            format!("errors queued: {}", errors::errors().with(|q| q.0.len())),
            format!("global shortcut: {key} {}", status.as_str()),
            String::from("log:"),
        ];
        lines.extend(
            logging::log_tail(20)
                .into_iter()
                .map(|line| format!("  {} {}", line.level.as_str(), line.message)),
        );
        lines.join("\n")
    })
}
