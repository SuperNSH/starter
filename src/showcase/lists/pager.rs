use crate::store::locale;
use crate::ui::pagination::pagination_of;
use crate::ui::text::muted;
use nsh_base::theme;
use nsh_core::prelude::*;
use rust_i18n::t;

use super::heading;

const ITEMS: usize = 500;

const PER_PAGE: usize = 10;

fn title(n: usize) -> String {
    format!("Archive {n}")
}

fn archive_row(n: usize) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .justify_between()
        .h(px(44.0))
        .px_3()
        .border_b_1()
        .border_color(move || theme().border.opacity(0.6))
        .child(
            text(title(n))
                .text_sm()
                .tabular_nums()
                .text_color(move || theme().foreground),
        )
        .child(
            text(format!("entry {n}"))
                .text_xs()
                .tabular_nums()
                .text_color(move || theme().muted_foreground),
        )
}

#[component]
pub fn PagerDemo() -> impl IntoElement {
    let page = signal(1_u32);
    let pages = (ITEMS / PER_PAGE) as u32;
    let first = move || ((page.get() as usize - 1) * PER_PAGE + 1).min(ITEMS);
    view()
        .flex_1()
        .gap_2()
        .pb_4()
        .child(
            heading("lists.pager.title").child(muted(move || -> SharedString {
                locale::app_locale();
                t!("lists.pager.note", items = ITEMS, per_page = PER_PAGE)
                    .to_string()
                    .into()
            })),
        )
        .child(
            view()
                .flex_1()
                .rounded_lg()
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().card)
                .overflow_hidden()
                .child(each(
                    move || (first()..(first() + PER_PAGE).min(ITEMS + 1)).collect::<Vec<_>>(),
                    |n: &usize| *n,
                    |n, _| archive_row(n.get()),
                )),
        )
        .child(pagination_of(page, pages))
        .child(
            text(move || {
                locale::app_locale();
                t!("lists.pager.caption", page = page.get(), pages = pages).to_string()
            })
            .test_id("pager-caption")
            .text_sm()
            .tabular_nums()
            .text_color(move || theme().muted_foreground),
        )
}
