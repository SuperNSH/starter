import type { CanvasRenderingContext2D } from "nsh";
import { token } from "nsh";
import { Dsp, type Clip } from "starter-media";
import * as design from "../../ui/Design";
import { canvasFont } from "../../ui/Fonts";
import { success, warning, withAlpha } from "../../ui/Tokens";
import { xOf, visible, type Transport } from "./transport";

export interface Colors {
  readonly foreground: string;
  readonly muted: string;
  readonly border: string;
  readonly primary: string;
  readonly accent: string;
  readonly success: string;
  readonly warning: string;
  readonly danger: string;
}

export interface Span {
  readonly min: number;
  readonly max: number;
  readonly rms: number;
  readonly count: number;
}

const COLUMN_W = 2;
const GRID_STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];

export function colors(): Colors {
  return {
    foreground: token("foreground"),
    muted: token("muted-foreground"),
    border: token("border"),
    primary: token("primary"),
    accent: token("chart-2"),
    success: success(),
    warning: warning(),
    danger: token("destructive"),
  };
}

export function gridStep(span: number): number {
  for (const step of GRID_STEPS) {
    if (span / step <= 10) return step;
  }
  return 10;
}

function columns(
  cx: CanvasRenderingContext2D,
  clip: Clip,
  from: number,
  to: number,
  playedTo: number,
  w: number,
  h: number,
  c: Colors,
): void {
  const n = Math.max(Math.floor(w / COLUMN_W), 1);
  const mid = h / 2;
  const scale = mid * 0.92;
  const span = to - from;
  const cols = clip.columns(from * clip.rate, to * clip.rate, n);
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    if (col.count === 0) continue;
    const x = i * COLUMN_W;
    const at = from + (span * (i + 0.5)) / n;
    const ink = at <= playedTo ? c.primary : c.muted;
    const top = mid - col.max * scale;
    const bottom = mid - col.min * scale;
    const rms = col.rms * scale;
    cx.fillStyle = withAlpha(ink, 0.4);
    cx.fillRect(x, top, COLUMN_W - 0.5, Math.max(bottom - top, 1));
    cx.fillStyle = ink;
    cx.fillRect(x, mid - rms, COLUMN_W - 0.5, Math.max(rms * 2, 1));
  }
}

export function paintWaveform(
  cx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: Clip,
  t: Transport,
  c: Colors,
): void {
  if (w <= 0) return;
  const from = t.viewStart;
  const to = t.viewStart + visible(t);
  const step = gridStep(to - from);
  cx.font = canvasFont(design.font.caption);
  cx.textAlign = "left";
  cx.textBaseline = "top";
  for (let g = Math.ceil(from / step) * step; g < to; g += step) {
    const x = xOf(t, g, w);
    cx.fillStyle = c.border;
    cx.fillRect(x, 0, 1, h);
    cx.fillStyle = c.muted;
    cx.fillText(String(Math.round(g * 100) / 100), x + 3, 2);
  }
  cx.fillStyle = c.border;
  cx.fillRect(0, h / 2, w, 1);
  if (t.selection !== null) {
    const [a, b] = t.selection;
    const xa = Math.max(xOf(t, a, w), 0);
    const xb = Math.min(xOf(t, b, w), w);
    const tint = t.looping ? c.accent : c.primary;
    if (xb > xa) {
      cx.fillStyle = withAlpha(tint, 0.14);
      cx.fillRect(xa, 0, xb - xa, h);
      cx.fillStyle = tint;
      cx.fillRect(xa, 0, 1.5, h);
      cx.fillRect(xb - 1.5, 0, 1.5, h);
    }
  }
  columns(cx, clip, from, to, t.position, w, h, c);
  const x = xOf(t, t.position, w);
  if (x >= 0 && x <= w) {
    cx.fillStyle = c.foreground;
    cx.fillRect(x - 1, 0, 2, h);
  }
}

export function paintOverview(
  cx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: Clip,
  t: Transport,
  c: Colors,
): void {
  if (w <= 0) return;
  const xOfSeconds = (s: number): number => (s / t.duration) * w;
  columns(cx, clip, 0, t.duration, t.position, w, h, c);
  if (t.selection !== null) {
    const [a, b] = t.selection;
    cx.fillStyle = withAlpha(c.primary, 0.14);
    cx.fillRect(xOfSeconds(a), 0, xOfSeconds(b) - xOfSeconds(a), h);
  }
  const va = xOfSeconds(t.viewStart);
  const vb = xOfSeconds(t.viewStart + visible(t));
  cx.fillStyle = withAlpha(c.primary, 0.08);
  cx.fillRect(va, 0, Math.max(vb - va, 1), h);
  cx.strokeStyle = withAlpha(c.primary, 0.7);
  cx.lineWidth = 1.5;
  cx.strokeRect(va + 0.75, 0.75, Math.max(vb - va - 1.5, 1), h - 1.5);
  cx.fillStyle = c.foreground;
  cx.fillRect(xOfSeconds(t.position) - 1, 0, 2, h);
}

function meterX(db: number, w: number): number {
  return Math.min(Math.max((db - Dsp.SILENCE_DB) / -Dsp.SILENCE_DB, 0), 1) * w;
}

function clampTo(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

export interface Levels {
  readonly rmsDb: number;
  readonly peakDb: number;
  readonly heldDb: number;
}

export function paintMeter(cx: CanvasRenderingContext2D, w: number, h: number, levels: Levels, c: Colors): void {
  const zones: Array<[number, number, string]> = [
    [Dsp.SILENCE_DB, -18, c.success],
    [-18, -6, c.warning],
    [-6, 0, c.danger],
  ];
  for (const [from, to, ink] of zones) {
    const a = meterX(from, w);
    const b = meterX(to, w);
    const peak = clampTo(meterX(levels.peakDb, w), a, b);
    const rms = clampTo(meterX(levels.rmsDb, w), a, b);
    cx.fillStyle = withAlpha(ink, 0.12);
    cx.fillRect(a, 0, b - a, h);
    cx.fillStyle = withAlpha(ink, 0.45);
    cx.fillRect(a, 0, peak - a, h);
    cx.fillStyle = ink;
    cx.fillRect(a, 0, rms - a, h);
  }
  const held = meterX(levels.heldDb, w);
  cx.fillStyle = c.foreground;
  cx.fillRect(Math.max(held - 2, 0), 0, 2, h);
}

export function paintRolling(
  cx: CanvasRenderingContext2D,
  cols: readonly { min: number; max: number }[],
  capacity: number,
  w: number,
  h: number,
  c: Colors,
): void {
  const mid = h / 2;
  cx.fillStyle = c.border;
  cx.fillRect(0, mid, w, 1);
  const per = w / capacity;
  const offset = capacity - cols.length;
  cx.fillStyle = c.primary;
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    const x = (offset + i) * per;
    const top = mid - col.max * mid * 0.95;
    const bottom = mid - col.min * mid * 0.95;
    cx.fillRect(x, top, Math.max(per, 0.75), Math.max(bottom - top, 1));
  }
}

export interface Mark {
  readonly band: number;
  readonly label: string;
}

export function paintSpectrum(
  cx: CanvasRenderingContext2D,
  bands: readonly number[],
  line: boolean,
  marks: readonly Mark[],
  w: number,
  h: number,
  c: Colors,
): void {
  const n = Math.max(bands.length, 1);
  const slot = w / n;
  const base = h - 14;
  cx.fillStyle = c.border;
  cx.fillRect(0, base, w, 1);
  cx.font = canvasFont(design.font.caption);
  cx.textBaseline = "bottom";
  cx.textAlign = "center";
  for (const mark of marks) {
    cx.fillStyle = c.muted;
    cx.fillText(mark.label, (mark.band + 0.5) * slot, h);
  }
  if (line) {
    const y = (v: number): number => base - v * (base - 4);
    cx.fillStyle = withAlpha(c.primary, 0.18);
    cx.beginPath();
    cx.moveTo(0, base);
    bands.forEach((v, i) => cx.lineTo((i + 0.5) * slot, y(v)));
    cx.lineTo(w, base);
    cx.closePath();
    cx.fill();
    cx.strokeStyle = c.primary;
    cx.lineWidth = 2;
    cx.beginPath();
    bands.forEach((v, i) => {
      const x = (i + 0.5) * slot;
      if (i === 0) cx.moveTo(x, y(v));
      else cx.lineTo(x, y(v));
    });
    cx.stroke();
    return;
  }
  bands.forEach((v, i) => {
    const bar = v * (base - 4);
    cx.fillStyle = withAlpha(c.primary, 0.35 + 0.65 * v);
    cx.fillRect(i * slot + 1, base - bar, Math.max(slot - 2, 1), bar);
  });
}
