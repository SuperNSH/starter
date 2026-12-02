//! The shared board's replicated model: every object is a set of
//! last-writer-wins registers stamped with a Lamport clock and the writing
//! peer, deletes are tombstones, and every replica that has applied the
//! same set of ops holds the same board, whatever order they came in.

use std::cell::Cell;
use std::collections::{BTreeMap, BTreeSet};
use std::hash::{DefaultHasher, Hash, Hasher};

use serde::{Deserialize, Serialize};

#[cfg(test)]
mod tests;

/// A replica: 0 is the local user, the rest are the demo peers.
pub type PeerId = u8;

/// A Lamport stamp; the derived order (clock, then peer, then site) is
/// the total order every replica resolves concurrent writes by. `site`
/// tells app instances apart in Live mode, where each has its own peer 0.
#[derive(
    Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Debug, Default, Serialize, Deserialize,
)]
pub struct Stamp {
    pub clock: u64,
    pub peer: PeerId,
    pub site: u32,
}

impl Stamp {
    /// The short form the op log shows: `L12·p2`.
    pub fn label(self) -> String {
        format!("L{}·p{}", self.clock, self.peer)
    }
}

/// An object's id: the stamp of the op that created it, unique by
/// construction and the object's paint order.
pub type ObjId = Stamp;

/// What an object is; fixed when it is created.
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Note,
    Rect,
    Ellipse,
    Stroke,
    Connector,
}

impl Kind {
    pub fn name(self) -> &'static str {
        match self {
            Kind::Note => "note",
            Kind::Rect => "rect",
            Kind::Ellipse => "ellipse",
            Kind::Stroke => "stroke",
            Kind::Connector => "connector",
        }
    }
}

/// A new object, as its create op carries it. `points` are a stroke's,
/// relative to `pos`; `ends` are a connector's two objects.
#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
pub struct Shape {
    pub kind: Kind,
    pub pos: (f32, f32),
    pub size: (f32, f32),
    pub text: String,
    pub color: u8,
    pub points: Vec<(f32, f32)>,
    pub ends: Option<(ObjId, ObjId)>,
}

impl Shape {
    pub fn new(kind: Kind, pos: (f32, f32), size: (f32, f32), color: u8) -> Self {
        Self {
            kind,
            pos,
            size,
            text: String::new(),
            color,
            points: Vec::new(),
            ends: None,
        }
    }
}

/// One register's write.
#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Field {
    Pos(f32, f32),
    Size(f32, f32),
    Text(String),
    Color(u8),
    Deleted(bool),
}

/// What an op does to its object.
#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Change {
    Create(Shape),
    Set(Field),
}

/// An op: what one peer did, as every replica receives it.
#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
pub struct Op {
    pub stamp: Stamp,
    pub obj: ObjId,
    pub change: Change,
}

/// What applying an op did.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Outcome {
    /// It is now the register's value.
    Applied,
    /// A later write already holds the register: the op loses to it.
    Superseded(Stamp),
    /// This replica had it already (a retransmit): ignored.
    Duplicate,
    /// Its clock is past [`CLOCK_LIMIT`]: merging it would leave this
    /// replica no stamps to count up to.
    Refused,
}

/// The highest Lamport clock a replica merges: 2^53, the largest integer
/// the web build's JSON numbers hold exactly.
pub const CLOCK_LIMIT: u64 = 1 << 53;

/// A last-writer-wins register.
#[derive(Clone, PartialEq, Debug, Default)]
pub struct Lww<T> {
    pub value: T,
    pub stamp: Stamp,
}

impl<T> Lww<T> {
    fn merge(&mut self, value: T, stamp: Stamp) -> Outcome {
        if stamp > self.stamp {
            self.value = value;
            self.stamp = stamp;
            Outcome::Applied
        } else {
            Outcome::Superseded(self.stamp)
        }
    }
}

/// What a create fixes for the object's life.
#[derive(Clone, PartialEq, Debug)]
struct Fixed {
    kind: Kind,
    points: Vec<(f32, f32)>,
    ends: Option<(ObjId, ObjId)>,
}

/// An object as a replica holds it: a write may arrive before its create,
/// so the registers exist on their own.
#[derive(Clone, PartialEq, Debug, Default)]
struct Object {
    fixed: Option<Fixed>,
    pos: Lww<(f32, f32)>,
    size: Lww<(f32, f32)>,
    text: Lww<String>,
    color: Lww<u8>,
    deleted: Lww<bool>,
}

/// An object resolved for drawing and comparing.
#[derive(Clone, PartialEq, Debug)]
pub struct Item {
    pub id: ObjId,
    pub kind: Kind,
    pub pos: (f32, f32),
    pub size: (f32, f32),
    pub text: String,
    pub color: u8,
    pub points: Vec<(f32, f32)>,
    pub ends: Option<(ObjId, ObjId)>,
}

/// A replica's digest, kept until an op changes the board: the page reads
/// it for every replica on every tick. It never makes two replicas differ.
#[derive(Clone, Debug, Default)]
struct DigestCache(Cell<Option<u64>>);

impl PartialEq for DigestCache {
    fn eq(&self, _: &Self) -> bool {
        true
    }
}

/// One peer's copy of the board.
#[derive(Clone, PartialEq, Debug)]
pub struct Replica {
    pub peer: PeerId,
    /// The app instance this replica's ops are stamped with.
    pub site: u32,
    clock: u64,
    objects: BTreeMap<ObjId, Object>,
    seen: BTreeSet<Stamp>,
    digest: DigestCache,
}

impl Replica {
    pub fn new(peer: PeerId) -> Self {
        Self {
            peer,
            site: 0,
            clock: 0,
            objects: BTreeMap::new(),
            seen: BTreeSet::new(),
            digest: DigestCache::default(),
        }
    }

    /// A local op: the next stamp, applied here first. `obj` is `None` for
    /// a create, whose id is its own stamp.
    pub fn local(&mut self, obj: Option<ObjId>, change: Change) -> Op {
        self.clock += 1;
        let stamp = Stamp {
            clock: self.clock,
            peer: self.peer,
            site: self.site,
        };
        let op = Op {
            stamp,
            obj: obj.unwrap_or(stamp),
            change,
        };
        self.apply(&op);
        op
    }

    /// Merges `op`: commutative, associative and idempotent, so any order
    /// of delivery (with repeats) converges.
    pub fn apply(&mut self, op: &Op) -> Outcome {
        if op.stamp.clock > CLOCK_LIMIT {
            return Outcome::Refused;
        }
        if !self.seen.insert(op.stamp) {
            return Outcome::Duplicate;
        }
        self.clock = self.clock.max(op.stamp.clock);
        self.digest.0.set(None);
        let object = self.objects.entry(op.obj).or_default();
        let at = op.stamp;
        match &op.change {
            Change::Create(shape) => {
                object.fixed = Some(Fixed {
                    kind: shape.kind,
                    points: shape.points.clone(),
                    ends: shape.ends,
                });
                object.pos.merge(shape.pos, at);
                object.size.merge(shape.size, at);
                object.text.merge(shape.text.clone(), at);
                object.color.merge(shape.color, at);
                object.deleted.merge(false, at);
                Outcome::Applied
            }
            Change::Set(Field::Pos(x, y)) => object.pos.merge((*x, *y), at),
            Change::Set(Field::Size(w, h)) => object.size.merge((*w, *h), at),
            Change::Set(Field::Text(t)) => object.text.merge(t.clone(), at),
            Change::Set(Field::Color(c)) => object.color.merge(*c, at),
            Change::Set(Field::Deleted(d)) => object.deleted.merge(*d, at),
        }
    }

    /// The change that puts back what `change` is about to overwrite on
    /// `obj`: the undo of a local op, taken before it is applied.
    pub fn inverse(&self, obj: ObjId, change: &Change) -> Option<Change> {
        let object = self.objects.get(&obj);
        let field = match change {
            Change::Create(_) => Field::Deleted(true),
            Change::Set(Field::Pos(..)) => {
                let (x, y) = object?.pos.value;
                Field::Pos(x, y)
            }
            Change::Set(Field::Size(..)) => {
                let (w, h) = object?.size.value;
                Field::Size(w, h)
            }
            Change::Set(Field::Text(_)) => Field::Text(object?.text.value.clone()),
            Change::Set(Field::Color(_)) => Field::Color(object?.color.value),
            Change::Set(Field::Deleted(_)) => Field::Deleted(object?.deleted.value),
        };
        Some(Change::Set(field))
    }

    /// The stamp of the write `change` would overwrite on `obj` (a create's
    /// is the deleted flag's).
    pub fn holder(&self, obj: ObjId, change: &Change) -> Option<Stamp> {
        let o = self.objects.get(&obj)?;
        Some(match change {
            Change::Create(_) | Change::Set(Field::Deleted(_)) => o.deleted.stamp,
            Change::Set(Field::Pos(..)) => o.pos.stamp,
            Change::Set(Field::Size(..)) => o.size.stamp,
            Change::Set(Field::Text(_)) => o.text.stamp,
            Change::Set(Field::Color(_)) => o.color.stamp,
        })
    }

    /// The object `id` if it exists and is not deleted; a connector also
    /// needs both of its ends.
    pub fn item(&self, id: ObjId) -> Option<Item> {
        let object = self.objects.get(&id)?;
        let fixed = object.fixed.as_ref()?;
        if object.deleted.value {
            return None;
        }
        if let Some((a, b)) = fixed.ends
            && (self.live(a).is_none() || self.live(b).is_none())
        {
            return None;
        }
        Some(Item {
            id,
            kind: fixed.kind,
            pos: object.pos.value,
            size: object.size.value,
            text: object.text.value.clone(),
            color: object.color.value,
            points: fixed.points.clone(),
            ends: fixed.ends,
        })
    }

    fn live(&self, id: ObjId) -> Option<&Object> {
        self.objects
            .get(&id)
            .filter(|o| o.fixed.is_some() && !o.deleted.value)
    }

    /// The visible objects, in paint order.
    pub fn items(&self) -> Vec<Item> {
        self.objects
            .keys()
            .filter_map(|id| self.item(*id))
            .collect()
    }

    /// The kind of `id` as far as this replica knows it.
    pub fn kind_of(&self, id: ObjId) -> Option<Kind> {
        self.objects
            .get(&id)
            .and_then(|o| o.fixed.as_ref().map(|f| f.kind))
    }

    /// Whether this replica has merged the op stamped `stamp`.
    pub fn has(&self, stamp: Stamp) -> bool {
        self.seen.contains(&stamp)
    }

    /// How many ops this replica has merged.
    pub fn ops_seen(&self) -> usize {
        self.seen.len()
    }

    /// A fingerprint of the resolved board, registers and tombstones
    /// included: two replicas agree exactly when their digests match.
    pub fn digest(&self) -> u64 {
        if let Some(d) = self.digest.0.get() {
            return d;
        }
        let d = self.compute_digest();
        self.digest.0.set(Some(d));
        d
    }

    fn compute_digest(&self) -> u64 {
        let mut h = DefaultHasher::new();
        for (id, o) in &self.objects {
            id.hash(&mut h);
            if let Some(f) = &o.fixed {
                f.kind.hash(&mut h);
                f.ends.hash(&mut h);
                for (x, y) in &f.points {
                    (x.to_bits(), y.to_bits()).hash(&mut h);
                }
            }
            (
                o.pos.value.0.to_bits(),
                o.pos.value.1.to_bits(),
                o.pos.stamp,
            )
                .hash(&mut h);
            (o.size.value.0.to_bits(), o.size.value.1.to_bits()).hash(&mut h);
            (&o.text.value, o.color.value, o.deleted.value).hash(&mut h);
        }
        h.finish()
    }
}

/// A small deterministic generator (xorshift64*), so the demo peers and
/// the network behave the same on every run and in every test.
#[derive(Clone, PartialEq, Debug)]
pub struct Rng(u64);

impl Rng {
    pub fn new(seed: u64) -> Self {
        Self(seed.max(1))
    }

    pub fn next_u64(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        x.wrapping_mul(0x2545_F491_4F6C_DD1D)
    }

    /// A number in `0..n` (0 when `n` is 0).
    pub fn below(&mut self, n: u64) -> u64 {
        if n == 0 { 0 } else { self.next_u64() % n }
    }

    /// A number in `lo..hi`.
    pub fn range(&mut self, lo: f32, hi: f32) -> f32 {
        let unit = (self.next_u64() >> 40) as f32 / (1u64 << 24) as f32;
        lo + (hi - lo) * unit
    }
}
