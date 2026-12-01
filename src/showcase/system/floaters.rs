//! The floaters: the notch floater (AppKit, `native::notch`) and a desktop
//! clock in a window of its own: borderless, transparent, click-through
//! and above other windows, all through NSH's window attributes.

use nsh_base::theme;
use nsh_core::{
    JsonValue,
    desktop::{
        WindowAttributes, WindowFrameStyle, WindowKind, WindowLevel, WindowPointerEvents,
        WindowPosition, Workspaces,
    },
    element::desktop::{OpenChange, window as desktop_window},
    prelude::*,
};

use super::clock::digital;
use super::view::System;
use crate::native::notch;
use crate::ui::controls::switch_row_with;
use crate::ui::text::muted;

/// The notch floater's switch, and the bridge that carries it to AppKit.
fn notch_row() -> AnyElement {
    if !notch::available() {
        return muted("The notch floater is an AppKit panel: macOS only.").into_element();
    }
    // The floater outlives the page, so the switch starts where it is.
    let shown = signal(notch::shown());
    view()
        .flex_col()
        .gap_1()
        .child(switch_row_with(
            "Notch floater",
            move || shown.get(),
            move |on| shown.set(on),
            "Notch floater",
        ))
        .child(muted(
            "Sits over the notch (top center under the menu bar without one); hover it for the time, battery and CPU.",
        ))
        .child(
            nsh_core::element::native(notch::BRIDGE)
                .prop("shown", move || JsonValue::from(shown.get()))
                .absolute()
                .w(px(0.0))
                .h(px(0.0)),
        )
        .into_element()
}

/// The clock's window: no frame, no background, no shadow, passing every
/// press to what is below it.
fn clock_window(sys: System, open: Signal<bool>) -> impl IntoElement {
    let mut attributes = WindowAttributes::default();
    attributes.frame = Some(WindowFrameStyle::None);
    attributes.transparent = Some(true);
    attributes.shadow = Some(false);
    attributes.pointer_events = Some(WindowPointerEvents::None);
    attributes.level = Some(WindowLevel::Floating);
    attributes.workspaces = Some(Workspaces::All);
    attributes.focusable = Some(false);
    attributes.activate = Some(false);
    attributes.resizable = Some(false);
    attributes.taskbar = Some(false);
    desktop_window()
        .id("system-clock")
        .kind(WindowKind::Panel)
        .title("Desktop clock".to_owned())
        .default_size(size(px(240.0), px(104.0)))
        .default_position(WindowPosition::At(point(px(56.0), px(120.0))))
        .attributes(attributes)
        .open(move || open.get())
        .on_open_change(move |change: &OpenChange| {
            if !change.open {
                open.set(false);
            }
        })
        .content(move || {
            view()
                .flex_1()
                .flex_col()
                .justify_center()
                .px_5()
                .rounded(move || theme().radius)
                .bg(move || theme().card.opacity(0.82))
                .child(
                    text(move || digital(sys.now_ms.get()))
                        .text_3xl()
                        .font_weight(FontWeight::SEMIBOLD)
                        .tabular_nums()
                        .text_color(move || theme().card_foreground),
                )
                .child(
                    text("UTC · clicks pass through")
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                )
        })
}

/// The desktop clock's switch and window (desktops only).
fn clock_row(sys: System) -> AnyElement {
    if !is_desktop() {
        return muted("The desktop clock is a window of its own: desktops only.").into_element();
    }
    let open = signal(false);
    view()
        .flex_col()
        .gap_1()
        .child(switch_row_with(
            "Desktop clock",
            move || open.get(),
            move |on| open.set(on),
            "Desktop clock",
        ))
        .child(view().test_id("system-desktop-clock").child(muted(move || {
            if open.get() {
                "Open: borderless, transparent, click-through, above other windows"
            } else {
                "Closed"
            }
        })))
        .child(clock_window(sys, open))
        .into_element()
}

/// The section.
pub(crate) fn floaters_section(sys: System) -> impl IntoElement {
    view()
        .flex_col()
        .gap_4()
        .max_w(px(560.0))
        .child(notch_row())
        .child(clock_row(sys))
}
