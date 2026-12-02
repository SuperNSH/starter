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
use super::model::{Kind, PeerId};
use super::session::{Session, TICK_MS, Tool};
use crate::store::locale;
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

/// A tool's name in the app's language.
pub(super) fn tool_name(tool: Tool) -> String {
    locale::text(match tool {
        Tool::Select => "multiuser.tool.select",
        Tool::Move => "multiuser.tool.move",
        Tool::Note => "multiuser.tool.note",
        Tool::Rect => "multiuser.tool.rect",
        Tool::Ellipse => "multiuser.tool.ellipse",
        Tool::Pen => "multiuser.tool.pen",
        Tool::Connect => "multiuser.tool.connect",
        Tool::Delete => "multiuser.tool.delete",
    })()
}

/// An object kind's name in the app's language, as the status line and
/// the inspector say it (the op log keeps the model's English words).
pub(super) fn kind_name(kind: Kind) -> String {
    locale::text(match kind {
        Kind::Note => "multiuser.kind.note",
        Kind::Rect => "multiuser.kind.rect",
        Kind::Ellipse => "multiuser.kind.ellipse",
        Kind::Stroke => "multiuser.kind.stroke",
        Kind::Connector => "multiuser.kind.connector",
    })()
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
                    locale::text("multiuser.title"),
                    locale::text("multiuser.summary"),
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
                .child(ui::layout::section(
                    locale::text("multiuser.op_log"),
                    log::op_log(session),
                )),
        ),
    )
}
