//! The whole simulated session: one replica per peer, the network between
//! them, the demo peers, the local user's tools, undo stack and op log,
//! and the conflict demo. Plain data, advanced one tick at a time on the
//! app clock, so a test can drive it exactly.

use super::live::LinkState;
use super::model::{Change, Field, Kind, ObjId, Op, Outcome, PeerId, Replica, Rng, Shape, Stamp};
use super::net::{ME, Network, Packet, Payload};
use super::peers::Bot;

/// One step of the session's clock.
pub const TICK_MS: u64 = 100;

/// The peers: the local user first; their color is the chart token of
/// the same index.
pub const NAMES: [&str; 4] = ["You", "Ada", "Ben", "Cy"];

/// How long a peer counts as active after it last did something.
const ACTIVE_FOR_MS: u64 = 5_000;

/// Undo reaches back this many local ops.
const UNDO_CAP: usize = 200;

/// The op log keeps this many entries.
const LOG_CAP: usize = 400;

/// The local user's tools.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Tool {
    Select,
    Move,
    Note,
    Rect,
    Ellipse,
    Pen,
    Connect,
    Delete,
}

impl Tool {
    pub const ALL: [Tool; 8] = [
        Tool::Select,
        Tool::Move,
        Tool::Note,
        Tool::Rect,
        Tool::Ellipse,
        Tool::Pen,
        Tool::Connect,
        Tool::Delete,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Tool::Select => "Select",
            Tool::Move => "Move",
            Tool::Note => "Note",
            Tool::Rect => "Rect",
            Tool::Ellipse => "Ellipse",
            Tool::Pen => "Pen",
            Tool::Connect => "Connect",
            Tool::Delete => "Delete",
        }
    }
}

/// An op as the local replica merged it, with its author's name and
/// color (a remote person's, in Live mode).
#[derive(Clone, PartialEq, Debug)]
pub struct LogEntry {
    pub seq: u64,
    pub who: String,
    pub tint: u8,
    pub stamp: Stamp,
    pub what: String,
    pub outcome: Outcome,
}

/// The conflict demo: two peers' concurrent writes to one note's text.
#[derive(Clone, PartialEq, Debug)]
pub struct Conflict {
    pub writes: [(PeerId, Stamp, String); 2],
    stamps: Vec<Stamp>,
}

impl Conflict {
    /// The write every replica keeps: the later stamp.
    pub fn winner(&self) -> &(PeerId, Stamp, String) {
        let [a, b] = &self.writes;
        if a.1 > b.1 { a } else { b }
    }
}

#[derive(Clone, PartialEq, Debug)]
pub struct Session {
    pub now: u64,
    pub replicas: Vec<Replica>,
    pub net: Network,
    pub bots: Vec<Bot>,
    pub live: bool,
    pub log: Vec<LogEntry>,
    /// Each local op's object, its inverse, and the value it wrote.
    undo: Vec<(ObjId, Change, Field)>,
    /// Why the last undo did nothing, until the next edit.
    pub notice: Option<String>,
    pub conflict: Option<Conflict>,
    /// Each peer's cursor as the local user last heard of it.
    pub cursors: Vec<Option<(f32, f32)>>,
    last_active: Vec<Option<u64>>,
    pub follow: Option<PeerId>,
    /// The world point at the board's center, and the zoom.
    pub camera: (f32, f32),
    pub zoom: f32,
    pub selected: Option<ObjId>,
    pub tool: Tool,
    pub(super) rng: Rng,
    seq: u64,
    /// This app instance, in every stamp its replicas make.
    pub site: u32,
    /// Every op the local replica merged, for the server's catch-up.
    history: Vec<Op>,
    pub link: LinkState,
}

impl Session {
    pub fn new() -> Self {
        let peers = NAMES.len() as PeerId;
        let site = fresh_site();
        let mut session = Self {
            now: 0,
            replicas: (0..peers).map(Replica::new).collect(),
            net: Network::new(11),
            bots: (1..peers).map(Bot::new).collect(),
            live: true,
            log: Vec::new(),
            undo: Vec::new(),
            notice: None,
            conflict: None,
            cursors: vec![None; peers as usize],
            last_active: vec![None; peers as usize],
            follow: None,
            camera: (0.0, 0.0),
            zoom: 0.8,
            selected: None,
            tool: Tool::Select,
            rng: Rng::new(5),
            seq: 0,
            site,
            history: Vec::new(),
            link: LinkState::new(site),
        };
        // The seed is the same on every instance (site 0); later ops are not.
        session.seed_board();
        for r in &mut session.replicas {
            r.site = site;
        }
        session
    }

    /// A shared starting board every replica already holds.
    fn seed_board(&mut self) {
        let mut welcome = Shape::new(Kind::Note, (-200.0, -120.0), (140.0, 84.0), 0);
        welcome.text = "Welcome board".into();
        let mut plan = Shape::new(Kind::Note, (60.0, -120.0), (140.0, 84.0), 2);
        plan.text = "Sprint plan".into();
        let mut shapes = vec![
            welcome,
            plan,
            Shape::new(Kind::Rect, (-200.0, 40.0), (150.0, 90.0), 1),
        ];
        let first = self.replicas[1].local(None, Change::Create(shapes.remove(0)));
        let second = self.replicas[2].local(None, Change::Create(shapes.remove(0)));
        let third = self.replicas[3].local(None, Change::Create(shapes.remove(0)));
        let mut link = Shape::new(Kind::Connector, (0.0, 0.0), (0.0, 0.0), 3);
        link.ends = Some((first.obj, second.obj));
        let mut seeded = vec![first, second, third];
        for op in &seeded {
            for r in &mut self.replicas {
                r.apply(op);
            }
        }
        seeded.push(self.replicas[1].local(None, Change::Create(link)));
        for r in &mut self.replicas {
            r.apply(&seeded[3]);
        }
    }

    pub fn me(&self) -> &Replica {
        &self.replicas[ME as usize]
    }

    /// Whether a peer did something lately, as the local user sees it.
    pub fn active(&self, peer: PeerId) -> bool {
        self.last_active[peer as usize].is_some_and(|last| self.now - last < ACTIVE_FOR_MS)
    }

    pub fn history(&self) -> &[Op] {
        &self.history
    }

    pub fn undo_depth(&self) -> usize {
        self.undo.len()
    }

    /// Whether every replica holds the same board.
    pub fn agreed(&self) -> bool {
        let first = self.replicas[0].digest();
        self.replicas.iter().all(|r| r.digest() == first)
    }

    /// How many replicas hold a board other than the local one.
    pub fn differing(&self) -> usize {
        let mine = self.me().digest();
        self.replicas.iter().filter(|r| r.digest() != mine).count()
    }

    /// Whether every replica has merged the conflict demo's writes.
    pub fn conflict_settled(&self) -> bool {
        self.conflict.as_ref().is_some_and(|c| {
            self.replicas
                .iter()
                .all(|r| c.stamps.iter().all(|s| r.has(*s)))
        })
    }

    /// A local edit: applied here, logged, sent to every peer, and its
    /// inverse kept for undo.
    pub fn act(&mut self, obj: Option<ObjId>, change: Change) -> ObjId {
        let inverse = match obj {
            None => Some(Change::Set(Field::Deleted(true))),
            Some(o) => self.me().inverse(o, &change),
        };
        let wrote = match &change {
            Change::Create(_) => Field::Deleted(false),
            Change::Set(field) => field.clone(),
        };
        let op = self.replicas[ME as usize].local(obj, change);
        if let Some(inverse) = inverse {
            self.undo.push((op.obj, inverse, wrote));
            if self.undo.len() > UNDO_CAP {
                self.undo.remove(0);
            }
        }
        self.notice = None;
        self.publish(&op);
        op.obj
    }

    /// Undo of the last local op: its inverse as a new op, so the peers
    /// undo it too; skipped when someone has written that field since.
    pub fn undo(&mut self) {
        let Some((obj, change, wrote)) = self.undo.pop() else {
            return;
        };
        // Still current: the field holds what this op wrote, written here.
        let ours = |h: Stamp| h.peer == ME && h.site == self.site;
        let wrote = Change::Set(wrote);
        let current = self.me().inverse(obj, &wrote).as_ref() == Some(&wrote);
        if !current || !self.me().holder(obj, &change).is_some_and(ours) {
            self.notice = Some("Not undone: someone changed it since".to_owned());
            return;
        }
        self.notice = None;
        let op = self.replicas[ME as usize].local(Some(obj), change);
        self.publish(&op);
    }

    fn publish(&mut self, op: &Op) {
        self.last_active[ME as usize] = Some(self.now);
        let what = describe(self.me(), op);
        self.record(op, what, Outcome::Applied);
        self.broadcast(op);
        self.share(op);
    }

    /// An op made on this instance reached the local replica: Live mode
    /// sends it to the server, now or once connected.
    fn share(&mut self, op: &Op) {
        self.history.push(op.clone());
        if self.link.wanted {
            self.link.queue.push(op.clone());
        }
    }

    /// An op from another instance: merged here, logged under `who`, and
    /// passed on to the demo peers' replicas.
    pub(super) fn receive_remote(&mut self, op: &Op, who: String, tint: u8) {
        let outcome = self.replicas[ME as usize].apply(op);
        if matches!(outcome, Outcome::Duplicate | Outcome::Refused) {
            return;
        }
        self.history.push(op.clone());
        let what = describe(self.me(), op);
        self.record_as(op, who, tint, what, outcome);
        self.forget_if_deleted(op, outcome);
        for to in 1..self.replicas.len() as PeerId {
            self.net.send(self.now, ME, to, Payload::Op(op.clone()));
        }
    }

    fn forget_if_deleted(&mut self, op: &Op, outcome: Outcome) {
        if outcome == Outcome::Applied
            && op.change == Change::Set(Field::Deleted(true))
            && self.selected == Some(op.obj)
        {
            self.selected = None;
        }
    }

    pub(super) fn broadcast(&mut self, op: &Op) {
        for to in 0..self.replicas.len() as PeerId {
            if to != op.stamp.peer {
                self.net
                    .send(self.now, op.stamp.peer, to, Payload::Op(op.clone()));
            }
        }
    }

    fn record(&mut self, op: &Op, what: String, outcome: Outcome) {
        let peer = op.stamp.peer;
        self.record_as(op, NAMES[peer as usize].to_owned(), peer, what, outcome);
    }

    fn record_as(&mut self, op: &Op, who: String, tint: u8, what: String, outcome: Outcome) {
        self.seq += 1;
        self.log.push(LogEntry {
            seq: self.seq,
            who,
            tint,
            stamp: op.stamp,
            what,
            outcome,
        });
        if self.log.len() > LOG_CAP {
            self.log.remove(0);
        }
    }

    pub fn set_offline(&mut self, offline: bool) {
        self.net.set_offline(self.now, offline);
        if offline {
            for c in self.cursors.iter_mut().skip(1) {
                *c = None;
            }
        }
    }

    /// One tick: the peers act, the network delivers, the camera follows.
    pub fn tick(&mut self) {
        self.now += TICK_MS;
        if self.live {
            for i in 0..self.bots.len() {
                self.step_bot(i);
            }
        }
        for packet in self.net.deliver(self.now) {
            self.receive(packet);
        }
        if let Some(peer) = self.follow
            && let Some((x, y)) = self.cursors[peer as usize]
        {
            self.camera.0 += (x - self.camera.0) * 0.3;
            self.camera.1 += (y - self.camera.1) * 0.3;
        }
    }

    fn receive(&mut self, packet: Packet) {
        let to = packet.to as usize;
        match packet.payload {
            Payload::Op(op) => {
                let outcome = self.replicas[to].apply(&op);
                if packet.to == ME {
                    self.last_active[packet.from as usize] = Some(self.now);
                    let what = describe(self.me(), &op);
                    self.record(&op, what, outcome);
                    // The demo peers are this window's: their ops never
                    // reach the live room.
                    self.forget_if_deleted(&op, outcome);
                }
            }
            Payload::Cursor(x, y) => {
                if packet.to == ME {
                    self.cursors[packet.from as usize] = Some((x, y));
                }
            }
        }
    }

    /// Two peers write the same note's text before either hears of the
    /// other; one also moves it and the other recolors it.
    pub fn run_conflict(&mut self) {
        let mut shape = Shape::new(Kind::Note, self.camera, (150.0, 84.0), 4);
        shape.pos = (self.camera.0 - 75.0, self.camera.1 - 42.0);
        shape.text = "Launch date?".into();
        let create = self.replicas[ME as usize].local(None, Change::Create(shape));
        let what = describe(self.me(), &create);
        self.record(&create, what, Outcome::Applied);
        self.share(&create);
        // Already shared: every replica holds the note before the race.
        for r in self.replicas.iter_mut().skip(1) {
            r.apply(&create);
        }
        let id = create.obj;
        let (ada, ben) = (1usize, 2usize);
        let a = self.replicas[ada].local(Some(id), Change::Set(Field::Text("Ship Friday".into())));
        let b = self.replicas[ben].local(Some(id), Change::Set(Field::Text("Ship Monday".into())));
        let (x, y) = (create_pos(&create).0 + 70.0, create_pos(&create).1 + 30.0);
        let m = self.replicas[ada].local(Some(id), Change::Set(Field::Pos(x, y)));
        let c = self.replicas[ben].local(Some(id), Change::Set(Field::Color(2)));
        for op in [&a, &b, &m, &c] {
            self.broadcast(op);
        }
        self.conflict = Some(Conflict {
            writes: [
                (ada as PeerId, a.stamp, "Ship Friday".into()),
                (ben as PeerId, b.stamp, "Ship Monday".into()),
            ],
            stamps: vec![a.stamp, b.stamp, m.stamp, c.stamp],
        });
        self.selected = Some(id);
    }
}

/// A stamp site for this instance: random, so two instances never mint
/// the same object id; never 0, the shared seed's.
#[cfg(not(target_arch = "wasm32"))]
fn fresh_site() -> u32 {
    use std::hash::BuildHasher;
    let random = std::collections::hash_map::RandomState::new().hash_one(std::process::id());
    (random as u32).max(1)
}

/// The web has no process id (asking panics) and fixed hash keys.
#[cfg(target_arch = "wasm32")]
fn fresh_site() -> u32 {
    ((js_sys::Math::random() * f64::from(u32::MAX)) as u32).max(1)
}

fn create_pos(op: &Op) -> (f32, f32) {
    match &op.change {
        Change::Create(shape) => shape.pos,
        Change::Set(_) => (0.0, 0.0),
    }
}

/// `name` with its article: "a note", "an ellipse".
fn a(name: &str) -> String {
    let article = if name.starts_with(['a', 'e', 'i', 'o', 'u']) {
        "an"
    } else {
        "a"
    };
    format!("{article} {name}")
}

/// What an op did, in the log's words.
pub fn describe(replica: &Replica, op: &Op) -> String {
    let kind = a(replica.kind_of(op.obj).map_or("object", Kind::name));
    match &op.change {
        Change::Create(shape) if shape.text.is_empty() => format!("added {}", a(shape.kind.name())),
        Change::Create(shape) => format!("added {} “{}”", a(shape.kind.name()), shape.text),
        Change::Set(Field::Pos(..)) => format!("moved {kind}"),
        Change::Set(Field::Size(..)) => format!("resized {kind}"),
        Change::Set(Field::Text(t)) => format!("wrote “{t}” on {kind}"),
        Change::Set(Field::Color(_)) => format!("recolored {kind}"),
        Change::Set(Field::Deleted(true)) => format!("deleted {kind}"),
        Change::Set(Field::Deleted(false)) => format!("restored {kind}"),
    }
}
