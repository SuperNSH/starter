//! The control gallery: every wrapper in `crate::ui`, shown with its
//! states, in a scrolled, sectioned layout that renders in light and dark
//! and at phone and desktop width.

use nsh_base::dock::{DockAreaLayout, DockLayout};
use nsh_base::theme;
use nsh_core::element::Text;
use nsh_core::prelude::*;
// nsh_core's prelude has a `t!` of its own; the gallery translates with rust-i18n.
use rust_i18n::t;

use crate::store::locale;
use crate::ui::{
    avatar, button, carousel, collapse, color, command, controls, dialog, dock, editor, field,
    layout, link, number, pagination, pickers, popups, resizable, select, sheet, table, tabs, text,
    toast, tree,
};

/// Made again when the language changes, for wrappers that take their text
/// once; the state they show lives in signals outside, so a rebuild keeps it.
fn relabeled<E: IntoElements>(build: impl Fn() -> E + 'static) -> AnyElement {
    dynamic(move || {
        locale::app_locale();
        untracked(&build)
    })
}

thread_local! {
    static KEPT: std::cell::RefCell<std::collections::HashMap<(String, &'static str), &'static str>> =
        std::cell::RefCell::default();
}

/// `key`'s text now, for a wrapper that wants `&'static str`: kept once per
/// language, so it never grows past the strings file. Read inside [`relabeled`].
fn tr(key: &'static str) -> &'static str {
    let language = rust_i18n::locale().to_string();
    KEPT.with(|kept| {
        *kept
            .borrow_mut()
            .entry((language, key))
            .or_insert_with(|| Box::leak(t!(key).into_owned().into_boxed_str()))
    })
}

/// `key`'s text with its `%{name}` slots filled, read on every run so a
/// binding given it redraws when the language changes.
fn tf(key: &'static str, args: &[(&str, String)]) -> String {
    locale::app_locale();
    args.iter()
        .fold(t!(key).into_owned(), |text, (name, value)| {
            text.replace(&format!("%{{{name}}}"), value)
        })
}

/// A section's heading: its chip's text, in the current language.
fn heading(title: &'static str) -> impl Fn() -> String + 'static {
    move || navigator::section_title(title)
}

/// A switch row whose label follows the language; `name` stays what screen
/// readers and tests know it by.
fn switch_tr(key: &'static str, name: &'static str, checked: Signal<bool>) -> impl IntoElement {
    controls::switch_row_with(
        locale::text(key),
        checked,
        move |next| checked.set(next),
        name,
    )
}

/// Every section, in order: the navigator filters and reveals them.
fn sections(
    open_dialog: Signal<bool>,
    open_sheet: Signal<bool>,
    open_form_sheet: Signal<bool>,
    open_full_dialog: Signal<bool>,
    deletable: Signal<bool>,
) -> Vec<navigator::Entry> {
    use navigator::entry;
    vec![
        entry("Buttons", "press variant size disabled", buttons_section),
        entry(
            "Native controls",
            "system uikit appkit switch segmented",
            native_section,
        ),
        entry(
            "Choices from a list",
            "select combobox fruit tags",
            choices_section,
        ),
        entry(
            "Text and marks",
            "title body badge skeleton code",
            text_section,
        ),
        entry("Fields", "input text password multiline", fields_section),
        entry("Controls", "switch checkbox radio slider", controls_section),
        entry(
            "Selection and toggles",
            "tabs toggle toolbar avatar",
            selection_section,
        ),
        entry("Navigation rows", "nav list row", nav_rows_section),
        entry(
            "Pickers",
            "date calendar time number otp color",
            pickers_section,
        ),
        entry(
            "Overlays",
            "menu popover tooltip dialog sheet toast command",
            move || {
                overlays_section(
                    open_dialog,
                    open_sheet,
                    open_form_sheet,
                    open_full_dialog,
                    deletable,
                )
            },
        ),
        entry("Data views", "table data tree pagination", data_section),
        entry(
            "Surfaces",
            "card accordion collapsible carousel resizable dock",
            surfaces_section,
        ),
        entry("Link and scroll bar", "link url scrollbar", link_section),
        entry("Layout", "breadcrumb group stat split", layout_section),
        entry(
            "Loading",
            "spinner progress skeleton empty",
            loading_section,
        ),
        entry("Messaging", "chat bubble reply", messaging_section),
        entry("Media", "avatar image attachment", media_section),
        entry("Markdown", "markdown preview source", markdown_section),
        entry("Theme", "token color radius type spacing", theme_section),
        entry(
            "Keys and tags",
            "kbd shortcut keyboard tag outline rounded square",
            keys_tags_section,
        ),
        entry(
            "Button menus and groups",
            "split dropdown menu group segmented selection",
            button_groups_section,
        ),
        entry(
            "Icons and labels",
            "icon lucide size label highlight mask",
            icons_labels_section,
        ),
        entry(
            "Toolbar",
            "toolbar mixed controls select search toggle",
            toolbar_section,
        ),
        entry(
            "Rating and sliders",
            "rating stars range slider vertical logarithmic",
            ratings_section,
        ),
        entry(
            "Input groups and steps",
            "input group prefix suffix addon stepper wizard steps",
            input_groups_section,
        ),
        entry(
            "Token input",
            "token mention command composer reference",
            tokens_section,
        ),
        entry(
            "More pickers",
            "combobox limit select group grouped",
            pickers_more_section,
        ),
        entry(
            "Descriptions and markers",
            "description list marker highlight clamp lines text view",
            text_more_section,
        ),
        entry("Focus trap", "focus trap tab keyboard", focus_trap_section),
        entry(
            "Code editor",
            "editor large text go to line soft wrap",
            code_editor_section,
        ),
        entry(
            "Streaming markdown",
            "stream markdown fade copy block",
            stream_section,
        ),
        entry(
            "Sectioned list",
            "list section search lazy load more companies sticky",
            company_list_section,
        ),
        entry(
            "Trees and tables",
            "tree keyboard table bordered caption footer invoices",
            tables_more_section,
        ),
        entry(
            "Tab styles and carousels",
            "tabs underline pill outline segmented carousel vertical looping",
            tab_styles_section,
        ),
        entry(
            "Charts",
            "chart candlestick radar stacked bar plot",
            charts_section,
        ),
        entry(
            "Theme colors",
            "theme color browser tree category token swatch copy",
            theme_colors_section,
        ),
        entry(
            "Shimmer",
            "shimmer loading highlight sweep",
            shimmer_section,
        ),
        entry(
            "Empty states",
            "empty state blank no results outline background avatar",
            empty_states_section,
        ),
        entry(
            "Alerts and hover cards",
            "alert banner alert dialog confirm permission hover card timing",
            alerts_section,
        ),
        entry(
            "Progress and spinners",
            "circular ring spinner loading button progress",
            rings_section,
        ),
    ]
}

/// The UI gallery page.
pub fn gallery_page() -> impl IntoElement {
    let open_dialog = signal(false);
    let open_sheet = signal(false);
    let open_form_sheet = signal(false);
    let open_full_dialog = signal(false);
    let deletable = signal(false);
    view()
        .flex_1()
        .bg(move || theme().background)
        .text_color(move || theme().foreground)
        .child(
            crate::ui::layout::page_scroll(0.0)
                .test_id("gallery-scroll")
                .child(
                    layout::page_body()
                        .max_w(px(720.0))
                        .child(text::page_intro(
                            locale::text("gallery.page.title"),
                            locale::text("gallery.page.intro"),
                        ))
                        .child(navigator::navigated(sections(
                            open_dialog,
                            open_sheet,
                            open_form_sheet,
                            open_full_dialog,
                            deletable,
                        ))),
                ),
        )
        .child(toast::toast_host())
        .child(dialog::dialog_sheet(
            open_form_sheet,
            move || open_form_sheet.set(false),
            || {
                view()
                    .flex_col()
                    .gap_3()
                    .child(text::section_title(locale::text(
                        "gallery.page.invite.title",
                    )))
                    .child(text::muted(locale::text("gallery.page.invite.body")))
                    .into_element()
            },
        ))
        .child(dialog::dialog_of(
            open_full_dialog,
            move || open_full_dialog.set(false),
            move || {
                view()
                    .flex_col()
                    .gap_3()
                    .p_4()
                    .child(text::section_title(locale::text(
                        "gallery.page.review.title",
                    )))
                    .child(text::body(locale::text("gallery.page.review.body")))
                    .child(button::button_with(
                        locale::text("gallery.page.done"),
                        button::ButtonVariant::Primary,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || open_full_dialog.set(false),
                    ))
                    .into_element()
            },
        ))
        .child(relabeled(move || {
            dialog::dialog_card(
                open_dialog,
                tr("gallery.page.draft.title").into(),
                move || open_dialog.set(false),
                || text::body(locale::text("gallery.page.draft.body")).into_element(),
                move || {
                    view()
                        .flex_row()
                        .justify_end()
                        .gap_2()
                        .child(button::button_with(
                            locale::text("gallery.page.cancel"),
                            button::ButtonVariant::Outline,
                            button::ButtonSize::Small,
                            false,
                            None,
                            move || open_dialog.set(false),
                        ))
                        .child(button::button_with(
                            locale::text("gallery.page.delete"),
                            button::ButtonVariant::Danger,
                            button::ButtonSize::Small,
                            false,
                            None,
                            move || {
                                deletable.set(true);
                                open_dialog.set(false);
                            },
                        ))
                        .into_element()
                },
            )
        }))
        .child(sheet::sheet_of(open_sheet, Placement::Bottom, || {
            view()
                .flex_col()
                .gap_3()
                .child(text::section_title(locale::text(
                    "gallery.page.filters.title",
                )))
                .child(switch_tr(
                    "gallery.page.filters.unread",
                    "Only unread",
                    signal(false),
                ))
                .child(switch_tr(
                    "gallery.page.filters.by_date",
                    "Sort by date",
                    signal(true),
                ))
                .into_element()
        }))
}

mod alerts;
mod basics;
mod button_groups;
mod charts;
mod code_editor;
mod company_list;
mod empty_states;
mod focus_trap;
mod icons_labels;
mod input_groups;
mod inputs;
mod keys_tags;
mod layout_parts;
mod loading;
mod markdown_view;
mod media;
mod messaging;
mod navigator;
mod pickers_more;
mod ratings;
mod rings;
mod shimmer;
mod stepper;
mod stream;
mod surfaces;
mod tab_styles;
mod tables_more;
mod text_more;
mod theme_colors;
mod theme_tokens;
mod tokens;
mod toolbar;

use alerts::*;
use basics::*;
use button_groups::*;
use charts::*;
use code_editor::*;
use company_list::*;
use empty_states::*;
use focus_trap::*;
use icons_labels::*;
use input_groups::*;
use inputs::*;
use keys_tags::*;
use layout_parts::*;
use loading::*;
use markdown_view::*;
use media::*;
use messaging::*;
use pickers_more::*;
use ratings::*;
use rings::*;
use shimmer::*;
use stream::*;
use surfaces::*;
use tab_styles::*;
use tables_more::*;
use text_more::*;
use theme_colors::*;
use theme_tokens::*;
use tokens::*;
use toolbar::*;
