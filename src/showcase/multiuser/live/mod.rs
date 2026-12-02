//! Live mode: the local replica also syncs with other app instances
//! through `tools/collab-server`. The session keeps the link's state as
//! plain data ([`LinkState`]); [`Live`] holds the socket and is pumped on
//! the page's tick, so a manual clock drives the backoff in tests.

#[cfg(target_arch = "wasm32")]
mod browser;
mod transport;
mod wire;

pub use transport::{Connector, Link, use_connector_for_process};
pub use wire::Peer;

use super::model::Op;
use super::session::Session;
use transport::text_of;
use wire::{FromServer, ToServer};

use nsh_core::websocket::WebSocketEvent;

/// Where the server is unless the user types another address.
pub const DEFAULT_URL: &str = "ws://127.0.0.1:8787/room/demo";

/// The first retry's wait; each failure doubles it, up to [`MAX_BACKOFF_MS`].
const FIRST_BACKOFF_MS: u64 = 500;
const MAX_BACKOFF_MS: u64 = 8_000;

/// A socket that has not joined this long after opening is given up.
const JOIN_TIMEOUT_MS: u64 = 5_000;
/// A quiet room is pinged after this long, and dropped as half-open when
/// nothing at all arrives for [`SILENT_MS`].
const PING_AFTER_MS: u64 = 4_000;
const SILENT_MS: u64 = 10_000;

/// How long a remote person counts as active after they last did something.
const ACTIVE_FOR_MS: u64 = 5_000;

/// Where the link stands.
#[derive(Clone, PartialEq, Debug)]
pub enum Status {
    /// Not asked to connect.
    Off,
    /// Asked to connect, but the page works offline.
    Offline,
    /// A socket is opening.
    Connecting,
    /// The socket is open and the join is on its way.
    Joining,
    Connected,
    /// The last socket ended; the next try is at `at` on the session clock.
    Waiting {
        attempt: u32,
        at: u64,
        why: String,
    },
    /// No retry helps: the capability is missing or the address is unusable.
    Refused(String),
}

/// Someone else in the room.
#[derive(Clone, PartialEq, Debug)]
pub struct Remote {
    pub peer: Peer,
    pub cursor: Option<(f32, f32)>,
    pub last_active: Option<u64>,
}

/// The link as the page shows it.
#[derive(Clone, PartialEq, Debug)]
pub struct LinkState {
    /// The user asked to be connected.
    pub wanted: bool,
    pub url: String,
    pub name: String,
    pub status: Status,
    /// Local ops not yet handed to an open socket.
    pub queue: Vec<Op>,
    pub remotes: Vec<Remote>,
    pub sent: u32,
    pub received: u32,
    /// Ops sent on a (re)join because the server's log lacked them.
    pub replayed: u32,
    failures: u32,
    cursor_sent: Option<(f32, f32)>,
    /// When the socket opened and when it last carried anything.
    opened_at: u64,
    heard_at: u64,
    pinged: bool,
}

impl LinkState {
    pub fn new(site: u32) -> Self {
        Self {
            wanted: false,
            url: DEFAULT_URL.to_owned(),
            name: format!("Guest {:04x}", site & 0xffff),
            status: Status::Off,
            queue: Vec::new(),
            remotes: Vec::new(),
            sent: 0,
            received: 0,
            replayed: 0,
            failures: 0,
            cursor_sent: None,
            opened_at: 0,
            heard_at: 0,
            pinged: false,
        }
    }

    pub fn connected(&self) -> bool {
        self.status == Status::Connected
    }

    pub fn remote(&self, id: &str) -> Option<&Remote> {
        self.remotes.iter().find(|r| r.peer.id == id)
    }

    pub fn active(&self, remote: &Remote, now: u64) -> bool {
        remote.last_active.is_some_and(|t| now - t < ACTIVE_FOR_MS)
    }

    fn touch(&mut self, id: &str, now: u64) -> Option<&mut Remote> {
        let remote = self.remotes.iter_mut().find(|r| r.peer.id == id)?;
        remote.last_active = Some(now);
        Some(remote)
    }
}

/// The wait before retry `attempt` (1 for the first).
pub fn backoff_ms(attempt: u32) -> u64 {
    (FIRST_BACKOFF_MS << attempt.saturating_sub(1).min(5)).min(MAX_BACKOFF_MS)
}

/// The socket, owned by the page; dropping it closes the connection.
#[derive(Default)]
pub struct Live {
    link: Option<Box<dyn Link>>,
}

impl Live {
    /// One tick: open, read and write the socket as the session asks.
    /// `pointer` is the local cursor on the board, in world points.
    pub fn pump(&mut self, s: &mut Session, pointer: Option<(f32, f32)>) {
        if !s.link.wanted {
            // A refusal keeps its reason until the person asks again.
            let refused = matches!(s.link.status, Status::Refused(_));
            if self.link.take().is_some() || (s.link.status != Status::Off && !refused) {
                s.link.status = Status::Off;
                s.link.remotes.clear();
            }
            return;
        }
        // Work offline holds the socket closed too; edits queue meanwhile.
        if s.net.offline() {
            if self.link.take().is_some() || s.link.status != Status::Offline {
                s.link.status = Status::Offline;
                s.link.remotes.clear();
            }
            return;
        }
        let due = match &s.link.status {
            Status::Off | Status::Offline => true,
            Status::Waiting { at, .. } => s.now >= *at,
            _ => false,
        };
        if due && self.link.is_none() {
            self.open(s);
        }
        let Some(link) = self.link.as_mut() else {
            return;
        };
        let mut ended = None;
        for event in link.poll() {
            s.link.heard_at = s.now;
            s.link.pinged = false;
            match &event {
                WebSocketEvent::Open { .. } => {
                    s.link.status = Status::Joining;
                    link.send(wire::encode(&ToServer::Join { peer: &me(s) }));
                }
                WebSocketEvent::Error(why) => ended = Some(why.clone()),
                WebSocketEvent::Close { code, reason, .. } => {
                    let why = ended
                        .take()
                        .unwrap_or_else(|| format!("closed ({code}) {reason}"));
                    ended = Some(why.trim().to_owned());
                    break;
                }
                WebSocketEvent::Message(_) => {
                    if let Some(msg) = text_of(&event).and_then(wire::decode) {
                        for out in s.hear(msg) {
                            link.send(out);
                        }
                    }
                }
            }
        }
        let quiet = s.now.saturating_sub(s.link.heard_at);
        if ended.is_none() && !s.link.connected() && s.now - s.link.opened_at >= JOIN_TIMEOUT_MS {
            ended = Some("timed out joining the room".to_owned());
        } else if ended.is_none() && s.link.connected() && quiet >= SILENT_MS {
            ended = Some("no answer from the server".to_owned());
        } else if s.link.connected() && quiet >= PING_AFTER_MS && !s.link.pinged {
            s.link.pinged = true;
            link.send(wire::encode(&ToServer::Ping));
        }
        if let Some(why) = ended {
            self.link = None;
            s.link.failures += 1;
            let attempt = s.link.failures;
            s.link.remotes.clear();
            s.link.status = Status::Waiting {
                attempt,
                at: s.now + backoff_ms(attempt),
                why,
            };
            return;
        }
        if s.link.connected() {
            for op in std::mem::take(&mut s.link.queue) {
                s.link.sent += 1;
                link.send(wire::encode(&ToServer::Op { op: &op }));
            }
            if pointer.is_some() && pointer != s.link.cursor_sent {
                let (x, y) = pointer.unwrap_or_default();
                s.link.cursor_sent = pointer;
                link.send(wire::encode(&ToServer::Cursor { x, y }));
            }
        }
    }

    fn open(&mut self, s: &mut Session) {
        let url = s.link.url.trim().to_owned();
        let opened = transport::granted(&url).and_then(|()| transport::connector().connect(&url));
        match opened {
            Ok(link) => {
                self.link = Some(link);
                s.link.status = Status::Connecting;
                (s.link.opened_at, s.link.heard_at) = (s.now, s.now);
            }
            Err(why) => {
                s.link.wanted = false;
                s.link.status = Status::Refused(why);
            }
        }
    }
}

/// How this instance introduces itself.
fn me(s: &Session) -> Peer {
    Peer {
        id: site_id(s.site),
        name: s.link.name.clone(),
        color: (s.site % 4) as u8,
    }
}

pub fn site_id(site: u32) -> String {
    format!("{site:08x}")
}

impl Session {
    /// A message from the server; returns what to send back.
    fn hear(&mut self, msg: FromServer) -> Vec<String> {
        let now = self.now;
        let mine = site_id(self.site);
        match msg {
            FromServer::Welcome { peers, ops } => {
                self.link.remotes = peers
                    .into_iter()
                    .filter(|p| p.id != mine)
                    .map(|peer| Remote {
                        peer,
                        cursor: None,
                        last_active: None,
                    })
                    .collect();
                let logged: std::collections::BTreeSet<_> = ops.iter().map(|op| op.stamp).collect();
                for op in &ops {
                    self.link.received += 1;
                    self.merge_remote(op, None);
                }
                // The server lacks what was made offline (or before it
                // started): send it now, the offline queue included.
                self.link.queue.clear();
                let missing: Vec<Op> = self
                    .history()
                    .iter()
                    .filter(|op| !logged.contains(&op.stamp))
                    .cloned()
                    .collect();
                self.link.replayed += missing.len() as u32;
                self.link.sent += missing.len() as u32;
                self.link.failures = 0;
                self.link.status = Status::Connected;
                self.link.cursor_sent = None;
                missing
                    .iter()
                    .map(|op| wire::encode(&ToServer::Op { op }))
                    .collect()
            }
            FromServer::Joined { peer } => {
                self.link.remotes.retain(|r| r.peer.id != peer.id);
                self.link.remotes.push(Remote {
                    peer,
                    cursor: None,
                    last_active: Some(now),
                });
                Vec::new()
            }
            FromServer::Op { from, op } => {
                self.link.received += 1;
                self.link.touch(&from, now);
                self.merge_remote(&op, Some(&from));
                Vec::new()
            }
            FromServer::Cursor { from, x, y } => {
                if let Some(remote) = self.link.touch(&from, now) {
                    remote.cursor = Some((x, y));
                }
                Vec::new()
            }
            FromServer::Left { id } => {
                self.link.remotes.retain(|r| r.peer.id != id);
                Vec::new()
            }
            FromServer::Pong => Vec::new(),
        }
    }

    /// Who wrote a remote op, as the log names them, and their color.
    fn author(&self, op: &Op, from: Option<&str>) -> (String, u8) {
        use super::session::NAMES;
        let id = from.map_or_else(|| site_id(op.stamp.site), str::to_owned);
        let peer = op.stamp.peer as usize;
        match self.link.remote(&id) {
            Some(r) if peer == 0 => (r.peer.name.clone(), r.peer.color),
            Some(r) => (
                format!("{} ({})", NAMES[peer % 4], r.peer.name),
                op.stamp.peer,
            ),
            None if op.stamp.site == 0 || peer > 0 => (NAMES[peer % 4].to_owned(), op.stamp.peer),
            None => ("Someone".to_owned(), 0),
        }
    }

    fn merge_remote(&mut self, op: &Op, from: Option<&str>) {
        let (who, tint) = self.author(op, from);
        self.receive_remote(op, who, tint);
    }
}

#[cfg(test)]
mod tests {
    use super::backoff_ms;

    #[test]
    fn the_backoff_doubles_up_to_its_cap() {
        let waits: Vec<u64> = (1..=7).map(backoff_ms).collect();
        assert_eq!(waits, [500, 1_000, 2_000, 4_000, 8_000, 8_000, 8_000]);
    }
}
