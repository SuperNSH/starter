//! The session across launches: a sign-in keeps its token in the secret
//! store (an in-memory backend here), a relaunch on the same storage resumes
//! it, and a sign-out leaves the next launch signed out. Its own binary, so
//! no parallel test touches the one token key.
//!
//! Seen to fail: `session::restore` left out of `startup::install` failed at
//! the resumed name; `sign_out` keeping `remember_session` on failed at the
//! third launch.

use std::sync::Arc;
use std::time::{Duration, SystemTime};

use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_secure_storage::MemoryBackend;
use nsh_testing::{Headless, MemoryStorage};

fn launch(storage: Arc<MemoryStorage>) -> Headless {
    let config = EngineConfig {
        clock: Clock::manual(SystemTime::UNIX_EPOCH),
        storage: Some(storage),
        ..EngineConfig::new(Root::of::<nsh_starter::App>())
    };
    let mut app = Headless::start(config).unwrap();
    app.wait_for("text:Home").unwrap();
    app.press("id:page-settings").unwrap();
    app.wait_for("text:Account").unwrap();
    app
}

#[test]
fn a_session_survives_a_relaunch_until_sign_out() {
    nsh_starter::services::secrets::use_backend_for_process(Arc::new(MemoryBackend::new()));
    let storage = MemoryStorage::new([]);

    let mut app = launch(storage.clone());
    app.press("role:button[Sign in]").unwrap();
    app.type_text("id:sign_in-email", "ada@example.com")
        .unwrap();
    app.type_text("id:sign_in-password", "secret").unwrap();
    app.press("role:button[Sign in]").unwrap();
    app.wait_for("id:sign_in-account").unwrap();
    app.wait_until("the flag is saved", Duration::from_secs(5), |_| {
        storage
            .entries()
            .get("app.config")
            .is_some_and(|c| c.contains(r#""remember_session":true"#))
    })
    .unwrap();
    // The token is a secret: it never reaches the plain storage.
    assert!(
        storage
            .entries()
            .values()
            .all(|v| !v.contains("mock-session")),
        "{:?}",
        storage.entries()
    );
    drop(app);

    let mut again = launch(storage.clone());
    again.wait_for("text:Mock User").unwrap();
    again.press("role:button[Sign out]").unwrap();
    again.wait_for("text:You are not signed in.").unwrap();
    drop(again);

    let mut third = launch(storage.clone());
    third.wait_for("text:You are not signed in.").unwrap();
    assert!(!third.shows("Mock User"));
}
