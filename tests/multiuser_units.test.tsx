import { expect, test } from "nsh/test";
import { Network, ME } from "../src/showcase/multiuser/net";
import { Session } from "../src/showcase/multiuser/session";
import { hitTest, shapeBetween, strokeOf } from "../src/showcase/multiuser/board_logic";
import { backoffMs } from "../src/showcase/multiuser/live";
import { decode, encode } from "../src/showcase/multiuser/wire";
import { Replica } from "../src/showcase/multiuser/model";
import type { Op } from "../src/showcase/multiuser/model";

function op(): Op {
  return new Replica(ME).local(null, { tag: "set", field: { tag: "color", color: 1 } });
}

test("a_packet_arrives_after_the_latency", () => {
  const net = new Network(7);
  net.latencyMs = 100;
  net.send(0, ME, 1, { tag: "op", op: op() });
  expect(net.deliver(70)).toHaveLength(0);
  expect(net.deliver(130)).toHaveLength(1);
  expect(net.opsPending()).toBe(0);
});

test("offline_queues_and_reconnect_replays", () => {
  const net = new Network(7);
  net.setOffline(0, true);
  net.send(0, ME, 1, { tag: "op", op: op() });
  net.send(0, 2, ME, { tag: "op", op: op() });
  net.send(0, 2, ME, { tag: "cursor", x: 1, y: 1 });
  expect([net.outboxLen(), net.heldLen()]).toEqual([1, 1]);
  expect(net.deliver(10_000)).toHaveLength(0);
  net.setOffline(10_000, false);
  expect(net.deliver(20_000)).toHaveLength(2);
  expect(net.stats.replayed).toBe(2);
});

test("dropped_ops_are_resent_until_they_arrive", () => {
  const net = new Network(3);
  net.dropPct = 60;
  for (let i = 0; i < 20; i++) net.send(0, ME, 1, { tag: "op", op: op() });
  let now = 0;
  while (net.opsPending() > 0 && now < 100_000) {
    now += 100;
    net.deliver(now);
  }
  expect(net.opsPending()).toBe(0);
  expect(net.stats.dropped).toBeGreaterThan(0);
  expect(net.stats.delivered).toBe(20 + net.stats.duplicated);
});

test("the_peers_edit_and_every_replica_converges_once_quiet", () => {
  const session = new Session();
  for (let i = 0; i < 600; i++) session.tick();
  expect(session.me().opsSeen()).toBeGreaterThan(20);
  session.live = false;
  session.net.dropPct = 0;
  for (let i = 0; i < 50; i++) session.tick();
  expect(session.agreed()).toBe(true);
});

test("drops_and_an_offline_spell_still_converge", () => {
  const session = new Session();
  session.net.dropPct = 30;
  session.net.latencyMs = 400;
  session.setOffline(true);
  for (let i = 0; i < 200; i++) session.tick();
  expect(session.agreed()).toBe(false);
  session.setOffline(false);
  session.live = false;
  for (let i = 0; i < 200; i++) session.tick();
  expect(session.agreed()).toBe(true);
  expect(session.net.stats.dropped).toBeGreaterThan(0);
});

test("an_op_survives_the_wire_unchanged", () => {
  const replica = new Replica(2);
  replica.site = 0xabc;
  const create = replica.local(null, { tag: "create", shape: { ...shapeBetween("stroke", [1.5, -2], [10, 4], false), points: [[0, 1], [2, 3]] } });
  const edit = replica.local(create.obj, { tag: "set", field: { tag: "text", text: "hi" } });
  for (const sent of [create, edit]) {
    const parsed = JSON.parse(encode({ type: "op", op: sent })) as { type: string; op: Op };
    expect(parsed.type).toBe("op");
    const echoed = JSON.stringify({ type: "op", from: "x", op: parsed.op });
    expect(decode(echoed)).toEqual({ type: "op", from: "x", op: sent });
  }
});

test("the_envelope_matches_the_server", () => {
  expect(encode({ type: "join", peer: { id: "00000abc", name: "Guest", color: 1 } })).toBe(
    '{"type":"join","peer":{"id":"00000abc","name":"Guest","color":1}}',
  );
  expect(JSON.parse(encode({ type: "cursor", x: 1, y: 2.5 }))).toEqual({ type: "cursor", x: 1, y: 2.5 });
  expect(decode('{"type":"left","id":"a"}')).toEqual({ type: "left", id: "a" });
  expect(decode('{"type":"later_feature"}')).toBeNull();
});

test("a_bad_op_in_the_log_is_skipped_not_fatal", () => {
  const good = op();
  const welcome = JSON.stringify({ type: "welcome", peers: [], ops: [{}, good, 5] });
  expect(decode(welcome)).toEqual({ type: "welcome", peers: [], ops: [good] });
});

test("a_pen_stroke_is_stored_relative_to_its_box", () => {
  const s = strokeOf([[10, 20], [30, 5]]);
  expect([s.pos, s.size]).toEqual([[10, 5], [20, 15]]);
  expect(s.points).toEqual([[0, 15], [20, 0]]);
});

test("a_tap_makes_the_default_size_around_the_point_and_a_drag_its_box", () => {
  const tapped = shapeBetween("rect", [0, 0], [0, 0], false);
  expect([tapped.pos, tapped.size]).toEqual([[-60, -40], [120, 80]]);
  const dragged = shapeBetween("ellipse", [50, 40], [10, 0], true);
  expect([dragged.pos, dragged.size]).toEqual([[10, 0], [40, 40]]);
});

test("the_hit_test_takes_the_topmost_and_skips_an_ellipse_corner", () => {
  const s = new Session();
  const a = s.act(null, { tag: "create", shape: shapeBetween("rect", [0, 0], [0, 0], false) });
  const b = s.act(null, { tag: "create", shape: shapeBetween("ellipse", [0, 0], [0, 0], false) });
  const items = s.me().items();
  expect(hitTest(items, [0, 0])).toEqual(b);
  expect(hitTest(items, [-58, -38])).toEqual(a);
});

test("the_backoff_doubles_up_to_its_cap", () => {
  const waits = [1, 2, 3, 4, 5, 6, 7].map(backoffMs);
  expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 8000, 8000]);
});
