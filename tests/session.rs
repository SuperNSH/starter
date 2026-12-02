//! The session across time and launches: tokens live only in the secret
//! store (an in-memory backend here, never plain `Storage`), the access
//! token refreshes before it ends on the manual clock, a relaunch on the
//! same storage resumes the session, and a sign-out leaves the next launch
//! signed out. The tests share one token key, so they take turns.

use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};
use std::time::{Duration, SystemTime};

use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_secure_storage::{Backend, MemoryBackend};
use nsh_starter::services::auth::TokenSet;
use nsh_starter::store::session::TOKENS_KEY;
use nsh_testing::{Headless, MemoryStorage};

static TURN: Mutex<()> = Mutex::new(());

fn secrets() -> Arc<MemoryBackend> {
    static BACKEND: std::sync::OnceLock<Arc<MemoryBackend>> = std::sync::OnceLock::new();
    let backend = BACKEND
        .get_or_init(|| Arc::new(MemoryBackend::new()))
        .clone();
    nsh_starter::services::secrets::use_backend_for_process(backend.clone());
    backend
}

/// Everything in the secret store; the memory backend answers at once.
fn secret_entries() -> BTreeMap<String, String> {
    let backend = secrets();
    let options = Default::default();
    let mut read = backend.read_all(&options);
    match read.as_mut().poll(&mut Context::from_waker(Waker::noop())) {
        Poll::Ready(entries) => entries
            .unwrap()
            .into_iter()
            .map(|(k, v)| (k, v.to_string()))
            .collect(),
        Poll::Pending => panic!("the memory backend answers at once"),
    }
}

fn stored_tokens() -> Option<TokenSet> {
    secret_entries()
        .iter()
        .find(|(key, _)| key.ends_with(TOKENS_KEY))
        .and_then(|(_, raw)| TokenSet::from_json(raw))
}

fn start(storage: Arc<MemoryStorage>) -> Headless {
    secrets();
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    Headless::start(config).unwrap()
}

fn launch(storage: Arc<MemoryStorage>) -> Headless {
    let mut app = start(storage);
    app.wait_for("text:Home").unwrap();
    app.press("id:page-settings").unwrap();
    app.wait_for("text:Account").unwrap();
    app
}

fn sign_in_as_ada(app: &mut Headless) {
    app.press("role:button[Sign in]").unwrap();
    app.type_text("id:sign_in-email", "ada@example.com")
        .unwrap();
    app.type_text("id:sign_in-password", "hunter22").unwrap();
    app.press("role:button[Sign in]").unwrap();
    app.wait_for("id:sign_in-account").unwrap();
}

#[test]
fn a_session_survives_a_relaunch_until_sign_out() {
    let _turn = TURN.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let storage = MemoryStorage::new([]);

    let mut app = launch(storage.clone());
    sign_in_as_ada(&mut app);
    app.wait_until("the flag is saved", Duration::from_secs(5), |_| {
        storage
            .entries()
            .get("app.config")
            .is_some_and(|c| c.contains(r#""remember_session":true"#))
    })
    .unwrap();
    // The tokens are secrets: in the secret store, never in plain storage.
    let tokens = stored_tokens().expect("the tokens are in the secret store");
    let access = tokens.access.expose().to_owned();
    let refresh = tokens.refresh.as_ref().unwrap().expose().to_owned();
    for value in storage.entries().values() {
        assert!(
            !value.contains(&access) && !value.contains(&refresh),
            "{value}"
        );
        assert!(
            !value.contains("demo-access") && !value.contains("hunter22"),
            "{value}"
        );
    }
    // Nor is the password in the secret store: only its Argon2 hash.
    assert!(secret_entries().values().all(|v| !v.contains("hunter22")));
    drop(app);

    let mut again = start(storage.clone());
    again.wait_for("id:sign_in-account").unwrap();
    again.back().unwrap();
    again.wait_for("text:Home").unwrap();
    again.press("id:page-settings").unwrap();
    again.wait_for("text:ada").unwrap();
    again.wait_for("text:Provider: Email and password").unwrap();
    again.press("role:button[Sign out]").unwrap();
    again.wait_for("text:You are not signed in.").unwrap();
    again
        .wait_until("the tokens are gone", Duration::from_secs(5), |_| {
            stored_tokens().is_none()
        })
        .unwrap();
    drop(again);

    let mut third = start(storage.clone());
    third.wait_for("text:You are not signed in.").unwrap();
    assert!(!third.shows("Provider: Email and password"));
}

#[test]
fn the_access_token_refreshes_before_it_ends() {
    let _turn = TURN.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut app = launch(MemoryStorage::new([]));
    sign_in_as_ada(&mut app);
    app.back().unwrap();
    app.wait_for("text:Access token ends: 00:15:00 UTC")
        .unwrap();
    let first = stored_tokens().unwrap();

    // A minute before the end: still the first token.
    app.fast_forward(Duration::from_secs(13 * 60)).unwrap();
    assert!(app.shows("Access token ends: 00:15:00 UTC"));
    assert_eq!(stored_tokens().unwrap().access, first.access);

    // At the margin, the refresh token buys a new access token.
    app.fast_forward(Duration::from_secs(60)).unwrap();
    app.wait_for("text:Access token ends: 00:29:00 UTC")
        .unwrap();
    let second = stored_tokens().unwrap();
    assert_ne!(second.access, first.access);
    assert_eq!(second.refresh, first.refresh);
    assert_eq!(second.expires_at, Some(29 * 60));

    // And again before that one ends.
    app.fast_forward(Duration::from_secs(14 * 60)).unwrap();
    app.wait_for("text:Access token ends: 00:43:00 UTC")
        .unwrap();
    app.press("role:button[Sign out]").unwrap();
    app.wait_for("text:You are not signed in.").unwrap();
}
