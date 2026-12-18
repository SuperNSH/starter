use std::cell::OnceCell;
use std::sync::{Arc, OnceLock};

use nsh_secure_storage::{Backend, SecureStorage, SecureStorageOptions};

use crate::error::AppError;

static PROCESS_BACKEND: OnceLock<Arc<dyn Backend>> = OnceLock::new();

thread_local! {
    static STORE: OnceCell<SecureStorage> = const { OnceCell::new() };
}

pub fn use_backend_for_process(backend: Arc<dyn Backend>) {
    let _ = PROCESS_BACKEND.set(backend);
}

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

pub async fn read(key: &str) -> Result<Option<String>, AppError> {
    let value = store()
        .read(key, &Default::default())
        .await
        .map_err(failed)?;
    Ok(value.map(|v| v.to_string()))
}

pub async fn write(key: &str, value: Option<&str>) -> Result<(), AppError> {
    store()
        .write(key, value, &Default::default())
        .await
        .map_err(failed)
}
