import { Network, ME } from "./net";
import type { Packet, Payload } from "./net";
import { newBot, stepBot } from "./peers";
import type { Bot } from "./peers";
import { APPLIED, compareStamps, DUPLICATE, keyOf, newShape, REFUSED, Replica, Rng, sameOutcome } from "./model";
import type { Change, Field, Kind, ObjId, Op, Outcome, PeerId, Point, Stamp } from "./model";

export const TICK_MS = 100;

export const NAMES = ["You", "Ada", "Ben", "Cy"];

const ACTIVE_FOR_MS = 5000;
const UNDO_CAP = 200;
const LOG_CAP = 400;

export type Tool = "select" | "move" | "note" | "rect" | "ellipse" | "pen" | "connect" | "delete";

export const TOOLS: Tool[] = ["select", "move", "note", "rect", "ellipse", "pen", "connect", "delete"];

export type LogLine = string;

export interface LogEntry {
  seq: number;
  who: string;
  tint: number;
  stamp: Stamp;
  what: LogLine;
  outcome: Outcome;
}

export interface Write {
  peer: PeerId;
  stamp: Stamp;
  text: string;
}

export interface Conflict {
  writes: [Write, Write];
  stamps: Stamp[];
}

export function winnerOf(conflict: Conflict): Write {
  const [a, b] = conflict.writes;
  return compareStamps(a.stamp, b.stamp) > 0 ? a : b;
}

interface Undo {
  obj: ObjId;
  change: Change;
  wrote: Field;
}

export interface LinkQueue {
  wanted: boolean;
  queue: Op[];
}

function freshSite(): number {
  return Math.max(1, Math.floor(Math.random() * 2 ** 32));
}

function sameChange(a: Change, b: Change): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function article(name: string): string {
  return (/^[aeiou]/.test(name) ? "an " : "a ") + name;
}

export function describe(replica: Replica, op: Op): LogLine {
  const kind = replica.kindOf(op.obj) ?? "object";
  const shown = kind === "object" ? "object" : article(kind);
  const change = op.change;
  if (change.tag === "create") {
    const made = article(change.shape.kind);
    return change.shape.text === "" ? `added ${made}` : `added ${made} “${change.shape.text}”`;
  }
  const field = change.field;
  switch (field.tag) {
    case "pos":
      return `moved ${shown}`;
    case "size":
      return `resized ${shown}`;
    case "text":
      return `wrote “${field.text}” on ${shown}`;
    case "color":
      return `recolored ${shown}`;
    case "deleted":
      return field.deleted ? `deleted ${shown}` : `restored ${shown}`;
  }
}

export class Session {
  now = 0;
  replicas: Replica[];
  net: Network;
  bots: Bot[];
  live = true;
  log: LogEntry[] = [];
  undoStack: Undo[] = [];
  notice: "not_undone" | null = null;
  conflict: Conflict | null = null;
  cursors: (Point | null)[];
  lastActive: (number | null)[];
  follow: PeerId | null = null;
  camera: Point = [0, 0];
  zoom = 0.8;
  selected: ObjId | null = null;
  tool: Tool = "select";
  rng: Rng = new Rng(5);
  seq = 0;
  site: number;
  history: Op[] = [];
  link: LinkQueue = { wanted: false, queue: [] };

  constructor() {
    const peers = NAMES.length;
    this.site = freshSite();
    this.net = new Network(11);
    this.bots = Array.from({ length: peers - 1 }, (_, i) => newBot(i + 1));
    this.replicas = Array.from({ length: peers }, (_, peer) => new Replica(peer));
    this.cursors = Array.from({ length: peers }, () => null);
    this.lastActive = Array.from({ length: peers }, () => null);
    this.seedBoard();
    for (const r of this.replicas) r.site = this.site;
  }

  private seedBoard(): void {
    const welcome = newShape("note", [-200, -120], [140, 84], 0);
    welcome.text = "Welcome board";
    const plan = newShape("note", [60, -120], [140, 84], 2);
    plan.text = "Sprint plan";
    const rect = newShape("rect", [-200, 40], [150, 90], 1);
    const first = this.replicas[1].local(null, { tag: "create", shape: welcome });
    const second = this.replicas[2].local(null, { tag: "create", shape: plan });
    const third = this.replicas[3].local(null, { tag: "create", shape: rect });
    const link = newShape("connector", [0, 0], [0, 0], 3);
    link.ends = [first.obj, second.obj];
    const seeded = [first, second, third];
    for (const op of seeded) for (const r of this.replicas) r.apply(op);
    const linked = this.replicas[1].local(null, { tag: "create", shape: link });
    for (const r of this.replicas) r.apply(linked);
  }

  me(): Replica {
    return this.replicas[ME];
  }

  active(peer: PeerId): boolean {
    const last = this.lastActive[peer];
    return last !== null && this.now - last < ACTIVE_FOR_MS;
  }

  undoDepth(): number {
    return this.undoStack.length;
  }

  agreed(): boolean {
    const first = this.replicas[0].digest();
    return this.replicas.every((r) => r.digest() === first);
  }

  differing(): number {
    const mine = this.me().digest();
    return this.replicas.filter((r) => r.digest() !== mine).length;
  }

  conflictSettled(): boolean {
    const conflict = this.conflict;
    return conflict !== null && this.replicas.every((r) => conflict.stamps.every((s) => r.has(s)));
  }

  act(obj: ObjId | null, change: Change): ObjId {
    const inverse = obj === null ? { tag: "set" as const, field: { tag: "deleted" as const, deleted: true } } : this.me().inverse(obj, change);
    const wrote: Field = change.tag === "create" ? { tag: "deleted", deleted: false } : change.field;
    const op = this.replicas[ME].local(obj, change);
    if (inverse) {
      this.undoStack.push({ obj: op.obj, change: inverse, wrote });
      if (this.undoStack.length > UNDO_CAP) this.undoStack.shift();
    }
    this.notice = null;
    this.publish(op);
    return op.obj;
  }

  undo(): void {
    const entry = this.undoStack.pop();
    if (!entry) return;
    const ours = (h: Stamp): boolean => h.peer === ME && h.site === this.site;
    const wrote: Change = { tag: "set", field: entry.wrote };
    const inverse = this.me().inverse(entry.obj, wrote);
    const current = inverse !== null && sameChange(inverse, wrote);
    const holder = this.me().holder(entry.obj, entry.change);
    if (!current || holder === null || !ours(holder)) {
      this.notice = "not_undone";
      return;
    }
    this.notice = null;
    const op = this.replicas[ME].local(entry.obj, entry.change);
    this.publish(op);
  }

  private publish(op: Op): void {
    this.lastActive[ME] = this.now;
    const what = describe(this.me(), op);
    this.record(op, what, APPLIED);
    this.broadcast(op);
    this.share(op);
  }

  private share(op: Op): void {
    this.history.push(op);
    if (this.link.wanted) this.link.queue.push(op);
  }

  receiveRemote(op: Op, who: string, tint: number): void {
    const outcome = this.replicas[ME].apply(op);
    if (sameOutcome(outcome, DUPLICATE) || sameOutcome(outcome, REFUSED)) return;
    this.history.push(op);
    this.recordAs(op, who, tint, describe(this.me(), op), outcome);
    this.forgetIfDeleted(op, outcome);
    for (let to = 1; to < this.replicas.length; to++) {
      this.net.send(this.now, ME, to, { tag: "op", op });
    }
  }

  private forgetIfDeleted(op: Op, outcome: Outcome): void {
    const deleted = op.change.tag === "set" && op.change.field.tag === "deleted" && op.change.field.deleted;
    if (outcome.tag === "applied" && deleted && this.selected !== null && keyOf(this.selected) === keyOf(op.obj)) {
      this.selected = null;
    }
  }

  broadcast(op: Op): void {
    for (let to = 0; to < this.replicas.length; to++) {
      if (to !== op.stamp.peer) this.net.send(this.now, op.stamp.peer, to, { tag: "op", op });
    }
  }

  private record(op: Op, what: LogLine, outcome: Outcome): void {
    const peer = op.stamp.peer;
    this.recordAs(op, NAMES[peer], peer, what, outcome);
  }

  private recordAs(op: Op, who: string, tint: number, what: LogLine, outcome: Outcome): void {
    this.seq += 1;
    this.log.push({ seq: this.seq, who, tint, stamp: op.stamp, what, outcome });
    if (this.log.length > LOG_CAP) this.log.shift();
  }

  setOffline(offline: boolean): void {
    this.net.setOffline(this.now, offline);
    if (offline) {
      for (let peer = 1; peer < this.cursors.length; peer++) this.cursors[peer] = null;
    }
  }

  tick(): void {
    this.now += TICK_MS;
    if (this.live) {
      for (let i = 0; i < this.bots.length; i++) stepBot(this, i);
    }
    for (const packet of this.net.deliver(this.now)) this.receive(packet);
    const peer = this.follow;
    const cursor = peer === null ? null : this.cursors[peer];
    if (cursor) {
      this.camera = [this.camera[0] + (cursor[0] - this.camera[0]) * 0.3, this.camera[1] + (cursor[1] - this.camera[1]) * 0.3];
    }
  }

  private receive(packet: Packet): void {
    const to = packet.to;
    const payload: Payload = packet.payload;
    if (payload.tag === "op") {
      const outcome = this.replicas[to].apply(payload.op);
      if (packet.to === ME) {
        this.lastActive[packet.from] = this.now;
        this.record(payload.op, describe(this.me(), payload.op), outcome);
        this.forgetIfDeleted(payload.op, outcome);
      }
    } else if (packet.to === ME) {
      this.cursors[packet.from] = [payload.x, payload.y];
    }
  }

  runConflict(): void {
    const shape = newShape("note", this.camera, [150, 84], 4);
    shape.pos = [this.camera[0] - 75, this.camera[1] - 42];
    shape.text = "Launch date?";
    const create = this.replicas[ME].local(null, { tag: "create", shape });
    this.record(create, describe(this.me(), create), APPLIED);
    this.share(create);
    for (const r of this.replicas.slice(1)) r.apply(create);
    const id = create.obj;
    const a = this.replicas[1].local(id, { tag: "set", field: { tag: "text", text: "Ship Friday" } });
    const b = this.replicas[2].local(id, { tag: "set", field: { tag: "text", text: "Ship Monday" } });
    const m = this.replicas[1].local(id, { tag: "set", field: { tag: "pos", x: shape.pos[0] + 70, y: shape.pos[1] + 30 } });
    const c = this.replicas[2].local(id, { tag: "set", field: { tag: "color", color: 2 } });
    for (const op of [a, b, m, c]) this.broadcast(op);
    this.conflict = {
      writes: [
        { peer: 1, stamp: a.stamp, text: "Ship Friday" },
        { peer: 2, stamp: b.stamp, text: "Ship Monday" },
      ],
      stamps: [a.stamp, b.stamp, m.stamp, c.stamp],
    };
    this.selected = id;
  }
}
