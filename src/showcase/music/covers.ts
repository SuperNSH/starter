import { token, type CanvasRenderingContext2D } from "nsh";
import { withAlpha } from "../../ui/Tokens";
import type { AlbumId } from "./model";

export type Motif = "rings" | "stripes" | "grid" | "sun";

export interface CoverSpec {
  readonly from: number;
  readonly to: number;
  readonly motif: Motif;
  readonly angle: number;
  readonly cx: number;
  readonly cy: number;
}

const MOTIFS: readonly Motif[] = ["rings", "stripes", "grid", "sun"];

function mix(input: number): number {
  let x = (input + 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function spec(id: AlbumId): CoverSpec {
  const h = mix(id);
  const from = h % 5;
  const to = (from + 1 + ((h >>> 3) % 4)) % 5;
  return {
    from,
    to,
    motif: MOTIFS[(h >>> 6) % 4],
    angle: ((h >>> 9) % 8) / 8,
    cx: 0.25 + ((h >>> 12) % 50) / 100,
    cy: 0.25 + ((h >>> 18) % 50) / 100,
  };
}

function chart(index: number): string {
  const names = [token("chart-1"), token("chart-2"), token("chart-3"), token("chart-4"), token("chart-5")];
  return names[index % 5];
}

export function paintCover(cx: CanvasRenderingContext2D, side: number, id: AlbumId): void {
  if (side <= 0) return;
  const s = spec(id);
  const turn = s.angle * Math.PI * 2;
  const dx = (Math.cos(turn) * side) / 2;
  const dy = (Math.sin(turn) * side) / 2;
  const mid = side / 2;
  const gradient = cx.createLinearGradient(mid - dx, mid - dy, mid + dx, mid + dy);
  gradient.addColorStop(0, chart(s.from));
  gradient.addColorStop(1, chart(s.to));
  cx.fillStyle = gradient;
  cx.fillRect(0, 0, side, side);
  const ink = token("background");
  const x = s.cx * side;
  const y = s.cy * side;
  if (s.motif === "rings") {
    cx.lineWidth = side * 0.025;
    for (let i = 1; i <= 4; i++) {
      cx.strokeStyle = withAlpha(ink, 0.55 - i * 0.1);
      cx.beginPath();
      cx.arc(x, y, side * 0.1 * i, 0, Math.PI * 2);
      cx.stroke();
    }
  } else if (s.motif === "stripes") {
    cx.fillStyle = withAlpha(ink, 0.22);
    for (let i = 0; i < 6; i++) cx.fillRect(0, side * (0.1 + i * 0.15), side, side * 0.06);
  } else if (s.motif === "grid") {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const r = side * 0.03 * (1 + ((i + j) % 3));
        cx.fillStyle = withAlpha(ink, 0.35);
        cx.beginPath();
        cx.arc(side * (0.2 + i * 0.2), side * (0.2 + j * 0.2), r, 0, Math.PI * 2);
        cx.fill();
      }
    }
  } else {
    cx.fillStyle = withAlpha(ink, 0.75);
    cx.beginPath();
    cx.arc(x, y, side * 0.18, 0, Math.PI * 2);
    cx.fill();
    cx.fillStyle = withAlpha(chart(s.from), 0.5);
    cx.fillRect(0, side * 0.72, side, side * 0.28);
  }
}
