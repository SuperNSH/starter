//! Analytics: a workspace over a seeded order fixture: KPI cards, filters,
//! charts, a sortable paged table, a detail sheet and state previews.
//!
//! Test: `tests/analytics.rs`.

mod charts;
mod detail;
mod format;
mod kpis;
pub mod model;
mod state;
mod table;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "analytics",
    title: "Analytics",
    summary: "KPI cards, filters, charts, a sortable table and a detail sheet.",
    icon: lucide!(r#"<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>"#),
    symbol: "chart.xyaxis.line",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| analytics_page().into_element()),
};
