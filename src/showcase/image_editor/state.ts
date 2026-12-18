import { signal, token } from "nsh";
import type { Signal } from "nsh";
import { Bitmap } from "starter-media";
import { IDENTITY, isIdentity, summary } from "./adjust";
import type { AdjustSpec } from "./adjust";
import { TOOL_KEY } from "./keys";
import { copyOf, hexBytes } from "./pixels";
import { canRedo, canUndo, current, entryAt, keepAdjust, newHistory, push } from "./history";
import type { History } from "./history";
import { t } from "nsh/i18n";

export type Tool = "brush" | "eraser" | "line" | "rect" | "ellipse" | "fill" | "crop" | "pan";
export const TOOLS: Tool[] = ["brush", "eraser", "line", "rect", "ellipse", "fill", "crop", "pan"];
export const TOOL_NAME: Record<Tool, string> = {
  brush: "Brush",
  eraser: "Eraser",
  line: "Line",
  rect: "Rectangle",
  ellipse: "Ellipse",
  fill: "Fill",
  crop: "Crop",
  pan: "Pan",
};

export function spans(tool: Tool): boolean {
  return tool === "line" || tool === "rect" || tool === "ellipse" || tool === "crop";
}

export const SWATCH_NAME = ["Ink", "Paper", "Chart 1", "Chart 2", "Chart 3", "Chart 4", "Chart 5", "Alert"];
export const SWATCH_TOKEN = [
  "foreground",
  "background",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "destructive",
] as const;

export const SAMPLE = { w: 240, h: 160 };
export const OPEN_MAX = 800;

export type Pt = [number, number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Drag {
  start: Pt;
  now: Pt;
  screen: Pt;
}

export function spanning(a: Pt, b: Pt, w: number, h: number): Rect | null {
  const clamp = (v: number, max: number) => Math.min(Math.max(Math.round(v), 0), max);
  const x0 = clamp(Math.min(a[0], b[0]), w);
  const x1 = clamp(Math.max(a[0], b[0]), w);
  const y0 = clamp(Math.min(a[1], b[1]), h);
  const y1 = clamp(Math.max(a[1], b[1]), h);
  return x1 - x0 >= 2 && y1 - y0 >= 2 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

function clampZoom(z: number): number {
  return Math.min(Math.max(z, 0.05), 16);
}

export interface Editor {
  history: Signal<History<Bitmap>>;
  working: Signal<Bitmap | null>;
  tool: Signal<Tool>;
  swatch: Signal<number>;
  size: Signal<number>;
  brightness: Signal<number>;
  contrast: Signal<number>;
  saturation: Signal<number>;
  blur: Signal<number>;
  grayscale: Signal<boolean>;
  sepia: Signal<boolean>;
  invert: Signal<boolean>;
  before: Signal<boolean>;
  zoom: Signal<number>;
  pan: Signal<Pt>;
  stage: Signal<Pt>;
  drag: Signal<Drag | null>;
  crop: Signal<Rect | null>;
  status: Signal<string>;
  settled: Signal<AdjustSpec>;
  shown: Signal<Bitmap>;
  adjust(): AdjustSpec;
  setControls(a: AdjustSpec): void;
  resetAdjust(): void;
  current(): Bitmap;
  redraw(): void;
  baked(): Bitmap;
  ink(): Uint8Array;
  width(): number;
  commit(label: string, image: Bitmap, after?: AdjustSpec): void;
  transform(label: string, f: (img: Bitmap) => Bitmap): void;
  travel(verb: string, step: (h: History<Bitmap>) => History<Bitmap>): void;
  applyAdjust(): void;
  fit(): void;
  zoomBy(factor: number): void;
  press(at: Pt): void;
  moved(at: Pt): void;
  release(): void;
  applyCrop(): void;
  docPoint(at: Pt): Pt;
  toScreen(p: Pt): Pt;
  canUndo(): boolean;
  canRedo(): boolean;
}

export function createEditor(): Editor {
  const initial = Bitmap.sample(SAMPLE.w, SAMPLE.h);
  const history = signal(newHistory(t("image_editor.step.generated"), initial));
  const working = signal<Bitmap | null>(null);
  const tool = signal<Tool>("brush");
  const swatch = signal(2);
  const size = signal(6);
  const brightness = signal(0);
  const contrast = signal(0);
  const saturation = signal(0);
  const blur = signal(0);
  const grayscale = signal(false);
  const sepia = signal(false);
  const invert = signal(false);
  const before = signal(false);
  const zoom = signal(1);
  const pan = signal<Pt>([0, 0]);
  const stage = signal<Pt>([0, 0]);
  const drag = signal<Drag | null>(null);
  const crop = signal<Rect | null>(null);
  const status = signal(t("image_editor.status.generated"));
  const settled = signal<AdjustSpec>(IDENTITY);
  const shown = signal<Bitmap>(initial);

  const adjust = (): AdjustSpec => ({
    brightness: Math.trunc(brightness()),
    contrast: Math.trunc(contrast()),
    saturation: Math.trunc(saturation()),
    blur: Math.max(0, Math.trunc(blur())),
    grayscale: grayscale(),
    sepia: sepia(),
    invert: invert(),
  });
  const setControls = (a: AdjustSpec) => {
    brightness.set(a.brightness);
    contrast.set(a.contrast);
    saturation.set(a.saturation);
    blur.set(a.blur);
    grayscale.set(a.grayscale);
    sepia.set(a.sepia);
    invert.set(a.invert);
  };
  const resetAdjust = () => setControls(IDENTITY);
  const currentImage = () => current(history());
  const documentImage = () => working() ?? currentImage();
  const showing = (): AdjustSpec | null => {
    const a = settled();
    return !before() && !isIdentity(a) ? a : null;
  };
  const redraw = () => {
    const doc = documentImage();
    const a = showing();
    shown.set(a === null ? doc : doc.adjust(a));
  };
  const baked = () => currentImage().adjust(adjust());
  const ink = () => (tool() === "eraser" ? new Uint8Array([0, 0, 0, 0]) : hexBytes(token(SWATCH_TOKEN[swatch() % SWATCH_TOKEN.length])));
  const width = () => size();
  const fit = () => {
    const [sw, sh] = stage();
    if (sw <= 0 || sh <= 0) return;
    const doc = currentImage();
    const w = doc.width;
    const h = doc.height;
    const z = clampZoom(Math.min((sw - 24) / w, (sh - 24) / h));
    zoom.set(z);
    pan.set([(sw - w * z) / 2, (sh - h * z) / 2]);
  };
  const commitWith = (label: string, image: Bitmap, after: AdjustSpec) => {
    const prior = adjust();
    const resized = currentImage().width !== image.width || currentImage().height !== image.height;
    working.set(null);
    history.set(push(keepAdjust(history(), prior), label, image, after));
    status.set(t("image_editor.status.step_added", { label }));
    if (resized) {
      crop.set(null);
      fit();
    }
  };
  const commit = (label: string, image: Bitmap, after: AdjustSpec = adjust()) => commitWith(label, image, after);
  const transform = (label: string, f: (img: Bitmap) => Bitmap) => {
    const next = f(currentImage());
    crop.set(null);
    commit(label, next);
  };
  const travel = (verb: string, step: (h: History<Bitmap>) => History<Bitmap>) => {
    const before0 = currentImage();
    const live = adjust();
    history.set(step(keepAdjust(history(), live)));
    working.set(null);
    crop.set(null);
    const e = entryAt(history());
    setControls(e.adjust);
    settled.set(e.adjust);
    status.set(`${verb} · ${e.label}`);
    const after = currentImage();
    if (before0.width !== after.width || before0.height !== after.height) fit();
  };
  const applyAdjust = () => {
    const a = adjust();
    if (isIdentity(a)) return;
    commitWith(t("image_editor.step.adjust", { summary: summary(a) }), baked(), IDENTITY);
    resetAdjust();
    settled.set(IDENTITY);
    before.set(false);
  };
  const zoomBy = (factor: number) => {
    const z = zoom();
    const next = clampZoom(z * factor);
    const [sw, sh] = stage();
    const cx = sw / 2;
    const cy = sh / 2;
    const k = next / z;
    const [px, py] = pan();
    pan.set([cx - (cx - px) * k, cy - (cy - py) * k]);
    zoom.set(next);
  };
  const docPoint = (at: Pt): Pt => {
    const [px, py] = pan();
    const z = zoom();
    return [(at[0] - px) / z, (at[1] - py) / z];
  };
  const toScreen = (p: Pt): Pt => {
    const [px, py] = pan();
    const z = zoom();
    return [px + p[0] * z, py + p[1] * z];
  };
  const press = (at: Pt) => {
    const d = docPoint(at);
    drag.set({ start: d, now: d, screen: at });
    const current0 = tool();
    if (current0 === "brush" || current0 === "eraser") {
      const img = copyOf(currentImage());
      img.stamp(d[0], d[1], width() / 2, ink());
      working.set(img);
      redraw();
    } else if (current0 === "fill") {
      const img = copyOf(currentImage());
      if (img.floodFill(d[0], d[1], ink(), 48) > 0) commit(t(TOOL_KEY.fill), img);
    } else if (current0 === "crop") {
      crop.set(null);
    }
  };
  const moved = (at: Pt) => {
    const dr = drag();
    if (dr === null) return;
    const d = docPoint(at);
    const current0 = tool();
    if (current0 === "brush" || current0 === "eraser") {
      const cur = working();
      if (cur !== null) {
        const img = copyOf(cur);
        img.segment(dr.now[0], dr.now[1], d[0], d[1], width(), ink());
        working.set(img);
      }
      redraw();
    } else if (current0 === "pan") {
      const [px, py] = pan();
      pan.set([px + at[0] - dr.screen[0], py + at[1] - dr.screen[1]]);
    }
    drag.set({ ...dr, now: d, screen: at });
  };
  const release = () => {
    const dr = drag();
    if (dr === null) return;
    drag.set(null);
    const current0 = tool();
    const [a, b] = [dr.start, dr.now];
    const w = width();
    const color = ink();
    const img = copyOf(currentImage());
    if (current0 === "brush" || current0 === "eraser") {
      const done = working();
      if (done !== null) commit(t(TOOL_KEY[current0]), done);
    } else if (current0 === "line") {
      img.segment(a[0], a[1], b[0], b[1], w, color);
      commit(t(TOOL_KEY.line), img);
    } else if (current0 === "rect") {
      img.rectOutline(a[0], a[1], b[0], b[1], w, color);
      commit(t(TOOL_KEY.rect), img);
    } else if (current0 === "ellipse") {
      img.ellipseOutline(a[0], a[1], b[0], b[1], w, color);
      commit(t(TOOL_KEY.ellipse), img);
    } else if (current0 === "crop") {
      const r = spanning(a, b, img.width, img.height);
      crop.set(r);
      if (r !== null) status.set(t("image_editor.status.crop", { w: r.w, h: r.h, x: r.x, y: r.y }));
    }
  };
  const applyCrop = () => {
    const r = crop();
    if (r === null) return;
    const doc = currentImage();
    if (r.x + r.w <= doc.width && r.y + r.h <= doc.height) {
      transform(t(TOOL_KEY.crop), (img) => img.crop(r.x, r.y, r.w, r.h));
    }
  };

  return {
    history,
    working,
    tool,
    swatch,
    size,
    brightness,
    contrast,
    saturation,
    blur,
    grayscale,
    sepia,
    invert,
    before,
    zoom,
    pan,
    stage,
    drag,
    crop,
    status,
    settled,
    shown,
    adjust,
    setControls,
    resetAdjust,
    current: currentImage,
    redraw,
    baked,
    ink,
    width,
    commit,
    transform,
    travel,
    applyAdjust,
    fit,
    zoomBy,
    press,
    moved,
    release,
    applyCrop,
    docPoint,
    toScreen,
    canUndo: () => canUndo(history()),
    canRedo: () => canRedo(history()),
  };
}
