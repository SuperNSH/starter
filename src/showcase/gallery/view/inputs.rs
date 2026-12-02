//! The gallery's input sections: fields, controls, selection, navigation
//! rows and pickers.

use crate::store::locale::text as tr;

use super::basics::{filled, per_language, static_texts};
use super::*;

pub(super) fn fields_section() -> impl IntoElement {
    let name = signal(String::new());
    let password = signal(String::new());
    let bio = signal(String::new());
    let amount = signal(String::new());
    layout::section(
        tr("gallery.fields.title"),
        view()
            .flex_col()
            .gap_4()
            .child(field::field(
                tr("gallery.fields.display_name"),
                field::text_field(name, "Ada Lovelace"),
            ))
            .child(field::field(
                tr("gallery.fields.password"),
                field::password_field(password, "••••••••"),
            ))
            .child(field::field(
                tr("gallery.fields.about_you"),
                field::multiline_field(bio, tr("gallery.fields.about_you_hint")())
                    .placeholder(tr("gallery.fields.about_you_hint")),
            ))
            .child(field::field(
                tr("gallery.fields.amount"),
                field::numeric_field(amount, "0"),
            ))
            .child(text::muted(move || {
                format!(
                    "{} {} {} {}",
                    name.get(),
                    if password.get().is_empty() {
                        ""
                    } else {
                        "•••"
                    },
                    bio.get(),
                    amount.get()
                )
            })),
    )
}

pub(super) fn controls_section() -> impl IntoElement {
    let wifi = signal(true);
    let subscribe = signal(false);
    let all = signal(2_usize);
    let plan = signal(SharedString::from("Standard"));
    let level = signal(60.0_f64);
    layout::section(
        tr("gallery.controls.title"),
        view()
            .flex_col()
            .gap_4()
            .child(controls::switch_row("Wi-Fi", wifi))
            .child(text::muted(move || {
                tr(if wifi.get() {
                    "gallery.controls.wifi_on"
                } else {
                    "gallery.controls.wifi_off"
                })()
            }))
            .child(per_language(move || {
                controls::checkbox_row(tr("gallery.controls.subscribe")(), subscribe)
            }))
            .child(per_language(move || {
                controls::checkbox_tri_state(tr("gallery.controls.select_all")(), all, 2)
            }))
            .child(controls::radio_group_control(
                &["Basic", "Standard", "Pro"],
                plan,
            ))
            .child(controls::slider(level, 0.0, 100.0))
            .child(controls::progress(move || level.get() as f32))
            .child(controls::progress_indeterminate())
            .child(text::muted(move || {
                filled(
                    "gallery.controls.level",
                    &[("level", (level.get().round() as u32).to_string())],
                )
            }))
            .child(text::muted(move || {
                filled(
                    "gallery.controls.selected",
                    &[
                        ("count", all.get().to_string()),
                        ("plan", plan.get().to_string()),
                    ],
                )
            })),
    )
}

pub(super) fn selection_section() -> impl IntoElement {
    const TABS: [&str; 3] = [
        "gallery.selection.overview",
        "gallery.selection.activity",
        "gallery.selection.logs",
    ];
    let tab = signal(0_usize);
    let bold = signal(true);
    let italic = signal(false);
    layout::section(
        tr("gallery.selection.title"),
        view()
            .flex_col()
            .gap_4()
            .child(per_language(move || {
                tabs::tab_bar(
                    move || tab.get(),
                    static_texts(&TABS),
                    move |at| tab.set(at),
                )
            }))
            .child(text::muted(move || {
                filled(
                    "gallery.selection.showing",
                    &[("tab", tr(TABS[tab.get()])())],
                )
            }))
            .child(tabs::toggle_bar(vec![
                tabs::toggle(tr("gallery.selection.bold"), bold, move |next| {
                    bold.set(next)
                })
                .into_element(),
                tabs::toggle(tr("gallery.selection.italic"), italic, move |next| {
                    italic.set(next)
                })
                .into_element(),
            ]))
            .child(tabs::toolbar_bar(vec![
                button::icon_button("↺", "Undo", || ()).into_element(),
                button::icon_button("↻", "Redo", || ()).into_element(),
                tabs::toolbar_divider().into_element(),
                button::button_with(
                    tr("gallery.selection.share"),
                    button::ButtonVariant::Ghost,
                    button::ButtonSize::Small,
                    false,
                    None,
                    || (),
                )
                .into_element(),
            ]))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .child(avatar::avatar_image(no_picture, "Ada Lovelace", 40.0))
                    .child(avatar::avatar_group_of(
                        [
                            avatar::avatar_image(no_picture, "Grace Hopper", 32.0),
                            avatar::avatar_image(no_picture, "Alan Turing", 32.0),
                            avatar::avatar_image(no_picture, "Edsger Dijkstra", 32.0),
                        ],
                        2,
                    )),
            ),
    )
}

/// The key of a navigation row's name, by the row it names.
fn row_name(row: &str) -> &'static str {
    match row {
        "Home" => "gallery.nav_rows.home",
        "Inbox" => "gallery.nav_rows.inbox",
        "Reports" => "gallery.nav_rows.reports",
        "Archive" => "gallery.nav_rows.archive",
        _ => "gallery.nav_rows.record",
    }
}

pub(super) fn nav_rows_section() -> impl IntoElement {
    // The row picked, by its English name: the rows compare it.
    let which = signal(SharedString::from("Home"));
    let row = move |name: &'static str,
                    trailing: fn() -> Option<nsh_core::element::View>,
                    test_id: &'static str,
                    enabled: bool| {
        per_language(move || {
            let pick = move || which.set(SharedString::from(name));
            crate::ui::nav::nav_row(
                tr(row_name(name))(),
                trailing(),
                computed(move || enabled && which.get().as_ref() == name),
                test_id,
                move || {
                    if enabled {
                        pick()
                    }
                },
            )
            .disabled(!enabled)
        })
    };
    layout::section(
        tr("gallery.nav_rows.title"),
        view()
            .flex_col()
            .gap_2()
            .children([
                row("Home", || None, "nav-home", true),
                row(
                    "Inbox",
                    || Some(view().child(layout::badge("4", layout::BadgeTone::Primary))),
                    "nav-inbox",
                    true,
                ),
                row(
                    "Reports",
                    || Some(crate::ui::nav::chevron()),
                    "nav-reports",
                    true,
                ),
                row(
                    "Archive",
                    || Some(crate::ui::nav::chevron()),
                    "nav-archive",
                    false,
                ),
            ])
            .child(text::muted(move || {
                filled(
                    "gallery.nav_rows.selected",
                    &[("row", tr(row_name(&which.get()))())],
                )
            }))
            .child(per_language(move || {
                crate::ui::nav::list_row(
                    tr("gallery.nav_rows.report")(),
                    tr("gallery.nav_rows.report_detail"),
                    "nav-record",
                    move || which.set(SharedString::from("Record")),
                )
            })),
    )
}

pub(super) fn pickers_section() -> impl IntoElement {
    let chosen = signal(Some(nsh_base::Date::Single(None)));
    let time = signal(SharedString::from("--:--"));
    let count = signal(Some(3.0_f64));
    let code = signal(SharedString::from(""));
    // The picker starts at the theme primary, resolved for the current
    // appearance: a picked color is data, not a style.
    let accent = signal(color(theme().primary));
    layout::section(
        tr("gallery.pickers.title"),
        view()
            .flex_col()
            .gap_4()
            .child(pickers::calendar_of(chosen))
            .child(per_language(move || {
                pickers::date_picker_of("Start date", chosen, tr("gallery.pickers.pick_date")())
            }))
            .child(field::field(
                tr("gallery.pickers.start_time"),
                pickers::time_field_of("Start time", time),
            ))
            .child(field::field(
                tr("gallery.pickers.seats"),
                number::number_field("Seats", count, "1"),
            ))
            .child(field::field(
                tr("gallery.pickers.code"),
                number::otp_field("Code", code, 6, 2),
            ))
            .child(color::color_picker_of(accent, |_| ()))
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(color::color_swatch_of(color(theme().primary), true)),
            )
            .child(text::muted(move || {
                let date = chosen
                    .get()
                    .and_then(|date| date.start())
                    .map(|date| format!("{date}"))
                    .unwrap_or_else(tr("gallery.pickers.none"));
                filled(
                    "gallery.pickers.status",
                    &[
                        ("date", date),
                        ("time", time.get().to_string()),
                        ("code", code.get().to_string()),
                    ],
                )
            })),
    )
}
