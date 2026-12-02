//! The demo peers: each moves its cursor toward what it is about to do,
//! then edits its own replica and sends the op through the network, like
//! a remote collaborator would. Now and then one goes idle for a while.

use super::model::{Change, Field, Item, Kind, ObjId, PeerId, Shape};
use super::net::{ME, Payload};
use super::session::Session;

/// Where the peers work: half the board's width and height, in world
/// points around the origin.
pub const AREA: (f32, f32) = (300.0, 190.0);

/// A peer stops adding once its board holds this many objects.
const CROWDED: usize = 16;

const WORDS: [&str; 10] = [
    "Ship it",
    "Ask design",
    "v2 scope",
    "Fix login",
    "Retro",
    "Ideas?",
    "Launch plan",
    "Budget",
    "QA pass",
    "Hiring",
];

/// What a peer is about to do, once its cursor gets there.
#[derive(Clone, PartialEq, Debug)]
enum Plan {
    Create(Kind, (f32, f32)),
    Move(ObjId, (f32, f32)),
    Text(ObjId),
    Color(ObjId),
    Connect(ObjId, ObjId),
    Delete(ObjId),
}

#[derive(Clone, PartialEq, Debug)]
pub struct Bot {
    pub id: PeerId,
    cursor: (f32, f32),
    target: (f32, f32),
    plan: Option<(Plan, u64)>,
    next_at: u64,
    idle_until: u64,
}

impl Bot {
    pub fn new(id: PeerId) -> Self {
        let lane = id as f32 * 90.0 - 180.0;
        Self {
            id,
            cursor: (lane, 150.0),
            target: (lane, 0.0),
            plan: None,
            next_at: 1_500 + id as u64 * 700,
            idle_until: 0,
        }
    }
}

fn clamp(p: (f32, f32)) -> (f32, f32) {
    (p.0.clamp(-AREA.0, AREA.0), p.1.clamp(-AREA.1, AREA.1))
}

impl Session {
    pub(super) fn step_bot(&mut self, i: usize) {
        let now = self.now;
        if now < self.bots[i].idle_until {
            return;
        }
        let id = self.bots[i].id;
        let bot = &mut self.bots[i];
        let (dx, dy) = (bot.target.0 - bot.cursor.0, bot.target.1 - bot.cursor.1);
        if dx.abs() + dy.abs() > 0.5 {
            bot.cursor = (bot.cursor.0 + dx * 0.35, bot.cursor.1 + dy * 0.35);
            let (x, y) = bot.cursor;
            self.net.send(now, id, ME, Payload::Cursor(x, y));
        }
        let (plan, next_at) = (self.bots[i].plan.clone(), self.bots[i].next_at);
        match plan {
            Some((plan, due)) if now >= due => {
                self.bots[i].plan = None;
                self.bots[i].next_at = now + self.rng.range(1_500.0, 4_000.0) as u64;
                self.execute(id, plan);
            }
            Some(_) => {}
            None if now >= next_at => {
                if self.rng.below(100) < 12 {
                    let rest = self.rng.range(5_000.0, 9_000.0) as u64;
                    self.bots[i].idle_until = now + rest;
                    self.bots[i].next_at = now + rest + 500;
                } else if let Some((plan, at)) = self.choose(id) {
                    self.bots[i].target = at;
                    self.bots[i].plan = Some((plan, now + 800));
                }
            }
            None => {
                if dx.abs() + dy.abs() < 4.0 {
                    let wander = (self.rng.range(-60.0, 60.0), self.rng.range(-40.0, 40.0));
                    let t = self.bots[i].target;
                    self.bots[i].target = clamp((t.0 + wander.0, t.1 + wander.1));
                }
            }
        }
    }

    /// The next thing peer `id` does, from what its own replica shows, and
    /// where its cursor goes for it.
    fn choose(&mut self, id: PeerId) -> Option<(Plan, (f32, f32))> {
        let items: Vec<Item> = self.replicas[id as usize]
            .items()
            .into_iter()
            .filter(|i| i.kind != Kind::Connector)
            .collect();
        let center = |i: &Item| (i.pos.0 + i.size.0 / 2.0, i.pos.1 + i.size.1 / 2.0);
        let pick = |rng: &mut super::model::Rng, from: &[Item]| -> Option<Item> {
            (!from.is_empty()).then(|| from[rng.below(from.len() as u64) as usize].clone())
        };
        if items.len() >= CROWDED {
            let old = pick(&mut self.rng, &items)?;
            return Some((Plan::Delete(old.id), center(&old)));
        }
        let spot = (
            self.rng.range(-AREA.0, AREA.0 - 120.0),
            self.rng.range(-AREA.1, AREA.1 - 80.0),
        );
        let roll = self.rng.below(100);
        let target = pick(&mut self.rng, &items);
        let plan = match (roll, target) {
            (0..=19, _) | (_, None) => (Plan::Create(Kind::Note, spot), spot),
            (20..=29, _) => (Plan::Create(Kind::Rect, spot), spot),
            (30..=37, _) => (Plan::Create(Kind::Ellipse, spot), spot),
            (38..=49, _) => (Plan::Create(Kind::Stroke, spot), spot),
            (50..=71, Some(t)) => {
                let to = clamp((
                    t.pos.0 + self.rng.range(-90.0, 90.0),
                    t.pos.1 + self.rng.range(-60.0, 60.0),
                ));
                (Plan::Move(t.id, to), to)
            }
            (72..=83, Some(t)) => {
                let notes: Vec<Item> = items
                    .iter()
                    .filter(|i| i.kind == Kind::Note)
                    .cloned()
                    .collect();
                let note = pick(&mut self.rng, &notes).unwrap_or(t);
                let at = center(&note);
                (Plan::Text(note.id), at)
            }
            (84..=91, Some(t)) => (Plan::Color(t.id), center(&t)),
            (_, Some(t)) => {
                let other = pick(&mut self.rng, &items).filter(|o| o.id != t.id)?;
                (Plan::Connect(t.id, other.id), center(&other))
            }
        };
        Some(plan)
    }

    fn execute(&mut self, id: PeerId, plan: Plan) {
        let color = self.rng.below(5) as u8;
        let (obj, change) = match plan {
            Plan::Create(kind, at) => (None, Change::Create(self.new_shape(kind, at, color))),
            Plan::Move(obj, (x, y)) => (Some(obj), Change::Set(Field::Pos(x, y))),
            Plan::Text(obj) => {
                let word = WORDS[self.rng.below(WORDS.len() as u64) as usize];
                (Some(obj), Change::Set(Field::Text(word.into())))
            }
            Plan::Color(obj) => (Some(obj), Change::Set(Field::Color(color))),
            Plan::Delete(obj) => (Some(obj), Change::Set(Field::Deleted(true))),
            Plan::Connect(a, b) => {
                let mut shape = Shape::new(Kind::Connector, (0.0, 0.0), (0.0, 0.0), color);
                shape.ends = Some((a, b));
                (None, Change::Create(shape))
            }
        };
        let op = self.replicas[id as usize].local(obj, change);
        self.broadcast(&op);
    }

    fn new_shape(&mut self, kind: Kind, at: (f32, f32), color: u8) -> Shape {
        match kind {
            Kind::Note => {
                let mut s = Shape::new(kind, at, (120.0, 72.0), color);
                s.text = WORDS[self.rng.below(WORDS.len() as u64) as usize].into();
                s
            }
            Kind::Stroke => {
                let phase = self.rng.range(0.0, 6.0);
                let mut s = Shape::new(kind, at, (110.0, 40.0), color);
                s.points = (0..20)
                    .map(|k| {
                        let t = k as f32;
                        (t * 5.5, 20.0 + (t * 0.55 + phase).sin() * 16.0)
                    })
                    .collect();
                s
            }
            _ => {
                let size = (self.rng.range(70.0, 140.0), self.rng.range(50.0, 100.0));
                Shape::new(kind, at, size, color)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::showcase::multiuser::session::Session;

    #[test]
    fn the_peers_edit_and_every_replica_converges_once_quiet() {
        let mut session = Session::new();
        for _ in 0..600 {
            session.tick();
        }
        assert!(session.me().ops_seen() > 20, "the peers worked");
        session.live = false;
        session.net.drop_pct = 0;
        for _ in 0..50 {
            session.tick();
        }
        assert!(session.agreed());
    }

    #[test]
    fn drops_and_an_offline_spell_still_converge() {
        let mut session = Session::new();
        session.net.drop_pct = 30;
        session.net.latency_ms = 400;
        session.set_offline(true);
        for _ in 0..200 {
            session.tick();
        }
        assert!(!session.agreed(), "offline, the local board falls behind");
        session.set_offline(false);
        session.live = false;
        for _ in 0..200 {
            session.tick();
        }
        assert!(session.agreed());
        assert!(session.net.stats.dropped > 0);
    }
}
