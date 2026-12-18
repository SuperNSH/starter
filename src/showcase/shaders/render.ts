import type { Mesh } from "./obj";

export type V3 = [number, number, number];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function normalize(a: V3): V3 {
  const l = Math.max(Math.sqrt(dot(a, a)), 1e-6);
  return [a[0] / l, a[1] / l, a[2] / l];
}

export interface Camera {
  yaw: number;
  pitch: number;
  distance: number;
}

export const PITCH_LIMIT = 1.45;

function eyeOf(cam: Camera): V3 {
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  return [cam.distance * cp * Math.sin(cam.yaw), cam.distance * sp, cam.distance * cp * Math.cos(cam.yaw)];
}

export interface Face {
  points: [[number, number], [number, number], [number, number]];
  light: number;
  depth: number;
  front: boolean;
}

export function normalized(mesh: Mesh): V3[] {
  const n = Math.max(mesh.vertices.length, 1);
  const c: V3 = [0, 0, 0];
  for (const v of mesh.vertices) {
    c[0] += v[0] / n;
    c[1] += v[1] / n;
    c[2] += v[2] / n;
  }
  const r = mesh.vertices.reduce((m, v) => {
    const d = sub(v, c);
    return Math.max(m, Math.sqrt(dot(d, d)));
  }, 1e-6);
  return mesh.vertices.map((v) => {
    const d = sub(v, c);
    return [d[0] / r, d[1] / r, d[2] / r];
  });
}

export function project(mesh: Mesh, cam: Camera, w: number, h: number, cull: boolean): Face[] {
  const verts = normalized(mesh);
  const eye = eyeOf(cam);
  const forward = normalize(sub([0, 0, 0], eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const light = normalize([
    -forward[0] + 0.6 * up[0] + 0.4 * right[0],
    -forward[1] + 0.6 * up[1] + 0.4 * right[1],
    -forward[2] + 0.6 * up[2] + 0.4 * right[2],
  ]);
  const focal = (0.5 * Math.min(w, h)) / Math.tan(0.5);
  const toView = (p: V3): V3 => {
    const d = sub(p, eye);
    return [dot(d, right), dot(d, up), dot(d, forward)];
  };
  const faces: Face[] = [];
  for (const t of mesh.triangles) {
    const a = verts[t[0]];
    const b = verts[t[1]];
    const c = verts[t[2]];
    if (!a || !b || !c) continue;
    const normal = normalize(cross(sub(b, a), sub(c, a)));
    const front = dot(normal, sub(eye, a)) > 0;
    if (cull && !front) continue;
    const view = [a, b, c].map(toView) as V3[];
    if (view.some((v) => (v[2] ?? 0) <= 0.05)) continue;
    const points = view.map((v) => [w / 2 + ((v[0] ?? 0) / (v[2] ?? 1)) * focal, h / 2 - ((v[1] ?? 0) / (v[2] ?? 1)) * focal]);
    faces.push({
      points: [points[0] as [number, number], points[1] as [number, number], points[2] as [number, number]],
      light: 0.25 + 0.75 * Math.max(dot(normal, light), 0),
      depth: ((view[0]?.[2] ?? 0) + (view[1]?.[2] ?? 0) + (view[2]?.[2] ?? 0)) / 3,
      front,
    });
  }
  return faces.sort((p, q) => q.depth - p.depth);
}
