mod nsh;

use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

use nsh_updater::Config;

use crate::error::AppError;

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Release {
    pub version: String,
    pub notes: Option<String>,
    pub size: Option<u64>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Support {
    Configured,
    NotConfigured,
    Unsupported(&'static str),
}

pub type UpdateFut<'a, T> = Pin<Box<dyn Future<Output = Result<T, AppError>> + 'a>>;

pub type Progress = Box<dyn Fn(u64, Option<u64>)>;

pub trait UpdateService: Send + Sync {
    fn support(&self) -> Support;
    fn current_version(&self) -> String;
    fn check(&self) -> UpdateFut<'_, Option<Release>>;
    fn download(&self, progress: Progress) -> UpdateFut<'_, ()>;
    fn install_and_restart(&self) -> UpdateFut<'_, ()>;
}

static PROCESS: OnceLock<Arc<dyn UpdateService>> = OnceLock::new();

pub fn use_for_process(service: Arc<dyn UpdateService>) {
    let _ = PROCESS.set(service);
}

pub fn service() -> Arc<dyn UpdateService> {
    static NSH: std::sync::LazyLock<Arc<dyn UpdateService>> =
        std::sync::LazyLock::new(|| Arc::new(nsh::NshUpdater::new(feed(NSH_JSON))));
    PROCESS.get().unwrap_or(&NSH).clone()
}

const NSH_JSON: &str = include_str!("../../nsh.json");

fn feed(json: &str) -> Option<Result<Config, String>> {
    let manifest: serde_json::Value = serde_json::from_str(json).ok()?;
    let updater = manifest.get("updater")?;
    let field = |value: &serde_json::Value, key: &str| {
        value
            .get(key)
            .and_then(serde_json::Value::as_str)
            .map(str::to_owned)
    };
    let mut config = Config::default();
    config.id = field(&manifest, "id").unwrap_or_default();
    config.version = field(&manifest, "version").unwrap_or_else(|| "1.0.0".into());
    config.name = field(&manifest, "name");
    config.github = field(updater, "github");
    config.url = field(updater, "url");
    config.public_key = field(updater, "publicKey");
    config.build = Some(manifest.get("build").and_then(|b| b.as_u64()).unwrap_or(1));
    Some(
        config
            .validate()
            .map(|()| config)
            .map_err(|e| e.to_string()),
    )
}

fn failed(code: &'static str, message: &'static str, detail: impl ToString) -> AppError {
    AppError::new(code, message).detail(detail.to_string())
}

#[derive(Debug, Default)]
pub struct FakeUpdater {
    script: Mutex<Script>,
}

#[derive(Clone, Debug)]
pub struct Script {
    pub support: Support,
    pub current: String,
    pub check: Result<Option<Release>, String>,
    pub chunks: Vec<u64>,
    pub step: Duration,
    pub download_error: Option<String>,
    pub checks: u32,
    pub installs: u32,
}

impl Default for Script {
    fn default() -> Self {
        Script {
            support: Support::Configured,
            current: "1.0.0".into(),
            check: Ok(None),
            chunks: Vec::new(),
            step: Duration::from_millis(100),
            download_error: None,
            checks: 0,
            installs: 0,
        }
    }
}

impl FakeUpdater {
    pub fn script(&self, f: impl FnOnce(&mut Script)) {
        f(&mut self.script.lock().unwrap_or_else(|e| e.into_inner()));
    }

    pub fn now(&self) -> Script {
        self.script
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }
}

impl UpdateService for FakeUpdater {
    fn support(&self) -> Support {
        self.now().support
    }

    fn current_version(&self) -> String {
        self.now().current
    }

    fn check(&self) -> UpdateFut<'_, Option<Release>> {
        self.script(|s| s.checks += 1);
        let answer = self.now().check;
        Box::pin(async move { answer.map_err(|e| failed("network", "The check failed", e)) })
    }

    fn download(&self, progress: Progress) -> UpdateFut<'_, ()> {
        let script = self.now();
        Box::pin(async move {
            let total = script.chunks.iter().sum::<u64>();
            let mut received = 0;
            for chunk in script.chunks {
                nsh_core::prelude::timer(script.step).await;
                received += chunk;
                progress(received, Some(total));
            }
            match script.download_error {
                Some(e) => Err(failed("network", "The download failed", e)),
                None => Ok(()),
            }
        })
    }

    fn install_and_restart(&self) -> UpdateFut<'_, ()> {
        self.script(|s| s.installs += 1);
        Box::pin(async { Ok(()) })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEY: &str = "AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=";

    fn with_updater(updater: &str) -> String {
        format!(r#"{{ "id": "a.b", "version": "1.2.0", "updater": {updater} }}"#)
    }

    #[test]
    fn the_starter_ships_with_no_feed() {
        assert!(feed(NSH_JSON).is_none());
        assert!(feed(r#"{ "id": "a.b" }"#).is_none());
    }

    #[test]
    fn a_feed_needs_https_and_a_key() {
        let good = with_updater(&format!(
            r#"{{ "url": "https://example.com/latest.json", "publicKey": "{KEY}" }}"#
        ));
        let config = feed(&good).unwrap().unwrap();
        assert_eq!(config.version, "1.2.0");
        assert_eq!(config.manifest_url(), "https://example.com/latest.json");
        let plain = with_updater(&format!(
            r#"{{ "url": "http://example.com/latest.json", "publicKey": "{KEY}" }}"#
        ));
        assert!(feed(&plain).unwrap().is_err());
        let unsigned = with_updater(r#"{ "url": "https://example.com/latest.json" }"#);
        assert!(feed(&unsigned).unwrap().is_err());
    }
}
