//! [`super::UpdateService`] over `nsh-updater`: the manifest and its
//! signature come through the HTTP seam (so the feed's host belongs in
//! `capabilities.network`), the archive in ranged chunks for its progress,
//! and `nsh_updater::install` swaps the app before NSH restarts it.

use nsh_updater::Config;

use super::{Progress, Release, Support, UpdateFut, UpdateService};

/// Where the app replaces itself.
#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
pub(super) use desktop::NshUpdater;

/// Elsewhere: the platform's own way, and why.
#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
pub(super) struct NshUpdater;

#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
impl NshUpdater {
    pub(super) fn new(_: Option<Result<Config, String>>) -> Self {
        NshUpdater
    }
}

#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
impl UpdateService for NshUpdater {
    fn support(&self) -> Support {
        Support::Unsupported(if cfg!(target_arch = "wasm32") {
            "A web app updates when the page reloads: the server holds the new version"
        } else {
            "iOS and Android apps update through their store, not by replacing themselves"
        })
    }

    fn current_version(&self) -> String {
        crate::services::manifest::info().2.to_string()
    }

    fn check(&self) -> UpdateFut<'_, Option<Release>> {
        Box::pin(async { Ok(None) })
    }

    fn download(&self, _: Progress) -> UpdateFut<'_, ()> {
        Box::pin(async { Ok(()) })
    }

    fn install_and_restart(&self) -> UpdateFut<'_, ()> {
        Box::pin(async { Ok(()) })
    }
}

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
mod desktop {
    use std::io::{Seek, Write};
    use std::path::PathBuf;
    use std::sync::Mutex;

    use nsh_core::element::HttpRequest;
    use nsh_core::platform::HttpCache;
    use nsh_updater::{Available, Download, install::Installation};

    use super::*;
    use crate::error::AppError;
    use crate::services::updater::failed;

    /// The bytes one ranged request asks for: progress moves per chunk.
    const CHUNK: u64 = 1 << 20;

    pub(in crate::services::updater) struct NshUpdater {
        feed: Option<Result<Config, String>>,
        /// What the last check found.
        found: Mutex<Option<Available>>,
        /// The verified archive waiting to be installed.
        archive: Mutex<Option<PathBuf>>,
    }

    impl NshUpdater {
        pub(in crate::services::updater) fn new(feed: Option<Result<Config, String>>) -> Self {
            NshUpdater {
                feed,
                found: Mutex::new(None),
                archive: Mutex::new(None),
            }
        }

        fn config(&self) -> Result<Config, AppError> {
            match &self.feed {
                Some(Ok(config)) => Ok(config.clone()),
                Some(Err(e)) => Err(failed("config", "nsh.json's \"updater\" is not valid", e)),
                None => Err(AppError::new("config", "Updates are not configured")),
            }
        }
    }

    /// `request`'s whole body; a status outside 2xx fails.
    async fn body(request: HttpRequest) -> Result<(u16, Vec<u8>), AppError> {
        let url = request.url.clone();
        let response = crate::services::http::client().send(request).await?;
        if !response.ok() {
            return Err(failed(
                "network",
                "The update server refused",
                format!("{url}: HTTP {}", response.status()),
            ));
        }
        Ok((response.status(), response.body))
    }

    fn fresh(url: &str) -> HttpRequest {
        let mut request = HttpRequest::get(url);
        request.cache = HttpCache::NoStore;
        request
    }

    fn io(e: impl ToString) -> AppError {
        failed("io", "The update could not be saved", e)
    }

    impl UpdateService for NshUpdater {
        fn support(&self) -> Support {
            match self.feed {
                Some(_) => Support::Configured,
                None => Support::NotConfigured,
            }
        }

        fn current_version(&self) -> String {
            crate::services::manifest::info().2.to_string()
        }

        fn check(&self) -> UpdateFut<'_, Option<Release>> {
            Box::pin(async move {
                let config = self.config()?;
                let (_, manifest) = body(fresh(&config.manifest_url())).await?;
                let signature = match config.signature_url() {
                    Some(url) => Some(body(fresh(&url)).await?.1),
                    None => None,
                };
                let available = config
                    .check(&manifest, signature.as_deref(), &nsh_updater::platform())
                    .map_err(|e| failed("invalid", "The update feed was refused", e))?;
                let release = available.as_ref().map(|a| Release {
                    version: a.version.clone(),
                    notes: a.notes.clone(),
                    size: a.size,
                });
                *self.found.lock().unwrap_or_else(|e| e.into_inner()) = available;
                Ok(release)
            })
        }

        fn download(&self, progress: Progress) -> UpdateFut<'_, ()> {
            Box::pin(async move {
                let found = self.found.lock().unwrap_or_else(|e| e.into_inner()).clone();
                let available = found.ok_or_else(|| AppError::new("state", "Check first"))?;
                let sha256 = available.sha256.clone().ok_or_else(|| {
                    failed(
                        "unsupported",
                        "This update installs from a page",
                        &available.url,
                    )
                })?;
                let dir = nsh_core::element::data_dir()
                    .ok_or_else(|| AppError::new("io", "The app keeps no files here"))?
                    .join("updates");
                std::fs::create_dir_all(&dir).map_err(io)?;
                let name = format!("download-{}", &sha256[..sha256.len().min(16)]);
                let part = dir.join(format!("{name}.part"));
                let mut file = std::fs::File::create(&part).map_err(io)?;
                let mut check = Download::new(&sha256, available.size);
                let mut from = 0;
                loop {
                    let mut request = HttpRequest::get(&available.url);
                    if let Some(total) = available.size {
                        let end = (from + CHUNK).min(total).saturating_sub(1);
                        request = request.header("Range", format!("bytes={from}-{end}"));
                    }
                    let (status, bytes) = body(request).await?;
                    // A server that ignores the range sends the whole archive.
                    let whole = status != 206;
                    if whole && from > 0 {
                        file.set_len(0).map_err(io)?;
                        file.rewind().map_err(io)?;
                        check = Download::new(&sha256, available.size);
                    }
                    from = check
                        .update(&bytes)
                        .map_err(|e| failed("invalid", "The download was refused", e))?;
                    file.write_all(&bytes).map_err(io)?;
                    progress(from, available.size);
                    if whole || bytes.is_empty() || available.size.is_none_or(|t| from >= t) {
                        break;
                    }
                }
                drop(file);
                check
                    .finish()
                    .map_err(|e| failed("invalid", "The download was refused", e))?;
                let archive = dir.join(name);
                std::fs::rename(&part, &archive).map_err(io)?;
                *self.archive.lock().unwrap_or_else(|e| e.into_inner()) = Some(archive);
                Ok(())
            })
        }

        fn install_and_restart(&self) -> UpdateFut<'_, ()> {
            Box::pin(async move {
                let config = self.config()?;
                let archive = self
                    .archive
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone()
                    .ok_or_else(|| AppError::new("state", "Download first"))?;
                // What `nsh package` shipped: only a packaged app finds itself.
                let (_, shipped) = body(HttpRequest::get(format!(
                    "asset:/{}",
                    nsh_updater::CONFIG_ASSET
                )))
                .await
                .map_err(|e| {
                    failed(
                        "unsupported",
                        "This run cannot replace itself",
                        e.message.clone(),
                    )
                })?;
                let id = config.id.clone();
                let swapped = nsh_core::element::blocking(move || {
                    let installation = Installation::current(&id, &shipped)
                        .filter(Installation::can_install)
                        .ok_or_else(|| {
                            "not a package `nsh package` made, or under a folder only the system writes".to_owned()
                        })?;
                    // The restart starts the path the user knows, not the
                    // old app moved aside.
                    nsh_core::restart::remember_program();
                    installation
                        .install(&archive)
                        .map_err(|e| e.to_string())
                        .map(|program| (program, archive))
                })
                .await
                .map_err(|e| failed("internal", "The install stopped", e))?;
                let (program, archive) =
                    swapped.map_err(|e| failed("install", "This run cannot replace itself", e))?;
                let _ = std::fs::remove_file(archive);
                if nsh_core::restart::program_path().ok().as_ref() != Some(&program) {
                    log::warn!(
                        "updater: the update renamed the app to {}",
                        program.display()
                    );
                }
                nsh_core::element::desktop::restart();
                Ok(())
            })
        }
    }
}
