//! `SoftEdges`: the iOS view that softens the scroll views' edges.

use nsh_core::{JsonValue, prelude::*};

use crate::native::SOFT_EDGES;

/// The page edge a [`SoftEdges`] rests on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, PropEnum)]
pub enum SoftEdge {
    /// The top: the navigation bar's titles take `font` and the large
    /// title opens.
    #[default]
    Top,
    /// The bottom: the view follows the page's scroll view along its
    /// bottom edge.
    Bottom,
}

/// The props of [`SoftEdges`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SoftEdgesProps {
    /// The font family the navigation bar's titles use (the first family
    /// of the app's sans-serif font); none leaves them as they are.
    pub font: Prop<Option<SharedString>>,
    /// The page edge the view rests on.
    #[prop(default)]
    pub edge: SoftEdge,
    /// How tall the bottom view is, in points: the room the page keeps
    /// for its tab bar plus the bottom safe area.
    #[prop(default)]
    pub height: Prop<f64>,
}

/// On the top edge, a 1-point view at the page's top-left corner that
/// softens the scroll views' edge effect under the navigation bar, restyles
/// the bar's titles in `font` and opens the large title; on the bottom
/// edge, a strip `height` points tall along the bottom that the scroll edge
/// effect follows. It takes no touches. Elsewhere than iOS it renders an
/// empty view.
#[component]
pub fn SoftEdges(props: SoftEdgesProps) -> impl IntoElement {
    let font = move || JsonValue::from(props.font.get().map(|f| f.to_string()));
    let view = match props.edge {
        SoftEdge::Top => native(SOFT_EDGES).top_0().left_0().w(px(1.0)).h(px(1.0)),
        SoftEdge::Bottom => native(SOFT_EDGES)
            .prop("edge", JsonValue::from("bottom"))
            .left_0()
            .right_0()
            .bottom_0()
            .h(move || px(props.height.get() as f32)),
    };
    view.prop("font", font)
        .absolute()
        .pointer_events(PointerEvents::None)
}
