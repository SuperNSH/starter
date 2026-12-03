use crate::error::AppError;
use crate::services::{http, time};

pub async fn probe(url: &str) -> Result<f64, AppError> {
    let started = time::now();
    http::client().get(url).await?;
    Ok(time::elapsed_ms(started))
}
