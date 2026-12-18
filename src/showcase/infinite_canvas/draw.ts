import { token } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
import { withAlpha } from "../../ui/Tokens";
import { Board, Note, noteRect } from "./content";
import { Camera, Lod, Rect, Vec, fromCorners, inflate, intersects, lodAt, gridStep, rect, toScreen, visibleRect } from "../../store/viewport";

export interface View {
  camera: Camera;
  size: Vec;
  selection: number[];
  band: Rect | null;
}

export interface Palette {
  card: string;
  foreground: string;
  muted: string;
  border: string;
  ring: string;
  shadow: string;
  tints: string[];
}

export function palette(): Palette {
  const card = token("card");
  const foreground = token("foreground");
  return {
    card,
    foreground,
    muted: token("muted-foreground"),
    border: token("border"),
    ring: token("ring"),
    shadow: withAlpha(foreground, 0.18),
    tints: [token("chart-1"), token("chart-2"), token("chart-3"), token("chart-4"), token("chart-5")],
  };
}

export function clip(s: string, max: number, fontPx: number): string {
  const chars = Array.from(s);
  const fits = Math.floor(max / (fontPx * 0.56));
  if (chars.length <= fits) return s;
  return chars.slice(0, Math.max(fits - 1, 0)).join("") + "…";
}

function grid(cx: CanvasRenderingContext2D, v: View, c: Palette): void {
  const cam = v.camera;
  const step = gridStep(cam.zoom);
  const seen = visibleRect(cam, v.size);
  const fade = Math.min(1, Math.max(0, (step * cam.zoom - 24) / 40));
  cx.lineWidth = 1;
  for (const major of [false, true]) {
    cx.strokeStyle = withAlpha(c.border, major ? 0.9 : 0.5 * fade);
    cx.beginPath();
    for (let k = Math.ceil(seen.x / step); k * step <= seen.x + seen.w; k++) {
      if ((k % 4 === 0) === major) {
        const x = (k * step - cam.x) * cam.zoom;
        cx.moveTo(x, 0);
        cx.lineTo(x, v.size[1]);
      }
    }
    for (let k = Math.ceil(seen.y / step); k * step <= seen.y + seen.h; k++) {
      if ((k % 4 === 0) === major) {
        const y = (k * step - cam.y) * cam.zoom;
        cx.moveTo(0, y);
        cx.lineTo(v.size[0], y);
      }
    }
    cx.stroke();
  }
}

function edges(cx: CanvasRenderingContext2D, board: Board, v: View, c: Palette): void {
  const cam = v.camera;
  const seen = visibleRect(cam, v.size);
  cx.strokeStyle = withAlpha(c.muted, 0.45);
  cx.lineWidth = Math.min(3, Math.max(1, 1.5 * cam.zoom));
  cx.lineCap = "round";
  cx.beginPath();
  for (const [a, b] of board.edges) {
    const na = board.get(a);
    const nb = board.get(b);
    if (!na || !nb) continue;
    const ca = noteRect(na);
    const cb = noteRect(nb);
    const ca2: Vec = [ca.x + ca.w / 2, ca.y + ca.h / 2];
    const cb2: Vec = [cb.x + cb.w / 2, cb.y + cb.h / 2];
    if (!intersects(fromCorners(ca2, cb2), seen)) continue;
    const sa = toScreen(cam, ca2);
    const sb = toScreen(cam, cb2);
    const bend: Vec = [(sa[0] + sb[0]) / 2, Math.min(sa[1], sb[1]) - 24 * cam.zoom];
    cx.moveTo(sa[0], sa[1]);
    cx.quadraticCurveTo(bend[0], bend[1], sb[0], sb[1]);
  }
  cx.stroke();
}

function roundBox(cx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  cx.beginPath();
  cx.roundRect(r.x, r.y, r.w, r.h, radius);
}

function wrapBody(body: string, perLine: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of body.split(" ")) {
    if (line !== "" && line.length + 1 + word.length > perLine) {
      lines.push(line);
      line = "";
      if (lines.length === 2) break;
    }
    if (line !== "") line += " ";
    line += word;
  }
  if (lines.length < 2 && line !== "") lines.push(line);
  return lines;
}

function card(cx: CanvasRenderingContext2D, id: number, n: Note, s: Rect, z: number, c: Palette): void {
  const tint = c.tints[n.tint % 5] ?? c.tints[0] ?? c.foreground;
  const r = 10 * z;
  cx.shadowColor = c.shadow;
  cx.shadowBlur = 12 * z;
  cx.shadowOffsetY = 4 * z;
  cx.fillStyle = c.card;
  roundBox(cx, s, r);
  cx.fill();
  cx.shadowColor = "transparent";
  cx.shadowBlur = 0;
  cx.shadowOffsetY = 0;
  cx.fillStyle = withAlpha(tint, 0.12);
  roundBox(cx, s, r);
  cx.fill();
  cx.strokeStyle = c.border;
  cx.lineWidth = 1;
  roundBox(cx, s, r);
  cx.stroke();
  cx.fillStyle = tint;
  roundBox(cx, rect(s.x, s.y, 5 * z, s.h), r);
  cx.fill();
  const pad = 14 * z;
  const titlePx = 14 * z;
  if (titlePx < 5) return;
  const bodyPx = 12 * z;
  const room = s.w - 2 * pad;
  cx.textAlign = "left";
  cx.textBaseline = "top";
  cx.font = "600 " + titlePx.toFixed(1) + "px system-ui";
  cx.fillStyle = c.foreground;
  cx.fillText(clip(n.title, room, titlePx), s.x + pad, s.y + pad);
  cx.font = bodyPx.toFixed(1) + "px system-ui";
  cx.fillStyle = c.muted;
  const perLine = Math.max(Math.floor(room / (bodyPx * 0.56)), 1);
  wrapBody(n.body, perLine).forEach((line, row) => {
    const y = s.y + pad + titlePx * 1.6 + row * bodyPx * 1.35;
    cx.fillText(clip(line, room, bodyPx), s.x + pad, y);
  });
  cx.textBaseline = "bottom";
  cx.font = (11 * z).toFixed(1) + "px system-ui";
  cx.fillStyle = tint;
  cx.fillText("#" + (id + 1), s.x + pad, s.y + s.h - pad * 0.7);
}

function flat(cx: CanvasRenderingContext2D, n: Note, s: Rect, z: number, c: Palette): void {
  const tint = c.tints[n.tint % 5] ?? c.foreground;
  cx.fillStyle = c.card;
  roundBox(cx, s, 8 * z);
  cx.fill();
  cx.fillStyle = withAlpha(tint, 0.3);
  cx.fill();
  cx.strokeStyle = withAlpha(tint, 0.7);
  cx.lineWidth = 1;
  cx.stroke();
  const titlePx = Math.min(13, Math.max(7, 22 * z));
  if (s.w < 36) return;
  cx.textAlign = "left";
  cx.textBaseline = "middle";
  cx.font = "600 " + titlePx.toFixed(1) + "px system-ui";
  cx.fillStyle = c.foreground;
  cx.fillText(clip(n.title, s.w - 8, titlePx), s.x + 4, s.y + s.h / 2);
}

export function paintScene(cx: CanvasRenderingContext2D, board: Board, v: View, c: Palette): number {
  const cam = v.camera;
  const z = cam.zoom;
  const lod: Lod = lodAt(z);
  cx.clearRect(0, 0, v.size[0], v.size[1]);
  grid(cx, v, c);
  if (lod !== "dots") edges(cx, board, v, c);
  const ids = board.within(visibleRect(cam, v.size));
  const notes = ids.map((id) => board.get(id)).filter((n): n is Note => n !== undefined);
  const screen = (n: Note): Rect => {
    const [x, y] = toScreen(cam, [n.x, n.y]);
    return rect(x, y, n.w * z, n.h * z);
  };
  if (lod === "dots") {
    for (let tint = 0; tint < 5; tint++) {
      cx.fillStyle = withAlpha(c.tints[tint] ?? c.foreground, 0.85);
      for (const n of notes) {
        if (n.tint !== tint) continue;
        const s = screen(n);
        cx.fillRect(s.x, s.y, Math.max(s.w, 1.5), Math.max(s.h, 1.5));
      }
    }
  } else if (lod === "titles") {
    for (const n of notes) flat(cx, n, screen(n), z, c);
  } else {
    ids.forEach((id) => {
      const n = board.get(id);
      if (n) card(cx, id, n, screen(n), z, c);
    });
  }
  cx.strokeStyle = c.ring;
  cx.lineWidth = 2;
  for (const id of v.selection) {
    const n = board.get(id);
    if (!n) continue;
    roundBox(cx, inflate(screen(n), 3), 10 * z + 3);
    cx.stroke();
  }
  if (v.band) {
    const b = v.band;
    cx.fillStyle = withAlpha(c.ring, 0.08);
    cx.fillRect(b.x, b.y, b.w, b.h);
    cx.lineWidth = 1;
    cx.setLineDash([4, 3]);
    cx.strokeRect(b.x, b.y, b.w, b.h);
    cx.setLineDash([]);
  }
  return ids.length;
}
