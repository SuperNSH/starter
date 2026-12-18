export type PeerId = number;

export interface Stamp {
  clock: number;
  peer: PeerId;
  site: number;
}

export type ObjId = Stamp;

export const NO_STAMP: Stamp = { clock: 0, peer: 0, site: 0 };

export function compareStamps(a: Stamp, b: Stamp): number {
  return a.clock - b.clock || a.peer - b.peer || a.site - b.site;
}

export function keyOf(s: Stamp): string {
  return `${s.clock}.${s.peer}.${s.site}`;
}

export function stampLabel(s: Stamp): string {
  return `L${s.clock}·p${s.peer}`;
}

export type Kind = "note" | "rect" | "ellipse" | "stroke" | "connector";

export type Point = [number, number];

export interface Shape {
  kind: Kind;
  pos: Point;
  size: Point;
  text: string;
  color: number;
  points: Point[];
  ends: [ObjId, ObjId] | null;
}

export function newShape(kind: Kind, pos: Point, size: Point, color: number): Shape {
  return { kind, pos, size, text: "", color, points: [], ends: null };
}

export type Field =
  | { tag: "pos"; x: number; y: number }
  | { tag: "size"; w: number; h: number }
  | { tag: "text"; text: string }
  | { tag: "color"; color: number }
  | { tag: "deleted"; deleted: boolean };

export type Change = { tag: "create"; shape: Shape } | { tag: "set"; field: Field };

export interface Op {
  stamp: Stamp;
  obj: ObjId;
  change: Change;
}

export type Outcome =
  | { tag: "applied" }
  | { tag: "superseded"; by: Stamp }
  | { tag: "duplicate" }
  | { tag: "refused" };

export const APPLIED: Outcome = { tag: "applied" };
export const DUPLICATE: Outcome = { tag: "duplicate" };
export const REFUSED: Outcome = { tag: "refused" };

export function sameOutcome(a: Outcome, b: Outcome): boolean {
  if (a.tag === "superseded" && b.tag === "superseded") return compareStamps(a.by, b.by) === 0;
  return a.tag === b.tag;
}

export const CLOCK_LIMIT = 2 ** 53;

export interface Lww<T> {
  value: T;
  stamp: Stamp;
}

function lww<T>(value: T): Lww<T> {
  return { value, stamp: NO_STAMP };
}

function merge<T>(register: Lww<T>, value: T, stamp: Stamp): Outcome {
  if (compareStamps(stamp, register.stamp) > 0) {
    register.value = value;
    register.stamp = stamp;
    return APPLIED;
  }
  return { tag: "superseded", by: register.stamp };
}

interface Fixed {
  kind: Kind;
  points: Point[];
  ends: [ObjId, ObjId] | null;
}

interface ObjectState {
  fixed: Fixed | null;
  pos: Lww<Point>;
  size: Lww<Point>;
  text: Lww<string>;
  color: Lww<number>;
  deleted: Lww<boolean>;
}

function emptyObject(): ObjectState {
  return { fixed: null, pos: lww<Point>([0, 0]), size: lww<Point>([0, 0]), text: lww(""), color: lww(0), deleted: lww(false) };
}

export interface Item {
  id: ObjId;
  kind: Kind;
  pos: Point;
  size: Point;
  text: string;
  color: number;
  points: Point[];
  ends: [ObjId, ObjId] | null;
}

interface Slot {
  id: ObjId;
  object: ObjectState;
}

export class Replica {
  peer: PeerId;
  site = 0;
  clock = 0;
  private objects = new Map<string, Slot>();
  private seen = new Set<string>();

  constructor(peer: PeerId) {
    this.peer = peer;
  }

  private slot(id: ObjId): Slot {
    const key = keyOf(id);
    let slot = this.objects.get(key);
    if (!slot) {
      slot = { id, object: emptyObject() };
      this.objects.set(key, slot);
    }
    return slot;
  }

  private sorted(): Slot[] {
    return [...this.objects.values()].sort((a, b) => compareStamps(a.id, b.id));
  }

  local(obj: ObjId | null, change: Change): Op {
    this.clock += 1;
    const stamp: Stamp = { clock: this.clock, peer: this.peer, site: this.site };
    const op: Op = { stamp, obj: obj ?? stamp, change };
    this.apply(op);
    return op;
  }

  apply(op: Op): Outcome {
    if (op.stamp.clock > CLOCK_LIMIT) return REFUSED;
    const key = keyOf(op.stamp);
    if (this.seen.has(key)) return DUPLICATE;
    this.seen.add(key);
    this.clock = Math.max(this.clock, op.stamp.clock);
    const { object } = this.slot(op.obj);
    const at = op.stamp;
    const change = op.change;
    if (change.tag === "create") {
      const shape = change.shape;
      object.fixed = { kind: shape.kind, points: shape.points, ends: shape.ends };
      merge(object.pos, shape.pos, at);
      merge(object.size, shape.size, at);
      merge(object.text, shape.text, at);
      merge(object.color, shape.color, at);
      merge(object.deleted, false, at);
      return APPLIED;
    }
    const field = change.field;
    switch (field.tag) {
      case "pos":
        return merge(object.pos, [field.x, field.y], at);
      case "size":
        return merge(object.size, [field.w, field.h], at);
      case "text":
        return merge(object.text, field.text, at);
      case "color":
        return merge(object.color, field.color, at);
      case "deleted":
        return merge(object.deleted, field.deleted, at);
    }
  }

  inverse(obj: ObjId, change: Change): Change | null {
    const object = this.objects.get(keyOf(obj))?.object;
    if (change.tag === "create") return { tag: "set", field: { tag: "deleted", deleted: true } };
    if (!object) return null;
    const field = change.field;
    switch (field.tag) {
      case "pos":
        return { tag: "set", field: { tag: "pos", x: object.pos.value[0], y: object.pos.value[1] } };
      case "size":
        return { tag: "set", field: { tag: "size", w: object.size.value[0], h: object.size.value[1] } };
      case "text":
        return { tag: "set", field: { tag: "text", text: object.text.value } };
      case "color":
        return { tag: "set", field: { tag: "color", color: object.color.value } };
      case "deleted":
        return { tag: "set", field: { tag: "deleted", deleted: object.deleted.value } };
    }
  }

  holder(obj: ObjId, change: Change): Stamp | null {
    const object = this.objects.get(keyOf(obj))?.object;
    if (!object) return null;
    if (change.tag === "create") return object.deleted.stamp;
    switch (change.field.tag) {
      case "deleted":
        return object.deleted.stamp;
      case "pos":
        return object.pos.stamp;
      case "size":
        return object.size.stamp;
      case "text":
        return object.text.stamp;
      case "color":
        return object.color.stamp;
    }
  }

  private live(id: ObjId): ObjectState | null {
    const object = this.objects.get(keyOf(id))?.object;
    return object && object.fixed && !object.deleted.value ? object : null;
  }

  item(id: ObjId): Item | null {
    const object = this.objects.get(keyOf(id))?.object;
    const fixed = object?.fixed;
    if (!object || !fixed || object.deleted.value) return null;
    if (fixed.ends && (!this.live(fixed.ends[0]) || !this.live(fixed.ends[1]))) return null;
    return {
      id,
      kind: fixed.kind,
      pos: object.pos.value,
      size: object.size.value,
      text: object.text.value,
      color: object.color.value,
      points: fixed.points,
      ends: fixed.ends,
    };
  }

  items(): Item[] {
    const out: Item[] = [];
    for (const slot of this.sorted()) {
      const item = this.item(slot.id);
      if (item) out.push(item);
    }
    return out;
  }

  kindOf(id: ObjId): Kind | null {
    return this.objects.get(keyOf(id))?.object.fixed?.kind ?? null;
  }

  has(stamp: Stamp): boolean {
    return this.seen.has(keyOf(stamp));
  }

  opsSeen(): number {
    return this.seen.size;
  }

  digest(): number {
    let text = "";
    for (const { id, object } of this.sorted()) {
      text += `${keyOf(id)}|`;
      if (object.fixed) {
        text += `${object.fixed.kind}|${JSON.stringify(object.fixed.ends)}|${JSON.stringify(object.fixed.points)}|`;
      }
      text += `${object.pos.value}|${keyOf(object.pos.stamp)}|${object.size.value}|${JSON.stringify(object.text.value)}|${object.color.value}|${object.deleted.value};`;
    }
    return fnv1a(text);
  }
}

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

const MASK = (1n << 64n) - 1n;

export class Rng {
  private state: bigint;

  constructor(seed: number) {
    this.state = BigInt(Math.max(1, Math.floor(seed)));
  }

  nextU64(): bigint {
    let x = this.state;
    x ^= x >> 12n;
    x = (x ^ (x << 25n)) & MASK;
    x ^= x >> 27n;
    this.state = x;
    return (x * 0x2545f4914f6cdd1dn) & MASK;
  }

  below(n: number): number {
    if (n === 0) return 0;
    return Number(this.nextU64() % BigInt(n));
  }

  range(lo: number, hi: number): number {
    const unit = Number(this.nextU64() >> 40n) / 2 ** 24;
    return lo + (hi - lo) * unit;
  }
}
