//! The notifications card: the system's permission state and a test
//! notification, through `nsh-core`'s `Notifications` module (`notifications`
//! capability). Where the platform shows none, the card says so and a toast
//! stands in; every notification lands in the app's inbox either way.

use nsh_base::{button, theme};
use nsh_core::{
    notifications::{Notification, NotificationPermission},
    prelude::*,
};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::widgets::{action_button, hint, localized, panel, quiet_button};
use crate::store::{inbox, locale};
use crate::ui::toast;

fn permission_key(permission: Option<NotificationPermission>) -> &'static str {
    match permission {
        None => "platform.notifications.checking",
        Some(NotificationPermission::Default) => "platform.notifications.default",
        Some(NotificationPermission::Granted) => "platform.notifications.granted",
        Some(NotificationPermission::Denied) => "platform.notifications.denied",
        Some(NotificationPermission::Unavailable) => "platform.notifications.unavailable",
    }
}

#[component]
fn NotificationsCard() -> impl IntoElement {
    let permission = signal(None::<NotificationPermission>);
    let sent = signal(None::<bool>);
    let owner = Owner::current();
    spawn(async move {
        let answer = notification_permission().await;
        if owner.is_live() {
            permission.set(Some(answer));
        }
    });
    panel(
        "platform.notifications.title",
        [
            text(move || {
                locale::app_locale();
                t!(permission_key(permission.get())).to_string()
            })
            .text_sm()
            .test_id("platform-notifications-status")
            .text_color(move || {
                if permission.get() == Some(NotificationPermission::Granted) {
                    theme().foreground
                } else {
                    theme().muted_foreground
                }
            })
            .into_element(),
            quiet_button(
                "platform-notifications-ask",
                move || {
                    locale::app_locale();
                    t!("platform.notifications.ask").to_string()
                },
                move || {
                    let owner = Owner::current();
                    spawn(async move {
                        let answer = request_notification_permission().await;
                        if owner.is_live() {
                            permission.set(Some(answer));
                        }
                    });
                },
            )
            .into_element(),
            action_button(
                "platform-notifications-send",
                move || {
                    locale::app_locale();
                    t!("platform.notifications.send").to_string()
                },
                move || {
                    let owner = Owner::current();
                    let title = t!("platform.notifications.demo_title").to_string();
                    let body = t!("platform.notifications.demo_body").to_string();
                    spawn(async move {
                        let shown = show_notification(Notification::new(
                            "starter-demo",
                            title.clone(),
                            body.clone(),
                        ))
                        .await;
                        if owner.is_live() {
                            sent.set(Some(shown));
                            inbox::record(title.clone(), body, shown);
                            if !shown {
                                toast::notify(title);
                            }
                        }
                    });
                },
            )
            .into_element(),
            text(move || {
                locale::app_locale();
                match sent.get() {
                    None => String::new(),
                    Some(true) => t!("platform.notifications.sent").to_string(),
                    Some(false) => t!("platform.notifications.refused").to_string(),
                }
            })
            .text_sm()
            .test_id("platform-notifications-result")
            .into_element(),
            hint("platform.notifications.note"),
            inbox_view(),
        ],
    )
}

/// The inbox: what the app raised, newest first, with read state.
fn inbox_view() -> AnyElement {
    view()
        .gap_2()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_2()
                .child(
                    text(move || {
                        locale::app_locale();
                        t!("platform.inbox.unread", count = inbox::unread()).to_string()
                    })
                    .text_sm()
                    .font_weight(FontWeight::MEDIUM)
                    .test_id("platform-inbox-unread"),
                )
                .child(quiet_button(
                    "platform-inbox-read",
                    localized("platform.inbox.mark_read"),
                    inbox::mark_all_read,
                ))
                .child(quiet_button(
                    "platform-inbox-clear",
                    localized("platform.inbox.clear"),
                    inbox::clear,
                )),
        )
        .child(when(
            || inbox::entries().is_empty(),
            || hint("platform.inbox.empty"),
        ))
        .child(each(
            inbox::entries,
            |entry: &inbox::Entry| entry.id,
            |entry, _| {
                let id = entry.get_untracked().id;
                button()
                    .test_id(&format!("platform-inbox-{id}"))
                    .on_press(move || inbox::mark_read(id))
                    .p_2()
                    .gap(px(2.0))
                    .rounded(move || theme().radius)
                    .bg(move || {
                        if entry.get().read {
                            theme().background
                        } else {
                            theme().accent
                        }
                    })
                    .child(
                        text(move || entry.get().title)
                            .text_sm()
                            .font_weight(FontWeight::MEDIUM)
                            .text_color(move || theme().foreground),
                    )
                    .child(
                        text(move || {
                            let e = entry.get();
                            locale::app_locale();
                            let via = if e.shown_by_system {
                                t!("platform.inbox.via_system")
                            } else {
                                t!("platform.inbox.via_toast")
                            };
                            format!("{} · {via}", e.body)
                        })
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                    )
            },
        ))
        .into_element()
}

/// The notifications card, as the platform page places it.
pub(crate) fn card() -> AnyElement {
    view().child(notifications_card()).into_element()
}
