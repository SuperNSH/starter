use super::{calendar_view, carousel_view, chat, grid, orders, pager, quotes, tree};
use crate::store::locale;
use crate::ui::text::{muted, section_title};
use nsh_base::{button, theme};
use nsh_core::prelude::*;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum DemoView {
    Orders,
    Quotes,
    Tree,
    Calendar,
    Grid,
    Chat,
    Carousel,
    Pager,
}

const VIEWS: [(DemoView, &str, &str); 8] = [
    (DemoView::Orders, "Orders", "lists.tab.orders"),
    (DemoView::Quotes, "Quotes", "lists.tab.quotes"),
    (DemoView::Tree, "Tree", "lists.tab.tree"),
    (DemoView::Calendar, "Calendar", "lists.tab.calendar"),
    (DemoView::Grid, "Grid", "lists.tab.grid"),
    (DemoView::Chat, "Chat", "lists.tab.chat"),
    (DemoView::Carousel, "Carousel", "lists.tab.carousel"),
    (DemoView::Pager, "Pages", "lists.tab.pager"),
];

pub fn lists_page() -> impl IntoElement {
    let active = signal(DemoView::Orders);
    view()
        .flex_1()
        .bg(move || theme().background)
        .text_color(move || theme().foreground)
        .gap_3()
        .p_4()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .children(VIEWS.map(|(view, label, key)| chip(active, view, label, key))),
        )
        .child(dynamic(move || {
            let content = match active.get() {
                DemoView::Orders => orders::orders_demo().into_element(),
                DemoView::Quotes => quotes::quotes_demo().into_element(),
                DemoView::Tree => tree::tree_demo().into_element(),
                DemoView::Calendar => calendar_view::calendar_demo().into_element(),
                DemoView::Grid => grid::grid_demo().into_element(),
                DemoView::Chat => chat::chat_demo().into_element(),
                DemoView::Carousel => carousel_view::carousel_demo().into_element(),
                DemoView::Pager => pager::pager_demo().into_element(),
            };
            view().flex_1().child(content)
        }))
}

fn chip(
    active: Signal<DemoView>,
    me: DemoView,
    label: &'static str,
    key: &'static str,
) -> impl IntoElement {
    let mine = move || active.get() == me;
    button()
        .test_id(&format!("lists-tab-{}", key_of(me)))
        .selected(mine)
        .accessibility_label(label)
        .hit_slop(6.0)
        .h(px(32.0))
        .px(px(14.0))
        .flex_row()
        .items_center()
        .justify_center()
        .rounded_full()
        .border_1()
        .border_color(move || {
            if mine() {
                theme().primary
            } else {
                theme().border
            }
        })
        .style_when(mine, |s| s.bg(move || theme().primary))
        .style_when(move || !mine(), |s| s.bg(move || theme().card))
        .active(|s| s.opacity(0.7))
        .on_press(move || active.set(me))
        .child(
            text(locale::text(key))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || {
                    if mine() {
                        theme().primary_foreground
                    } else {
                        theme().muted_foreground
                    }
                }),
        )
}

fn key_of(view: DemoView) -> &'static str {
    match view {
        DemoView::Orders => "orders",
        DemoView::Quotes => "quotes",
        DemoView::Tree => "tree",
        DemoView::Calendar => "calendar",
        DemoView::Grid => "grid",
        DemoView::Chat => "chat",
        DemoView::Carousel => "carousel",
        DemoView::Pager => "pager",
    }
}

pub(crate) fn heading(title: &'static str) -> View {
    view().child(section_title(locale::text(title)))
}

pub(crate) fn note(line: &'static str) -> impl IntoElement {
    muted(locale::text(line))
}
