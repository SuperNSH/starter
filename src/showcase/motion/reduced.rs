use nsh_base::theme;
use nsh_core::prelude::*;

use crate::store::locale;
use crate::ui;

use super::{Said, api_line, section, status_line};

const DRAWER: f32 = 220.0;

pub(crate) fn calm_motion(calm: Signal<bool>) -> impl IntoElement {
    let effective = computed(move || calm.get() || reduce_motion());
    let open = signal(false);
    let status = signal(Said::new("motion.status.idle"));
    let drawer = animated_value(DRAWER);
    let shown = signal(false);
    let reveal = move || {
        let to = if open.get_untracked() { DRAWER } else { 0.0 };
        open.update(|o| *o = !*o);
        let opening = to == 0.0;
        if opening {
            shown.set(true);
        }
        if effective.get_untracked() {
            drawer.set(to);
            shown.set(opening);
            status.set(Said::new("motion.status.instant").with("to", to.round()));
            return;
        }
        let end = drawer.spring(to, Spring::default());
        spawn(async move {
            let finished = end.await;
            if finished && !opening {
                shown.set(false);
            }
            status.set(Said::new(if finished {
                "motion.calm.sprung_finished"
            } else {
                "motion.calm.sprung_interrupted"
            }));
        });
    };
    section(
        "motion.calm.title",
        "motion.calm.subtitle",
        view()
            .flex_col()
            .gap(px(12.0))
            .child(ui::controls::switch_row_with(
                locale::text("motion.calm.switch"),
                calm,
                move |on| calm.set(on),
                "Calm motion on this page",
            ))
            .child(
                view()
                    .h(px(64.0))
                    .rounded(move || theme().radius)
                    .overflow_hidden()
                    .bg(move || theme().muted)
                    .child(
                        view()
                            .absolute()
                            .right_0()
                            .top_0()
                            .bottom_0()
                            .w(px(DRAWER))
                            .items_center()
                            .justify_center()
                            .rounded(move || theme().radius)
                            .bg(move || theme().primary)
                            .bind_translate_x(&drawer)
                            .opacity(move || if shown.get() { 1.0_f32 } else { 0.0 })
                            .child(
                                text(locale::text("motion.calm.drawer"))
                                    .text_size(px(14.0))
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(move || theme().primary_foreground),
                            ),
                    ),
            )
            .child(
                ui::button::button(
                    move || {
                        locale::text(if open.get() {
                            "motion.calm.shut"
                        } else {
                            "motion.calm.reveal"
                        })()
                    },
                    reveal,
                )
                .self_start(),
            )
            .child(status_line("calm-status", move || status.get().text()))
            .child(api_line("motion.calm.api", "reduce_motion()")),
    )
}
