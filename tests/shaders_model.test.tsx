import { expect, test } from "nsh/test";
import { DEMOS, UNIFORM_NAMES, withUniforms } from "../src/showcase/shaders/demos";
import { Shaders } from "starter-native";
import { CUBE, ICOSAHEDRON, MODELS, PYRAMID, extent, parse } from "../src/showcase/shaders/obj";
import type { Mesh } from "../src/showcase/shaders/obj";
import { project } from "../src/showcase/shaders/render";
import type { Camera } from "../src/showcase/shaders/render";

const cam = (yaw: number, pitch: number, distance = 4): Camera => ({ yaw, pitch, distance });

function meshOf(source: string): Mesh {
  const parsed = parse(source);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.mesh;
}

test("every_demo_compiles_with_the_shared_uniforms", () => {
  for (const demo of DEMOS) {
    let at = 0;
    for (const name of UNIFORM_NAMES) {
      const found = demo.source.indexOf(name + ":", at);
      expect(found >= 0).toBe(true);
      at = found;
    }
    expect(demo.source.includes("fn shade(uv: vec2f) -> vec4f")).toBe(true);
    expect(demo.source.includes("nsh.time")).toBe(false);
  }
});

test("the_extent_spans_every_axis", () => {
  expect(extent(meshOf(CUBE))).toEqual([2, 2, 2]);
  expect(extent(meshOf(PYRAMID))).toEqual([2, 2, 2]);
  expect(extent({ vertices: [], triangles: [] })).toEqual([0, 0, 0]);
});

test("quads_fan_into_triangles", () => {
  const cube = meshOf(CUBE);
  expect(cube.vertices.length).toBe(8);
  expect(cube.triangles.length).toBe(12);
  expect(cube.triangles[0]).toEqual([4, 5, 6]);
  expect(cube.triangles[1]).toEqual([4, 6, 7]);
});

test("slashed_and_negative_indexes_resolve", () => {
  const mesh = meshOf("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1/1/1 2//1 -1\n");
  expect(mesh.triangles).toEqual([[0, 1, 2]]);
});

test("bad_input_names_its_line", () => {
  expect(parse("v 0 0 0\nf 1 2 3\n")).toEqual({ ok: false, error: "line 2: a face names a vertex that does not exist" });
  expect(parse("v 0 x 0\n")).toEqual({ ok: false, error: "line 1: a vertex needs numbers" });
  expect(parse("v 0 0\n")).toEqual({ ok: false, error: "line 1: a vertex needs three numbers" });
  expect(parse("v 0 0 0\n")).toEqual({ ok: false, error: "no faces" });
});

test("every_built_in_model_winds_outward", () => {
  for (const [name, source] of MODELS) {
    const mesh = meshOf(source);
    const n = mesh.vertices.length;
    const centroid = mesh.vertices.reduce(
      (c, v) => [c[0] + v[0] / n, c[1] + v[1] / n, c[2] + v[2] / n],
      [0, 0, 0],
    );
    for (const t of mesh.triangles) {
      const pts = t.map((i) => mesh.vertices[i] ?? [0, 0, 0]);
      const a = pts[0] ?? [0, 0, 0];
      const b = pts[1] ?? [0, 0, 0];
      const c = pts[2] ?? [0, 0, 0];
      const u = [0, 1, 2].map((k) => (b[k] ?? 0) - (a[k] ?? 0));
      const v = [0, 1, 2].map((k) => (c[k] ?? 0) - (a[k] ?? 0));
      const normal = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      const out = [0, 1, 2].map((k) => (a[k] ?? 0) - (centroid[k] ?? 0));
      const dot = normal.reduce((s, x, k) => s + x * (out[k] ?? 0), 0);
      expect(dot > 0).toBe(true);
    }
    expect(name.length > 0).toBe(true);
  }
});

test("a_cube_seen_from_a_corner_shows_three_sides", () => {
  const cube = meshOf(CUBE);
  const faces = project(cube, cam(0.6, 0.5), 400, 300, true);
  expect(faces.length).toBe(6);
  expect(faces.every((f) => f.front)).toBe(true);
  expect(project(cube, cam(0.6, 0.5), 400, 300, false).length).toBe(12);
});

test("head_on_a_cube_shows_one_side_centered", () => {
  const faces = project(meshOf(CUBE), cam(0, 0), 400, 400, true);
  expect(faces.length).toBe(2);
  const xs = faces.flatMap((f) => f.points.map((p) => p[0]));
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  expect(Math.abs(mid - 200) < 0.01).toBe(true);
});

test("faces_are_sorted_far_to_near", () => {
  const faces = project(meshOf(ICOSAHEDRON), cam(1.1, -0.3), 300, 300, false);
  expect(faces.every((f, i) => i === 0 || (faces[i - 1]?.depth ?? 0) >= f.depth)).toBe(true);
  expect(faces[0]?.front).toBe(false);
  expect(faces[faces.length - 1]?.front).toBe(true);
});

test("moving_closer_draws_the_model_larger", () => {
  const cube = meshOf(CUBE);
  const width = (distance: number): number => {
    const xs = project(cube, cam(0.3, 0.2, distance), 400, 400, true).flatMap((f) => f.points.map((p) => p[0]));
    return Math.max(...xs) - Math.min(...xs);
  };
  expect(width(3) > width(6)).toBe(true);
});

test("faces_toward_the_light_are_brighter", () => {
  const faces = project(meshOf(CUBE), cam(0, 0), 400, 400, false);
  const front = Math.max(...faces.filter((f) => f.front).map((f) => f.light));
  const back = Math.min(...faces.filter((f) => !f.front).map((f) => f.light));
  expect(front > back).toBe(true);
  expect(faces.every((f) => f.light >= 0.25 && f.light <= 1)).toBe(true);
});

test("a_broken_body_is_reported", () => {
  const broken = Shaders.check(withUniforms("fn shade(uv: vec2f) -> vec4f { return 1; }"));
  expect(broken !== null).toBe(true);
  for (const demo of DEMOS) expect(Shaders.check(demo.source) === null).toBe(true);
});
