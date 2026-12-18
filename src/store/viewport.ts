export const ZOOM_MIN = 0.01;
export const ZOOM_MAX = 8;

export type Vec = [number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export type Lod = "dots" | "titles" | "cards";

export const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
export const right = (r: Rect): number => r.x + r.w;
export const bottom = (r: Rect): number => r.y + r.h;
export const center = (r: Rect): Vec => [r.x + r.w / 2, r.y + r.h / 2];

export function fromCorners(a: Vec, b: Vec): Rect {
  return rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
}

export function containsPoint(r: Rect, p: Vec): boolean {
  return p[0] >= r.x && p[0] <= right(r) && p[1] >= r.y && p[1] <= bottom(r);
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.x <= right(b) && b.x <= right(a) && a.y <= bottom(b) && b.y <= bottom(a);
}

export function union(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return rect(x, y, Math.max(right(a), right(b)) - x, Math.max(bottom(a), bottom(b)) - y);
}

export function inflate(r: Rect, by: number): Rect {
  return rect(r.x - by, r.y - by, r.w + 2 * by, r.h + 2 * by);
}

export function lodAt(zoom: number): Lod {
  if (zoom < 0.22) return "dots";
  if (zoom < 0.6) return "titles";
  return "cards";
}

export function centeredCam(world: Vec, zoom: number, size: Vec): Camera {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  return { x: world[0] - size[0] / 2 / z, y: world[1] - size[1] / 2 / z, zoom: z };
}

export function toScreen(cam: Camera, w: Vec): Vec {
  return [(w[0] - cam.x) * cam.zoom, (w[1] - cam.y) * cam.zoom];
}

export function toWorld(cam: Camera, s: Vec): Vec {
  return [s[0] / cam.zoom + cam.x, s[1] / cam.zoom + cam.y];
}

export function camCenter(cam: Camera, size: Vec): Vec {
  return toWorld(cam, [size[0] / 2, size[1] / 2]);
}

export function visibleRect(cam: Camera, size: Vec): Rect {
  return rect(cam.x, cam.y, size[0] / cam.zoom, size[1] / cam.zoom);
}

export function panned(cam: Camera, d: Vec): Camera {
  return { ...cam, x: cam.x - d[0] / cam.zoom, y: cam.y - d[1] / cam.zoom };
}

export function zoomedAt(cam: Camera, at: Vec, factor: number): Camera {
  const anchor = toWorld(cam, at);
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.zoom * factor));
  return { x: anchor[0] - at[0] / zoom, y: anchor[1] - at[1] / zoom, zoom };
}

export function fitCam(world: Rect, size: Vec, margin: number): Camera {
  const room: Vec = [Math.max(size[0] - 2 * margin, 1), Math.max(size[1] - 2 * margin, 1)];
  const zoom = Math.min(room[0] / Math.max(world.w, 1), room[1] / Math.max(world.h, 1));
  return centeredCam(center(world), zoom, size);
}

export function toward(from: Camera, to: Camera, t0: number, size: Vec): Camera {
  const t = Math.min(1, Math.max(0, t0));
  const e = t * t * (3 - 2 * t);
  const a = camCenter(from, size);
  const b = camCenter(to, size);
  const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const span = Math.max(size[0], size[1]) / Math.min(from.zoom, to.zoom);
  const dip = 1 - 0.6 * (dist / (dist + span)) * Math.sin(Math.PI * t);
  const zoom = Math.exp(Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * e) * dip;
  return centeredCam([a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e], zoom, size);
}

export function gridStep(zoom: number): number {
  let step = 32;
  while (step * zoom < 24) step *= 4;
  while (step * zoom >= 96 && step > 2) step /= 4;
  return step;
}
