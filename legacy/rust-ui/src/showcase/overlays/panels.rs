use super::{ButtonVariant, Said, caption, overlay_button, said_line};
use crate::store::locale;
use nsh_base::{h_resizable, resizable_panel, theme};
use nsh_core::prelude::*;

fn lane(title: &'static str, note: &'static str) -> impl IntoElement {
    view()
        .flex_1()
        .min_h_0()
        .flex_col()
        .gap_1()
        .p_4()
        .rounded(move || theme().radius)
        .bg(move || theme().muted.opacity(0.35))
        .overflow_hidden()
        .child(
            text(locale::text(title))
                .text_sm()
                .font_weight(FontWeight::SEMIBOLD)
                .text_color(move || theme().foreground),
        )
        .child(
            text(locale::text(note))
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}

pub(crate) fn panels_section() -> impl IntoElement {
    let sizes = signal(vec![px(200.0), px(0.0)]);
    let status = signal(Said::of("overlays.panels.start"));
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .child(overlay_button(
                    locale::text("overlays.panels.wider"),
                    ButtonVariant::Outline,
                    {
                        move || {
                            sizes.update(|s| {
                                s[0] = px((s[0].0 + 40.0).clamp(120.0, 560.0));
                            });
                            status.set(Said::with(
                                "overlays.panels.first_at",
                                (sizes.get()[0].0 as i32).to_string(),
                            ));
                        }
                    },
                ))
                .child(overlay_button(
                    locale::text("overlays.panels.narrower"),
                    ButtonVariant::Outline,
                    {
                        move || {
                            sizes.update(|s| {
                                s[0] = px((s[0].0 - 40.0).clamp(120.0, 560.0));
                            });
                            status.set(Said::with(
                                "overlays.panels.first_at",
                                (sizes.get()[0].0 as i32).to_string(),
                            ));
                        }
                    },
                )),
        )
        .child(
            h_resizable()
                .h(px(260.0))
                .handle_accessibility_label("Resize the panels")
                .handle_style(|s| {
                    s.w(px(5.0))
                        .rounded_full()
                        .bg(move || theme().border)
                        .transition_colors()
                })
                .handle_thumb_style(|s| {
                    s.h(px(24.0))
                        .w(px(3.0))
                        .rounded_full()
                        .bg(move || theme().muted_foreground)
                        .opacity(0.5)
                })
                .on_resize({
                    move |next: &Vec<Points>| {
                        if let Some(first) = next.first() {
                            sizes.update(|s| s[0] = *first);
                        }
                        let widths: Vec<String> = next
                            .iter()
                            .map(|size| format!("{}", size.0 as i32))
                            .collect();
                        status.set(Said::with("overlays.panels.resized", widths.join(", ")));
                    }
                })
                .child(
                    resizable_panel()
                        .size(move || Some(sizes.get()[0]))
                        .min_size(px(120.0))
                        .max_size(px(560.0))
                        .child(lane(
                            "overlays.panels.explorer",
                            "overlays.panels.explorer_note",
                        )),
                )
                .child(resizable_panel().child(lane(
                    "overlays.panels.viewer",
                    "overlays.panels.viewer_note",
                ))),
        )
        .child(caption(locale::text("overlays.panels.note")))
        .child(said_line(status))
}
