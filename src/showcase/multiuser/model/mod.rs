use std::cell::Cell;
use std::collections::{BTreeMap, BTreeSet};
use std::hash::{DefaultHasher, Hash, Hasher};

use serde::{Deserialize, Serialize};

#[cfg(test)]
mod tests;

pub type PeerId = u8;

#[derive(
    Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Debug, Default, Serialize, Deserialize,
)]
pub struct Stamp {
    pub clock: u64,
    pub peer: PeerId,
    pub site: u32,
}

impl Stamp {
    pub fn label(self) -> String {
        format!("L{}·p{}", self.clock, self.peer)
    }
}

pub type ObjId = Stamp;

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

#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Field {
    Pos(f32, f32),
    Size(f32, f32),
    Text(String),
    Color(u8),
    Deleted(bool),
}

#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Change {
    Create(Shape),
    Set(Field),
}

#[derive(Clone, PartialEq, Debug, Serialize, Deserialize)]
pub struct Op {
    pub stamp: Stamp,
    pub obj: ObjId,
    pub change: Change,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Outcome {
    Applied,
    Superseded(Stamp),
    Duplicate,
    Refused,
}

pub const CLOCK_LIMIT: u64 = 1 << 53;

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

#[derive(Clone, PartialEq, Debug)]
struct Fixed {
    kind: Kind,
    points: Vec<(f32, f32)>,
    ends: Option<(ObjId, ObjId)>,
}

#[derive(Clone, PartialEq, Debug, Default)]
struct Object {
    fixed: Option<Fixed>,
    pos: Lww<(f32, f32)>,
    size: Lww<(f32, f32)>,
    text: Lww<String>,
    color: Lww<u8>,
    deleted: Lww<bool>,
}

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

#[derive(Clone, Debug, Default)]
struct DigestCache(Cell<Option<u64>>);

impl PartialEq for DigestCache {
    fn eq(&self, _: &Self) -> bool {
        true
    }
}

#[derive(Clone, PartialEq, Debug)]
pub struct Replica {
    pub peer: PeerId,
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

    pub fn items(&self) -> Vec<Item> {
        self.objects
            .keys()
            .filter_map(|id| self.item(*id))
            .collect()
    }

    pub fn kind_of(&self, id: ObjId) -> Option<Kind> {
        self.objects
            .get(&id)
            .and_then(|o| o.fixed.as_ref().map(|f| f.kind))
    }

    pub fn has(&self, stamp: Stamp) -> bool {
        self.seen.contains(&stamp)
    }

    pub fn ops_seen(&self) -> usize {
        self.seen.len()
    }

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

    pub fn below(&mut self, n: u64) -> u64 {
        if n == 0 { 0 } else { self.next_u64() % n }
    }

    pub fn range(&mut self, lo: f32, hi: f32) -> f32 {
        let unit = (self.next_u64() >> 40) as f32 / (1u64 << 24) as f32;
        lo + (hi - lo) * unit
    }
}
