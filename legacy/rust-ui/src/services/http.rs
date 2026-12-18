use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, OnceLock};

use nsh_core::element::{HttpRequest, HttpResponse};

use crate::error::AppError;

pub type HttpFut<'a> = Pin<Box<dyn Future<Output = Result<HttpResponse, AppError>> + 'a>>;

pub trait HttpService: Send + Sync {
    fn send(&self, request: HttpRequest) -> HttpFut<'_>;

    fn get(&self, url: &str) -> HttpFut<'_> {
        self.send(HttpRequest::get(url))
    }

    fn post(&self, url: &str, body: Vec<u8>) -> HttpFut<'_> {
        self.send(HttpRequest::post(url, body))
    }
}

#[derive(Debug, Default)]
pub struct NshHttp;

impl HttpService for NshHttp {
    fn send(&self, request: HttpRequest) -> HttpFut<'_> {
        Box::pin(async move {
            nsh_core::element::fetch(request).await.map_err(|reason| {
                crate::error::AppError::new("network", "The request could not be made")
                    .detail(reason)
            })
        })
    }
}

static PROCESS_CLIENT: OnceLock<Arc<dyn HttpService>> = OnceLock::new();

pub fn use_client_for_process(client: Arc<dyn HttpService>) {
    let _ = PROCESS_CLIENT.set(client);
}

pub fn client() -> Arc<dyn HttpService> {
    static CLIENT: std::sync::LazyLock<Arc<dyn HttpService>> =
        std::sync::LazyLock::new(|| Arc::new(NshHttp));
    PROCESS_CLIENT.get().unwrap_or(&CLIENT).clone()
}
