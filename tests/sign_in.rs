//! The sign-in page's tests, through the real app on a manual clock: the
//! email form (field errors, sign-up then sign-in, a refused password), the
//! provider chooser (not configured, the OIDC browser flow with PKCE, a
//! callback of another state refused, revoke on sign-out) and the Account
//! card in Settings. Secrets go to an in-memory store and every auth request
//! to a fake identity provider: no Keychain, no browser, no network.

use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

use nsh_core::element::{HttpBody, HttpRequest, HttpResponse};
use nsh_core::time::Clock;
use nsh_engine::{EngineConfig, Root};
use nsh_starter::error::AppError;
use nsh_starter::services::auth::config::{ClientConfig, SocialConfig};
use nsh_starter::services::auth::pkce;
use nsh_starter::services::http::{HttpFut, HttpService};
use nsh_testing::Headless;

const ISSUER: &str = "https://id.example.com";

static TURN: Mutex<()> = Mutex::new(());

/// A fake OIDC issuer: discovery, token, user info and revoke endpoints.
#[derive(Default)]
struct FakeIssuer {
    requests: Mutex<Vec<HttpRequest>>,
}

fn body_of(request: &HttpRequest) -> String {
    match &request.body {
        HttpBody::Bytes(bytes) => String::from_utf8_lossy(bytes).into_owned(),
        _ => String::new(),
    }
}

fn param(form_or_url: &str, name: &str) -> Option<String> {
    let query = form_or_url.split_once('?').map_or(form_or_url, |(_, q)| q);
    url::form_urlencoded::parse(query.as_bytes())
        .find(|(key, _)| key == name)
        .map(|(_, value)| value.into_owned())
}

fn json(status: u16, body: &str) -> HttpResponse {
    let mut response = HttpResponse {
        body: body.as_bytes().to_vec(),
        ..HttpResponse::default()
    };
    response.head.status = status;
    response
}

impl HttpService for FakeIssuer {
    fn send(&self, request: HttpRequest) -> HttpFut<'_> {
        self.requests.lock().unwrap().push(request.clone());
        let response = match (request.method.as_str(), request.url.as_str()) {
            ("GET", "https://id.example.com/.well-known/openid-configuration") => json(
                200,
                r#"{"issuer":"https://id.example.com","authorization_endpoint":"https://id.example.com/authorize","token_endpoint":"https://id.example.com/token","userinfo_endpoint":"https://id.example.com/userinfo","revocation_endpoint":"https://id.example.com/revoke"}"#,
            ),
            ("POST", "https://id.example.com/token") => {
                if param(&body_of(&request), "code").as_deref() == Some("good-code") {
                    json(
                        200,
                        r#"{"access_token":"oidc-access","refresh_token":"oidc-refresh","expires_in":3600,"token_type":"Bearer"}"#,
                    )
                } else {
                    json(400, r#"{"error":"invalid_grant"}"#)
                }
            }
            ("GET", "https://id.example.com/userinfo") => {
                let bearer = request
                    .headers
                    .iter()
                    .any(|(k, v)| k == "Authorization" && v == "Bearer oidc-access");
                if bearer {
                    json(
                        200,
                        r#"{"sub":"77","email":"grace@id.example.com","name":"Grace Hopper"}"#,
                    )
                } else {
                    json(401, "{}")
                }
            }
            ("POST", "https://id.example.com/revoke") => json(200, ""),
            _ => json(404, "{}"),
        };
        Box::pin(async move { Ok::<_, AppError>(response) })
    }
}

impl FakeIssuer {
    fn requests_to(&self, url: &str) -> Vec<HttpRequest> {
        let requests = self.requests.lock().unwrap();
        requests.iter().filter(|r| r.url == url).cloned().collect()
    }
}

fn issuer() -> Arc<FakeIssuer> {
    static ISSUER_FAKE: std::sync::OnceLock<Arc<FakeIssuer>> = std::sync::OnceLock::new();
    ISSUER_FAKE.get_or_init(Arc::default).clone()
}

fn app() -> Headless {
    nsh_starter::services::secrets::use_backend_for_process(Arc::new(
        nsh_secure_storage::MemoryBackend::new(),
    ));
    nsh_starter::services::auth::use_http_for_process(issuer());
    // Google stays unconfigured, as the shipped `providers.json` leaves all.
    nsh_starter::services::auth::config::use_config_for_process(SocialConfig {
        google: None,
        github: None,
        oidc: Some(ClientConfig {
            client_id: "starter-client".into(),
            issuer: Some(ISSUER.into()),
            name: Some("Example ID".into()),
            ..ClientConfig::default()
        }),
    });
    // nsh's generated code claims `nsh.json`'s schemes; a test says so itself.
    let mut config = EngineConfig::new(Root::of::<nsh_starter::App>().url_schemes(["nsh-starter"]));
    config.clock = Clock::manual(SystemTime::UNIX_EPOCH);
    let mut app = Headless::start(config).unwrap();
    app.wait_for("text:Home").unwrap();
    app
}

/// Opens the page the way a person does: Settings, then its Sign in.
fn open_sign_in(app: &mut Headless) {
    app.press("id:page-settings").unwrap();
    app.wait_for("text:You are not signed in.").unwrap();
    app.press("role:button[Sign in]").unwrap();
    app.wait_for("id:sign_in-email").unwrap();
}

fn sign_in(app: &mut Headless, email: &str, password: &str) {
    app.type_text("id:sign_in-email", email).unwrap();
    app.type_text("id:sign_in-password", password).unwrap();
    app.press("role:button[Sign in]").unwrap();
}

#[test]
fn a_bad_email_shows_its_field_error_and_signs_no_one_in() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    // Rules stay quiet until the first submit.
    app.type_text("id:sign_in-email", "not-an-email").unwrap();
    assert!(!app.shows("Enter a valid email address"));
    app.press("role:button[Sign in]").unwrap();
    app.wait_for("text:Enter a valid email address").unwrap();
    app.wait_for("text:Enter your password").unwrap();
    assert_eq!(app.screen().count("id:sign_in-account"), Ok(0));
    // After the submit, an edit clears the error it fixes.
    app.type_text("id:sign_in-password", "secret").unwrap();
    app.wait_for_gone("text:Enter your password", Duration::from_secs(1))
        .unwrap();
    assert!(app.shows("Enter a valid email address"));
}

#[test]
fn a_new_account_signs_up_then_signs_in_and_a_wrong_password_is_refused() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    app.press("role:button[Create an account]").unwrap();
    app.wait_for("id:sign_in-confirm").unwrap();
    // Sign-up rules: eight characters, and the confirmation must match.
    app.type_text("id:sign_in-email", "lin@example.com")
        .unwrap();
    app.type_text("id:sign_in-password", "short").unwrap();
    app.type_text("id:sign_in-confirm", "other").unwrap();
    app.press("role:button[Create account]").unwrap();
    app.wait_for("text:Use at least 8 characters").unwrap();
    app.wait_for("text:Passwords do not match").unwrap();
    app.clear("id:sign_in-password").unwrap();
    app.type_text("id:sign_in-password", "longenough").unwrap();
    app.clear("id:sign_in-confirm").unwrap();
    app.type_text("id:sign_in-confirm", "longenough").unwrap();
    app.press("role:button[Create account]").unwrap();
    app.wait_for("id:sign_in-account").unwrap();
    assert!(app.shows("lin@example.com"));
    assert!(app.shows("Signed in with Email and password"));

    app.press("role:button[Sign out]").unwrap();
    app.wait_for("id:sign_in-email").unwrap();
    sign_in(&mut app, "lin@example.com", "not-the-password");
    app.wait_for("text:Wrong email or password").unwrap();
    assert_eq!(app.screen().count("id:sign_in-account"), Ok(0));

    app.clear("id:sign_in-password").unwrap();
    app.type_text("id:sign_in-password", "longenough").unwrap();
    app.press("role:button[Sign in]").unwrap();
    app.wait_for("id:sign_in-account").unwrap();
    assert!(app.shows("lin@example.com"));
}

#[test]
fn an_email_that_has_an_account_cannot_sign_up_again() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    app.press("role:button[Create an account]").unwrap();
    app.wait_for("id:sign_in-confirm").unwrap();
    app.type_text("id:sign_in-email", "ada@example.com")
        .unwrap();
    app.type_text("id:sign_in-password", "longenough").unwrap();
    app.type_text("id:sign_in-confirm", "longenough").unwrap();
    app.press("role:button[Create account]").unwrap();
    app.wait_for("text:An account with this email already exists")
        .unwrap();
    assert_eq!(app.screen().count("id:sign_in-account"), Ok(0));
}

#[test]
fn an_unconfigured_provider_says_so_and_cannot_be_pressed() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    app.wait_for("id:sign_in-provider-google").unwrap();
    assert!(app.shows("Continue with Google"));
    assert!(app.shows("Continue with GitHub"));
    assert!(app.shows("Continue with Example ID"));
    // Two rows (Google, GitHub) are unconfigured; the OIDC one is not.
    assert_eq!(
        app.screen()
            .count("text:Not configured: add its client id to src/services/auth/providers.json."),
        Ok(2)
    );
    let refused = app.press("role:button[Continue with Google]").unwrap_err();
    assert!(refused.contains("is disabled"), "{refused}");
    assert!(app.screen().opened_urls().is_empty());
}

/// Presses the OIDC button and returns the authorization URL it opened.
fn start_oidc(app: &mut Headless) -> String {
    let before = app.screen().opened_urls().len();
    app.press("role:button[Continue with Example ID]").unwrap();
    app.wait_for("text:Waiting for Example ID…").unwrap();
    let opened = app.screen().opened_urls()[before..].to_vec();
    assert_eq!(opened.len(), 1, "{opened:?}");
    opened[0].clone()
}

#[test]
fn the_oidc_flow_signs_in_with_pkce_and_revokes_on_sign_out() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    let authorize = start_oidc(&mut app);
    assert!(authorize.starts_with("https://id.example.com/authorize?"));
    assert_eq!(
        param(&authorize, "client_id").as_deref(),
        Some("starter-client")
    );
    assert_eq!(
        param(&authorize, "code_challenge_method").as_deref(),
        Some("S256")
    );
    let state = param(&authorize, "state").unwrap();
    let challenge = param(&authorize, "code_challenge").unwrap();

    app.open_with_url(&format!(
        "nsh-starter://auth/callback?code=good-code&state={state}"
    ))
    .unwrap();
    app.wait_for("id:sign_in-account").unwrap();
    assert!(app.shows("Grace Hopper"));
    assert!(app.shows("Signed in with Example ID"));

    // The exchange sent the verifier whose S256 is the request's challenge.
    let exchange = issuer().requests_to("https://id.example.com/token");
    let sent = exchange
        .iter()
        .map(body_of)
        .find(|body| param(body, "code").as_deref() == Some("good-code"))
        .expect("the code was exchanged");
    let verifier = param(&sent, "code_verifier").unwrap();
    assert_eq!(pkce::challenge(&verifier), challenge);
    assert_eq!(
        param(&sent, "redirect_uri").as_deref(),
        Some("nsh-starter://auth/callback")
    );

    app.press("role:button[Sign out]").unwrap();
    app.wait_for("id:sign_in-email").unwrap();
    app.wait_until(
        "the refresh token is revoked",
        Duration::from_secs(5),
        |_| {
            issuer()
                .requests_to("https://id.example.com/revoke")
                .iter()
                .any(|r| param(&body_of(r), "token").as_deref() == Some("oidc-refresh"))
        },
    )
    .unwrap();
}

#[test]
fn a_callback_with_another_state_is_refused() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    start_oidc(&mut app);
    app.open_with_url("nsh-starter://auth/callback?code=good-code&state=forged")
        .unwrap();
    app.wait_for("text:The sign-in answer did not match the request, so it was refused.")
        .unwrap();
    assert_eq!(app.screen().count("id:sign_in-account"), Ok(0));
    assert!(app.shows("Continue with Example ID"));
}

#[test]
fn settings_shows_the_provider_expiry_and_token_store_and_signs_out() {
    let _turn = TURN.lock().unwrap_or_else(|e| e.into_inner());
    let mut app = app();
    open_sign_in(&mut app);
    sign_in(&mut app, "ada@example.com", "hunter22");
    app.wait_for("id:sign_in-account").unwrap();

    // Back on Settings, the Account card names the user and the session.
    app.back().unwrap();
    app.wait_for("id:settings-account").unwrap();
    app.wait_for("text:ada").unwrap();
    assert!(app.shows("Provider: Email and password"));
    assert!(app.shows("Access token ends: 00:15:00 UTC"));
    assert!(app.shows("Tokens kept in: memory (tests)"));
    app.press("role:button[Sign out]").unwrap();
    app.wait_for("text:You are not signed in.").unwrap();
}
