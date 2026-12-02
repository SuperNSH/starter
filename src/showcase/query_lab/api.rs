//! The lab's fake server: async calls that wait on the engine clock (so a
//! manual test clock drives them), count what they serve and fail on cue.
//! Its state is one global the lab's cards read to show the server side.

use std::time::Duration;

use nsh_core::prelude::*;
use nsh_query::QuerySignal;

/// How long an ordinary call takes.
pub const LATENCY_MS: u64 = 300;

/// How long the slow call takes, so there is time to cancel it.
pub const SLOW_MS: u64 = 3_000;

/// How many pages the paged list and the feed have.
pub const PAGES: u32 = 5;
pub const FEED_PAGES: u32 = 4;

/// Items on one page of either list.
const PER_PAGE: u32 = 5;

/// What the fake server says when it refuses.
#[derive(Clone, Debug, PartialEq)]
pub struct LabError(pub String);

/// A todo of the mutation card.
#[derive(Clone, Debug, PartialEq)]
pub struct Todo {
    pub id: u32,
    pub title: String,
    /// Shown before the server confirmed it (an optimistic row).
    pub pending: bool,
}

/// A user of the dependent queries.
#[derive(Clone, Debug, PartialEq)]
pub struct User {
    pub id: u32,
    pub name: &'static str,
}

/// The users, by id from 1.
pub const USERS: [&str; 3] = ["Ada", "Linus", "Grace"];

/// One page of the paged list.
#[derive(Clone, Debug, PartialEq)]
pub struct Page {
    pub number: u32,
    pub items: Vec<String>,
}

/// One page of the infinite feed and the cursor of the next.
#[derive(Clone, Debug, PartialEq)]
pub struct FeedPage {
    pub items: Vec<String>,
    pub next: Option<u32>,
}

/// One item's details, for the prefetch card.
#[derive(Clone, Debug, PartialEq)]
pub struct Detail {
    pub id: u32,
    pub read: u64,
}

/// What the server has served, and its switches.
#[derive(Clone, Default, PartialEq)]
pub struct LabServer {
    pub requests: u64,
    pub snapshots: u64,
    pub polls: u64,
    pub detail_reads: u64,
    pub slow_done: u64,
    /// The retry card's: how many attempts fail before one succeeds.
    pub fail_first: u32,
    pub attempt: u32,
    pub run_started_ms: u64,
    pub attempt_log: Vec<String>,
    pub todos: Vec<Todo>,
    pub next_todo: u32,
}

/// The surface's lab server.
pub fn server() -> Signal<LabServer> {
    global::<LabServer>()
}

/// Gives a fresh server its first todos; a server already seeded keeps its own.
pub fn seed() {
    let server = server();
    if server.with_untracked(|s| s.next_todo == 0) {
        server.update(|s| {
            s.todos = ["Write the brief", "Review the plots"]
                .iter()
                .enumerate()
                .map(|(at, title)| Todo {
                    id: at as u32 + 1,
                    title: (*title).to_owned(),
                    pending: false,
                })
                .collect();
            s.next_todo = 3;
        });
    }
}

fn now_ms() -> u64 {
    nsh_core::time::unix_ms() as u64
}

/// Waits `ms`, counting the request.
async fn wait(ms: u64) {
    server().update(|s| s.requests += 1);
    timer(Duration::from_millis(ms)).await;
}

/// A read of the server's clock: which read it is and when it was served.
pub async fn snapshot() -> Result<(u64, u64), LabError> {
    wait(LATENCY_MS).await;
    server().update(|s| s.snapshots += 1);
    Ok((server().with_untracked(|s| s.snapshots), now_ms()))
}

/// A polled figure: the poll's number and a price that moves with it.
pub async fn poll() -> Result<(u64, f64), LabError> {
    wait(LATENCY_MS / 3).await;
    server().update(|s| s.polls += 1);
    let n = server().with_untracked(|s| s.polls);
    Ok((n, price(n)))
}

/// A deterministic walk around 100.
pub fn price(n: u64) -> f64 {
    let wobble = ((n * 7919) % 200) as f64 / 10.0 - 10.0;
    ((100.0 + wobble) * 100.0).round() / 100.0
}

/// Starts a retry run: the log and the attempt count start over.
pub fn start_run() {
    server().update(|s| {
        s.attempt = 0;
        s.attempt_log.clear();
        s.run_started_ms = now_ms();
    });
}

/// Sets how many attempts fail before one succeeds.
pub fn set_fail_first(n: u32) {
    server().update(|s| s.fail_first = n.min(5));
}

/// The flaky call: the first `fail_first` attempts of a run fail.
pub async fn flaky() -> Result<String, LabError> {
    wait(LATENCY_MS / 3).await;
    let mut outcome = Ok(String::new());
    server().update(|s| {
        s.attempt += 1;
        let at = now_ms().saturating_sub(s.run_started_ms) as f64 / 1000.0;
        if s.attempt <= s.fail_first {
            s.attempt_log
                .push(format!("Attempt {} failed at {at:.1} s", s.attempt));
            outcome = Err(LabError(format!("attempt {} refused", s.attempt)));
        } else {
            s.attempt_log
                .push(format!("Attempt {} succeeded at {at:.1} s", s.attempt));
            outcome = Ok(format!("Succeeded on attempt {}", s.attempt));
        }
    });
    outcome
}

/// The slow call: it counts only when it finishes, so a cancel shows.
pub async fn slow(signal: QuerySignal) -> Result<String, LabError> {
    wait(SLOW_MS).await;
    if signal.is_cancelled() {
        return Err(LabError("cancelled".into()));
    }
    server().update(|s| s.slow_done += 1);
    Ok(format!(
        "Report #{} ready",
        server().with_untracked(|s| s.slow_done)
    ))
}

/// A user by id.
pub async fn user(id: u32) -> Result<User, LabError> {
    wait(LATENCY_MS).await;
    USERS
        .get(id.wrapping_sub(1) as usize)
        .map(|name| User { id, name })
        .ok_or_else(|| LabError(format!("no user {id}")))
}

/// A user's projects.
pub async fn projects(user: u32) -> Result<Vec<String>, LabError> {
    wait(LATENCY_MS).await;
    Ok(projects_of(user))
}

/// The projects of `user`, three each.
pub fn projects_of(user: u32) -> Vec<String> {
    let name = USERS
        .get(user.wrapping_sub(1) as usize)
        .unwrap_or(&"Nobody");
    ["Atlas", "Beacon", "Compass"]
        .iter()
        .map(|project| format!("{name}'s {project}"))
        .collect()
}

/// The items of page `number` (from 1) of a list called `list`.
pub fn items(list: &str, number: u32) -> Vec<String> {
    let first = (number - 1) * PER_PAGE + 1;
    (first..first + PER_PAGE)
        .map(|n| format!("{list} {n}"))
        .collect()
}

/// A page of the paged list.
pub async fn page(number: u32) -> Result<Page, LabError> {
    wait(LATENCY_MS * 2).await;
    Ok(Page {
        number,
        items: items("Row", number),
    })
}

/// A page of the feed, from cursor 0.
pub async fn feed(cursor: u32) -> Result<FeedPage, LabError> {
    wait(LATENCY_MS).await;
    Ok(FeedPage {
        items: items("Entry", cursor + 1),
        next: (cursor + 1 < FEED_PAGES).then_some(cursor + 1),
    })
}

/// One item's details; every read counts.
pub async fn detail(id: u32) -> Result<Detail, LabError> {
    wait(LATENCY_MS * 2).await;
    server().update(|s| s.detail_reads += 1);
    Ok(Detail {
        id,
        read: server().with_untracked(|s| s.detail_reads),
    })
}

/// The todos.
pub async fn todos() -> Result<Vec<Todo>, LabError> {
    wait(LATENCY_MS).await;
    Ok(server().with_untracked(|s| s.todos.clone()))
}

/// Adds a todo, or refuses when `fail` asks it to.
pub async fn add_todo(title: String, fail: bool) -> Result<Todo, LabError> {
    wait(LATENCY_MS * 2).await;
    if fail {
        return Err(LabError(format!("the server refused “{title}”")));
    }
    let mut added = None;
    server().update(|s| {
        let todo = Todo {
            id: s.next_todo,
            title,
            pending: false,
        };
        s.next_todo += 1;
        s.todos.push(todo.clone());
        added = Some(todo);
    });
    added.ok_or_else(|| LabError("not added".into()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pages_number_their_items_in_order() {
        assert_eq!(items("Row", 1)[0], "Row 1");
        assert_eq!(
            items("Row", 2),
            ["Row 6", "Row 7", "Row 8", "Row 9", "Row 10"]
        );
    }

    #[test]
    fn the_price_walk_is_deterministic_and_near_100() {
        assert_eq!(price(3), price(3));
        assert!((90.0..=110.0).contains(&price(42)));
    }

    #[test]
    fn each_user_has_their_own_projects() {
        assert_eq!(projects_of(1)[0], "Ada's Atlas");
        assert_ne!(projects_of(1), projects_of(2));
    }
}
