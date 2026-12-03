use nsh_base::theme;
use nsh_core::{
    desktop::{MenuRole, WindowFrame},
    element::desktop::{MenuItem, current_window, popup_menu, set_application_menu},
    prelude::*,
};

use rust_i18n::t;

use crate::ui::desktop::{set_window_title, toggle_maximize};

use super::widgets::{hint, localized, panel, quiet_button};
use crate::store::locale;

fn application_menu(picks: Signal<u32>) -> Vec<MenuItem> {
    vec![
        MenuItem::submenu(
            t!("platform.desktop.file").to_string(),
            vec![
                MenuItem::new(t!("platform.desktop.new_note").to_string())
                    .shortcut("mod+n")
                    .on_select(move || picks.update(|count| *count += 1)),
                MenuItem::separator(),
                MenuItem::role(MenuRole::Close),
            ],
        ),
        MenuItem::submenu(
            t!("platform.desktop.help").to_string(),
            vec![
                MenuItem::new(t!("platform.desktop.about").to_string())
                    .on_select(move || picks.update(|count| *count += 1)),
            ],
        ),
    ]
}

fn context_menu() -> Vec<MenuItem> {
    vec![
        MenuItem::new(t!("platform.desktop.copy_path").to_string()),
        MenuItem::separator(),
        MenuItem::new(t!("platform.desktop.remove").to_string()),
    ]
}

#[component]
fn WindowCard() -> impl IntoElement {
    let window = stored(current_window());
    let picks = signal(0_u32);
    effect(move || {
        locale::app_locale();
        set_application_menu(application_menu(picks));
    });
    panel(
        "platform.desktop.title",
        [
            hint("platform.desktop.menu_note"),
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .child(quiet_button(
                    "platform-desktop-title",
                    localized("platform.desktop.title_button"),
                    {
                        move || {
                            let title = format!("{} — {}", t!("app.name"), t!("platform.title"));
                            window.with(|window| set_window_title(window, title));
                            picks.update(|count| *count += 1);
                        }
                    },
                ))
                .child(quiet_button(
                    "platform-desktop-context",
                    localized("platform.desktop.context"),
                    {
                        move || {
                            drop(popup_menu(context_menu()));
                            picks.update(|count| *count += 1);
                        }
                    },
                ))
                .child(quiet_button(
                    "platform-desktop-maximize",
                    localized("platform.desktop.maximize"),
                    {
                        move || {
                            window.with(|window| toggle_maximize(window));
                            picks.update(|count| *count += 1);
                        }
                    },
                ))
                .child(quiet_button(
                    "platform-desktop-frame",
                    localized("platform.desktop.frame"),
                    {
                        move || {
                            let frame = WindowFrame {
                                width: Some(px(480.0)),
                                height: Some(px(720.0)),
                                ..WindowFrame::default()
                            };
                            window.with(|window| window.set_bounds(frame));
                            picks.update(|count| *count += 1);
                        }
                    },
                ))
                .into_element(),
            text(move || {
                locale::app_locale();
                format!("{}: {}", t!("platform.desktop.picks"), picks.get())
            })
            .text_sm()
            .tabular_nums()
            .test_id("platform-desktop-picks")
            .into_element(),
        ],
    )
}

pub(crate) fn card() -> AnyElement {
    when(is_desktop(), || view().child(window_card()).into_element())
        .otherwise(|| {
            view()
                .child(
                    panel(
                        "platform.desktop.title",
                        [text(move || {
                            locale::app_locale();
                            t!("platform.desktop.unavailable").to_string()
                        })
                        .text_sm()
                        .text_color(move || theme().muted_foreground)
                        .into_element()],
                    )
                    .into_element(),
                )
                .into_element()
        })
        .into_element()
}
