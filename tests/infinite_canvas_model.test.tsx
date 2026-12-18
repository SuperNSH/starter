import { expect, test } from "nsh/test";
import { Board, SIZES, thousands } from "../src/showcase/infinite_canvas/content";
import { GridIndex } from "../src/showcase/infinite_canvas/index";
import { densityOf, projectionFor, projectionOf, project, unproject } from "../src/showcase/infinite_canvas/minimap";
import { zoomLabel } from "../src/showcase/infinite_canvas/perf";
import { clip } from "../src/showcase/infinite_canvas/draw";
import { wheelEffect } from "../src/showcase/infinite_canvas/board";
import {
  ZOOM_MAX,
  ZOOM_MIN,
  camCenter,
  centeredCam,
  containsPoint,
  fitCam,
  fromCorners,
  gridStep,
  intersects,
  lodAt,
  panned,
  rect,
  toScreen,
  toWorld,
  toward,
  union,
  visibleRect,
  zoomedAt,
} from "../src/store/viewport";
import type { Vec } from "../src/store/viewport";

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-3;
const nearVec = (a: Vec, b: Vec): boolean => near(a[0], b[0]) && near(a[1], b[1]);

test("screen_and_world_round_trip", () => {
  const cam = { x: -120, y: 40, zoom: 2.5 };
  const s = toScreen(cam, toWorld(cam, [300, 200]));
  expect(nearVec(s, [300, 200])).toBe(true);
});

test("zoom_keeps_the_point_under_the_pointer", () => {
  const cam = { x: 10, y: 20, zoom: 1 };
  const at: Vec = [250, 90];
  const before = toWorld(cam, at);
  const after = zoomedAt(cam, at, 3);
  expect(nearVec(toWorld(after, at), before)).toBe(true);
  expect(near(after.zoom, 3)).toBe(true);
});

test("zoom_clamps_to_the_limits", () => {
  const cam = { x: 0, y: 0, zoom: 1 };
  expect(near(zoomedAt(cam, [0, 0], 100).zoom, ZOOM_MAX)).toBe(true);
  expect(near(zoomedAt(cam, [0, 0], 0.0001).zoom, ZOOM_MIN)).toBe(true);
});

test("a_pan_moves_the_world_with_the_finger", () => {
  const cam = { x: 0, y: 0, zoom: 2 };
  expect(nearVec(toScreen(panned(cam, [40, -20]), [0, 0]), [40, -20])).toBe(true);
});

test("fit_shows_the_whole_rect_centered", () => {
  const world = rect(-500, -100, 1000, 200);
  const cam = fitCam(world, [800, 600], 20);
  expect(near(cam.zoom, 760 / 1000)).toBe(true);
  expect(nearVec(camCenter(cam, [800, 600]), [0, 0])).toBe(true);
  const seen = visibleRect(cam, [800, 600]);
  expect(seen.x <= world.x && seen.x + seen.w >= world.x + world.w).toBe(true);
});

test("a_flight_starts_and_ends_on_its_cameras", () => {
  const size: Vec = [800, 600];
  const a = centeredCam([0, 0], 1, size);
  const b = centeredCam([5000, 2000], 2, size);
  expect(near(toward(a, b, 0, size).zoom, 1)).toBe(true);
  const end = toward(a, b, 1, size);
  expect(near(end.zoom, 2)).toBe(true);
  expect(nearVec(camCenter(end, size), [5000, 2000])).toBe(true);
  expect(toward(a, b, 0.5, size).zoom < 1).toBe(true);
});

test("lod_follows_the_zoom", () => {
  expect(lodAt(0.1)).toBe("dots");
  expect(lodAt(0.4)).toBe("titles");
  expect(lodAt(1)).toBe("cards");
});

test("the_grid_keeps_its_lines_apart_at_every_zoom", () => {
  for (const zoom of [0.02, 0.05, 0.1, 0.3, 1, 2, 8]) {
    const gap = gridStep(zoom) * zoom;
    expect(gap >= 24 && gap < 96).toBe(true);
  }
  expect(gridStep(0.1) > gridStep(1)).toBe(true);
});

test("rects_intersect_and_contain", () => {
  const a = rect(0, 0, 10, 10);
  expect(intersects(a, rect(5, 5, 10, 10))).toBe(true);
  expect(intersects(a, rect(11, 0, 2, 2))).toBe(false);
  expect(intersects(a, rect(10, 0, 2, 2))).toBe(true);
  expect(containsPoint(a, [10, 0]) && !containsPoint(a, [10.1, 0])).toBe(true);
  expect(fromCorners([4, 9], [1, 2])).toEqual(rect(1, 2, 3, 7));
  expect(union(a, rect(20, -5, 1, 1))).toEqual(rect(0, -5, 21, 15));
});

test("a_rename_keeps_the_layout_stamp_and_a_move_changes_it", () => {
  const board = Board.generate(1000);
  const before = board.layout;
  board.rename(3, "Renamed");
  expect(board.layout).toBe(before);
  board.translate(3, [10, 0]);
  expect(board.layout !== before).toBe(true);
  expect(Board.generate(1000).layout !== board.layout).toBe(true);
});

test("a_size_gives_that_many_notes_the_same_every_time", () => {
  for (const size of SIZES) {
    const board = Board.generate(size);
    expect(board.length).toBe(size);
    expect([...board.iter()].length).toBe(size);
  }
  const a = Board.generate(1000);
  const b = Board.generate(1000);
  expect(a.get(123)).toEqual(b.get(123));
  expect(a.edges).toEqual(b.edges);
});

test("notes_vary_and_connectors_join_live_notes", () => {
  const board = Board.generate(1000);
  const tints = new Set([...board.iter()].map(([, n]) => n.tint));
  expect(tints.size).toBe(5);
  expect(board.edges.length > 200).toBe(true);
  expect(board.edges.every(([a, b]) => board.get(a) !== undefined && board.get(b) !== undefined)).toBe(true);
  expect(board.clusters.length > 10).toBe(true);
});

test("a_cluster_is_framed_where_its_notes_are_now", () => {
  const board = Board.generate(SIZES[0] ?? 1000);
  const span = board.clusters[0];
  if (!span) throw new Error("the first cluster exists");
  const ids = Array.from({ length: span.end - span.start }, (_, i) => span.start + i);
  const before = board.clusterBounds(0);
  if (!before) throw new Error("the cluster has notes");
  for (const id of ids) board.translate(id, [500, 0]);
  const moved = board.clusterBounds(0);
  expect(moved?.x).toBe(before.x + 500);
  board.delete(ids);
  expect(board.clusterBounds(0)).toBeUndefined();
});

test("the_origin_is_clear_so_a_drag_there_pans", () => {
  for (const size of SIZES) expect(Board.generate(size).hit([0, 0])).toBeNull();
});

test("the_index_follows_moves_and_deletes", () => {
  const board = Board.generate(1000);
  const n = board.get(10);
  if (!n) throw new Error("note 10 exists");
  const inside: Vec = [n.x + 5, n.y + 5];
  expect(board.hit(inside)).toBe(10);
  board.translate(10, [1e6, 0]);
  expect(board.hit(inside) === 10).toBe(false);
  expect(board.hit([inside[0] + 1e6, inside[1]])).toBe(10);
  board.delete([10]);
  expect(board.length).toBe(999);
  expect(board.hit([inside[0] + 1e6, inside[1]])).toBeNull();
  expect(board.edges.every(([a, b]) => a !== 10 && b !== 10)).toBe(true);
});

test("culling_returns_only_what_the_rect_touches", () => {
  const board = Board.generate(5000);
  const view = rect(-600, -400, 1200, 800);
  const seen = board.within(view);
  expect(seen.length > 0 && seen.length < 200).toBe(true);
  const brute = [...board.iter()].filter(([, n]) => intersects(rect(n.x, n.y, n.w, n.h), view)).map(([id]) => id);
  expect(seen).toEqual(brute);
});

test("an_added_note_is_found_where_it_was_put", () => {
  const board = Board.generate(1000);
  const id = board.add([50000, 50000]);
  expect(board.hit([50000, 50000])).toBe(id);
  expect(board.length).toBe(1001);
});

test("thousands_groups_digits", () => {
  expect(thousands(7)).toBe("7");
  expect(thousands(1000)).toBe("1,000");
  expect(thousands(20000)).toBe("20,000");
  expect(thousands(1234567)).toBe("1,234,567");
});

test("a_query_finds_what_overlaps_and_skips_the_rest", () => {
  const ix = new GridIndex();
  ix.insert(0, rect(10, 10, 100, 80));
  ix.insert(1, rect(5000, 5000, 100, 80));
  ix.insert(2, rect(500, 500, 40, 40));
  expect(ix.query(rect(0, 0, 600, 600))).toEqual([0, 2]);
  expect(ix.query(rect(4900, 4900, 50, 50))).toEqual([1]);
  expect(ix.query(rect(-1e7, -1e7, 2e7, 2e7))).toEqual([0, 1, 2]);
});

test("remove_takes_an_id_out_of_every_bucket", () => {
  const ix = new GridIndex();
  const r = rect(500, 500, 40, 40);
  ix.insert(7, r);
  ix.remove(7, r);
  expect(ix.query(rect(0, 0, 2000, 2000))).toEqual([]);
});

test("a_hit_picks_the_topmost_note_under_the_point", () => {
  const rects = [rect(0, 0, 100, 100), rect(50, 50, 100, 100)];
  const ix = new GridIndex();
  rects.forEach((r, i) => ix.insert(i, r));
  const rectOf = (id: number) => rects[id];
  expect(ix.hit([60, 60], rectOf)).toBe(1);
  expect(ix.hit([10, 10], rectOf)).toBe(0);
  expect(ix.hit([300, 300], rectOf)).toBeNull();
});

test("projection_round_trips_and_fits_the_frame", () => {
  const proj = projectionFor(rect(-1000, -500, 4000, 1000), [200, 120]);
  const m = project(proj, [1500, 250]);
  expect(nearVec(unproject(proj, m), [1500, 250])).toBe(true);
  const tl = project(proj, [-1000, -500]);
  const br = project(proj, [3000, 500]);
  expect(tl[0] >= 6 - 0.01 && br[0] <= 200 - 6 + 0.01).toBe(true);
  expect(tl[1] >= 0 && br[1] <= 120).toBe(true);
});

test("density_counts_every_note_once", () => {
  const d = densityOf(Board.generate(1000));
  expect(d.counts.reduce((sum, n) => sum + n, 0)).toBe(1000);
  expect(d.max > 0).toBe(true);
});

test("the_map_world_grows_to_hold_a_far_view", () => {
  const d = densityOf(Board.generate(1000));
  const cam = centeredCam([1e6, 1e6], 1, [800, 600]);
  const proj = projectionOf(d, cam, [800, 600], [192, 128]);
  const m = project(proj, [1e6, 1e6]);
  expect(m[0] <= 192 && m[1] <= 128).toBe(true);
});

test("zoom_prints_as_a_whole_percent", () => {
  expect(zoomLabel(1)).toBe("100%");
  expect(zoomLabel(1.25)).toBe("125%");
  expect(zoomLabel(0.05)).toBe("5%");
});

test("clip_keeps_short_text_and_ellipsizes_long", () => {
  expect(clip("Quiet harbor", 200, 14)).toBe("Quiet harbor");
  const cut = clip("A rather long title for a note", 60, 10);
  expect(cut.endsWith("…") && Array.from(cut).length <= 10).toBe(true);
});

test("a_mouse_wheel_pans_unless_a_zoom_key_is_held", () => {
  expect(wheelEffect([0, 1], true, false)).toEqual({ kind: "pan", by: [-0, -40] });
  const zoomed = wheelEffect([0, 1], true, true);
  expect(zoomed.kind === "zoom" && zoomed.factor < 1).toBe(true);
});
