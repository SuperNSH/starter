//! Which of the native views this platform has, and what the floaters
//! show: what TSX asks before mounting one.

use nsh_core::{platform::Os, prelude::*};

use crate::{command_bar, menubar_chart, notch};

/// The OS the app runs on, as the engine reports it or, where no engine
/// runs Rust at the call (a component's render calling this), as the
/// build's target says: these answer at any call site, unlike `os()`.
fn host_os() -> Os {
    try_os().unwrap_or(match std::env::consts::OS {
        "macos" => Os::MacOs,
        "ios" => Os::Ios,
        "linux" => Os::Linux,
        "windows" => Os::Windows,
        "android" => Os::Android,
        _ => Os::Web,
    })
}

/// Whether the app runs on macOS with its AppKit views.
fn mac_os() -> bool {
    cfg!(target_os = "macos") && host_os() == Os::MacOs
}

/// Whether the app runs on iOS with its UIKit views.
fn ios() -> bool {
    cfg!(target_os = "ios") && host_os() == Os::Ios
}

/// Which native views this platform has, and what the floaters show.
#[module]
pub struct Native;

#[module]
impl Native {
    /// The shortcut that opens the command bar from anywhere.
    pub const COMMAND_BAR_HOTKEY: &'static str = command_bar::HOTKEY_LABEL;

    /// Whether the app runs on macOS, where the AppKit views are
    /// registered (the kit, the command bar and the floaters).
    pub fn on_mac_os() -> bool {
        mac_os()
    }

    /// Whether the app runs on iOS, where the UIKit views are registered
    /// (`PlainEdges`, the controls and most of the kit).
    pub fn on_ios() -> bool {
        ios()
    }

    /// On Android, hands a key pressed while nothing has the focus to the
    /// app's view; elsewhere does nothing.
    pub fn keep_key_focus(cx: &mut ModuleCx) {
        #[cfg(target_os = "android")]
        drop(cx.run_on_main_thread(crate::native::android::keep_key_focus));
        #[cfg(not(target_os = "android"))]
        let _ = cx;
    }

    /// Has the iOS and Android controls made from now on draw their text in
    /// `family` at `size`; elsewhere does nothing.
    pub fn control_type(family: String, size: f64) {
        #[cfg(any(target_os = "ios", target_os = "android"))]
        crate::native::typeface::set_control(family, size);
        #[cfg(not(any(target_os = "ios", target_os = "android")))]
        let _ = (family, size);
    }

    /// On iOS, draws the system tab bar's labels in `family` at `size` and
    /// CSS `weight`, in the hex `colour`; elsewhere does nothing.
    pub fn tab_bar_type(family: String, size: f64, weight: f64, colour: String, cx: &mut ModuleCx) {
        #[cfg(target_os = "ios")]
        {
            let colour = nsh_core::Hsla::parse_hex(&colour).ok().map(|hsla| {
                let (r, g, b, _) = nsh_core::Color::from(hsla).to_f64();
                [r, g, b]
            });
            drop(cx.run_on_main_thread(move || {
                crate::native::ios::typography::tab_labels(&family, size, weight, colour);
            }));
        }
        #[cfg(not(target_os = "ios"))]
        let _ = (cx, family, size, weight, colour);
    }

    /// Whether the desktop blurs what is behind the app's window: on
    /// Linux, GNOME 51 and later.
    pub fn window_blurs() -> bool {
        #[cfg(target_os = "linux")]
        return crate::native::linux::window_blurs();
        #[cfg(not(target_os = "linux"))]
        false
    }

    /// Whether the command bar's panel and status item exist here (macOS).
    pub fn command_bar_available() -> bool {
        mac_os()
    }

    /// Whether the notch floater exists here (macOS).
    pub fn notch_available() -> bool {
        mac_os()
    }

    /// Whether the menu bar chart exists here (macOS).
    pub fn menubar_chart_available() -> bool {
        mac_os()
    }

    /// Whether the notch floater is shown now: it outlives the page that
    /// shows it, so the next page reads it back.
    pub fn notch_shown() -> bool {
        notch::shown()
    }

    /// Whether the menu bar chart's status item is shown now, as
    /// `notchShown` reads the floater's.
    pub fn menubar_chart_shown() -> bool {
        menubar_chart::shown()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_host_os_falls_back_to_the_build_target() {
        // No engine runs these tests: the build's target answers.
        let expected = match std::env::consts::OS {
            "macos" => Os::MacOs,
            "ios" => Os::Ios,
            "android" => Os::Android,
            "linux" => Os::Linux,
            "windows" => Os::Windows,
            _ => Os::Web,
        };
        assert_eq!(host_os(), expected);
        assert_eq!(mac_os(), cfg!(target_os = "macos"));
        assert_eq!(ios(), cfg!(target_os = "ios"));
    }

    #[test]
    fn the_module_answers_with_no_reactive_runtime_entered() {
        // These run off any engine, as a call from a component's render
        // does: they must not touch a signal.
        assert_eq!(Native::on_mac_os(), cfg!(target_os = "macos"));
        assert_eq!(Native::on_ios(), cfg!(target_os = "ios"));
        assert_eq!(Native::command_bar_available(), cfg!(target_os = "macos"));
        assert!(!Native::notch_shown() && !Native::menubar_chart_shown());
        assert_eq!(Native::COMMAND_BAR_HOTKEY, "⌥Space");
        let expected = match (cfg!(target_os = "macos"), std::env::consts::OS) {
            (true, "macos") => Some("macOS"),
            (_, "ios") => Some("iOS"),
            (_, "linux") => Some("Linux"),
            (_, "windows") => Some("Windows"),
            _ => None,
        };
        assert_eq!(crate::System::platform().as_deref(), expected);
    }
}
