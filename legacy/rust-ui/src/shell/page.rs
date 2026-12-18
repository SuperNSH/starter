use nsh_base::{nav_page, theme};
use nsh_core::{element::NavPage, prelude::*};

use crate::{
    native::{kit::native_icon_button, soft_edges},
    pages,
    routes::{Content, Frame, Route},
    shell::{account, boundary, chrome, desktop, palette},
    store::nav,
    ui::{glass, icons, layout, nav::themed_header},
};

const CONTENT_MAX: f32 = 1040.0;

fn header_lead() -> Points {
    if chrome::sidebar_open() || !desktop() {
        return px(12.0);
    }
    let inset = if glass::has_window_material() {
        glass::PANE_INSET
    } else {
        0.0
    };
    px((chrome::controls_inset().0 + 12.0 - inset).max(12.0))
}

pub fn page_screen(route: Route) -> NavPage {
    let page = route.page();
    let phone = !is_desktop();
    let ios = os() == nsh_core::platform::Os::Ios;
    let own_stack = page.frame == Frame::OwnStack;
    let pushed = route.parent().is_some();
    let mut screen = themed_header(nav_page().key(route.stack_key()).title(route.title()));
    if pushed {
        screen = screen.hides_bottom_bar_when_pushed(true);
    }
    if phone && pages::tabs().contains(&route) {
        screen = screen.header_back_visible(false).pop_on_swipe(false);
    }
    if phone && own_stack {
        screen = screen.header_visible(false);
    }
    let fixed = phone && page.frame == Frame::Fixed;
    if let Some(action) = &page.action
        && ios
        && phone
    {
        screen = screen
            .header_right(
                view().test_id(action.test_id).child(
                    nsh_base::button()
                        .on_press(action.run)
                        .child(text(action.label)),
                ),
            )
            .header_right_symbol(action.symbol);
    }
    let top_fade = ios && phone && !own_stack;
    screen.header(page_header(route)).child(
        view()
            .flex_1()
            .items_center()
            .when(fixed, |page| {
                page.pt_safe_area()
                    .pb(move || px(layout::tab_bar_room() + safe_area().bottom.0))
            })
            .bg(move || theme().background)
            .child(
                view()
                    .flex_1()
                    .w_full()
                    .max_w(px(CONTENT_MAX))
                    .child(boundary::page_boundary(move || content(route))),
            )
            .child(when(move || top_fade, soft_edges::soft_edges))
            .child(when(
                move || top_fade && !fixed && !pushed,
                || soft_edges::soft_bottom_edge(|| layout::tab_bar_room() + safe_area().bottom.0),
            )),
    )
}

fn content(route: Route) -> AnyElement {
    match (&route.page().content, route.id()) {
        (Content::Plain(draw), _) => draw(),
        (Content::WithId(draw), Some(id)) => draw(id),
        (Content::WithId(_), None) => view().into_element(),
    }
}

fn page_header(route: Route) -> impl IntoElement {
    let lead = move || header_lead();
    view()
        .test_id("page-header")
        .h(px(chrome::TITLE_BAR))
        .flex_row()
        .items_center()
        .gap_1()
        .pl(lead)
        .pr_3()
        .border_b_1()
        .border_color(move || theme().border)
        .bg(move || theme().background)
        .window_drag(true)
        .child(when(
            move || desktop() && !chrome::sidebar_open(),
            || {
                native_icon_button(
                    "sidebar.left",
                    icons::SIDEBAR,
                    "Show sidebar",
                    chrome::toggle_sidebar,
                )
            },
        ))
        .when(route != Route::Home, |header| {
            header.child(native_icon_button(
                "chevron.left",
                icons::BACK,
                "Back",
                nav::pop,
            ))
        })
        .child(
            text(move || route.title())
                .flex_1()
                .px_1()
                .text_size(px(13.0))
                .font_weight(FontWeight::SEMIBOLD)
                .number_of_lines(1),
        )
        .when(is_desktop(), |header| {
            header.child(native_icon_button(
                "magnifyingglass",
                icons::SEARCH,
                "Commands",
                palette::toggle,
            ))
        })
        .child(when(desktop, account::account_menu))
}
