use nsh_core::mobile::{TabBarItem, tab_bar};
use nsh_core::prelude::*;

pub fn tab_item(title: &'static str, icon: Option<&'static str>) -> TabBarItem {
    let item = TabBarItem::new(title);
    match icon {
        Some(icon) => item.icon(icon),
        None => item,
    }
}

pub fn mobile_tab_bar(items: Vec<TabBarItem>, selected: Signal<u32>) -> impl IntoElement {
    tab_bar()
        .items(items)
        .selected_index(selected)
        .on_change(move |index: &u32| selected.set(*index))
}

pub struct ThemedTab {
    pub label: &'static str,
    pub svg: &'static str,
    pub test_id: String,
}

pub fn themed_tab_bar(tabs: Vec<ThemedTab>, selected: Signal<u32>) -> impl IntoElement {
    use nsh_base::theme;
    use nsh_core::element::ImageSrc;

    let mut bar = view()
        .w_full()
        .flex_row()
        .pt_1p5()
        .pb_safe_area_plus(px(6.0))
        .border_t_1()
        .border_color(move || theme().border.opacity(0.6))
        .bg(move || theme().background.opacity(0.95));
    for (index, tab) in tabs.into_iter().enumerate() {
        let index = index as u32;
        let on = move || selected.get() == index;
        let color = move || {
            if on() {
                theme().primary
            } else {
                theme().muted_foreground
            }
        };
        bar = bar.child(
            view()
                .test_id(&tab.test_id)
                .accessible(true)
                .label(tab.label)
                .flex_1()
                .items_center()
                .gap_1()
                .on_press(move || selected.set(index))
                .child(
                    view()
                        .w(px(56.0))
                        .h(px(30.0))
                        .rounded_full()
                        .items_center()
                        .justify_center()
                        .bg(move || {
                            if on() {
                                theme().primary.opacity(0.14)
                            } else {
                                theme().primary.opacity(0.0)
                            }
                        })
                        .child(
                            svg(ImageSrc::svg_markup(tab.svg))
                                .size(px(22.0))
                                .text_color(color),
                        ),
                )
                .child(
                    text(tab.label)
                        .text_xs()
                        .font_weight(FontWeight::MEDIUM)
                        .number_of_lines(1)
                        .text_color(color),
                ),
        );
    }
    bar
}
