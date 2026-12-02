//! The gallery's first sections: choices, the system's own controls,
//! buttons and text. Also the language helpers the gallery's sections
//! share: templates, and labels a control takes once.

use std::cell::RefCell;
use std::collections::HashMap;

use crate::store::locale::{self, text as tr};

use super::*;

/// `key`'s template in the current language with each `%{name}` filled in
/// by its value. Tracked: a binding that calls it redraws when the
/// language changes.
pub(super) fn filled(key: &'static str, values: &[(&str, String)]) -> String {
    values.iter().fold(tr(key)(), |out, (name, value)| {
        out.replace(&format!("%{{{name}}}"), value)
    })
}

/// `f`'s element, built again when the language changes, and only then:
/// for a control that takes its labels once.
pub(super) fn per_language<E: IntoElements + 'static>(f: impl Fn() -> E + 'static) -> AnyElement {
    dynamic(move || {
        locale::app_locale();
        untracked(&f)
    })
}

type Kept = HashMap<(String, Vec<&'static str>), &'static [&'static str]>;

thread_local! {
    static KEPT: RefCell<Kept> = RefCell::new(HashMap::new());
}

/// The texts of `keys` in the current language, for a control that holds
/// `'static` labels: kept once per language, so switching back and forth
/// allocates nothing new. Tracked.
pub(super) fn static_texts(keys: &[&'static str]) -> &'static [&'static str] {
    let code = locale::app_locale();
    KEPT.with(|kept| {
        *kept
            .borrow_mut()
            .entry((code, keys.to_vec()))
            .or_insert_with(|| {
                let texts: Vec<&'static str> = keys
                    .iter()
                    .map(|key| &*Box::leak(tr(key)().into_boxed_str()))
                    .collect();
                Box::leak(texts.into_boxed_slice())
            })
    })
}

/// The text of `key` in the current language, as a `'static` label.
pub(super) fn static_text(key: &'static str) -> &'static str {
    static_texts(&[key])[0]
}

pub(super) fn choices_section() -> impl IntoElement {
    let fruit = signal(None::<SharedString>);
    let tags = signal(Vec::<SharedString>::new());
    layout::section(
        tr("gallery.choices.title"),
        view()
            .flex_col()
            .gap_4()
            .child(field::field(
                tr("gallery.choices.fruit"),
                per_language(move || {
                    select::select_field(
                        "Fruit",
                        vec![
                            select::choice("apple", static_text("gallery.choices.apple")),
                            select::choice("kiwi", static_text("gallery.choices.kiwi")),
                            select::choice("pear", static_text("gallery.choices.pear")),
                        ],
                        fruit,
                        tr("gallery.choices.pick_fruit")(),
                    )
                }),
            ))
            .child(field::field(
                tr("gallery.choices.tags"),
                per_language(move || {
                    select::combobox_field(
                        "Tags",
                        vec![
                            select::choice("rust", "Rust"),
                            select::choice("swift", "Swift"),
                            select::choice("kotlin", "Kotlin"),
                        ],
                        tags,
                        tr("gallery.choices.type_to_tag")(),
                    )
                }),
            ))
            .child(text::muted(move || {
                filled(
                    "gallery.choices.summary",
                    &[
                        ("fruit", fruit.get().unwrap_or_default().to_string()),
                        ("tags", tags.get().join(", ")),
                    ],
                )
            })),
    )
}

/// The platform's own controls (`native::controls`): UIKit's on iOS, AppKit's
/// on macOS, the app's styled ones elsewhere. The app's accent tints them.
pub(super) fn native_section() -> impl IntoElement {
    use crate::native::controls::{
        NativeButtonStyle, is_native, native_button, native_segmented, native_switch,
    };
    const RANGES: [&str; 3] = [
        "gallery.native.day",
        "gallery.native.week",
        "gallery.native.month",
    ];
    let presses = signal(0_u32);
    let press = move || presses.update(|n| *n += 1);
    let airplane = signal(false);
    let range = signal(1_usize);
    layout::section(
        tr("gallery.native.title"),
        view()
            .flex_col()
            .gap_4()
            .child(text::muted(tr(if is_native() {
                "gallery.native.note_system"
            } else {
                "gallery.native.note_app"
            })))
            .child(per_language(move || {
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(native_button(
                        static_text("gallery.native.continue"),
                        NativeButtonStyle::Filled,
                        None,
                        press,
                    ))
                    .child(native_button(
                        static_text("gallery.native.send"),
                        NativeButtonStyle::Tinted,
                        Some("square.and.arrow.up"),
                        press,
                    ))
                    .child(native_button(
                        static_text("gallery.native.later"),
                        NativeButtonStyle::Gray,
                        None,
                        press,
                    ))
                    .child(native_button(
                        static_text("gallery.native.glass"),
                        NativeButtonStyle::Glass,
                        Some("sparkles"),
                        press,
                    ))
                    .child(native_button(
                        static_text("gallery.native.details"),
                        NativeButtonStyle::Plain,
                        Some("info.circle"),
                        press,
                    ))
            }))
            .child(text::muted(move || {
                filled(
                    "gallery.native.presses",
                    &[("count", presses.get().to_string())],
                )
            }))
            .child(per_language(move || {
                native_switch(static_text("gallery.native.airplane"), airplane)
            }))
            .child(per_language(move || {
                native_segmented(static_texts(&RANGES), range)
            }))
            .child(text::muted(move || {
                let state = tr(if airplane.get() {
                    "gallery.native.on"
                } else {
                    "gallery.native.off"
                })();
                let shown = RANGES
                    .get(range.get())
                    .map_or_else(tr("gallery.native.none"), |key| tr(key)());
                filled(
                    "gallery.native.status",
                    &[("state", state), ("range", shown)],
                )
            })),
    )
}

pub(super) fn buttons_section() -> impl IntoElement {
    let pressed = signal(0_u32);
    let disabled = signal(true);
    let plain = |key: &'static str, variant, size| {
        button::button_with(tr(key), variant, size, false, None, || ())
    };
    layout::section(
        tr("gallery.buttons.title"),
        view()
            .flex_col()
            .gap_4()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(button::button(tr("gallery.buttons.primary"), move || {
                        pressed.update(|n| *n += 1)
                    }))
                    .child(plain(
                        "gallery.buttons.secondary",
                        button::ButtonVariant::Secondary,
                        button::ButtonSize::Medium,
                    ))
                    .child(plain(
                        "gallery.buttons.outline",
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Medium,
                    ))
                    .child(plain(
                        "gallery.buttons.ghost",
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Medium,
                    ))
                    .child(plain(
                        "gallery.buttons.danger",
                        button::ButtonVariant::Danger,
                        button::ButtonSize::Medium,
                    )),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(plain(
                        "gallery.buttons.small",
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                    ))
                    .child(plain(
                        "gallery.buttons.large",
                        button::ButtonVariant::Primary,
                        button::ButtonSize::Large,
                    ))
                    .child(button::icon_button("✚", "Add", || ()))
                    .child(button::icon_button("⋯", "More actions", || ()))
                    .child(button::icon_button("＋", "Disabled add", || ())),
            )
            .child(button::button_with(
                tr("gallery.buttons.disabled"),
                button::ButtonVariant::Primary,
                button::ButtonSize::Medium,
                true,
                None,
                || (),
            ))
            .child(
                view()
                    .flex_col()
                    .gap_2()
                    .child(button::button_with(
                        tr("gallery.buttons.enable_delete"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || disabled.set(false),
                    ))
                    .child(button::button_with(
                        tr("gallery.buttons.delete_account"),
                        button::ButtonVariant::Danger,
                        button::ButtonSize::Medium,
                        move || disabled.get(),
                        None,
                        || (),
                    )),
            )
            .child(text::muted(move || {
                filled(
                    "gallery.buttons.pressed",
                    &[("count", pressed.get().to_string())],
                )
            })),
    )
}

pub(super) fn no_picture() -> Option<String> {
    None
}

pub(super) fn text_section() -> impl IntoElement {
    layout::section(
        tr("gallery.text.title"),
        view()
            .flex_col()
            .gap_2()
            .child(text::title(tr("gallery.text.sample_title")))
            .child(text::section_title(tr("gallery.text.section_title")))
            .child(text::body(tr("gallery.text.body")))
            .child(text::muted(tr("gallery.text.secondary")))
            .child(text::label(tr("gallery.text.field_label")))
            .child(
                // Wraps: the code and five badges are wider than a phone.
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .items_center()
                    .child(text::code("nsh_base::button"))
                    .child(layout::badge(
                        tr("gallery.text.badge_default"),
                        layout::BadgeTone::Neutral,
                    ))
                    .child(layout::badge(
                        tr("gallery.text.badge_new"),
                        layout::BadgeTone::Success,
                    ))
                    .child(layout::badge(
                        tr("gallery.text.badge_beta"),
                        layout::BadgeTone::Warning,
                    ))
                    .child(layout::badge(
                        tr("gallery.text.badge_info"),
                        layout::BadgeTone::Info,
                    ))
                    .child(layout::badge(
                        tr("gallery.text.badge_broken"),
                        layout::BadgeTone::Danger,
                    )),
            )
            .child(layout::divider())
            .child(layout::skeleton())
            .child(layout::skeleton_of(56.0)),
    )
}
