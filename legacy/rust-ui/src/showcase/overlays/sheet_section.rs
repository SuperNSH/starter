use super::{ButtonVariant, Said, caption, overlay_button, overlay_switch, said_line, scrim};
use crate::store::locale;
use nsh_base::{OpenChangeReason, SheetEvent, sheet, theme};
use nsh_core::prelude::*;

fn panel_look(
    side: Placement,
    detent: Signal<u8>,
    s: nsh_core::element::StyleRefinement,
) -> nsh_core::element::StyleRefinement {
    let base = s
        .bg(move || theme().background)
        .border_color(move || theme().border)
        .flex_col()
        .gap_4()
        .p_5()
        .shadow_lg();
    match side {
        Placement::Bottom => base
            .rounded_t(move || theme().radius.max(px(16.0)))
            .border_t_1()
            .pb(move || px(safe_area().bottom.0 + 20.0))
            .h(move || detent_height(detent)),
        _ => base.w(px(340.0)).border_l_1(),
    }
}

fn detent_height(detent: Signal<u8>) -> Points {
    let height = window().height.0;
    match detent.get() {
        0 => Points(height * 0.4),
        2 => Points(height * 0.9),
        _ => Points(height * 0.6),
    }
}

fn reason_name(reason: OpenChangeReason) -> &'static str {
    match reason {
        OpenChangeReason::TriggerPress => "overlays.reason.trigger",
        OpenChangeReason::PressOutside => "overlays.reason.press_outside",
        OpenChangeReason::BackdropPress => "overlays.reason.scrim",
        OpenChangeReason::Swipe => "overlays.reason.swipe",
        OpenChangeReason::Cancel => "overlays.reason.escape",
        OpenChangeReason::Select => "overlays.reason.choice",
        _ => "overlays.reason.other",
    }
}

pub(crate) fn sheet_section() -> impl IntoElement {
    let open = signal(false);
    let side = signal(Placement::Bottom);
    let detent = signal(1_u8);
    let push = signal(true);
    let mentions = signal(false);
    let status = signal(Said::of("overlays.status.closed"));
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_2()
                .child(overlay_button(
                    locale::text("overlays.sheet.open"),
                    ButtonVariant::Outline,
                    move || {
                        let next = if window().width.0 >= 600.0 {
                            Placement::Right
                        } else {
                            Placement::Bottom
                        };
                        side.set(next);
                        status.set(Said::keyed("overlays.sheet.opened_as", side_name(next)));
                        open.set(true);
                    },
                ))
                .child(overlay_button(
                    locale::text("overlays.sheet.short"),
                    ButtonVariant::Ghost,
                    move || detent.set(0),
                ))
                .child(overlay_button(
                    locale::text("overlays.sheet.half"),
                    ButtonVariant::Ghost,
                    move || detent.set(1),
                ))
                .child(overlay_button(
                    locale::text("overlays.sheet.tall"),
                    ButtonVariant::Ghost,
                    move || detent.set(2),
                )),
        )
        .child(overlay_switch("overlays.sheet.push", push))
        .child(overlay_switch("overlays.sheet.mentions", mentions))
        .child(caption(locale::text("overlays.sheet.note")))
        .child(caption(move || {
            Said::with("overlays.sheet.detent_of", detent.get().to_string()).read()
        }))
        .child(said_line(status))
        .child(sheet_host(open, side, detent, push, mentions, status))
}

fn side_name(side: Placement) -> &'static str {
    match side {
        Placement::Bottom => "overlays.side.bottom",
        Placement::Top => "overlays.side.top",
        Placement::Left => "overlays.side.left",
        Placement::Right => "overlays.side.right",
    }
}

fn sheet_host(
    open: Signal<bool>,
    side: Signal<Placement>,
    detent: Signal<u8>,
    push: Signal<bool>,
    mentions: Signal<bool>,
    status: Signal<Said>,
) -> impl IntoElement {
    when(open, move || {
        let side = side.get();
        let is_bottom = side == Placement::Bottom;
        sheet()
            .open(move || Some(open.get()))
            .side(side)
            .popup_style(move |s| panel_look(side, detent, s))
            .backdrop_style(scrim)
            .close_on_swipe(is_bottom)
            .on_open_change(move |e: &SheetEvent| {
                if let SheetEvent::OpenChange(false, reason) = e {
                    status.set(Said::keyed(
                        "overlays.sheet.closed_by",
                        reason_name(*reason),
                    ));
                    open.set(false);
                }
            })
            .child(
                view()
                    .flex_col()
                    .gap_3()
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .child(
                                text(locale::text("overlays.sheet.heading"))
                                    .text_lg()
                                    .font_weight(FontWeight::SEMIBOLD)
                                    .text_color(move || theme().foreground),
                            )
                            .child(overlay_button(
                                locale::text("overlays.done"),
                                ButtonVariant::Primary,
                                move || {
                                    status.set(Said::of("overlays.sheet.closed_done"));
                                    open.set(false);
                                },
                            )),
                    )
                    .child(overlay_switch("overlays.sheet.push", push))
                    .child(overlay_switch("overlays.sheet.mentions", mentions))
                    .child(
                        text(move || {
                            Said::with("overlays.sheet.detent", detent.get().to_string()).read()
                        })
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                    )
                    .child(when(
                        move || detent.get() == 2,
                        || {
                            text(locale::text("overlays.sheet.tall_marker"))
                                .text_xs()
                                .test_id("sheet-tall-marker")
                                .text_color(move || theme().muted_foreground)
                        },
                    )),
            )
    })
}
