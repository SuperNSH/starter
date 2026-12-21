//! `PlainEdges`: hides the blur iOS puts at its scroll views' edges.

use nsh_core::prelude::*;

use crate::native::PLAIN_EDGES;

/// An unseen view that, on iOS 26 and later, hides the edge effects of the
/// scroll views on its page, for an app that draws its own. It takes no
/// touches. Elsewhere than iOS it renders an empty view.
#[component]
pub fn PlainEdges() -> impl IntoElement {
    native(PLAIN_EDGES)
        .top_0()
        .left_0()
        .w(px(1.0))
        .h(px(1.0))
        .absolute()
        .pointer_events(PointerEvents::None)
}
