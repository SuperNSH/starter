import { Storage } from "nsh";

export const BOARD_KEY = "system.widgets";

export type WidgetKind = "Clock" | "Battery" | "Cpu" | "Memory" | "Network" | "Weather" | "Calendar";
export type WidgetSize = "S" | "M" | "L";

export interface Placed {
  readonly kind: WidgetKind;
  readonly size: WidgetSize;
}

export interface Board {
  readonly widgets: readonly Placed[];
}

export const WIDGET_KINDS: readonly WidgetKind[] = ["Clock", "Battery", "Cpu", "Memory", "Network", "Weather", "Calendar"];
export const WIDGET_SIZES: readonly WidgetSize[] = ["S", "M", "L"];

const TITLE: Record<WidgetKind, string> = {
  Clock: "Clock",
  Battery: "Battery",
  Cpu: "CPU",
  Memory: "Memory",
  Network: "Network",
  Weather: "Weather",
  Calendar: "Calendar",
};

const TITLE_KEY = {
  Clock: "system.widget.clock",
  Battery: "system.widget.battery",
  Cpu: "system.widget.cpu",
  Memory: "system.widget.memory",
  Network: "system.widget.network",
  Weather: "system.widget.weather",
  Calendar: "system.widget.calendar",
} as const;

export function titleOf(kind: WidgetKind): string {
  return TITLE[kind];
}

export function titleKey(kind: WidgetKind): (typeof TITLE_KEY)[WidgetKind] {
  return TITLE_KEY[kind];
}

export function slugOf(kind: WidgetKind): string {
  return kind.toLowerCase();
}

export function defaultSize(kind: WidgetKind): WidgetSize {
  return kind === "Battery" || kind === "Cpu" || kind === "Memory" ? "S" : "M";
}

export function defaultBoard(): Board {
  return {
    widgets: WIDGET_KINDS.filter((kind) => kind !== "Network").map((kind) => ({ kind, size: defaultSize(kind) })),
  };
}

export function sizeOf(board: Board, kind: WidgetKind): WidgetSize {
  return board.widgets.find((placed) => placed.kind === kind)?.size ?? defaultSize(kind);
}

export function contains(board: Board, kind: WidgetKind): boolean {
  return board.widgets.some((placed) => placed.kind === kind);
}

export function missing(board: Board): WidgetKind[] {
  return WIDGET_KINDS.filter((kind) => !contains(board, kind));
}

export function addWidget(board: Board, kind: WidgetKind): Board {
  if (contains(board, kind)) return board;
  return { widgets: [...board.widgets, { kind, size: defaultSize(kind) }] };
}

export function removeWidget(board: Board, kind: WidgetKind): Board {
  return { widgets: board.widgets.filter((placed) => placed.kind !== kind) };
}

export function moveBy(board: Board, kind: WidgetKind, delta: number): Board {
  const from = board.widgets.findIndex((placed) => placed.kind === kind);
  if (from < 0) return board;
  const last = board.widgets.length - 1;
  const to = Math.min(last, Math.max(0, from + delta));
  if (to === from) return board;
  const next = [...board.widgets];
  const [placed] = next.splice(from, 1);
  next.splice(to, 0, placed);
  return { widgets: next };
}

export function resizeWidget(board: Board, kind: WidgetKind, size: WidgetSize): Board {
  return { widgets: board.widgets.map((placed) => (placed.kind === kind ? { kind, size } : placed)) };
}

export function deduplicated(board: Board): Board {
  const seen: WidgetKind[] = [];
  return {
    widgets: board.widgets.filter((placed) => {
      if (seen.includes(placed.kind)) return false;
      seen.push(placed.kind);
      return true;
    }),
  };
}

function isPlaced(value: unknown): value is Placed {
  if (typeof value !== "object" || value === null) return false;
  const { kind, size } = value as { kind?: unknown; size?: unknown };
  return WIDGET_KINDS.includes(kind as WidgetKind) && WIDGET_SIZES.includes(size as WidgetSize);
}

export function parseBoard(raw: string): Board | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const widgets = (parsed as { widgets?: unknown } | null)?.widgets;
  if (!Array.isArray(widgets) || !widgets.every(isPlaced)) return null;
  return { widgets: widgets as Placed[] };
}

export async function loadBoard(): Promise<Board> {
  const raw = await Storage.getItem(BOARD_KEY);
  const parsed = raw === null ? null : parseBoard(raw);
  return parsed === null ? defaultBoard() : deduplicated(parsed);
}

export function saveBoard(board: Board): void {
  void Storage.setItem(BOARD_KEY, JSON.stringify(board)).catch(() => undefined);
}
