import { expect, test } from "nsh/test";
import { CLOCK_LIMIT, newShape, Replica, Rng } from "../src/showcase/multiuser/model";
import type { Change, Field, Item, Op } from "../src/showcase/multiuser/model";

function note(x: number): Change {
  return { tag: "create", shape: newShape("note", [x, 0], [120, 80], 0) };
}

function set(field: Field): Change {
  return { tag: "set", field };
}

function randomHistory(rng: Rng, peers: number, steps: number): Op[] {
  const replicas = Array.from({ length: peers }, (_, peer) => new Replica(peer));
  const all: Op[] = [];
  for (let step = 0; step < steps; step++) {
    const who = rng.below(peers);
    const ids = replicas[who].items().map((item) => item.id);
    const target = ids.length > 0 ? ids[rng.below(ids.length)] : null;
    const roll = rng.below(7);
    let op: Op;
    if (roll === 0 || target === null) {
      op = replicas[who].local(null, note(rng.range(-50, 50)));
    } else if (roll === 1) {
      const x = rng.range(-90, 90);
      op = replicas[who].local(target, set({ tag: "pos", x, y: x / 2 }));
    } else if (roll === 2) {
      op = replicas[who].local(target, set({ tag: "text", text: `t${rng.below(9)}` }));
    } else if (roll === 3) {
      op = replicas[who].local(target, set({ tag: "color", color: rng.below(5) }));
    } else if (roll === 4) {
      op = replicas[who].local(target, set({ tag: "deleted", deleted: true }));
    } else if (roll === 5 && ids.length > 1) {
      const shape = newShape("connector", [0, 0], [0, 0], 1);
      shape.ends = [ids[0], target];
      op = replicas[who].local(null, { tag: "create", shape });
    } else {
      op = replicas[who].local(target, set({ tag: "size", w: 60, h: 40 }));
    }
    all.push(op);
    const to = rng.below(peers);
    const upto = rng.below(all.length + 1);
    for (const earlier of all.slice(0, upto)) replicas[to].apply(earlier);
  }
  return all;
}

function shuffled(rng: Rng, ops: Op[]): Op[] {
  const out = [...ops];
  for (let i = out.length - 1; i >= 1; i--) {
    const j = rng.below(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

test("random_delivery_orders_converge_on_every_replica", () => {
  for (let seed = 1; seed < 40; seed++) {
    const rng = new Rng(seed);
    const history = randomHistory(rng, 4, 60);
    const digests = new Set<number>();
    const boards: Item[][] = [];
    for (let replica = 0; replica < 5; replica++) {
      const order = shuffled(rng, history);
      order.push(...order.filter((_, at) => at % 7 === 0));
      const r = new Replica(10 + replica);
      for (const op of order) r.apply(op);
      digests.add(r.digest());
      boards.push(r.items());
    }
    expect(digests.size).toBe(1);
    for (const board of boards) expect(board).toEqual(boards[0]);
  }
});

test("concurrent_writes_resolve_by_clock_then_peer", () => {
  const a = new Replica(1);
  const b = new Replica(2);
  const create = a.local(null, note(0));
  b.apply(create);
  const fromA = a.local(create.obj, set({ tag: "text", text: "Friday" }));
  const fromB = b.local(create.obj, set({ tag: "text", text: "Monday" }));
  expect(fromA.stamp.clock).toBe(fromB.stamp.clock);
  expect(a.apply(fromB)).toEqual({ tag: "applied" });
  expect(b.apply(fromA)).toEqual({ tag: "superseded", by: fromB.stamp });
  expect(a.item(create.obj)?.text).toBe("Monday");
  expect(a.digest()).toBe(b.digest());
});

test("edits_to_different_fields_both_survive", () => {
  const a = new Replica(1);
  const b = new Replica(2);
  const create = a.local(null, note(0));
  b.apply(create);
  const moved = a.local(create.obj, set({ tag: "pos", x: 40, y: 10 }));
  const colored = b.local(create.obj, set({ tag: "color", color: 3 }));
  a.apply(colored);
  b.apply(moved);
  const item = b.item(create.obj);
  expect(item).not.toBeNull();
  expect(item!.pos).toEqual([40, 10]);
  expect(item!.color).toBe(3);
  expect(a.digest()).toBe(b.digest());
});

test("a_tombstone_hides_the_object_and_a_stale_edit_does_not_revive_it", () => {
  const a = new Replica(1);
  const b = new Replica(2);
  const create = a.local(null, note(0));
  b.apply(create);
  const edit = b.local(create.obj, set({ tag: "text", text: "late" }));
  const remove = a.local(create.obj, set({ tag: "deleted", deleted: true }));
  a.apply(edit);
  b.apply(remove);
  expect(a.item(create.obj)).toBeNull();
  expect(b.item(create.obj)).toBeNull();
  expect(a.digest()).toBe(b.digest());
});

test("a_write_before_its_create_still_lands", () => {
  const a = new Replica(1);
  const create = a.local(null, note(0));
  const moved = a.local(create.obj, set({ tag: "pos", x: 5, y: 6 }));
  const c = new Replica(3);
  expect(c.apply(moved)).toEqual({ tag: "applied" });
  expect(c.item(create.obj)).toBeNull();
  c.apply(create);
  expect(c.item(create.obj)?.pos).toEqual([5, 6]);
  expect(c.apply(create)).toEqual({ tag: "duplicate" });
});

test("the_inverse_undoes_a_local_op", () => {
  const a = new Replica(0);
  const create = a.local(null, note(0));
  const change = set({ tag: "pos", x: 70, y: 0 });
  const undo = a.inverse(create.obj, change)!;
  a.local(create.obj, change);
  a.local(create.obj, undo);
  expect(a.item(create.obj)?.pos).toEqual([0, 0]);
  const gone = a.inverse(create.obj, note(0))!;
  a.local(create.obj, gone);
  expect(a.items()).toEqual([]);
});

test("a_connector_needs_both_ends", () => {
  const a = new Replica(1);
  const one = a.local(null, note(0));
  const two = a.local(null, note(200));
  const shape = newShape("connector", [0, 0], [0, 0], 1);
  shape.ends = [one.obj, two.obj];
  const link = a.local(null, { tag: "create", shape });
  expect(a.item(link.obj)).not.toBeNull();
  a.local(two.obj, set({ tag: "deleted", deleted: true }));
  expect(a.item(link.obj)).toBeNull();
});

test("a_clock_past_the_limit_is_refused_and_the_local_clock_keeps_counting", () => {
  const a = new Replica(0);
  const far = new Replica(1);
  far.clock = CLOCK_LIMIT + 2;
  const op = far.local(null, note(0));
  expect(a.apply(op)).toEqual({ tag: "refused" });
  expect(a.has(op.stamp)).toBe(false);
  const mine = a.local(null, note(1));
  expect(mine.stamp.clock).toBe(1);
});

test("the_kept_digest_follows_every_merge", () => {
  const a = new Replica(0);
  const b = new Replica(1);
  const empty = a.digest();
  const op = b.local(null, note(0));
  a.apply(op);
  expect(a.digest()).not.toBe(empty);
  expect(a.digest()).toBe(b.digest());
  const moved = b.local(op.obj, set({ tag: "pos", x: 5, y: 5 }));
  a.apply(moved);
  expect(a.digest()).toBe(b.digest());
});
