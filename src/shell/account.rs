//! The account menu at the trailing end of the desktop shell's toolbar: a
//! round button with the signed-in user's initial, opening a menu with who
//! that is, Settings and Sign out; signed out, an empty circle offering
//! Sign in.

use nsh_base::{button as base_button, menu, theme};
use nsh_core::prelude::*;

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::{
    routes::Route,
    services::auth::AuthUser,
    shell::commands,
    store::{locale, nav, session},
    ui::popups::{menu_divider, menu_entry, popup_backdrop, popup_surface},
};

/// The trigger's diameter, in points.
const SIZE: f32 = 26.0;

/// The first letter of `name`, upper case: what the avatar shows.
pub fn initial(name: &str) -> String {
    name.chars()
        .find(|c| c.is_alphanumeric())
        .map(|c| c.to_uppercase().collect())
        .unwrap_or_default()
}

/// The account menu; it is made again when the session changes.
pub fn account_menu() -> impl IntoElement {
    view()
        .test_id("account-menu")
        .child(dynamic(|| match session::user() {
            Some(user) => signed_in(user),
            None => signed_out(),
        }))
}

fn signed_in(user: AuthUser) -> AnyElement {
    let name = user.display_name.to_string();
    shell_menu(
        &name,
        initial(&name),
        vec![
            view()
                .px_2()
                .py_1p5()
                .child(
                    text(name.clone())
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().popover_foreground),
                )
                .child(
                    text(user.email.to_string())
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                )
                .into_element(),
            menu_divider().into_element(),
            menu_entry(locale::text("shell.account.settings"), || {
                nav::open(Route::Settings)
            })
            .into_element(),
            // Through `commands`: the token's removal must outlive the menu.
            menu_entry(locale::text("shell.command.sign_out"), || {
                commands::run("action:sign_out")
            })
            .into_element(),
        ],
    )
}

fn signed_out() -> AnyElement {
    shell_menu(
        &t!("shell.account.label"),
        String::new(),
        vec![
            menu_entry(locale::text("shell.command.sign_in"), || {
                nav::open(Route::SignIn)
            })
            .into_element(),
        ],
    )
}

/// The round trigger, labelled `label` for screen readers, and its menu
/// under it, aligned to its trailing edge.
fn shell_menu(label: &str, initial: String, items: Vec<AnyElement>) -> AnyElement {
    menu()
        .offset(px(4.0))
        .align(Align::End)
        .popup_style(popup_surface)
        .backdrop_style(popup_backdrop)
        .trigger(
            base_button()
                .on_press(|| ())
                .accessibility_label(label.to_owned())
                .size(px(SIZE))
                .items_center()
                .justify_center()
                .rounded_full()
                .bg(move || theme().muted)
                .hover(|s| s.bg(move || theme().accent))
                .focus(|s| {
                    s.outline(px(2.0))
                        .outline_offset(px(2.0))
                        .outline_color(move || theme().ring)
                })
                .child(
                    text(initial)
                        .text_xs()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(move || theme().foreground),
                ),
        )
        .children(items)
        .into_element()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_initial_is_the_first_letter_upper_case() {
        assert_eq!(initial("ada"), "A");
        assert_eq!(initial("  émile"), "É");
        assert_eq!(initial(""), "");
    }
}
