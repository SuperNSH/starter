mod form;
mod providers;
mod view;

pub use view::sign_in_page;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "sign_in",
    title: "Sign in",
    summary: "Your account: email and password, or Google, GitHub or OIDC in the browser.",
    icon: lucide!(
        r#"<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>"#
    ),
    symbol: "person.crop.circle",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| sign_in_page().into_element()),
};
