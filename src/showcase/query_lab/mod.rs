//! Query lab: every nsh-query feature with knobs (freshness, retries,
//! polling, dependent, paged and infinite queries, optimistic mutations,
//! prefetch, cancellation) and a live cache inspector, over a fake server.
//!
//! Test: `tests/query_lab.rs`.

mod api;
mod caching;
mod http;
mod inspector;
mod mutation;
mod paging;
mod parts;
mod registry;
mod retries;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "query_lab",
    title: "Query lab",
    summary: "Every nsh-query feature with knobs: retries, polling, paging, mutations.",
    icon: lucide!(
        r#"<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>"#
    ),
    symbol: "flask",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| query_lab_page().into_element()),
};
