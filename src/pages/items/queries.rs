use std::time::Duration;

use nsh_query::{Query, QueryKey, QueryOptions, RetryPolicy, use_query_with};

use crate::services::fake_api::{self, ApiError, Post};

pub fn list_key() -> QueryKey {
    QueryKey::from("items")
}

pub fn item_key(id: u64) -> QueryKey {
    let id = id.to_string();
    QueryKey::new(["item", id.as_str()])
}

fn options() -> QueryOptions {
    QueryOptions::new()
        .ttl(Duration::from_secs(30))
        .retry(RetryPolicy::new(1).with_delay(200))
}

pub fn use_items() -> Query<Vec<Post>, ApiError> {
    use_query_with(list_key(), options(), |_context| fake_api::posts())
}

pub fn use_item(id: u64) -> Query<Post, ApiError> {
    use_query_with(item_key(id), options(), move |_context| fake_api::post(id))
}

pub fn error_key(error: Option<&ApiError>) -> &'static str {
    match error {
        Some(ApiError::Offline) => "items.error.offline",
        Some(ApiError::NotFound) => "items.error.not_found",
        Some(ApiError::Failed) | None => "items.error.failed",
    }
}
