use std::collections::HashMap;

use nsh_core::prelude::*;

use crate::showcase::Route;
use crate::store::nav;

#[derive(Clone, Default, PartialEq)]
struct Presented(Option<u64>);

pub fn presented_post() -> Option<u64> {
    global::<Presented>().get().0
}

pub fn open_post(id: u64) {
    if !nav::push_child(Route::DataItem(id)) {
        global::<Presented>().set(Presented(Some(id)));
    }
}

pub fn close_post() {
    global::<Presented>().set(Presented(None));
}

#[derive(Clone, Default, PartialEq)]
struct Reloads(u32);

pub fn reloads_asked() -> u32 {
    global::<Reloads>().get().0
}

pub fn refresh_feed() {
    global::<Reloads>().update(|reloads| reloads.0 += 1);
}

#[derive(Clone, PartialEq, Eq)]
pub struct LikeInput {
    pub post_id: u64,
    pub to: bool,
}

#[derive(Clone, Default, PartialEq)]
pub struct FeedEdits {
    pub likes: HashMap<u64, (bool, u64)>,
    pub comment_counts: HashMap<u64, u64>,
}

pub fn feed_edits() -> Signal<FeedEdits> {
    global::<FeedEdits>()
}

pub fn apply_like(post_id: u64, liked: bool, likes: u64) {
    feed_edits().update(|edits| {
        edits.likes.insert(post_id, (liked, likes));
    });
}

pub fn revert_like(post_id: u64) {
    feed_edits().update(|edits| {
        edits.likes.remove(&post_id);
    });
}

pub fn apply_comment_count(post_id: u64, count: u64) {
    feed_edits().update(|edits| {
        edits.comment_counts.insert(post_id, count);
    });
}
