//! The connectivity probe: one `GET` through the HTTP seam to a URL the
//! config names, for what the platform's network report cannot say (a
//! captive portal, a firewall, a server that is down).

use crate::error::AppError;
use crate::services::{http, time};

/// Asks `url` and answers how long the reply took, in milliseconds. Any
/// HTTP answer counts as reachable, a 5xx included: the network carried it.
pub async fn probe(url: &str) -> Result<f64, AppError> {
    let started = time::now();
    http::client().get(url).await?;
    Ok(time::elapsed_ms(started))
}
