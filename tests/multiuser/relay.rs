//! An in-memory relay that answers as `tools/collab-server` does, for
//! `tests/multiuser.rs`'s Live-mode tests: the process's connector.

use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::{Arc, Mutex, OnceLock};

use nsh_core::websocket::{WebSocketData, WebSocketEvent};
use nsh_starter::showcase::multiuser::{Connector, Link, use_connector_for_process};
use serde_json::{Value, json};

type Inbox = Arc<Mutex<VecDeque<WebSocketEvent>>>;

#[derive(Default)]
struct Room {
    log: Vec<Value>,
    seen: HashSet<String>,
    /// Socket number → its inbox and the peer it joined as.
    members: HashMap<u64, (Inbox, Option<Value>)>,
}

#[derive(Default)]
pub struct Hub {
    rooms: HashMap<String, Room>,
    down: HashSet<String>,
    /// Rooms whose server stopped answering without closing anything.
    silent: HashSet<String>,
    next: u64,
}

fn push(inbox: &Inbox, msg: Value) {
    let text = WebSocketData::Text(msg.to_string());
    inbox
        .lock()
        .unwrap()
        .push_back(WebSocketEvent::Message(text));
}

fn closed() -> WebSocketEvent {
    WebSocketEvent::Close {
        code: 1006,
        reason: String::new(),
        was_clean: false,
    }
}

impl Room {
    fn broadcast(&self, except: u64, msg: &Value) {
        for (id, (inbox, peer)) in &self.members {
            if *id != except && peer.is_some() {
                push(inbox, msg.clone());
            }
        }
    }

    fn handle(&mut self, me: u64, msg: Value) {
        let from = self.members[&me].1.as_ref().map(|p| p["id"].clone());
        match msg["type"].as_str() {
            Some("join") => {
                let member = self.members.get_mut(&me).unwrap();
                member.1 = Some(msg["peer"].clone());
                let peers: Vec<Value> = self.members.values().filter_map(|m| m.1.clone()).collect();
                let welcome = json!({"type": "welcome", "peers": peers, "ops": self.log});
                push(&self.members[&me].0, welcome);
                self.broadcast(me, &json!({"type": "joined", "peer": msg["peer"]}));
            }
            Some("op") if from.is_some() => {
                if self.seen.insert(msg["op"].to_string()) {
                    self.log.push(msg["op"].clone());
                    let relayed = json!({"type": "op", "from": from, "op": msg["op"]});
                    self.broadcast(me, &relayed);
                }
            }
            Some("ping") => push(&self.members[&me].0, json!({"type": "pong"})),
            Some("cursor") if from.is_some() => {
                let relayed = json!({"type": "cursor", "from": from, "x": msg["x"], "y": msg["y"]});
                self.broadcast(me, &relayed);
            }
            _ => {}
        }
    }

    fn leave(&mut self, me: u64) {
        if let Some((_, Some(peer))) = self.members.remove(&me) {
            self.broadcast(me, &json!({"type": "left", "id": peer["id"]}));
        }
    }
}

pub struct Relay(Arc<Mutex<Hub>>);

struct Socket {
    hub: Arc<Mutex<Hub>>,
    room: String,
    id: u64,
    inbox: Inbox,
}

impl Link for Socket {
    fn send(&mut self, text: String) {
        let msg: Value = serde_json::from_str(&text).expect("the app sends JSON");
        let mut hub = self.hub.lock().unwrap();
        if hub.silent.contains(&self.room) {
            return;
        }
        if let Some(room) = hub.rooms.get_mut(&self.room)
            && room.members.contains_key(&self.id)
        {
            room.handle(self.id, msg);
        }
    }

    fn poll(&mut self) -> Vec<WebSocketEvent> {
        self.inbox.lock().unwrap().drain(..).collect()
    }
}

impl Drop for Socket {
    fn drop(&mut self) {
        let mut hub = self.hub.lock().unwrap();
        if hub.silent.contains(&self.room) {
            return;
        }
        if let Some(room) = hub.rooms.get_mut(&self.room) {
            room.leave(self.id);
        }
    }
}

impl Connector for Relay {
    fn connect(&self, url: &str) -> Result<Box<dyn Link>, String> {
        let room = url.rsplit("/room/").next().unwrap_or_default().to_owned();
        let inbox = Inbox::default();
        let mut hub = self.0.lock().unwrap();
        hub.next += 1;
        let id = hub.next;
        if hub.down.contains(&room) {
            let mut events = inbox.lock().unwrap();
            events.push_back(WebSocketEvent::Error("connection refused".into()));
            events.push_back(closed());
        } else if !hub.silent.contains(&room) {
            inbox.lock().unwrap().push_back(WebSocketEvent::Open {
                protocol: String::new(),
            });
            let members = &mut hub.rooms.entry(room.clone()).or_default().members;
            members.insert(id, (inbox.clone(), None));
        }
        Ok(Box::new(Socket {
            hub: self.0.clone(),
            room,
            id,
            inbox,
        }))
    }
}

/// The process's relay, installed on first use.
pub fn hub() -> Arc<Mutex<Hub>> {
    static HUB: OnceLock<Arc<Mutex<Hub>>> = OnceLock::new();
    HUB.get_or_init(|| {
        let hub = Arc::new(Mutex::new(Hub::default()));
        use_connector_for_process(Arc::new(Relay(hub.clone())));
        hub
    })
    .clone()
}

/// Takes `room`'s server down (every socket in it closes) or back up.
pub fn set_down(room: &str, down: bool) {
    let hub = hub();
    let mut hub = hub.lock().unwrap();
    if down {
        hub.down.insert(room.to_owned());
        if let Some(room) = hub.rooms.get_mut(room) {
            for (inbox, _) in room.members.values() {
                inbox.lock().unwrap().push_back(closed());
            }
            room.members.clear();
        }
    } else {
        hub.down.remove(room);
    }
}

/// Makes `room`'s server stop answering (sockets stay open, nothing
/// arrives) or answer again.
pub fn set_silent(room: &str, silent: bool) {
    let hub = hub();
    let mut hub = hub.lock().unwrap();
    if silent {
        hub.silent.insert(room.to_owned());
    } else {
        hub.silent.remove(room);
    }
}
