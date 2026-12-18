export interface Pos {
  x: number;
  y: number;
}

export interface Extent {
  w: number;
  h: number;
}

export type HEdge = "Left" | "Right";
export type VEdge = "Top" | "Bottom";

export interface Dock {
  h: HEdge | null;
  v: VEdge | null;
}

export const SNAP_DISTANCE = 24;
export const DOCK_INSET = 8;

export function clampPos(pos: Pos, size: Extent, area: Extent): Pos {
  const maxX = Math.max(area.w - size.w, 0);
  const maxY = Math.max(area.h - size.h, 0);
  return { x: Math.min(Math.max(pos.x, 0), maxX), y: Math.min(Math.max(pos.y, 0), maxY) };
}

export function place(pos: Pos, dock: Dock, size: Extent, area: Extent): Pos {
  const x = dock.h === "Left" ? DOCK_INSET : dock.h === "Right" ? area.w - size.w - DOCK_INSET : pos.x;
  const y = dock.v === "Top" ? DOCK_INSET : dock.v === "Bottom" ? area.h - size.h - DOCK_INSET : pos.y;
  return clampPos({ x, y }, size, area);
}

export function snap(pos: Pos, size: Extent, area: Extent): [Pos, Dock] {
  const at = clampPos(pos, size, area);
  const rightGap = area.w - size.w - at.x;
  const bottomGap = area.h - size.h - at.y;
  const h: HEdge | null = at.x <= SNAP_DISTANCE ? "Left" : rightGap <= SNAP_DISTANCE ? "Right" : null;
  const v: VEdge | null = at.y <= SNAP_DISTANCE ? "Top" : bottomGap <= SNAP_DISTANCE ? "Bottom" : null;
  const dock: Dock = { h, v };
  return [place(at, dock, size, area), dock];
}

export function describeDock(dock: Dock): string {
  const v = dock.v === "Top" ? "top" : dock.v === "Bottom" ? "bottom" : "";
  const h = dock.h === "Left" ? "left" : dock.h === "Right" ? "right" : "";
  return [v, h].filter((part) => part !== "").join(" ");
}

export function bringToFront<T>(order: T[], id: T): boolean {
  if (order[order.length - 1] === id) return false;
  const kept = order.filter((other) => other !== id);
  order.splice(0, order.length, ...kept, id);
  return true;
}

export function zOf<T>(order: readonly T[], id: T): number {
  const at = order.indexOf(id);
  return at < 0 ? 1 : at + 1;
}
