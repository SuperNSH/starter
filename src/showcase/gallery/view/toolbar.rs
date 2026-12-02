//! A toolbar with mixed controls: grouped buttons, toggles, a select and
//! a search field, with one keyboard stop per control group.

use super::*;

pub(super) fn toolbar_section() -> impl IntoElement {
    let bold = signal(false);
    let italic = signal(false);
    let font = signal(Some(SharedString::from("inter")));
    let market = signal(Some(SharedString::from("all")));
    let search = signal(String::new());
    // The last action, as its string's key: the line reads it in the current language.
    let log = signal("gallery.toolbar.log.ready");
    let did = move |what: &'static str| move || log.set(what);
    layout::section(
        heading("Toolbar"),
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
                                locale::text("gallery.toolbar.new"),
                                button::ButtonVariant::Ghost,
                                button::ButtonSize::Small,
                                false,
                                Some("New"),
                                did("gallery.toolbar.log.new"),
                            )
                            .into_element(),
                            button::button_with(
                                locale::text("gallery.toolbar.save"),
                                button::ButtonVariant::Ghost,
                                button::ButtonSize::Small,
                                false,
                                Some("Save"),
                                did("gallery.toolbar.log.saved"),
                            )
                            .into_element(),
                        ])
                        .into_element(),
                        tabs::toolbar_divider().into_element(),
                        tabs::toolbar_group_of([
                            button::icon_button("↺", "Undo", did("gallery.toolbar.log.undid"))
                                .into_element(),
                            button::icon_button("↻", "Redo", did("gallery.toolbar.log.redid"))
                                .into_element(),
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
                    .child(view().min_w(px(140.0)).child(relabeled(move || {
                        select::select_field(
                            "Font",
                            vec![
                                select::choice("inter", "Inter"),
                                select::choice("sf", "SF Pro"),
                                select::choice("georgia", "Georgia"),
                            ],
                            font,
                            tr("gallery.toolbar.font"),
                        )
                    })))
                    .child(view().min_w(px(140.0)).child(relabeled(move || {
                        select::select_field(
                            "Market",
                            vec![
                                select::choice("all", tr("gallery.toolbar.market.all")),
                                select::choice("us", tr("gallery.toolbar.market.us")),
                                select::choice("hk", tr("gallery.toolbar.market.hk")),
                            ],
                            market,
                            tr("gallery.toolbar.market"),
                        )
                    })))
                    .child(
                        view().flex_1().min_w(px(140.0)).child(
                            field::text_field(search, "")
                                .placeholder(locale::text("gallery.toolbar.search"))
                                .test_id("toolbar-search"),
                        ),
                    )
                    .child(button::icon_button(
                        "⟳",
                        "Refresh",
                        did("gallery.toolbar.log.refreshed"),
                    )),
            )
            .child(text::muted(move || {
                let mut parts = vec![tf(log.get(), &[])];
                let marks = [
                    (bold.get(), "gallery.toolbar.bold"),
                    (italic.get(), "gallery.toolbar.italic"),
                ];
                parts.extend(marks.iter().filter(|m| m.0).map(|m| tf(m.1, &[])));
                let font = font.get().unwrap_or_default().to_string();
                parts.push(tf("gallery.toolbar.log.font", &[("font", font)]));
                let market = market.get().unwrap_or_default().to_string();
                parts.push(tf("gallery.toolbar.log.market", &[("market", market)]));
                search.with(|s| {
                    if !s.is_empty() {
                        parts.push(tf("gallery.toolbar.log.search", &[("query", s.clone())]));
                    }
                });
                parts.join(" · ")
            })),
    )
}
