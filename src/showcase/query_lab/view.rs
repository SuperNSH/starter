//! The query lab's layout: one card per nsh-query feature, wrapping into
//! columns on wide windows, with the cache inspector under them.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::parts::Clock;
use super::{api, caching, http, inspector, mutation, paging, retries};
use crate::ui;

/// The page.
pub fn query_lab_page() -> impl IntoElement {
    api::seed();
    let clock = Clock::start();
    let grid = view().flex_row().flex_wrap().gap_4();
    view().flex_1().bg(move || theme().background).child(
        ui::layout::page_scroll(0.0).child(
            ui::layout::page_body()
                .child(ui::text::page_intro(
                    "Query lab",
                    "Every nsh-query feature with knobs, against a fake server on the app's clock.",
                ))
                .child(
                    grid.child(caching::stale_card(clock))
                        .child(retries::retry_card())
                        .child(caching::polling_card())
                        .child(paging::dependent_card())
                        .child(paging::paged_card())
                        .child(paging::infinite_card())
                        .child(mutation::mutation_card())
                        .child(mutation::prefetch_card(clock))
                        .child(retries::cancel_card(clock))
                        .child(http::http_card()),
                )
                .child(inspector::inspector_card(clock)),
        ),
    )
}
