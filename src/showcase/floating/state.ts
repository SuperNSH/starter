import { Storage, signal } from "nsh";
import type { Signal } from "nsh";
import { bringToFront, place, snap } from "./geometry";
import type { Dock, Extent, Pos } from "./geometry";
import * as design from "../../ui/Design";

export const LAYOUT_KEY = "floating.layout";

export type PaletteId = "Tools" | "Colors" | "Layers";
export const PALETTE_IDS: PaletteId[] = ["Tools", "Colors", "Layers"];
export const TITLE_BAR = design.sized(design.height.cell);

export const PALETTE_TITLE: Record<PaletteId, string> = { Tools: "Tools", Colors: "Colors", Layers: "Layers" };
export const PALETTE_SLUG: Record<PaletteId, string> = { Tools: "tools", Colors: "colors", Layers: "layers" };
export const BODY: Record<PaletteId, Extent> = {
  Tools: { w: 216, h: design.sized({ desktop: 128, touch: 156 }) },
  Colors: { w: 188, h: 112 },
  Layers: { w: 208, h: design.sized({ desktop: 156, touch: 184 }) },
};

export interface Palette {
  id: PaletteId;
  pos: Pos;
  dock: Dock;
  collapsed: boolean;
  open: boolean;
}

export interface Layout {
  palettes: Palette[];
  order: PaletteId[];
}

const DEFAULT_DOCK: Record<PaletteId, Dock> = {
  Tools: { h: "Left", v: "Top" },
  Colors: { h: "Right", v: "Top" },
  Layers: { h: "Right", v: "Bottom" },
};

export function defaultPalette(id: PaletteId): Palette {
  return { id, pos: { x: 0, y: 0 }, dock: { ...DEFAULT_DOCK[id] }, collapsed: false, open: true };
}

export function defaultLayout(): Layout {
  return { palettes: PALETTE_IDS.map(defaultPalette), order: PALETTE_IDS.slice() };
}

export function paletteSize(p: Palette): Extent {
  const body = BODY[p.id];
  return { w: body.w, h: p.collapsed ? TITLE_BAR : TITLE_BAR + body.h };
}

export function paletteAt(p: Palette, area: Extent): Pos {
  return place(p.pos, p.dock, paletteSize(p), area);
}

export function layoutPalette(layout: Layout, id: PaletteId): Palette {
  return layout.palettes.find((p) => p.id === id) ?? defaultPalette(id);
}

export function editPalette(layout: Layout, id: PaletteId, change: (p: Palette) => Palette): Layout {
  return { ...layout, palettes: layout.palettes.map((p) => (p.id === id ? change(p) : p)) };
}

export function repaired(layout: Layout): Layout {
  const palettes = layout.palettes.slice();
  const order = layout.order.slice();
  for (const id of PALETTE_IDS) {
    if (!palettes.some((p) => p.id === id)) palettes.push(defaultPalette(id));
    if (!order.includes(id)) order.unshift(id);
  }
  return { palettes, order };
}

export function parseLayout(json: string | null): Layout {
  if (json === null) return defaultLayout();
  try {
    const value = JSON.parse(json) as Layout;
    if (!Array.isArray(value.palettes) || !Array.isArray(value.order)) return defaultLayout();
    return repaired(value);
  } catch {
    return defaultLayout();
  }
}

export type Tool = "pen" | "brush" | "rectangle" | "eraser";
export const TOOLS: Tool[] = ["pen", "brush", "rectangle", "eraser"];
export const TOOL_NAME: Record<Tool, string> = { pen: "Pen", brush: "Brush", rectangle: "Rectangle", eraser: "Eraser" };
export const TOOL_WIDTH: Record<Tool, number> = { pen: 2.5, brush: 10, rectangle: 3, eraser: 18 };

export const LAYERS = ["Background", "Sketch", "Details"];

export interface Mark {
  tool: Tool;
  swatch: number;
  layer: number;
  points: [number, number][];
}

export interface Paint {
  tool: Tool;
  swatch: number;
  layer: number;
  visible: [boolean, boolean, boolean];
  marks: Mark[];
}

export function defaultPaint(): Paint {
  return { tool: "pen", swatch: 1, layer: 1, visible: [true, true, true], marks: [] };
}

function near(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function touches(mark: Mark, at: [number, number], reach: number): boolean {
  if (mark.tool === "rectangle") {
    const first = mark.points[0];
    const last = mark.points[mark.points.length - 1];
    if (first === undefined || last === undefined) return false;
    const x0 = Math.min(first[0], last[0]) - reach;
    const x1 = Math.max(first[0], last[0]) + reach;
    const y0 = Math.min(first[1], last[1]) - reach;
    const y1 = Math.max(first[1], last[1]) + reach;
    return at[0] >= x0 && at[0] <= x1 && at[1] >= y0 && at[1] <= y1;
  }
  return mark.points.some((p) => near(p, at) <= reach + TOOL_WIDTH[mark.tool]);
}

function erase(paint: Paint, at: [number, number]): Paint {
  if (!paint.visible[paint.layer]) return paint;
  const layer = paint.layer;
  return {
    ...paint,
    marks: paint.marks.filter((m) => m.layer !== layer || !touches(m, at, TOOL_WIDTH.eraser / 2)),
  };
}

export function beginMark(paint: Paint, at: [number, number]): Paint {
  if (paint.tool === "eraser") return erase(paint, at);
  const mark: Mark = { tool: paint.tool, swatch: paint.swatch, layer: paint.layer, points: [at] };
  return { ...paint, marks: [...paint.marks, mark] };
}

export function extendMark(paint: Paint, at: [number, number]): Paint {
  if (paint.tool === "eraser") return erase(paint, at);
  const last = paint.marks[paint.marks.length - 1];
  if (last === undefined) return paint;
  if (last.tool === "rectangle") {
    return { ...paint, marks: [...paint.marks.slice(0, -1), { ...last, points: [last.points[0] ?? at, at] }] };
  }
  const end = last.points[last.points.length - 1];
  if (end !== undefined && end[0] === at[0] && end[1] === at[1]) return paint;
  return { ...paint, marks: [...paint.marks.slice(0, -1), { ...last, points: [...last.points, at] }] };
}

export function countOn(paint: Paint, layer: number): number {
  return paint.marks.filter((m) => m.layer === layer).length;
}

export interface Floating {
  layout: Signal<Layout>;
  paint: Signal<Paint>;
  area: Signal<Extent>;
  cursor: Signal<Pos | null>;
  repaints: { count: number };
  popped: Signal<Record<PaletteId, boolean>>;
  sheet: Signal<PaletteId | null>;
  clickThrough: Signal<boolean>;
  onTop: Signal<boolean>;
  front(id: PaletteId): void;
  commit(change: (layout: Layout) => Layout): void;
  isPopped(id: PaletteId): boolean;
  setPopped(id: PaletteId, on: boolean): void;
  popOut(id: PaletteId): void;
  toggle(id: PaletteId, compact: boolean): void;
}

function saveLayout(layout: Layout): void {
  void Storage.setItem(LAYOUT_KEY, JSON.stringify(layout)).catch(() => undefined);
}

export function createFloating(): Floating {
  const layout = signal<Layout>(defaultLayout());
  const popped = signal<Record<PaletteId, boolean>>({ Tools: false, Colors: false, Layers: false });
  const f: Floating = {
    layout,
    paint: signal<Paint>(defaultPaint()),
    area: signal<Extent>({ w: 0, h: 0 }),
    cursor: signal<Pos | null>(null),
    repaints: { count: 0 },
    popped,
    sheet: signal<PaletteId | null>(null),
    clickThrough: signal(false),
    onTop: signal(false),
    front(id) {
      const current = layout();
      if (current.order[current.order.length - 1] === id) return;
      const order = current.order.slice();
      bringToFront(order, id);
      const next = { ...current, order };
      layout.set(next);
      saveLayout(next);
    },
    commit(change) {
      const next = change(layout());
      layout.set(next);
      saveLayout(next);
    },
    isPopped(id) {
      return popped()[id];
    },
    setPopped(id, on) {
      popped.set({ ...popped(), [id]: on });
    },
    popOut(id) {
      f.setPopped(id, true);
    },
    toggle(id, compact) {
      if (compact) {
        f.sheet.set(id);
        return;
      }
      const open = layoutPalette(layout(), id).open;
      f.setPopped(id, false);
      f.commit((l) => editPalette(l, id, (p) => ({ ...p, open: !open })));
      if (!open) f.front(id);
    },
  };
  return f;
}

export function snapPalette(f: Floating, id: PaletteId): void {
  const area = f.area();
  f.commit((l) =>
    editPalette(l, id, (p) => {
      const [pos, dock] = snap(paletteAt(p, area), paletteSize(p), area);
      return { ...p, pos, dock };
    }),
  );
}

