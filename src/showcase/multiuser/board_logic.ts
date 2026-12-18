import { newShape } from "./model";
import type { Item, Kind, ObjId, Point, Shape } from "./model";
import type { Session, Tool } from "./session";

export const TAP_SLOP = 4;

export interface Gesture {
  tool: Tool;
  start: Point;
  now: Point;
  delta: Point;
  hit: ObjId | null;
  points: Point[];
  moved: boolean;
  screen: Point;
  camera: Point;
}

export function hitTest(items: Item[], at: Point): ObjId | null {
  const inside = (i: Item, pad: number): boolean =>
    at[0] >= i.pos[0] - pad &&
    at[0] <= i.pos[0] + i.size[0] + pad &&
    at[1] >= i.pos[1] - pad &&
    at[1] <= i.pos[1] + i.size[1] + pad;
  for (let k = items.length - 1; k >= 0; k--) {
    const i = items[k];
    let over = false;
    if (i.kind === "note" || i.kind === "rect") over = inside(i, 0);
    else if (i.kind === "stroke") over = inside(i, 6);
    else if (i.kind === "ellipse") {
      const rx = i.size[0] / 2;
      const ry = i.size[1] / 2;
      const dx = at[0] - i.pos[0] - rx;
      const dy = at[1] - i.pos[1] - ry;
      over = (dx / Math.max(rx, 1)) ** 2 + (dy / Math.max(ry, 1)) ** 2 <= 1;
    }
    if (over) return i.id;
  }
  return null;
}

export function shapeBetween(kind: Kind, a: Point, b: Point, moved: boolean): Shape {
  const w = moved ? Math.max(Math.abs(a[0] - b[0]), 16) : 120;
  const h = moved ? Math.max(Math.abs(a[1] - b[1]), 16) : 80;
  const pos: Point = moved ? [Math.min(a[0], b[0]), Math.min(a[1], b[1])] : [b[0] - w / 2, b[1] - h / 2];
  const shape = newShape(kind, pos, [w, h], 0);
  if (kind === "note") {
    shape.color = 4;
    shape.text = "New note";
  }
  return shape;
}

export function strokeOf(points: Point[]): Shape {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const shape = newShape("stroke", [x0, y0], [x1 - x0, y1 - y0], 0);
  shape.points = points.map(([x, y]): Point => [x - x0, y - y0]);
  return shape;
}

export function finish(s: Session, g: Gesture): void {
  const items = s.me().items();
  const item = (id: ObjId): Item | undefined => items.find((i) => i.id === id);
  if (g.tool === "note" || g.tool === "rect" || g.tool === "ellipse") {
    const kind: Kind = g.tool === "note" ? "note" : g.tool === "rect" ? "rect" : "ellipse";
    const moved = g.moved && kind !== "note";
    s.selected = s.act(null, { tag: "create", shape: shapeBetween(kind, g.start, g.now, moved) });
  } else if (g.tool === "pen" && g.points.length > 1) {
    s.act(null, { tag: "create", shape: strokeOf(g.points) });
  } else if (g.tool === "move" && g.moved) {
    const i = g.hit === null ? undefined : item(g.hit);
    if (i) s.act(i.id, { tag: "set", field: { tag: "pos", x: i.pos[0] + g.delta[0], y: i.pos[1] + g.delta[1] } });
  } else if (g.tool === "connect") {
    const to = hitTest(items, g.now);
    if (g.hit !== null && to !== null && g.hit !== to) {
      const shape = newShape("connector", [0, 0], [0, 0], 3);
      shape.ends = [g.hit, to];
      s.act(null, { tag: "create", shape });
    }
  } else if (g.tool === "delete" && !g.moved && g.hit !== null) {
    s.act(g.hit, { tag: "set", field: { tag: "deleted", deleted: true } });
    s.selected = null;
  }
}
