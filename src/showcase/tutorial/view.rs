//! The tutorial page's layout: the mock dashboard in the page's scroll,
//! and the tour's overlay over the scroll's frame.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::dashboard::dashboard;
use super::overlay::overlay;
use super::state::Tour;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    layout, text,
};

/// The page.
pub fn tutorial_page() -> impl IntoElement {
    let tour = Tour::new();
    let started = stored(false);
    view()
        .flex_1()
        .bg(move || theme().background)
        .element_ref(&tour.root)
        .on_layout(move |frame: &Bounds<Points>| {
            tour.size.set((frame.size.width.0, frame.size.height.0));
            // The first layout is when the targets can be measured.
            if !started.replace(true) {
                tour.start_unless_opted_out();
            }
            tour.measure();
        })
        .child(
            layout::page_scroll(0.0)
                .on_scroll(move |_: &ScrollEvent| tour.measure())
                .child(
                    layout::page_body()
                        .child(text::page_intro(
                            "Tutorial",
                            "A guided tour that spotlights controls one step at a time.",
                        ))
                        .child(view().flex_row().child(button_with(
                            "Take the tour",
                            ButtonVariant::Primary,
                            ButtonSize::Medium,
                            false,
                            None,
                            move || tour.start(),
                        )))
                        .child(dashboard(tour)),
                ),
        )
        .child(overlay(tour))
}
