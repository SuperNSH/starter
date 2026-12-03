use nsh_core::prelude::*;
use nsh_query::QueryKey;

use crate::services::fake_api;

pub fn feed_key() -> QueryKey {
    QueryKey::from("feed")
}

pub fn post_key(id: u64) -> QueryKey {
    let id = id.to_string();
    QueryKey::new(["post", id.as_str()])
}

pub fn comments_key(id: u64) -> QueryKey {
    let id = id.to_string();
    QueryKey::new(["comments", id.as_str()])
}

pub const DETAIL_TTL_MS: u64 = fake_api::DETAIL_TTL_MS;

#[derive(Clone, PartialEq)]
pub struct QueryInfo {
    pub key: QueryKey,
    pub status: &'static str,
    pub note: String,
    pub updated_ms: u64,
}

#[derive(Clone, Default, PartialEq)]
pub struct QueryLog(pub Vec<QueryInfo>);

pub fn query_log() -> Signal<QueryLog> {
    global::<QueryLog>()
}

pub fn record_query(key: &QueryKey, status: &'static str, note: String) {
    let info = QueryInfo {
        key: key.clone(),
        status,
        note,
        updated_ms: nsh_core::time::unix_ms() as u64,
    };
    query_log().update(
        |log| match log.0.iter_mut().find(|entry| entry.key == info.key) {
            Some(entry) => *entry = info,
            None => log.0.push(info),
        },
    );
}
