//! Secrets: values that belong in the platform's secret store (the Keychain
//! on Apple platforms, Keystore on Android, Credential Manager on Windows,
//! Secret Service on Linux) through `nsh-secure-storage`. The session token
//! lives here; nothing secret goes in `Storage` or the config.

use std::cell::OnceCell;
use std::sync::{Arc, OnceLock};

use nsh_secure_storage::{Backend, SecureStorage, SecureStorageOptions};

use crate::error::AppError;

/// A backend every engine in this process uses instead of the platform's:
/// tests set an in-memory one so no test reaches the real secret store.
static PROCESS_BACKEND: OnceLock<Arc<dyn Backend>> = OnceLock::new();

thread_local! {
    // A handle leaks a little per make, so each engine thread makes one.
    static STORE: OnceCell<SecureStorage> = const { OnceCell::new() };
}

/// Routes every secret of this process to `backend` (first call wins).
pub fn use_backend_for_process(backend: Arc<dyn Backend>) {
    let _ = PROCESS_BACKEND.set(backend);
}

/// Where secrets live here, as a key the pages translate
/// (`settings.account.store.<key>`).
pub fn store_name() -> &'static str {
    if PROCESS_BACKEND.get().is_some() {
        "memory"
    } else if cfg!(any(target_os = "macos", target_os = "ios")) {
        "keychain"
    } else if cfg!(target_os = "android") {
        "keystore"
    } else if cfg!(target_arch = "wasm32") {
        "browser"
    } else if cfg!(target_os = "windows") {
        "credential_manager"
    } else if cfg!(target_os = "linux") {
        "secret_service"
    } else {
        "none"
    }
}

fn store() -> SecureStorage {
    STORE.with(|store| {
        *store.get_or_init(|| match PROCESS_BACKEND.get() {
            Some(backend) => {
                SecureStorage::with_backend(backend.clone(), SecureStorageOptions::default())
            }
            None => SecureStorage::new(SecureStorageOptions::default()),
        })
    })
}

fn failed(error: nsh_secure_storage::SecureStorageError) -> AppError {
    AppError::new("secret_store", "The secret store could not be reached").detail(error.to_string())
}

/// The secret under `key`, `None` when nothing is stored.
pub async fn read(key: &str) -> Result<Option<String>, AppError> {
    let value = store()
        .read(key, &Default::default())
        .await
        .map_err(failed)?;
    Ok(value.map(|v| v.to_string()))
}

/// Stores `value` under `key`; `None` removes it.
pub async fn write(key: &str, value: Option<&str>) -> Result<(), AppError> {
    store()
        .write(key, value, &Default::default())
        .await
        .map_err(failed)
}
