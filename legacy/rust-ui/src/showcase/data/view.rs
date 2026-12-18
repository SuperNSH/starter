use nsh_core::prelude::*;

use super::{devtools, feed, item, presented_post};

pub fn data_page() -> impl IntoElement {
    view().flex_1().child(feed::feed_page()).child(when(
        move || presented_post().is_some(),
        move || {
            dynamic(move || {
                let id = presented_post().unwrap_or(0);
                untracked(|| {
                    view()
                        .absolute()
                        .top_0()
                        .left_0()
                        .right_0()
                        .bottom_0()
                        .child(item::post_detail(id, true))
                        .into_element()
                })
            })
            .into_element()
        },
    ))
}

pub fn data_item_page(id: u64) -> impl IntoElement {
    item::post_detail(id, false)
}

pub fn data_devtools_page() -> impl IntoElement {
    devtools::devtools_page()
}
