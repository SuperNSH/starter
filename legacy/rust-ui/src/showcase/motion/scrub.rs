use nsh_base::theme;
use nsh_core::prelude::*;

use super::{Said, api_line, section, status_line};
use crate::store::locale;

const HEIGHT: f32 = 150.0;

pub(crate) fn scrubber() -> impl IntoElement {
    let at = signal(None::<f32>);
    let held = signal(false);
    let grants = signal(0_u32);
    let pad = view()
        .test_id("scrub-pad")
        .h(px(HEIGHT))
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
        .items_center()
        .justify_center()
        .overflow_hidden()
        .claim_touches(TouchClaim::on_pan(PanActivation::horizontal(
            px(10.0),
            px(10.0),
        )))
        .on_responder_grant(move |e: &ResponderEvent| {
            batch(|| {
                at.set(Some(e.location.x.0));
                held.set(true);
                grants.update(|n| *n += 1);
            });
        })
        .on_responder_move(move |e: &ResponderEvent| {
            if held.get_untracked() {
                at.set(Some(e.location.x.0));
            }
        })
        .on_responder_release(move |_: &ResponderEvent| held.set(false))
        .on_responder_terminate(move |_: &ResponderEvent| held.set(false))
        .child(when(
            move || at.get().is_some(),
            move || {
                view()
                    .absolute()
                    .left_0()
                    .top_0()
                    .bottom_0()
                    .w(move || px(at.get().unwrap_or(0.0)))
                    .bg(move || theme().primary.opacity(0.2))
            },
        ))
        .child(when(
            move || at.get().is_some(),
            move || {
                view()
                    .absolute()
                    .left(move || px(at.get().unwrap_or(0.0) - 2.0))
                    .top_0()
                    .bottom_0()
                    .w(px(4.0))
                    .bg(move || theme().primary)
            },
        ))
        .child(when(
            move || at.get().is_some(),
            move || {
                view()
                    .absolute()
                    .left(move || px(at.get().unwrap_or(0.0) - 9.0))
                    .top_0()
                    .bottom_0()
                    .w(px(18.0))
                    .items_center()
                    .child(
                        view()
                            .size(move || px(if held.get() { 18.0 } else { 12.0 }))
                            .rounded(px(9.0))
                            .bg(move || theme().primary)
                            .border_2()
                            .border_color(move || theme().background),
                    )
            },
        ))
        .child(when(
            move || at.get().is_none(),
            move || {
                text(locale::text("motion.scrub.hint"))
                    .text_size(px(14.0))
                    .text_color(move || theme().muted_foreground)
            },
        ));
    section(
        "motion.scrub.title",
        "motion.scrub.subtitle",
        view()
            .flex_col()
            .gap(px(12.0))
            .child(pad)
            .child(status_line("scrub-status", move || {
                let grants = match grants.get() {
                    1 => Said::new("motion.scrub.grant").text(),
                    n => Said::new("motion.scrub.grants").with("n", n).text(),
                };
                let said = match (at.get(), held.get()) {
                    (Some(x), true) => Said::new("motion.scrub.scrubbing").with("x", x.round()),
                    (Some(x), false) => Said::new("motion.scrub.scrubbed").with("x", x.round()),
                    (None, _) => Said::new("motion.scrub.idle"),
                };
                said.with("grants", grants).text()
            }))
            .child(api_line(
                "motion.scrub.api",
                "claim_touches(TouchClaim::on_pan(..))",
            )),
    )
}
