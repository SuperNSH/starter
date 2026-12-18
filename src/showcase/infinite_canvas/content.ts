import { GridIndex } from "./index";
import { Rect, Vec, intersects, rect, union } from "../../store/viewport";

export const SIZES = [1_000, 5_000, 20_000];

const SEED = BigInt("0x5EEDCA11");
const SPACING = 1820;
const MASK = (1n << 64n) - 1n;

const ADJECTIVES = [
  "Quiet", "Bright", "Early", "Open", "Shared", "Rough", "Final", "Hidden",
  "Next", "Small", "Daily", "Clear", "Loose", "Urgent", "Long", "Fresh",
];
const NOUNS = [
  "harbor", "draft", "launch", "review", "sketch", "budget", "roadmap", "survey",
  "release", "theme", "backlog", "summit", "prototype", "metric", "outline", "retro",
];
const LINES = [
  "Collect feedback before Friday",
  "Ask design for a second pass",
  "Numbers look better than last week",
  "Blocked on the API contract",
  "Pair on this with the platform team",
  "Ship behind a flag first",
  "Needs a short write-up",
  "Check the edge cases on phones",
  "Move to the next sprint",
  "Draft is in the shared folder",
  "Keep it under two pages",
  "Follow up with support",
];

export class Rng {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = seed & MASK;
  }

  nextU64(): bigint {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & MASK;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK;
    return z ^ (z >> 31n);
  }

  range(lo: number, hi: number): number {
    return lo + (Number(this.nextU64() >> 40n) / 16777216) * (hi - lo);
  }

  below(n: number): number {
    return Number(this.nextU64() % BigInt(Math.max(n, 1)));
  }
}

export interface Note {
  x: number;
  y: number;
  w: number;
  h: number;
  tint: number;
  title: string;
  body: string;
}

export const noteRect = (n: Note): Rect => rect(n.x, n.y, n.w, n.h);

let layoutStamp = 0;
const nextStamp = (): number => {
  layoutStamp += 1;
  return layoutStamp;
};

export class Board {
  private notes: (Note | null)[] = [];
  private live = 0;
  edges: [number, number][] = [];
  clusters: { start: number; end: number }[] = [];
  index = new GridIndex();
  layout = 0;

  static generate(count: number): Board {
    const rng = new Rng(SEED ^ BigInt(count));
    const clusters = Math.max(1, Math.ceil(count / 48));
    const side = Math.ceil(Math.sqrt(clusters));
    const board = new Board();
    let made = 0;
    for (let c = 0; c < clusters; c++) {
      const left = clusters - c;
      const n =
        left === 1
          ? count - made
          : Math.min(Math.max(Math.trunc(((count - made) / left) * rng.range(0.6, 1.4)), 1), count - made - (left - 1));
      const gx = c % side;
      const gy = Math.floor(c / side);
      const half = Math.floor(side / 2);
      const cx = (gx - half) * SPACING + SPACING / 2 + rng.range(-120, 120);
      const cy = (gy - half) * SPACING + SPACING / 2 + rng.range(-120, 120);
      const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
      const cellW = 240;
      const cellH = 180;
      const originX = cx - (cols * cellW) / 2;
      const originY = cy - (Math.ceil(n / cols) * cellH) / 2;
      const first = board.notes.length;
      const tint = rng.below(5);
      for (let i = 0; i < n; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = originX + col * cellW + rng.range(0, 40);
        const y = originY + row * cellH + rng.range(0, 30);
        const w = rng.range(140, 196);
        const h = rng.range(96, 144);
        const noteTint = rng.below(4) === 0 ? rng.below(5) : tint;
        const title = ADJECTIVES[rng.below(ADJECTIVES.length)] + " " + NOUNS[rng.below(NOUNS.length)];
        const body = LINES[rng.below(LINES.length)];
        board.push({ x, y, w, h, tint: noteTint, title, body });
        if (i > 0 && rng.below(3) === 0) {
          const to = first + rng.below(i);
          board.edges.push([to, first + i]);
        }
      }
      made += n;
      board.clusters.push({ start: first, end: first + n });
    }
    return board;
  }

  private push(note: Note): number {
    const id = this.notes.length;
    this.index.insert(id, noteRect(note));
    this.notes.push(note);
    this.live += 1;
    this.layout = nextStamp();
    return id;
  }

  get length(): number {
    return this.live;
  }

  get(id: number): Note | undefined {
    return this.notes[id] ?? undefined;
  }

  *iter(): Generator<[number, Note]> {
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n) yield [i, n];
    }
  }

  nthLive(nth: number): Note | undefined {
    let seen = 0;
    for (const [, n] of this.iter()) {
      if (seen === nth) return n;
      seen += 1;
    }
    return undefined;
  }

  hit(p: Vec): number | null {
    return this.index.hit(p, (id) => {
      const n = this.get(id);
      return n ? noteRect(n) : undefined;
    });
  }

  within(r: Rect): number[] {
    return this.index.query(r).filter((id) => {
      const n = this.get(id);
      return n !== undefined && intersects(noteRect(n), r);
    });
  }

  bounds(): Rect | undefined {
    let out: Rect | undefined;
    for (const [, n] of this.iter()) out = out ? union(out, noteRect(n)) : noteRect(n);
    return out;
  }

  clusterBounds(at: number): Rect | undefined {
    const span = this.clusters[at];
    if (!span) return undefined;
    let out: Rect | undefined;
    for (let id = span.start; id < span.end; id++) {
      const n = this.get(id);
      if (n) out = out ? union(out, noteRect(n)) : noteRect(n);
    }
    return out;
  }

  add(at: Vec): number {
    const id = this.notes.length;
    return this.push({
      x: at[0] - 80,
      y: at[1] - 56,
      w: 160,
      h: 112,
      tint: id % 5,
      title: "New note " + (id + 1),
      body: "Double-click the board to add another",
    });
  }

  translate(id: number, d: Vec): void {
    const n = this.notes[id];
    if (!n) return;
    const old = noteRect(n);
    n.x += d[0];
    n.y += d[1];
    this.index.remove(id, old);
    this.index.insert(id, noteRect(n));
    this.layout = nextStamp();
  }

  rename(id: number, title: string): void {
    const n = this.notes[id];
    if (n) n.title = title;
  }

  delete(ids: number[]): void {
    for (const id of ids) {
      const n = this.notes[id];
      if (!n) continue;
      this.index.remove(id, noteRect(n));
      this.notes[id] = null;
      this.live -= 1;
      this.layout = nextStamp();
    }
    const gone = new Set(ids);
    this.edges = this.edges.filter(([a, b]) => !gone.has(a) && !gone.has(b));
  }
}

export function thousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
