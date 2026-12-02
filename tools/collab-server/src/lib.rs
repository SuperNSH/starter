//! A WebSocket relay for the multiuser canvas's Live mode. Clients connect
//! to `/room/<name>`, join with their peer id, name and color, and every
//! op and cursor they send reaches the rest of the room. The room keeps
//! its op log so a late joiner catches up; ops stay opaque JSON, so the
//! board's model lives in the app alone. [`Limits`] caps a message, a
//! room's log and the number of rooms, and can require a room token.
//!
//! The wire format, one JSON object per text message:
//!
//! ```text
//! client → server  {"type":"join","peer":{"id":"…","name":"…","color":0}}
//!                  {"type":"op","op":<any JSON>}
//!                  {"type":"cursor","x":1.0,"y":2.0}
//!                  {"type":"ping"}
//! server → client  {"type":"welcome","peers":[peer…],"ops":[op…]}
//!                  {"type":"joined","peer":peer}
//!                  {"type":"op","from":"id","op":<the op>}
//!                  {"type":"cursor","from":"id","x":1.0,"y":2.0}
//!                  {"type":"left","id":"…"}
//!                  {"type":"pong"}             (to the pinger only)
//!                  {"type":"refused","reason":"…"} (an op past the log's cap)
//! ```

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};

use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::handshake::server::{ErrorResponse, Request, Response};
use tokio_tungstenite::tungstenite::http::StatusCode;
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;

/// One person in a room, as they introduced themselves.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Peer {
    pub id: String,
    pub name: String,
    pub color: u8,
}

/// What a client sends.
#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum FromClient {
    Join { peer: Peer },
    Op { op: Value },
    Cursor { x: f32, y: f32 },
    Ping,
}

/// What the server sends.
#[derive(Debug, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum ToClient<'a> {
    Welcome { peers: Vec<Peer>, ops: &'a [Value] },
    Joined { peer: &'a Peer },
    Op { from: &'a str, op: &'a Value },
    Cursor { from: &'a str, x: f32, y: f32 },
    Left { id: &'a str },
    Pong,
    Refused { reason: &'a str },
}

/// What the relay accepts.
#[derive(Clone, Debug)]
pub struct Limits {
    /// The longest message a client may send, in bytes (an op is a few
    /// hundred); a longer one closes its socket.
    pub max_message: usize,
    /// Ops one room logs; later ones are refused.
    pub max_ops: usize,
    /// Rooms the relay holds; a handshake for one more is refused.
    pub max_rooms: usize,
    /// When set, a handshake must carry `?token=<it>`.
    pub token: Option<String>,
}

impl Default for Limits {
    fn default() -> Self {
        Limits {
            max_message: 64 * 1024,
            max_ops: 50_000,
            max_rooms: 256,
            token: None,
        }
    }
}

struct Member {
    peer: Option<Peer>,
    tx: mpsc::UnboundedSender<Message>,
}

#[derive(Default)]
struct Room {
    log: Vec<Value>,
    /// Each logged op's text, so an op replayed after a reconnect is
    /// logged and relayed once.
    seen: HashSet<String>,
    members: HashMap<u64, Member>,
}

impl Room {
    fn peers(&self) -> Vec<Peer> {
        let mut peers: Vec<Peer> = self
            .members
            .values()
            .filter_map(|m| m.peer.clone())
            .collect();
        peers.sort_by(|a, b| a.id.cmp(&b.id));
        peers.dedup_by(|a, b| a.id == b.id);
        peers
    }

    /// Sends `msg` to every joined member but `except`.
    fn broadcast(&self, except: u64, msg: &ToClient) {
        let text = serde_json::to_string(msg).expect("messages serialize");
        for (id, member) in &self.members {
            if *id != except && member.peer.is_some() {
                let _ = member.tx.send(Message::text(text.clone()));
            }
        }
    }
}

#[derive(Default)]
struct Rooms {
    rooms: HashMap<String, Room>,
    next: u64,
}

type Shared = Arc<Mutex<Rooms>>;

/// Accepts connections on `listener` with the default [`Limits`].
pub async fn serve(listener: TcpListener) {
    serve_with(listener, Limits::default()).await;
}

/// Accepts connections on `listener` until the task is dropped.
pub async fn serve_with(listener: TcpListener, limits: Limits) {
    let shared = Shared::default();
    let limits = Arc::new(limits);
    while let Ok((stream, _)) = listener.accept().await {
        tokio::spawn(connection(stream, shared.clone(), limits.clone()));
    }
}

/// The `token` parameter of a handshake's query, if any.
fn token_of(query: Option<&str>) -> Option<&str> {
    query?
        .split('&')
        .find_map(|pair| pair.strip_prefix("token="))
}

fn refusal(status: StatusCode, why: &str) -> ErrorResponse {
    let mut refused = ErrorResponse::new(Some(why.into()));
    *refused.status_mut() = status;
    refused
}

/// The room a handshake asks for: the part after `/room/`.
pub fn room_of(path: &str) -> Option<String> {
    let name = path.strip_prefix("/room/")?;
    let ok = !name.is_empty()
        && name.len() <= 64
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'));
    ok.then(|| name.to_owned())
}

// The handshake callback's error type is tungstenite's, not ours to shrink.
#[allow(clippy::result_large_err)]
async fn connection(stream: TcpStream, shared: Shared, limits: Arc<Limits>) {
    let mut room_name = None;
    let pick_room = |req: &Request, res: Response| -> Result<Response, ErrorResponse> {
        let Some(name) = room_of(req.uri().path()) else {
            return Err(refusal(StatusCode::NOT_FOUND, "connect to /room/<name>"));
        };
        if let Some(token) = &limits.token
            && token_of(req.uri().query()) != Some(token.as_str())
        {
            return Err(refusal(
                StatusCode::UNAUTHORIZED,
                "a room token is required",
            ));
        }
        let rooms = shared.lock().expect("rooms lock");
        if !rooms.rooms.contains_key(&name) && rooms.rooms.len() >= limits.max_rooms {
            return Err(refusal(StatusCode::SERVICE_UNAVAILABLE, "no room left"));
        }
        room_name = Some(name);
        Ok(res)
    };
    let config = WebSocketConfig::default()
        .max_message_size(Some(limits.max_message))
        .max_frame_size(Some(limits.max_message));
    let accepted =
        tokio_tungstenite::accept_hdr_async_with_config(stream, pick_room, Some(config)).await;
    let Ok(socket) = accepted else {
        return;
    };
    let Some(room_name) = room_name else { return };
    let (mut sink, mut source) = socket.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<Message>();
    let me = {
        let mut rooms = shared.lock().expect("rooms lock");
        rooms.next += 1;
        let me = rooms.next;
        let room = rooms.rooms.entry(room_name.clone()).or_default();
        room.members.insert(me, Member { peer: None, tx });
        me
    };
    let writer = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            if sink.send(msg).await.is_err() {
                break;
            }
        }
        let _ = sink.close().await;
    });
    while let Some(Ok(msg)) = source.next().await {
        let Message::Text(text) = msg else {
            if msg.is_close() {
                break;
            }
            continue;
        };
        let Ok(msg) = serde_json::from_str::<FromClient>(&text) else {
            continue;
        };
        let mut rooms = shared.lock().expect("rooms lock");
        let room = rooms
            .rooms
            .get_mut(&room_name)
            .expect("the room outlives its members");
        handle(room, me, msg, &limits);
    }
    leave(&shared, &room_name, me);
    writer.abort();
}

/// Sends `msg` to member `me` alone.
fn reply(room: &Room, me: u64, msg: &ToClient) {
    let text = serde_json::to_string(msg).expect("messages serialize");
    let _ = room.members[&me].tx.send(Message::text(text));
}

fn handle(room: &mut Room, me: u64, msg: FromClient, limits: &Limits) {
    match msg {
        FromClient::Join { peer } => {
            let member = room.members.get_mut(&me).expect("a member until it leaves");
            member.peer = Some(peer.clone());
            let welcome = ToClient::Welcome {
                peers: room.peers(),
                ops: &room.log,
            };
            reply(room, me, &welcome);
            room.broadcast(me, &ToClient::Joined { peer: &peer });
        }
        FromClient::Op { op } => {
            // Every op the app writes is a non-empty object; anything else
            // would sit in the log that each later joiner must decode.
            if !op.as_object().is_some_and(|o| !o.is_empty()) {
                return;
            }
            let Some(from) = room.members[&me].peer.as_ref().map(|p| p.id.clone()) else {
                return;
            };
            if room.log.len() >= limits.max_ops {
                let reason = "the room's log is full";
                return reply(room, me, &ToClient::Refused { reason });
            }
            if room.seen.insert(op.to_string()) {
                room.broadcast(
                    me,
                    &ToClient::Op {
                        from: &from,
                        op: &op,
                    },
                );
                room.log.push(op);
            }
        }
        FromClient::Ping => reply(room, me, &ToClient::Pong),
        FromClient::Cursor { x, y } => {
            if let Some(from) = room.members[&me].peer.as_ref().map(|p| p.id.clone()) {
                room.broadcast(me, &ToClient::Cursor { from: &from, x, y });
            }
        }
    }
}

/// A member's socket ended: the room hears it left, unless the same peer
/// is still there on a newer socket (a reconnect that beat the old one's
/// close).
fn leave(shared: &Shared, room_name: &str, me: u64) {
    let mut rooms = shared.lock().expect("rooms lock");
    let Some(room) = rooms.rooms.get_mut(room_name) else {
        return;
    };
    let Some(member) = room.members.remove(&me) else {
        return;
    };
    if let Some(peer) = member.peer
        && !room
            .members
            .values()
            .any(|m| m.peer.as_ref().is_some_and(|p| p.id == peer.id))
    {
        room.broadcast(me, &ToClient::Left { id: &peer.id });
    }
}

#[cfg(test)]
mod tests {
    use super::{room_of, token_of};

    #[test]
    fn a_token_is_read_from_the_query() {
        assert_eq!(token_of(Some("a=1&token=s3")), Some("s3"));
        assert_eq!(token_of(Some("tokens=x")), None);
        assert_eq!(token_of(None), None);
    }

    #[test]
    fn a_room_is_named_by_its_path() {
        assert_eq!(room_of("/room/demo").as_deref(), Some("demo"));
        assert_eq!(room_of("/room/").as_deref(), None);
        assert_eq!(room_of("/other/demo").as_deref(), None);
        assert_eq!(room_of("/room/a/b").as_deref(), None);
    }
}
