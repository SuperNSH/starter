//! A focus trap: while it is on, Tab and Shift+Tab cycle through the
//! trap area's buttons and never leave it, as a dialog keeps the focus.
//! Keyboard bindings fire on the desktops only.

use crate::store::locale::text as tr;

use super::basics::{filled, per_language};
use super::*;

/// The trap's buttons, by the keys of their labels.
const TRAPPED: [&str; 3] = [
    "gallery.focus_trap.trap_1",
    "gallery.focus_trap.trap_2",
    "gallery.focus_trap.trap_3",
];

/// The stop after `at` among `count`, going back with `back`, wrapping.
pub(super) fn cycle(at: Option<usize>, count: usize, back: bool) -> usize {
    match (at, back) {
        (None, false) => 0,
        (None, true) => count - 1,
        (Some(at), false) => (at + 1) % count,
        (Some(at), true) => (at + count - 1) % count,
    }
}

/// Binds Tab and Shift+Tab while mounted: the trap's keys.
fn trap_keys(stops: Vec<ElementRef>, at: Signal<Option<usize>>) -> impl IntoElement {
    let count = stops.len();
    let step = move |back: bool| {
        let next = cycle(at.get_untracked(), count, back);
        at.set(Some(next));
        stops[next].focus();
    };
    let forward = step.clone();
    // In a text field too: a trap that a focused field let go is none.
    let always = || nsh_core::element::KeyOptions {
        when: nsh_core::keymap::When::Always,
        ..Default::default()
    };
    on_key_with("tab", always(), move |_| forward(false));
    on_key_with("shift+tab", always(), move |_| step(true));
    view()
}

pub(super) fn focus_trap_section() -> impl IntoElement {
    let trapped = signal(false);
    let at = signal(None::<usize>);
    let stops: Vec<ElementRef> = TRAPPED.iter().map(|_| element_ref()).collect();
    let outside = |label: &'static str| {
        button::button_with(
            tr(label),
            button::ButtonVariant::Outline,
            button::ButtonSize::Small,
            false,
            None,
            || (),
        )
    };
    let keys = stops.clone();
    layout::section(
        tr("gallery.focus_trap.title"),
        view()
            .flex_col()
            .gap_3()
            .child(text::muted(tr("gallery.focus_trap.note")))
            .child(per_language(move || {
                controls::switch_row(tr("gallery.focus_trap.trap")(), trapped)
            }))
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(outside("gallery.focus_trap.outside_1"))
                    .child(outside("gallery.focus_trap.outside_2")),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .p_3()
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_dashed()
                    .border_color(move || {
                        if trapped.get() {
                            theme().primary
                        } else {
                            theme().border
                        }
                    })
                    .children(TRAPPED.iter().zip(stops).enumerate().map(
                        move |(index, (label, stop))| {
                            button::button_with(
                                tr(label),
                                button::ButtonVariant::Outline,
                                button::ButtonSize::Small,
                                false,
                                None,
                                move || at.set(Some(index)),
                            )
                            .element_ref(&stop)
                        },
                    )),
            )
            .child(outside("gallery.focus_trap.outside_3"))
            .child(when(trapped, move || trap_keys(keys.clone(), at)))
            .child(text::muted(move || match (trapped.get(), at.get()) {
                (false, _) => tr("gallery.focus_trap.free")(),
                (true, None) => tr("gallery.focus_trap.press_tab")(),
                (true, Some(index)) => filled(
                    "gallery.focus_trap.trapped_on",
                    &[("button", tr(TRAPPED[index])())],
                ),
            })),
    )
}

#[cfg(test)]
mod tests {
    use super::cycle;

    #[test]
    fn the_focus_wraps_at_both_ends() {
        assert_eq!(cycle(None, 3, false), 0);
        assert_eq!(cycle(None, 3, true), 2);
        assert_eq!(cycle(Some(2), 3, false), 0);
        assert_eq!(cycle(Some(0), 3, true), 2);
        assert_eq!(cycle(Some(1), 3, false), 2);
    }
}
