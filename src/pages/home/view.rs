use nsh_base::theme;
use nsh_core::{element::AnyElement, prelude::*};

use crate::{
    pages,
    routes::Route,
    store::{locale, nav},
    ui::{
        layout,
        nav::{chevron, nav_row, nav_tile},
        text::muted,
    },
};

pub fn home_page() -> AnyElement {
    layout::page_scroll(0.0)
        .test_id("home-scroll")
        .child(
            view()
                .gap_6()
                .p_4()
                .pt(px(layout::page_top()))
                .pb(move || layout::page_bottom(16.0))
                .child(muted(locale::text("home.intro")))
                .child(
                    view().gap_3().child(section_label("home.pages")).child(
                        view().flex_row().flex_wrap().gap_3().children(
                            pages::sidebar()
                                .iter()
                                .filter(|route| **route != Route::Home)
                                .map(|route| tile(*route)),
                        ),
                    ),
                )
                .when(!pages::home_rows().is_empty(), |page| {
                    page.child(
                        view().gap_1().child(section_label("home.pushed")).children(
                            pages::home_rows()
                                .iter()
                                .map(|(id, label, open)| demo_row(id, label, *open)),
                        ),
                    )
                }),
        )
        .into_element()
}

fn section_label(key: &'static str) -> impl IntoElement {
    text(locale::text(key))
        .text_xs()
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(move || theme().muted_foreground)
}

fn tile(route: Route) -> AnyElement {
    let page = route.page();
    nav_tile(
        locale::page_title(page.key, page.title),
        page.summary,
        &format!("page-{}", page.key),
        move || nav::open(route),
    )
    .into_element()
}

fn demo_row(id: &'static str, label: &'static str, open: impl Fn() + 'static) -> AnyElement {
    nav_row(label, Some(chevron()), false, id, open).into_element()
}
