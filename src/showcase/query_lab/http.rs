//! Real HTTP: a query that GETs a public endpoint through the app's HTTP
//! seam (`services::http`, under `capabilities.network`), showing the
//! answer's status, size and the head of its JSON, pretty-printed; a status
//! the server fails with is the query's error.

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_query::{Query, QueryStatus, RetryPolicy, use_query_manual_opts};

use super::api::LabError;
use super::parts::{self, action, actions, key, lab_card, note, readout, status_badge, tf, tr};
use crate::services::http;

/// The endpoints the card fetches: its button (a method and a format,
/// untranslated), the button's name, the URL.
const ENDPOINTS: [(&str, &str, &str); 3] = [
    ("GET JSON", "Fetch JSON", "https://httpbin.org/json"),
    ("GET UUID", "Fetch a UUID", "https://httpbin.org/uuid"),
    (
        "GET 500",
        "Fetch a failing status",
        "https://httpbin.org/status/500",
    ),
];

/// How many lines of the pretty-printed body the card shows.
const PREVIEW_LINES: usize = 8;

/// One answer, as the card shows it.
#[derive(Clone, Debug, PartialEq)]
struct Fetched {
    url: String,
    status: u16,
    bytes: usize,
    /// The body's first lines, pretty-printed when it is JSON.
    preview: String,
}

/// The head of `body`: pretty JSON when it parses, else its text.
fn preview(body: &[u8]) -> String {
    let text = match serde_json::from_slice::<serde_json::Value>(body) {
        Ok(json) => serde_json::to_string_pretty(&json).unwrap_or_default(),
        Err(_) => String::from_utf8_lossy(body).into_owned(),
    };
    let mut lines: Vec<&str> = text.lines().take(PREVIEW_LINES + 1).collect();
    if lines.len() > PREVIEW_LINES {
        lines[PREVIEW_LINES] = "…";
    }
    lines.join("\n")
}

/// GETs `url`; no answer, or one outside 2xx, is the query's error.
async fn fetch(url: String) -> Result<Fetched, LabError> {
    let response = http::client()
        .get(&url)
        .await
        .map_err(|e| LabError(e.to_string()))?;
    if !response.ok() {
        return Err(LabError(format!("HTTP {} from {url}", response.status())));
    }
    Ok(Fetched {
        status: response.status(),
        bytes: response.body.len(),
        preview: preview(&response.body),
        url,
    })
}

/// The HTTP card.
pub fn http_card() -> impl IntoElement {
    let url = signal(ENDPOINTS[0].2.to_owned());
    // A real server answers once: no retries, so a failure shows at once.
    let query: Query<Fetched, LabError> = use_query_manual_opts(
        key(["http"]),
        parts::options().retry(RetryPolicy::no_retries()),
        move |_| fetch(url.get_untracked()),
    );
    lab_card(
        "query_lab-http",
        "query_lab.http.title",
        "query_lab.http.note",
    )
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(status_badge(move || query.status()))
            .child(note(move || url.get())),
    )
    .child(readout("query_lab-http-result", move || {
        match (query.data(), query.error()) {
            (_, Some(error)) if query.status() == QueryStatus::Failure => {
                tf!("query_lab.http.failed", error = error.0)
            }
            (Some(done), _) => tf!(
                "query_lab.http.answer",
                status = done.status,
                bytes = done.bytes
            ),
            _ => tr("query_lab.http.not_fetched"),
        }
    }))
    .child(
        text(move || query.data().map(|d| d.preview).unwrap_or_default())
            .test_id("query_lab-http-body")
            .text_xs()
            .font_family(crate::ui::text::mono_family())
            .text_color(move || theme().muted_foreground),
    )
    .child(actions(ENDPOINTS.map(|(label, name, endpoint)| {
        action(
            label,
            name,
            move || query.is_fetching(),
            move || {
                url.set(endpoint.to_owned());
                query.refetch();
            },
        )
    })))
}

#[cfg(test)]
mod tests {
    use super::preview;

    #[test]
    fn a_preview_pretty_prints_json_and_cuts_long_bodies() {
        assert_eq!(preview(br#"{"a":1}"#), "{\n  \"a\": 1\n}");
        let long = format!(
            "[{}]",
            (0..20).map(|n| n.to_string()).collect::<Vec<_>>().join(",")
        );
        let shown = preview(long.as_bytes());
        assert_eq!(shown.lines().count(), 9);
        assert!(shown.ends_with('…'));
        assert_eq!(preview(b"plain"), "plain");
    }
}
