import { token } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
import { keyOf } from "./model";
import type { Item, ObjId, Point } from "./model";
import { NAMES } from "./session";
import type { Session } from "./session";
import { objectTint, peerTint } from "./labels";
import type { Gesture } from "./board_logic";
import { canvasFont } from "../../ui/Fonts";

const GRID = 40;

export interface Camera {
  center: Point;
  zoom: number;
  size: Point;
}

export interface RemoteCursor {
  name: string;
  color: number;
  cursor: Point | null;
}

export function cameraOf(s: Session, size: Point): Camera {
  return { center: s.camera, zoom: s.zoom, size };
}

export function toScreen(cam: Camera, p: Point): Point {
  return [(p[0] - cam.center[0]) * cam.zoom + cam.size[0] / 2, (p[1] - cam.center[1]) * cam.zoom + cam.size[1] / 2];
}

export function toWorld(cam: Camera, s: Point): Point {
  return [(s[0] - cam.size[0] / 2) / cam.zoom + cam.center[0], (s[1] - cam.size[1] / 2) / cam.zoom + cam.center[1]];
}

function centerOf(i: Item): Point {
  return [i.pos[0] + i.size[0] / 2, i.pos[1] + i.size[1] / 2];
}

function edgeToward(i: Item, from: Point): Point {
  const c = centerOf(i);
  const dx = from[0] - c[0];
  const dy = from[1] - c[1];
  const hw = i.size[0] / 2;
  const hh = i.size[1] / 2;
  const scale = Math.min(hw / Math.max(Math.abs(dx), 0.001), hh / Math.max(Math.abs(dy), 0.001), 1);
  return [c[0] + dx * scale, c[1] + dy * scale];
}

function roundRect(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
}

function polyline(cx: CanvasRenderingContext2D, points: Point[], width: number): void {
  cx.lineWidth = Math.max(width, 1);
  cx.lineCap = "round";
  cx.lineJoin = "round";
  cx.beginPath();
  points.forEach(([x, y], k) => (k === 0 ? cx.moveTo(x, y) : cx.lineTo(x, y)));
  cx.stroke();
}

function arrow(cx: CanvasRenderingContext2D, from: Point, to: Point, width: number): void {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const head = (turn: number): Point => [to[0] - 10 * Math.cos(angle + turn), to[1] - 10 * Math.sin(angle + turn)];
  const l = head(0.45);
  const r = head(-0.45);
  cx.lineWidth = width;
  cx.beginPath();
  cx.moveTo(from[0], from[1]);
  cx.lineTo(to[0], to[1]);
  cx.stroke();
  cx.beginPath();
  cx.moveTo(to[0], to[1]);
  cx.lineTo(l[0], l[1]);
  cx.lineTo(r[0], r[1]);
  cx.closePath();
  cx.fill();
}

function pointer(cx: CanvasRenderingContext2D, s: Point, tint: string, bg: string, label: string): void {
  cx.fillStyle = tint;
  cx.beginPath();
  cx.moveTo(s[0], s[1]);
  cx.lineTo(s[0] + 4, s[1] + 15);
  cx.lineTo(s[0] + 7.5, s[1] + 9);
  cx.lineTo(s[0] + 14, s[1] + 8);
  cx.closePath();
  cx.fill();
  const width = 10 + [...label].length * 7;
  roundRect(cx, s[0] + 10, s[1] + 14, width, 18, 9);
  cx.fill();
  cx.font = canvasFont(12);
  cx.textAlign = "left";
  cx.textBaseline = "middle";
  cx.fillStyle = bg;
  cx.fillText(label, s[0] + 15, s[1] + 23);
}

function drawItem(cx: CanvasRenderingContext2D, item: Item, cam: Camera, selected: boolean): void {
  const tint = objectTint(item.color);
  const at = toScreen(cam, item.pos);
  const w = item.size[0] * cam.zoom;
  const h = item.size[1] * cam.zoom;
  cx.fillStyle = tint;
  cx.strokeStyle = tint;
  cx.lineWidth = 2;
  if (item.kind === "note") {
    cx.fillStyle = token("card");
    roundRect(cx, at[0], at[1], w, h, 6 * cam.zoom);
    cx.fill();
    cx.globalAlpha = 0.28;
    cx.fillStyle = tint;
    roundRect(cx, at[0], at[1], w, h, 6 * cam.zoom);
    cx.fill();
    cx.globalAlpha = 1;
    cx.lineWidth = 1.5;
    roundRect(cx, at[0], at[1], w, h, 6 * cam.zoom);
    cx.stroke();
    cx.font = canvasFont(Math.max(12 * cam.zoom, 7));
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillStyle = token("foreground");
    cx.fillText(item.text, at[0] + w / 2, at[1] + h / 2, Math.max(w - 8, 0));
  } else if (item.kind === "rect") {
    cx.globalAlpha = 0.16;
    cx.fillRect(at[0], at[1], w, h);
    cx.globalAlpha = 1;
    cx.strokeRect(at[0], at[1], w, h);
  } else if (item.kind === "ellipse") {
    const c = toScreen(cam, centerOf(item));
    cx.globalAlpha = 0.16;
    cx.beginPath();
    cx.ellipse(c[0], c[1], w / 2, h / 2, 0, 0, Math.PI * 2);
    cx.fill();
    cx.globalAlpha = 1;
    cx.stroke();
  } else if (item.kind === "stroke") {
    const mx = Math.max(1, ...item.points.map((p) => p[0]));
    const my = Math.max(1, ...item.points.map((p) => p[1]));
    const sx = item.size[0] / mx;
    const sy = item.size[1] / my;
    polyline(cx, item.points.map((q) => toScreen(cam, [item.pos[0] + q[0] * sx, item.pos[1] + q[1] * sy])), 3 * cam.zoom);
  }
  if (selected) {
    const ring = toScreen(cam, [item.pos[0] - 5 / cam.zoom, item.pos[1] - 5 / cam.zoom]);
    cx.strokeStyle = token("primary");
    cx.lineWidth = 1.5;
    cx.setLineDash([5, 4]);
    cx.strokeRect(ring[0], ring[1], (item.size[0] + 10 / cam.zoom) * cam.zoom, (item.size[1] + 10 / cam.zoom) * cam.zoom);
    cx.setLineDash([]);
  }
}

export function paintScene(
  cx: CanvasRenderingContext2D,
  s: Session,
  size: Point,
  gesture: Gesture | null,
  remotes: RemoteCursor[],
): void {
  cx.clearRect(0, 0, size[0], size[1]);
  if (size[0] <= 0) return;
  const cam = cameraOf(s, size);
  cx.fillStyle = token("border");
  const [w0, h0] = toWorld(cam, [0, 0]);
  const [w1, h1] = toWorld(cam, size);
  for (let gx = Math.floor(w0 / GRID) * GRID; gx <= w1; gx += GRID) {
    for (let gy = Math.floor(h0 / GRID) * GRID; gy <= h1; gy += GRID) {
      const [sx, sy] = toScreen(cam, [gx, gy]);
      cx.fillRect(sx - 1, sy - 1, 2, 2);
    }
  }
  const items = s.me().items().map((i): Item => {
    if (gesture && gesture.tool === "move" && gesture.hit === i.id) {
      return { ...i, pos: [i.pos[0] + gesture.delta[0], i.pos[1] + gesture.delta[1]] };
    }
    return i;
  });
  const byId = new Map(items.map((i) => [keyOf(i.id), i]));
  for (const item of items) {
    if (item.kind !== "connector" || item.ends === null) continue;
    const a = byId.get(keyOf(item.ends[0]));
    const b = byId.get(keyOf(item.ends[1]));
    if (!a || !b) continue;
    const tint = objectTint(item.color);
    cx.strokeStyle = tint;
    cx.fillStyle = tint;
    arrow(cx, toScreen(cam, edgeToward(a, centerOf(b))), toScreen(cam, edgeToward(b, centerOf(a))), 2);
  }
  for (const item of items) {
    if (item.kind !== "connector") drawItem(cx, item, cam, s.selected !== null && keyOf(s.selected) === keyOf(item.id));
  }
  if (gesture) previewGesture(cx, items, gesture, cam);
  const bg = token("background");
  s.cursors.forEach((cursor, peer) => {
    if (peer > 0 && cursor) pointer(cx, toScreen(cam, cursor), peerTint(peer), bg, NAMES[peer]);
  });
  for (const r of remotes) {
    if (r.cursor) pointer(cx, toScreen(cam, r.cursor), peerTint(r.color), bg, r.name);
  }
}

function previewGesture(cx: CanvasRenderingContext2D, items: Item[], g: Gesture, cam: Camera): void {
  const accent = token("primary");
  cx.strokeStyle = accent;
  cx.fillStyle = accent;
  if (g.tool === "pen") {
    polyline(cx, g.points.map((q) => toScreen(cam, q)), 3 * cam.zoom);
  } else if ((g.tool === "rect" || g.tool === "ellipse") && g.moved) {
    const a = toScreen(cam, g.start);
    const b = toScreen(cam, g.now);
    cx.setLineDash([4, 4]);
    cx.lineWidth = 1.5;
    cx.strokeStyle = token("muted-foreground");
    cx.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
    cx.setLineDash([]);
  } else if (g.tool === "connect" && g.hit !== null) {
    const from = items.find((i) => keyOf(i.id) === keyOf(g.hit as ObjId));
    if (from) arrow(cx, toScreen(cam, centerOf(from)), toScreen(cam, g.now), 1.5);
  }
}
