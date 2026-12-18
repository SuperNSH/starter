import { Rng } from "./model";
import type { Op, PeerId } from "./model";
import { keyOf } from "./model";

export const ME: PeerId = 0;

export type Payload = { tag: "op"; op: Op } | { tag: "cursor"; x: number; y: number };

export interface Packet {
  from: PeerId;
  to: PeerId;
  payload: Payload;
  due: number;
}

export interface Stats {
  sent: number;
  delivered: number;
  dropped: number;
  duplicated: number;
  replayed: number;
}

function isOp(payload: Payload): boolean {
  return payload.tag === "op";
}

function distinct(packets: Packet[]): number {
  const stamps = new Set<string>();
  for (const packet of packets) {
    if (packet.payload.tag === "op") stamps.add(keyOf(packet.payload.op.stamp));
  }
  return stamps.size;
}

export class Network {
  latencyMs = 120;
  dropPct = 0;
  private isOffline = false;
  inFlight: Packet[] = [];
  outbox: Packet[] = [];
  held: Packet[] = [];
  stats: Stats = { sent: 0, delivered: 0, dropped: 0, duplicated: 0, replayed: 0 };
  private rng: Rng;

  constructor(seed: number) {
    this.rng = new Rng(seed);
  }

  get offline(): boolean {
    return this.isOffline;
  }

  opsPending(): number {
    return [...this.inFlight, ...this.outbox, ...this.held].filter((p) => isOp(p.payload)).length;
  }

  outboxLen(): number {
    return distinct(this.outbox);
  }

  heldLen(): number {
    return distinct(this.held);
  }

  private delay(): number {
    return Math.max(1, Math.floor(this.latencyMs * this.rng.range(0.75, 1.25)));
  }

  send(now: number, from: PeerId, to: PeerId, payload: Payload): void {
    const op = isOp(payload);
    if (op) this.stats.sent += 1;
    const packet: Packet = { from, to, payload, due: now + this.delay() };
    if (this.isOffline && (from === ME || to === ME)) {
      if (!op) return;
      if (from === ME) this.outbox.push(packet);
      else this.held.push(packet);
      return;
    }
    this.inFlight.push(packet);
  }

  setOffline(now: number, offline: boolean): void {
    if (offline === this.isOffline) return;
    this.isOffline = offline;
    if (offline) {
      const mine = this.inFlight.filter((p) => p.from === ME || p.to === ME);
      this.inFlight = this.inFlight.filter((p) => p.from !== ME && p.to !== ME);
      for (const p of mine.filter((p) => isOp(p.payload))) {
        if (p.from === ME) this.outbox.push(p);
        else this.held.push(p);
      }
      return;
    }
    const queued = [...this.outbox, ...this.held];
    this.outbox = [];
    this.held = [];
    for (const p of queued) {
      this.stats.replayed += 1;
      p.due = now + this.delay();
      this.inFlight.push(p);
    }
  }

  deliver(now: number): Packet[] {
    const due = this.inFlight.filter((p) => p.due <= now);
    this.inFlight = this.inFlight.filter((p) => p.due > now);
    const out: Packet[] = [];
    for (const p of due) {
      const lost = this.dropPct > 0 && this.rng.below(100) < this.dropPct;
      if (!lost) {
        if (isOp(p.payload)) this.stats.delivered += 1;
        out.push(p);
        continue;
      }
      if (!isOp(p.payload)) continue;
      this.stats.dropped += 1;
      const resend: Packet = { ...p, due: now + Math.max(this.delay(), 50) };
      if (this.rng.below(2) === 0) {
        this.stats.duplicated += 1;
        this.stats.delivered += 1;
        out.push(p);
      }
      this.inFlight.push(resend);
    }
    return out;
  }
}
