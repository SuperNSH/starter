//! The multiuser canvas page: presence, tools, the board, the inspector
//! and conflict demo, the network, Live and replica panels, and the op
//! log. The session lives in one signal the app clock ticks; the tick also
//! pumps the Live socket.

use std::cell::RefCell;
use std::rc::Rc;
use std::time::Duration;

use nsh_base::theme;
use nsh_core::prelude::*;

use super::live::Live;
use super::model::PeerId;
use super::session::{Session, TICK_MS};
use crate::ui::{self, layout, text};

mod board;
mod draw;
mod live;
mod log;
mod panels;
mod toolbar;

/// Peer `peer`'s color: the chart token of its index.
pub(super) fn peer_tint(peer: PeerId) -> AdaptiveColor {
    let t = theme();
    [t.chart_1, t.chart_2, t.chart_3, t.chart_4][peer as usize % 4]
}

/// An object's color: its index into the five chart tokens.
pub(super) fn object_tint(index: u8) -> AdaptiveColor {
    let t = theme();
    [t.chart_1, t.chart_2, t.chart_3, t.chart_4, t.chart_5][index as usize % 5]
}

/// A one-line readout under a panel, selectable in tests by its id.
pub(super) fn readout(id: &'static str, line: impl Fn() -> String + 'static) -> impl IntoElement {
    text(line)
        .text_sm()
        .text_color(move || theme().muted_foreground)
        .test_id(id)
}

/// The page.
pub fn multiuser_page() -> impl IntoElement {
    let session = signal_with(Session::new(), SignalEquals::Never);
    let pointer = signal(None::<(f32, f32)>);
    // The socket lives as long as the page; dropping it closes it.
    let socket = Rc::new(RefCell::new(Live::default()));
    effect(move || {
        let socket = socket.clone();
        set_interval(Duration::from_millis(TICK_MS), move || {
            session.update(|s| {
                s.tick();
                socket.borrow_mut().pump(s, pointer.get_untracked());
            })
        });
    });
    view().flex_1().bg(move || theme().background).child(
        layout::page_scroll(0.0).test_id("mu-scroll").child(
            layout::page_body()
                .max_w(px(1100.0))
                .child(text::page_intro(
                    "Multiuser canvas",
                    "A shared whiteboard with live peers, cursors and conflict-free edits.",
                ))
                .child(panels::presence(session))
                .child(
                    view()
                        .flex_col()
                        .gap_3()
                        .child(toolbar::tools(session))
                        .child(board::board(session, pointer, 420.0))
                        .child(toolbar::status(session))
                        .child(toolbar::inspector(session)),
                )
                .child(live::panel(session))
                .child(panels::conflict(session))
                .child(
                    view()
                        .flex_row()
                        .flex_wrap()
                        .gap_4()
                        .child(panels::network(session).flex_1().min_w(px(300.0)))
                        .child(panels::replicas(session).flex_1().min_w(px(300.0))),
                )
                .child(ui::layout::section("Op log", log::op_log(session))),
        ),
    )
}
