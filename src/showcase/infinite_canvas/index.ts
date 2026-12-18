import { Rect, bottom, right } from "../../store/viewport";

export const CELL = 512;

export type Span = [number, number, number, number];

const cellOf = (v: number): number => Math.floor(v / CELL);

function spanOf(r: Rect): Span {
  return [cellOf(r.x), cellOf(r.y), cellOf(right(r)), cellOf(bottom(r))];
}

export class GridIndex {
  private buckets = new Map<string, number[]>();
  private min: [number, number] = [0, 0];
  private max: [number, number] = [0, 0];

  insert(id: number, r: Rect): void {
    const [x0, y0, x1, y1] = spanOf(r);
    if (this.buckets.size === 0) {
      this.min = [x0, y0];
      this.max = [x1, y1];
    }
    this.min = [Math.min(this.min[0], x0), Math.min(this.min[1], y0)];
    this.max = [Math.max(this.max[0], x1), Math.max(this.max[1], y1)];
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const key = cx + "," + cy;
        const ids = this.buckets.get(key);
        if (ids) ids.push(id);
        else this.buckets.set(key, [id]);
      }
    }
  }

  remove(id: number, r: Rect): void {
    const [x0, y0, x1, y1] = spanOf(r);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const ids = this.buckets.get(cx + "," + cy);
        if (ids) this.buckets.set(cx + "," + cy, ids.filter((i) => i !== id));
      }
    }
  }

  query(r: Rect): number[] {
    const [a0, b0, a1, b1] = spanOf(r);
    const x0 = Math.max(a0, this.min[0]);
    const y0 = Math.max(b0, this.min[1]);
    const x1 = Math.min(a1, this.max[0]);
    const y1 = Math.min(b1, this.max[1]);
    const out = new Set<number>();
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        for (const id of this.buckets.get(cx + "," + cy) ?? []) out.add(id);
      }
    }
    return [...out].sort((p, q) => p - q);
  }

  hit(p: [number, number], rectOf: (id: number) => Rect | undefined): number | null {
    const ids = this.buckets.get(cellOf(p[0]) + "," + cellOf(p[1]));
    if (!ids) return null;
    let best: number | null = null;
    for (const id of ids) {
      const r = rectOf(id);
      const inside = r !== undefined && p[0] >= r.x && p[0] <= right(r) && p[1] >= r.y && p[1] <= bottom(r);
      if (inside && (best === null || id > best)) best = id;
    }
    return best;
  }
}
