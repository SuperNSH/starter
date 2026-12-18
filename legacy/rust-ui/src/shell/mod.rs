pub mod account;
pub mod back;
pub mod boundary;
pub mod chrome;
pub mod command_bar;
pub mod commands;
pub mod deep_link;
pub mod error_surface;
pub mod first_run;
pub mod menus;
pub mod page;
pub mod palette;
pub mod shutdown;
pub mod status;
pub mod tray;

use nsh_base::{nav_stack, theme};
use nsh_core::{element::ImageSrc, prelude::*};

use crate::{
    pages,
    routes::Route,
    store::{locale, nav},
    ui::{
        button::icon_svg_button,
        glass, icons,
        tab_bar::{ThemedTab, mobile_tab_bar, tab_item, themed_tab_bar},
        toast,
    },
};

const RAIL_WIDTH: f32 = 52.0;

pub fn desktop() -> bool {
    window().width >= if is_desktop() { px(700.0) } else { px(900.0) }
}

pub fn shell() -> impl IntoElement {
    glass::shell_root(view().flex_1().test_id("shell-root"))
        .child(when(desktop, desktop_shell).otherwise(phone_shell))
        .child(palette::palette_dialog())
        .child(command_bar::bridge())
        .child(back::exit_prompt_dialog())
        .child(toast::toast_host())
        .child(error_surface::error_surface())
}

fn phone_shell() -> AnyElement {
    let tabs = pages::tabs();
    let selected = signal(tabs.len() as u32);
    effect(move || {
        let at = tabs
            .iter()
            .position(|tab| *tab == nav::current())
            .map_or(tabs.len() as u32, |at| at as u32);
        selected.set(at);
    });
    nav::set_pushes_children(true);
    cleanup(|| nav::set_pushes_children(false));
    effect(move || {
        if let Some(route) = tabs.get(selected.get() as usize)
            && nav::current() != *route
        {
            nav::open(*route);
        }
    });
    view()
        .flex_1()
        .flex_col()
        .child(
            nav_stack()
                .flex_1()
                .child(page::page_screen(Route::Home))
                .child(pushed()),
        )
        .child(
            view()
                .absolute()
                .left_0()
                .right_0()
                .bottom_0()
                .style_when(
                    move || nav::current().parent().is_some(),
                    |s| {
                        s.opacity(0.0)
                            .translate_y(relative(1.0))
                            .pointer_events(nsh_core::PointerEvents::None)
                    },
                )
                .child(
                    when(
                        || os() == nsh_core::platform::Os::Android,
                        move || {
                            themed_tab_bar(
                                tabs.iter()
                                    .map(|route| route.page())
                                    .map(|page| ThemedTab {
                                        label: locale::page_title(page.key, page.title),
                                        svg: page.icon,
                                        test_id: format!("tab-{}", page.key),
                                    })
                                    .collect(),
                                selected,
                            )
                            .into_element()
                        },
                    )
                    .otherwise(move || {
                        let ios = os() == nsh_core::platform::Os::Ios;
                        mobile_tab_bar(
                            tabs.iter()
                                .map(|route| route.page())
                                .map(|page| {
                                    tab_item(
                                        locale::page_title(page.key, page.title),
                                        ios.then_some(page.symbol),
                                    )
                                })
                                .collect::<Vec<_>>(),
                            selected,
                        )
                        .into_element()
                    }),
                ),
        )
        .into_element()
}

fn desktop_shell() -> AnyElement {
    chrome::install();
    view()
        .flex_1()
        .flex_row()
        .child(when(chrome::sidebar_open, sidebar))
        .child(pane())
        .into_element()
}

fn pane() -> AnyElement {
    let card = glass::has_window_material;
    view()
        .test_id("shell-pane")
        .flex_1()
        .flex_col()
        .overflow_hidden()
        .m(move || {
            if card() {
                px(glass::PANE_INSET)
            } else {
                px(0.0)
            }
        })
        .rounded(move || {
            if card() {
                px(glass::PANE_RADIUS)
            } else {
                px(0.0)
            }
        })
        .border(move || if card() { px(1.0) } else { px(0.0) })
        .border_color(move || {
            if card() {
                crate::ui::tokens::pane_edge()
            } else {
                AdaptiveColor::TRANSPARENT
            }
        })
        .bg(move || {
            if card() {
                theme().background
            } else {
                AdaptiveColor::TRANSPARENT
            }
        })
        .child(
            nav_stack()
                .flex_1()
                .child(page::page_screen(Route::Home))
                .child(pushed()),
        )
        .child(status::status_bar())
        .into_element()
}

fn pushed() -> AnyElement {
    let routes = nav::stack();
    each(
        move || routes.with(|routes| routes.0.clone()),
        |route: &Route| route.stack_key(),
        |route, depth| {
            let route = route.get_untracked();
            page::page_screen(route).on_dismiss(move || nav::truncate(depth.get_untracked()))
        },
    )
    .into_element()
}

fn sidebar() -> impl IntoElement {
    let on_material = glass::has_window_material;
    view()
        .test_id("shell-sidebar")
        .w(move || {
            if chrome::sidebar_rail() {
                px(RAIL_WIDTH)
            } else {
                px(232.0)
            }
        })
        .flex_col()
        .bg(move || {
            if on_material() {
                AdaptiveColor::TRANSPARENT
            } else {
                theme().card
            }
        })
        .border_r(move || if on_material() { px(0.0) } else { px(1.0) })
        .border_color(move || theme().border)
        .child(
            view()
                .h(px(chrome::TITLE_BAR))
                .flex_row()
                .items_center()
                .justify_end()
                .px_3()
                .window_drag(true)
                .child(when(
                    || !chrome::sidebar_rail(),
                    || icon_svg_button(icons::SIDEBAR, "Hide sidebar", chrome::toggle_sidebar),
                )),
        )
        .child(
            scroll().flex_1().child(
                view()
                    .px_2()
                    .pb_4()
                    .gap(px(1.0))
                    .child(when(
                        || !chrome::sidebar_rail(),
                        || {
                            text("Pages")
                                .text_size(px(11.0))
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(move || theme().muted_foreground)
                                .px_2()
                                .pt_1()
                                .pb_1()
                        },
                    ))
                    .children(pages::sidebar().iter().copied().map(sidebar_row)),
            ),
        )
        .child(
            view()
                .p_2()
                .border_t_1()
                .border_color(move || theme().border)
                .child(rail_toggle()),
        )
}

fn rail_toggle() -> AnyElement {
    dynamic(|| {
        let collapsed = chrome::sidebar_rail();
        let label = locale::text(if collapsed {
            "shell.sidebar.expand"
        } else {
            "shell.sidebar.collapse"
        })();
        nsh_base::button()
            .on_press(chrome::toggle_rail)
            .accessibility_label(label.clone())
            .test_id("sidebar-rail-toggle")
            .w_full()
            .h(px(30.0))
            .px_2()
            .flex_row()
            .items_center()
            .justify_center()
            .gap_2()
            .rounded(px(6.0))
            .hover(|s| s.bg(hover_fill))
            .focus(|s| {
                s.outline(px(2.0))
                    .outline_offset(px(-2.0))
                    .outline_color(move || theme().ring)
            })
            .child(
                svg(ImageSrc::svg_markup(icons::SIDEBAR))
                    .size(px(16.0))
                    .text_color(move || theme().muted_foreground),
            )
            .children((!collapsed).then(|| {
                text(label)
                    .flex_1()
                    .text_size(px(13.0))
                    .number_of_lines(1)
                    .text_color(move || theme().muted_foreground)
            }))
            .into_element()
    })
    .into_element()
}

fn hover_fill() -> AdaptiveColor {
    if glass::on() {
        crate::ui::tokens::glass_hover()
    } else {
        theme().accent.opacity(0.5)
    }
}

fn sidebar_row(route: Route) -> AnyElement {
    let page = route.page();
    let selected = move || nav::current() == route;
    let tint = move || {
        if selected() {
            theme().foreground
        } else {
            theme().muted_foreground
        }
    };
    let glass = glass::on;
    let liquid = glass::liquid_glass;
    let capsule = move || glass() && !liquid();
    nsh_base::button()
        .on_press(move || nav::open(route))
        .accessibility_label(locale::page_title(page.key, page.title))
        .selected(selected)
        .w_full()
        .h(px(30.0))
        .px_2()
        .flex_row()
        .items_center()
        .gap_2()
        .style_when(chrome::sidebar_rail, |s| s.justify_center())
        .rounded(move || if glass() { px(15.0) } else { px(6.0) })
        .border(move || if capsule() { px(1.0) } else { px(0.0) })
        .border_color(AdaptiveColor::TRANSPARENT)
        .transition_colors()
        .hover(|s| s.bg(hover_fill))
        .selected_style(|s| {
            s.bg(move || match (glass(), liquid()) {
                (false, _) => theme().accent,
                (true, false) => crate::ui::tokens::glass_selected(),
                (true, true) => AdaptiveColor::TRANSPARENT,
            })
            .border_color(move || {
                if capsule() {
                    crate::ui::tokens::glass_selected_edge()
                } else {
                    AdaptiveColor::TRANSPARENT
                }
            })
            .style_when(
                move || glass() && liquid(),
                |s| {
                    s.glass_effect(nsh_core::GlassEffect::Regular.interactive())
                        .backdrop_blur(px(24.0))
                        .backdrop_saturate(1.6)
                },
            )
            .glass_tint_color(move || {
                (glass() && liquid()).then(crate::ui::tokens::glass_selected_tint)
            })
        })
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(-2.0))
                .outline_color(move || theme().ring)
        })
        .child(
            view()
                .test_id(&format!("nav-{}", page.key))
                .flex_1()
                .flex_row()
                .items_center()
                .gap_2()
                .child(
                    svg(ImageSrc::svg_markup(page.icon))
                        .size(px(16.0))
                        .text_color(tint),
                )
                .style_when(chrome::sidebar_rail, |s| s.justify_center())
                .child(when(
                    || !chrome::sidebar_rail(),
                    move || {
                        text(move || locale::page_title(page.key, page.title).to_string())
                            .flex_1()
                            .text_size(px(13.0))
                            .font_weight(FontWeight::MEDIUM)
                            .number_of_lines(1)
                            .text_color(move || theme().foreground)
                    },
                )),
        )
        .into_element()
}
