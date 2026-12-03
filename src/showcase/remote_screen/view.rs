use super::delivery::{DeliveryState, read_delivery_state};
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use nsh_base::theme;
use nsh_core::prelude::*;

macro_rules! tf {
    ($key:expr $(, $name:ident = $value:expr)* $(,)?) => {{
        locale::app_locale();
        rust_i18n::t!($key $(, $name = $value)*).to_string()
    }};
}

pub fn remote_screen_page() -> impl IntoElement {
    let state = signal(read_delivery_state());
    let revoked = signal(false);
    crate::ui::layout::page_scroll(0.0)
        .bg(move || theme().background)
        .child(
            crate::ui::layout::page_body()
                .child(page_title())
                .child(status_section(state, revoked))
                .child(facts_section(state))
                .child(revoke_section(revoked, state))
                .child(embedding_section()),
        )
}

fn page_title() -> impl IntoElement {
    crate::ui::text::page_intro(
        locale::text("remote_screen.title"),
        locale::text("remote_screen.intro"),
    )
}

fn status_section(state: Signal<Option<DeliveryState>>, revoked: Signal<bool>) -> impl IntoElement {
    let delivery_status = move || match (state.get(), revoked.get()) {
        (None, _) => "remote_screen.status.not_built",
        (Some(s), true) if s.revocation.package_revoked => "remote_screen.status.revoked",
        (Some(_), _) => "remote_screen.status.verified",
    };
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .child(
            text(locale::text("remote_screen.status.label"))
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
        .child(view().test_id("remote-screen-status").child(
            text(move || tf!(delivery_status())).text_sm().text_color(
                move || match delivery_status() {
                    "remote_screen.status.revoked" => theme().destructive,
                    "remote_screen.status.not_built" => theme().muted_foreground,
                    _ => theme().foreground,
                },
            ),
        ))
}

fn facts_section(state: Signal<Option<DeliveryState>>) -> impl IntoElement {
    view()
        .when_some(state.get(), |facts, s| {
            facts.child(
                view()
                    .gap_2()
                    .p_4()
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_color(move || theme().border)
                    .bg(move || theme().card)
                    .children(vec![
                        fact_row("remote_screen.fact.package", {
                            let p = s.package.clone();
                            move || {
                                tf!(
                                    "remote_screen.fact.package_value",
                                    id = p.id.as_str(),
                                    version = p.version.as_str(),
                                    build = p.build
                                )
                            }
                        }),
                        fact_row("remote_screen.fact.sha", {
                            let sha = short_sha(&s.package.sha256);
                            move || sha.clone()
                        }),
                        fact_row("remote_screen.fact.signed", {
                            let key = s.signature.release_key_id.clone();
                            move || tf!("remote_screen.fact.signed_value", key = key.as_str())
                        }),
                        fact_row("remote_screen.fact.trust", {
                            let g = s.signature.clone();
                            move || {
                                tf!(
                                    "remote_screen.fact.trust_value",
                                    root = g.root_key_id.as_str(),
                                    apps = g.certified_apps.as_str(),
                                    days = g.cert_days
                                )
                            }
                        }),
                        fact_row("remote_screen.fact.verified", {
                            let (bytes, runtime) =
                                (s.package.bytes, s.signature.min_runtime.clone());
                            move || {
                                tf!(
                                    "remote_screen.fact.verified_value",
                                    bytes = bytes,
                                    runtime = runtime.as_str()
                                )
                            }
                        }),
                        fact_row("remote_screen.fact.revocation", {
                            let r = s.revocation.clone();
                            move || {
                                tf!(
                                    "remote_screen.fact.revocation_value",
                                    sequence = r.sequence,
                                    error = r.verify_error.as_str(),
                                )
                            }
                        }),
                    ]),
            )
        })
        .when(state.get().is_none(), |view| {
            view.child(
                text(locale::text("remote_screen.no_record"))
                    .text_sm()
                    .text_color(move || theme().muted_foreground),
            )
        })
}

fn fact_row(label: &'static str, value: impl Fn() -> String + 'static) -> AnyElement {
    view()
        .flex_row()
        .items_start()
        .gap_3()
        .child(
            text(locale::text(label))
                .text_sm()
                .w_28()
                .text_color(move || theme().muted_foreground),
        )
        .child(
            text(value)
                .flex_1()
                .text_sm()
                .text_color(move || theme().foreground),
        )
        .into_element()
}

fn short_sha(sha: &str) -> String {
    match (sha.get(..12), sha.get(sha.len().saturating_sub(6)..)) {
        (Some(head), Some(tail)) if sha.len() > 18 => format!("{head}…{tail}"),
        _ => sha.to_owned(),
    }
}

fn revoke_section(revoked: Signal<bool>, state: Signal<Option<DeliveryState>>) -> impl IntoElement {
    view()
        .gap_2()
        .child(
            button_with(
                locale::text("remote_screen.revoke"),
                ButtonVariant::Danger,
                ButtonSize::Medium,
                move || revoked.get() || state.get().is_none(),
                None,
                move || revoked.set(true),
            )
            .self_start(),
        )
        .child(
            text(move || {
                let listed = state.get().is_some_and(|s| s.revocation.package_revoked);
                tf!(if revoked.get() && !listed {
                    "remote_screen.revoke.not_listed"
                } else if revoked.get() {
                    "remote_screen.revoke.refused"
                } else {
                    "remote_screen.revoke.note"
                })
            })
            .text_sm()
            .text_color(move || theme().muted_foreground),
        )
}

fn embedding_section() -> impl IntoElement {
    view()
        .gap_2()
        .p_4()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .child(
            text(locale::text("remote_screen.embed.title"))
                .text_sm()
                .font_weight(FontWeight::SEMIBOLD)
                .text_color(move || theme().foreground),
        )
        .child(
            text(locale::text("remote_screen.embed.body"))
                .text_sm()
                .text_color(move || theme().foreground),
        )
        .child(
            text(locale::text("remote_screen.embed.calls"))
                .text_sm()
                .text_color(move || theme().foreground),
        )
        .child(
            text(locale::text("remote_screen.embed.denied"))
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
        .child(
            text(locale::text("remote_screen.embed.host_error"))
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
        .child(
            text(locale::text("remote_screen.embed.unavailable"))
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
}
