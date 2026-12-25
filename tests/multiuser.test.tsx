import { beforeEach, expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { hostCall, hub } from "./multiuser_hub";

const PAGE = "./multiuser_app.tsx";

beforeEach(() => hub.reset());

async function start(width = 1024): Promise<App> {
  const app = await open(PAGE, {
    platform: "macos",
    width,
    height: 2400,
    clock: {},
    modules: { nsh: { "host.call": hostCall } },
  });
  await app.waitFor("id:mu-board");
  return app;
}

async function quiet(): Promise<App> {
  const app = await start();
  await app.press("role:switch[Demo peers live]");
  return app;
}

async function runFor(app: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) {
    await app.clock!.runFor(Math.min(250, left));
  }
}

async function bothRun(a: App, b: App, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 100) {
    await runFor(a, 100);
    await runFor(b, 100);
  }
}

async function dragBoard(app: App, dx: number, dy: number): Promise<void> {
  await app.drag("id:mu-board", { x: dx, y: dy });
}

function textWith(app: App, prefix: string): string {
  return app.texts().find((t) => t.startsWith(prefix)) ?? "";
}

async function joined(room: string, name: string): Promise<App> {
  const app = await quiet();
  await app.press("role:switch[Live mode]");
  await app.clear("id:mu-live-url");
  await app.type("id:mu-live-url", `ws://127.0.0.1:8787/room/${room}`);
  await app.clear("id:mu-live-name");
  await app.type("id:mu-live-name", name);
  await app.press("label:Connect to server");
  await app.waitFor("text:/^Connected · /");
  return app;
}

test("the_page_opens_with_the_seeded_board_and_everyone_present", async () => {
  const app = await start();
  await app.waitFor("text:A shared whiteboard with live peers, cursors and conflict-free edits.");
  await app.waitFor("text:/^4 objects · Select tool/");
  for (const name of ["You", "Ada", "Ben", "Cy"]) {
    await app.waitFor(`text:${name} · idle`);
  }
  await app.waitFor("text:All 4 replicas agree");
  await app.waitFor("text:No ops yet. Draw something, or wait for a peer.");
});

test("a_note_tap_adds_a_note_and_undo_takes_it_back", async () => {
  const app = await quiet();
  await app.press("label:Note tool");
  await dragBoard(app, 0, 0);
  await app.waitFor("text:/^5 objects · Note tool/");
  await app.waitFor("text:selected: note “New note” at -60, -40");
  await app.waitFor("text:You added a note “New note”");
  await app.waitFor("text:You · active");
  await app.press("label:Undo");
  await app.waitFor("text:/^4 objects/");
  await app.waitFor("text:You deleted a note");
});

test("the_move_tool_moves_by_world_units_and_undo_moves_back", async () => {
  const app = await quiet();
  await app.press("label:Rect tool");
  await dragBoard(app, 0, 0);
  await app.waitFor("text:selected: rect at -60, -40");
  await app.press("label:Move tool");
  await dragBoard(app, 40, 0);
  await app.waitFor("text:selected: rect at -10, -40");
  await app.waitFor("text:You moved a rect");
  await dragBoard(app, 40, 0);
  await app.waitFor("text:selected: rect at 40, -40");
  await app.press("label:Undo");
  await app.waitFor("text:selected: rect at -10, -40");
  await app.press("label:Undo");
  await app.waitFor("text:selected: rect at -60, -40");
});

test("the_inspector_edits_text_color_and_deletes", async () => {
  const app = await quiet();
  await app.press("label:Note tool");
  await dragBoard(app, 0, 0);
  await app.waitFor("id:mu-inspector");
  await app.clear("id:mu-note-text");
  await app.type("id:mu-note-text", "Agenda");
  await app.press("text:Apply text");
  await app.waitFor("text:selected: note “Agenda” at -60, -40");
  await app.waitFor("text:You wrote “Agenda” on a note");
  await app.press("label:Color 2");
  await app.waitFor("text:You recolored a note");
  await app.press("text:Larger");
  await app.waitFor("text:You resized a note");
  await app.press("label:Delete selected");
  await app.waitFor("text:/^4 objects/");
  await app.waitFor("text:selected: none");
});

test("the_pen_and_connector_make_ops_and_delete_leaves_a_tombstone", async () => {
  const app = await quiet();
  await app.press("label:Pen tool");
  await dragBoard(app, 60, 30);
  await app.waitFor("text:You added a stroke");
  await app.waitFor("text:/^5 objects/");
  await app.press("label:Note tool");
  await dragBoard(app, -1, -60);
  await app.press("label:Connect tool");
  await dragBoard(app, 0, -70);
  await app.waitFor("text:You added a connector");
  await app.waitFor("text:/^7 objects/");
  await app.press("label:Delete tool");
  await dragBoard(app, 0, 1);
  await app.waitFor("text:You deleted a stroke");
  await app.waitFor("text:/^5 objects/");
  await app.press("label:Undo");
  await app.waitFor("text:You restored a stroke");
  await app.waitFor("text:/^7 objects/");
});

test("the_demo_peers_draw_on_the_clock_and_their_ops_reach_the_log", async () => {
  const app = await start();
  await runFor(app, 12_000);
  await app.waitFor("id:mu-log >> text:/^(Ada|Ben|Cy) /");
  await app.waitFor("text:/^(Ada|Ben|Cy) · active$/");
  await app.press("role:switch[Demo peers live]");
  await runFor(app, 2000);
  await app.waitFor("text:All 4 replicas agree");
});

test("latency_delays_the_peers_copies_until_it_passes", async () => {
  const app = await quiet();
  await app.press("label:1500 ms");
  await app.waitFor("text:Latency 1500 ms");
  await app.press("label:Note tool");
  await dragBoard(app, 0, 0);
  await app.waitFor("text:Online · 3 messages in flight");
  await runFor(app, 900);
  await app.waitFor("text:3 of 4 replicas differ from yours · syncing");
  await runFor(app, 1200);
  await app.waitFor("text:All 4 replicas agree");
});

test("offline_edits_queue_and_merge_on_reconnect", async () => {
  const app = await quiet();
  await app.press("role:switch[Work offline]");
  await app.waitFor("text:Ada · unreachable");
  await app.press("label:Note tool");
  await dragBoard(app, 0, 0);
  await dragBoard(app, 0, 80);
  await app.waitFor("text:Offline · 2 local ops queued · 0 incoming held");
  await runFor(app, 3000);
  await app.waitFor("text:3 of 4 replicas differ from yours · syncing");
  await app.press("role:switch[Work offline]");
  await runFor(app, 500);
  await app.waitFor("text:All 4 replicas agree");
  await app.waitFor("text:/· 6 replayed$/");
});

test("packet_loss_is_resent_and_the_replicas_still_converge", async () => {
  const app = await quiet();
  await app.press("label:30 % loss");
  await app.waitFor("text:Packet loss 30 %");
  await app.press("label:Note tool");
  for (const y of [-160, -80, 0, 80, 160]) {
    await dragBoard(app, 0, y);
  }
  await runFor(app, 4000);
  await app.waitFor("text:All 4 replicas agree");
  const stats = textWith(app, "15 sent");
  expect(stats).not.toContain(" 0 dropped");
});

test("the_conflict_demo_resolves_the_same_way_everywhere", async () => {
  const app = await quiet();
  await app.press("text:Run conflict demo");
  await app.waitFor("text:/^Ada wrote “Ship Friday” \\(L\\d+·p1\\) while Ben wrote “Ship Monday”/");
  await app.waitFor("text:Resolving: the writes are still on their way to some replicas.");
  await runFor(app, 600);
  await app.waitFor("text:/^Resolved on every replica: “Ship (Friday|Monday)” wins/");
  const outcome = textWith(app, "Resolved on every replica");
  const winner = outcome.includes("Ship Friday") ? "Ship Friday" : "Ship Monday";
  await app.waitFor(`text:/^selected: note “${winner}” at /`);
  await app.waitFor("text:Ben recolored a note");
  await app.waitFor("text:Ada moved a note");
  await app.waitFor("text:All 4 replicas agree");
});

test("following_a_peer_moves_the_view_and_a_drag_stops_it", async () => {
  const app = await start();
  await runFor(app, 3000);
  await app.press("label:Follow Ada");
  await app.waitFor("text:/^Following Ada/");
  await runFor(app, 2000);
  const status = app.texts().find((t) => t.includes(" tool · view ")) ?? "";
  expect(status).not.toContain("view 0, 0");
  await dragBoard(app, 30, 0);
  await app.waitFor("text:Follow a peer to keep their cursor in view.");
});

test("the_page_works_at_phone_width", async () => {
  const app = await start(390);
  await app.waitFor("id:mu-board");
  await app.press("role:switch[Demo peers live]");
  await app.press("label:Ellipse tool");
  await dragBoard(app, 0, 0);
  await app.waitFor("text:selected: ellipse at -60, -40");
  await app.waitFor("text:You added an ellipse");
});

test("two_instances_in_one_room_see_each_others_edits_and_cursors", async () => {
  const ana = await joined("pair", "Ana");
  const bo = await joined("pair", "Bo");
  await bothRun(ana, bo, 300);
  await ana.waitFor("text:Connected · 1 other person in the room");
  await ana.waitFor("text:/^Bo · /");
  await ana.press("label:Note tool");
  await dragBoard(ana, 0, 0);
  await bothRun(ana, bo, 300);
  await bo.waitFor("text:Ana added a note “New note”");
  await bo.waitFor("text:/^5 objects/");
  await bo.waitFor("text:Ana · active · pointing at 0, 0");
  await bo.press("label:Delete tool");
  await dragBoard(bo, 0, 0);
  await bothRun(ana, bo, 300);
  await ana.waitFor("text:Bo deleted a note");
  await ana.waitFor("text:/^4 objects/");
});

test("a_late_joiner_catches_up_from_the_room_log", async () => {
  const ana = await joined("late", "Ana");
  await ana.press("label:Rect tool");
  await dragBoard(ana, 0, 0);
  await dragBoard(ana, 0, 80);
  await runFor(ana, 300);
  await ana.waitFor("text:0 queued · 2 sent · 0 received · 0 replayed");
  const cy = await joined("late", "Cy");
  await cy.waitFor("text:/^6 objects/");
  await cy.waitFor("text:/ · 2 received · /");
});

test("an_outage_queues_edits_backs_off_and_replays_them", async () => {
  const ana = await joined("outage", "Ana");
  hub.setDown("outage", true);
  await runFor(ana, 200);
  await ana.waitFor("text:/^Reconnecting in .* \\(attempt 1\\)/");
  await ana.press("label:Note tool");
  await dragBoard(ana, 0, 0);
  await dragBoard(ana, 0, 80);
  await ana.waitFor("text:/^2 queued · /");
  await runFor(ana, 700);
  await ana.waitFor("text:/\\(attempt 2\\) · connection refused$/");
  hub.setDown("outage", false);
  await runFor(ana, 1200);
  await ana.waitFor("text:/^Connected · /");
  await ana.waitFor("text:/^0 queued · 2 sent · 0 received · 2 replayed$/");
  const bo = await joined("outage", "Bo");
  await bo.waitFor("text:/^6 objects/");
});

test("a_host_missing_from_the_capabilities_is_refused", async () => {
  const app = await quiet();
  hub.denied = true;
  try {
    await app.press("role:switch[Live mode]");
    await app.press("label:Connect to server");
    await app.waitFor("text:/^Cannot connect: ws:.* is not granted: add its host to capabilities.network.hosts in nsh.json$/");
    await runFor(app, 1000);
    expect(app.shows("text:/^Cannot connect: ws:/")).toBe(true);
  } finally {
    hub.denied = false;
  }
});

test("work_offline_closes_the_live_socket_until_it_is_off", async () => {
  const ana = await joined("away", "Ana");
  const bo = await joined("away", "Bo");
  await bothRun(ana, bo, 200);
  await ana.press("role:switch[Work offline]");
  await bothRun(ana, bo, 200);
  await ana.waitFor("text:Working offline · edits wait for the room");
  await bo.waitFor("text:Connected · nobody else in the room yet");
  await ana.press("label:Note tool");
  await dragBoard(ana, 0, 0);
  await bothRun(ana, bo, 300);
  await ana.waitFor("text:/^1 queued · 0 sent · /");
  expect(bo.shows("text:/^4 objects/")).toBe(true);
  await ana.press("role:switch[Work offline]");
  await bothRun(ana, bo, 300);
  await ana.waitFor("text:/^Connected · /");
  await bothRun(ana, bo, 300);
  await bo.waitFor("text:/^5 objects/");
});

test("a_silent_server_is_dropped_and_a_stuck_join_times_out", async () => {
  const ana = await joined("silent", "Ana");
  for (let i = 0; i < 150; i++) {
    await runFor(ana, 100);
    expect(ana.shows("text:/^Connected · /")).toBe(true);
  }
  hub.setSilent("silent", true);
  await ticksUntil(ana, "text:/\\(attempt 1\\) · no answer from the server$/", 11_000);
  await ticksUntil(ana, "text:/\\(attempt 2\\) · timed out joining the room$/", 6000);
  hub.setSilent("silent", false);
  await runFor(ana, 2000);
  await ana.waitFor("text:/^Connected · /");
});

async function ticksUntil(app: App, sel: string, maxMs: number): Promise<void> {
  for (let elapsed = 0; elapsed < maxMs; elapsed += 100) {
    if (app.shows(sel)) return;
    await runFor(app, 100);
  }
  await app.waitFor(sel);
}

test("undo_leaves_a_newer_remote_edit_alone", async () => {
  const ana = await joined("undo", "Ana");
  const bo = await joined("undo", "Bo");
  await ana.press("label:Rect tool");
  await dragBoard(ana, 0, 0);
  await ana.press("label:Move tool");
  await dragBoard(ana, 40, 0);
  await ana.waitFor("text:selected: rect at -10, -40");
  await bothRun(ana, bo, 300);
  await bo.press("label:Move tool");
  await dragBoard(bo, 40, 0);
  await bothRun(ana, bo, 300);
  await ana.waitFor("text:selected: rect at 40, -40");
  await ana.press("label:Undo");
  await ana.waitFor("text:Not undone: someone changed it since");
  await runFor(ana, 300);
  expect(ana.shows("text:selected: rect at 40, -40")).toBe(true);
});

test("the_demo_peers_edits_stay_on_this_board", async () => {
  const ana = await joined("bots", "Ana");
  await ana.press("role:switch[Demo peers live]");
  await runFor(ana, 12_000);
  await ana.waitFor("id:mu-log >> text:/^(Ada|Ben|Cy) /");
  await ana.waitFor("text:0 queued · 0 sent · 0 received · 0 replayed");
  const bo = await joined("bots", "Bo");
  await bo.waitFor("text:/^4 objects/");
});

test("on_a_wide_window_the_panels_sit_beside_the_board", async () => {
  const app = await start(1280);
  await app.waitFor("id:mu-side");
  const board = app.layout("id:mu-board")!;
  const side = app.layout("id:mu-side")!;
  expect(side.x).toBeGreaterThan(board.x + board.width);
});
