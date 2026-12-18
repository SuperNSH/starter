import { ME } from "./net";
import type { Payload } from "./net";
import { newShape, Rng } from "./model";
import type { Change, Item, Kind, ObjId, PeerId, Point, Shape } from "./model";
import type { Session } from "./session";

export const AREA: Point = [300, 190];

const CROWDED = 16;

export const WORDS = ["Ship it", "Ask design", "v2 scope", "Fix login", "Retro", "Ideas?", "Launch plan", "Budget", "QA pass", "Hiring"];

export type Plan =
  | { tag: "create"; kind: Kind; at: Point }
  | { tag: "move"; obj: ObjId; to: Point }
  | { tag: "text"; obj: ObjId }
  | { tag: "color"; obj: ObjId }
  | { tag: "connect"; a: ObjId; b: ObjId }
  | { tag: "delete"; obj: ObjId };

export interface Bot {
  id: PeerId;
  cursor: Point;
  target: Point;
  plan: { plan: Plan; due: number } | null;
  nextAt: number;
  idleUntil: number;
}

export function newBot(id: PeerId): Bot {
  const lane = id * 90 - 180;
  return { id, cursor: [lane, 150], target: [lane, 0], plan: null, nextAt: 1500 + id * 700, idleUntil: 0 };
}

function clamp(p: Point): Point {
  return [Math.max(-AREA[0], Math.min(AREA[0], p[0])), Math.max(-AREA[1], Math.min(AREA[1], p[1]))];
}

function center(i: Item): Point {
  return [i.pos[0] + i.size[0] / 2, i.pos[1] + i.size[1] / 2];
}

function pick(rng: Rng, from: Item[]): Item | null {
  return from.length > 0 ? from[rng.below(from.length)] : null;
}

export function stepBot(session: Session, i: number): void {
  const now = session.now;
  const bot = session.bots[i];
  if (now < bot.idleUntil) return;
  const id = bot.id;
  const dx = bot.target[0] - bot.cursor[0];
  const dy = bot.target[1] - bot.cursor[1];
  if (Math.abs(dx) + Math.abs(dy) > 0.5) {
    bot.cursor = [bot.cursor[0] + dx * 0.35, bot.cursor[1] + dy * 0.35];
    const [x, y] = bot.cursor;
    session.net.send(now, id, ME, { tag: "cursor", x, y });
  }
  if (bot.plan && now >= bot.plan.due) {
    const plan = bot.plan.plan;
    bot.plan = null;
    bot.nextAt = now + Math.floor(session.rng.range(1500, 4000));
    execute(session, id, plan);
  } else if (bot.plan) {
    return;
  } else if (now >= bot.nextAt) {
    if (session.rng.below(100) < 12) {
      const rest = Math.floor(session.rng.range(5000, 9000));
      bot.idleUntil = now + rest;
      bot.nextAt = now + rest + 500;
    } else {
      const chosen = choose(session, id);
      if (chosen) {
        bot.target = chosen.at;
        bot.plan = { plan: chosen.plan, due: now + 800 };
      }
    }
  } else if (Math.abs(dx) + Math.abs(dy) < 4) {
    const wander: Point = [session.rng.range(-60, 60), session.rng.range(-40, 40)];
    bot.target = clamp([bot.target[0] + wander[0], bot.target[1] + wander[1]]);
  }
}

function choose(session: Session, id: PeerId): { plan: Plan; at: Point } | null {
  const rng = session.rng;
  const items = session.replicas[id].items().filter((i) => i.kind !== "connector");
  if (items.length >= CROWDED) {
    const old = pick(rng, items);
    return old ? { plan: { tag: "delete", obj: old.id }, at: center(old) } : null;
  }
  const spot: Point = [rng.range(-AREA[0], AREA[0] - 120), rng.range(-AREA[1], AREA[1] - 80)];
  const roll = rng.below(100);
  const target = pick(rng, items);
  if (roll <= 19 || !target) return { plan: { tag: "create", kind: "note", at: spot }, at: spot };
  if (roll <= 29) return { plan: { tag: "create", kind: "rect", at: spot }, at: spot };
  if (roll <= 37) return { plan: { tag: "create", kind: "ellipse", at: spot }, at: spot };
  if (roll <= 49) return { plan: { tag: "create", kind: "stroke", at: spot }, at: spot };
  if (roll <= 71) {
    const to = clamp([target.pos[0] + rng.range(-90, 90), target.pos[1] + rng.range(-60, 60)]);
    return { plan: { tag: "move", obj: target.id, to }, at: to };
  }
  if (roll <= 83) {
    const notes = items.filter((i) => i.kind === "note");
    const note = pick(rng, notes) ?? target;
    return { plan: { tag: "text", obj: note.id }, at: center(note) };
  }
  if (roll <= 91) return { plan: { tag: "color", obj: target.id }, at: center(target) };
  const other = pick(rng, items);
  if (!other || other.id === target.id) return null;
  return { plan: { tag: "connect", a: target.id, b: other.id }, at: center(other) };
}

function execute(session: Session, id: PeerId, plan: Plan): void {
  const rng = session.rng;
  const color = rng.below(5);
  let obj: ObjId | null = null;
  let change: Change;
  if (plan.tag === "create") {
    change = { tag: "create", shape: newShapeFor(session, plan.kind, plan.at, color) };
  } else if (plan.tag === "move") {
    obj = plan.obj;
    change = { tag: "set", field: { tag: "pos", x: plan.to[0], y: plan.to[1] } };
  } else if (plan.tag === "text") {
    obj = plan.obj;
    change = { tag: "set", field: { tag: "text", text: WORDS[rng.below(WORDS.length)] } };
  } else if (plan.tag === "color") {
    obj = plan.obj;
    change = { tag: "set", field: { tag: "color", color } };
  } else if (plan.tag === "delete") {
    obj = plan.obj;
    change = { tag: "set", field: { tag: "deleted", deleted: true } };
  } else {
    const shape: Shape = newShape("connector", [0, 0], [0, 0], color);
    shape.ends = [plan.a, plan.b];
    change = { tag: "create", shape };
  }
  const op = session.replicas[id].local(obj, change);
  session.broadcast(op);
}

function newShapeFor(session: Session, kind: Kind, at: Point, color: number): Shape {
  const rng = session.rng;
  if (kind === "note") {
    const shape = newShape(kind, at, [120, 72], color);
    shape.text = WORDS[rng.below(WORDS.length)];
    return shape;
  }
  if (kind === "stroke") {
    const phase = rng.range(0, 6);
    const shape = newShape(kind, at, [110, 40], color);
    shape.points = Array.from({ length: 20 }, (_, k) => [k * 5.5, 20 + Math.sin(k * 0.55 + phase) * 16] as Point);
    return shape;
  }
  const size: Point = [rng.range(70, 140), rng.range(50, 100)];
  return newShape(kind, at, size, color);
}
