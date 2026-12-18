import { Board } from "./content";
import { Camera, Rect, Vec, rect, union, visibleRect } from "../../store/viewport";

export const COLS = 48;
export const ROWS = 32;
const INSET = 6;

export interface Density {
  world: Rect;
  counts: number[];
  max: number;
}

export function densityOf(board: Board): Density {
  const world = board.bounds();
  if (!world) return { world: rect(0, 0, 0, 0), counts: [], max: 0 };
  const counts = new Array<number>(COLS * ROWS).fill(0);
  for (const [, n] of board.iter()) {
    const cx = n.x + n.w / 2;
    const cy = n.y + n.h / 2;
    const col = Math.min(Math.max(Math.trunc(((cx - world.x) / world.w) * COLS), 0), COLS - 1);
    const row = Math.min(Math.max(Math.trunc(((cy - world.y) / world.h) * ROWS), 0), ROWS - 1);
    counts[row * COLS + col] += 1;
  }
  return { world, counts, max: Math.max(0, ...counts) };
}

export interface Projection {
  world: Rect;
  scale: number;
  offset: Vec;
}

export function projectionFor(world: Rect, frame: Vec): Projection {
  const room: Vec = [frame[0] - 2 * INSET, frame[1] - 2 * INSET];
  const scale = Math.min(room[0] / Math.max(world.w, 1), room[1] / Math.max(world.h, 1));
  const offset: Vec = [INSET + (room[0] - world.w * scale) / 2, INSET + (room[1] - world.h * scale) / 2];
  return { world, scale, offset };
}

export function project(p: Projection, w: Vec): Vec {
  return [p.offset[0] + (w[0] - p.world.x) * p.scale, p.offset[1] + (w[1] - p.world.y) * p.scale];
}

export function unproject(p: Projection, m: Vec): Vec {
  return [(m[0] - p.offset[0]) / p.scale + p.world.x, (m[1] - p.offset[1]) / p.scale + p.world.y];
}

export function projectionOf(d: Density, cam: Camera, view: Vec, frame: Vec): Projection {
  const seen = visibleRect(cam, view);
  const world = d.counts.length === 0 ? seen : union(d.world, seen);
  return projectionFor(world, frame);
}

export function frameFor(width: number): Vec {
  return width < 600 ? [132, 88] : [192, 128];
}
