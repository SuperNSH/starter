//! A toolbar with mixed controls: grouped buttons, toggles, a select and
//! a search field, with one keyboard stop per control group.

use super::*;

pub(super) fn toolbar_section() -> impl IntoElement {
    let bold = signal(false);
    let italic = signal(false);
    let font = signal(Some(SharedString::from("inter")));
    let market = signal(Some(SharedString::from("all")));
    let search = signal(String::new());
    let log = signal(SharedString::from("Ready"));
    let did = move |what: &'static str| move || log.set(what.into());
    layout::section(
        "Toolbar",
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .p_1()
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_color(move || theme().border)
                    .child(tabs::toolbar_bar([
                        tabs::toolbar_group_of([
                            button::button_with(
                                "New",
                                button::ButtonVariant::Ghost,
                                button::ButtonSize::Small,
                                false,
                                None,
                                did("New document"),
                            )
                            .into_element(),
                            button::button_with(
                                "Save",
                                button::ButtonVariant::Ghost,
                                button::ButtonSize::Small,
                                false,
                                None,
                                did("Saved"),
                            )
                            .into_element(),
                        ])
                        .into_element(),
                        tabs::toolbar_divider().into_element(),
                        tabs::toolbar_group_of([
                            button::icon_button("↺", "Undo", did("Undid")).into_element(),
                            button::icon_button("↻", "Redo", did("Redid")).into_element(),
                        ])
                        .into_element(),
                        tabs::toolbar_divider().into_element(),
                        tabs::toolbar_group_of([
                            tabs::toggle("B", bold, move |on| bold.set(on)).into_element(),
                            tabs::toggle("I", italic, move |on| italic.set(on)).into_element(),
                        ])
                        .into_element(),
                    ])),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .p_1()
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_color(move || theme().border)
                    .child(view().min_w(px(140.0)).child(select::select_field(
                        "Font",
                        vec![
                            select::choice("inter", "Inter"),
                            select::choice("sf", "SF Pro"),
                            select::choice("georgia", "Georgia"),
                        ],
                        font,
                        "Font",
                    )))
                    .child(view().min_w(px(140.0)).child(select::select_field(
                        "Market",
                        vec![
                            select::choice("all", "All markets"),
                            select::choice("us", "US market"),
                            select::choice("hk", "Hong Kong"),
                        ],
                        market,
                        "Market",
                    )))
                    .child(view().flex_1().min_w(px(140.0)).child(
                        field::text_field(search, "Search orders").test_id("toolbar-search"),
                    ))
                    .child(button::icon_button("⟳", "Refresh", did("Refreshed"))),
            )
            .child(text::muted(move || {
                let mut parts = vec![log.get().to_string()];
                let marks = [(bold.get(), "bold"), (italic.get(), "italic")];
                parts.extend(marks.iter().filter(|m| m.0).map(|m| m.1.to_owned()));
                parts.push(format!("font {}", font.get().unwrap_or_default()));
                parts.push(format!("market {}", market.get().unwrap_or_default()));
                search.with(|s| {
                    if !s.is_empty() {
                        parts.push(format!("search “{s}”"));
                    }
                });
                parts.join(" · ")
            })),
    )
}
