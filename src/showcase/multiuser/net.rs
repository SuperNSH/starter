//! The simulated network between the replicas: every packet takes the
//! latency (with jitter, so ops from one peer can overtake each other),
//! ops lost to the drop rate are sent again, and while the local user is
//! offline their ops wait in an outbox and the peers' ops wait for them.

use super::model::{Op, PeerId, Rng};

/// The local user's replica.
pub const ME: PeerId = 0;

/// What travels: an op for the board, or where a peer's cursor is (lost
/// cursors are not resent; the next one replaces them).
#[derive(Clone, PartialEq, Debug)]
pub enum Payload {
    Op(Op),
    Cursor(f32, f32),
}

#[derive(Clone, PartialEq, Debug)]
pub struct Packet {
    pub from: PeerId,
    pub to: PeerId,
    pub payload: Payload,
    due: u64,
}

/// The counters the network panel shows; cursors are not counted.
#[derive(Clone, Copy, PartialEq, Debug, Default)]
pub struct Stats {
    pub sent: u32,
    pub delivered: u32,
    pub dropped: u32,
    pub duplicated: u32,
    pub replayed: u32,
}

#[derive(Clone, PartialEq, Debug)]
pub struct Network {
    pub latency_ms: u32,
    pub drop_pct: u32,
    offline: bool,
    in_flight: Vec<Packet>,
    /// The local user's ops written while offline.
    outbox: Vec<Packet>,
    /// The peers' ops for the local user that arrived while offline.
    held: Vec<Packet>,
    pub stats: Stats,
    rng: Rng,
}

impl Network {
    pub fn new(seed: u64) -> Self {
        Self {
            latency_ms: 120,
            drop_pct: 0,
            offline: false,
            in_flight: Vec::new(),
            outbox: Vec::new(),
            held: Vec::new(),
            stats: Stats::default(),
            rng: Rng::new(seed),
        }
    }

    pub fn offline(&self) -> bool {
        self.offline
    }

    /// Ops not yet merged by their receiver, queues included.
    pub fn ops_pending(&self) -> usize {
        self.in_flight
            .iter()
            .chain(&self.outbox)
            .chain(&self.held)
            .filter(|p| matches!(p.payload, Payload::Op(_)))
            .count()
    }

    /// The distinct ops waiting in the outbox (one packet per peer each).
    pub fn outbox_len(&self) -> usize {
        distinct(&self.outbox)
    }

    /// The distinct ops held for the local user.
    pub fn held_len(&self) -> usize {
        distinct(&self.held)
    }

    /// The latency with ±25 % jitter, at least one tick.
    fn delay(&mut self) -> u64 {
        let base = self.latency_ms as f32;
        (base * self.rng.range(0.75, 1.25)).max(1.0) as u64
    }

    pub fn send(&mut self, now: u64, from: PeerId, to: PeerId, payload: Payload) {
        let is_op = matches!(payload, Payload::Op(_));
        if is_op {
            self.stats.sent += 1;
        }
        let packet = Packet {
            from,
            to,
            payload,
            due: now + self.delay(),
        };
        if self.offline && (from == ME || to == ME) {
            if !is_op {
                return;
            }
            if from == ME {
                self.outbox.push(packet);
            } else {
                self.held.push(packet);
            }
            return;
        }
        self.in_flight.push(packet);
    }

    /// Going offline holds what is still in flight to or from the local
    /// user; coming back replays the outbox and the held ops.
    pub fn set_offline(&mut self, now: u64, offline: bool) {
        if offline == self.offline {
            return;
        }
        self.offline = offline;
        if offline {
            let (mine, rest): (Vec<_>, Vec<_>) = std::mem::take(&mut self.in_flight)
                .into_iter()
                .partition(|p| p.from == ME || p.to == ME);
            self.in_flight = rest;
            for p in mine
                .into_iter()
                .filter(|p| matches!(p.payload, Payload::Op(_)))
            {
                if p.from == ME {
                    self.outbox.push(p);
                } else {
                    self.held.push(p);
                }
            }
        } else {
            let queued: Vec<Packet> = self.outbox.drain(..).chain(self.held.drain(..)).collect();
            for mut p in queued {
                self.stats.replayed += 1;
                p.due = now + self.delay();
                self.in_flight.push(p);
            }
        }
    }

    /// The packets due by `now`. A dropped op is resent; half the drops are a
    /// lost ack, so the op also arrives now and the resend is a duplicate.
    pub fn deliver(&mut self, now: u64) -> Vec<Packet> {
        let (due, waiting): (Vec<_>, Vec<_>) = std::mem::take(&mut self.in_flight)
            .into_iter()
            .partition(|p| p.due <= now);
        self.in_flight = waiting;
        let mut out = Vec::new();
        for p in due {
            let lost = self.drop_pct > 0 && self.rng.below(100) < self.drop_pct as u64;
            if !lost {
                if matches!(p.payload, Payload::Op(_)) {
                    self.stats.delivered += 1;
                }
                out.push(p);
                continue;
            }
            if !matches!(p.payload, Payload::Op(_)) {
                continue;
            }
            self.stats.dropped += 1;
            let mut resend = p.clone();
            resend.due = now + self.delay().max(50);
            if self.rng.below(2) == 0 {
                self.stats.duplicated += 1;
                self.stats.delivered += 1;
                out.push(p);
            }
            self.in_flight.push(resend);
        }
        out
    }
}

fn distinct(packets: &[Packet]) -> usize {
    let mut stamps: Vec<_> = packets
        .iter()
        .filter_map(|p| match &p.payload {
            Payload::Op(op) => Some(op.stamp),
            Payload::Cursor(..) => None,
        })
        .collect();
    stamps.sort();
    stamps.dedup();
    stamps.len()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::showcase::multiuser::model::{Change, Field, Replica};

    fn op() -> Op {
        Replica::new(ME).local(None, Change::Set(Field::Color(1)))
    }

    #[test]
    fn a_packet_arrives_after_the_latency() {
        let mut net = Network::new(7);
        net.latency_ms = 100;
        net.send(0, ME, 1, Payload::Op(op()));
        assert!(net.deliver(70).is_empty());
        assert_eq!(net.deliver(130).len(), 1);
        assert_eq!(net.ops_pending(), 0);
    }

    #[test]
    fn offline_queues_and_reconnect_replays() {
        let mut net = Network::new(7);
        net.set_offline(0, true);
        net.send(0, ME, 1, Payload::Op(op()));
        net.send(0, 2, ME, Payload::Op(op()));
        net.send(0, 2, ME, Payload::Cursor(1.0, 1.0));
        assert_eq!((net.outbox_len(), net.held_len()), (1, 1));
        assert!(net.deliver(10_000).is_empty());
        net.set_offline(10_000, false);
        assert_eq!(net.deliver(20_000).len(), 2);
        assert_eq!(net.stats.replayed, 2);
    }

    #[test]
    fn dropped_ops_are_resent_until_they_arrive() {
        let mut net = Network::new(3);
        net.drop_pct = 60;
        for _ in 0..20 {
            net.send(0, ME, 1, Payload::Op(op()));
        }
        let mut now = 0;
        while net.ops_pending() > 0 && now < 100_000 {
            now += 100;
            net.deliver(now);
        }
        assert_eq!(net.ops_pending(), 0);
        assert!(net.stats.dropped > 0);
        assert_eq!(net.stats.delivered, 20 + net.stats.duplicated);
    }
}
