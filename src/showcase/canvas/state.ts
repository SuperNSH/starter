import { signal } from "nsh";

export type Point = [number, number];

export interface Stroke {
  series: number;
  width: number;
  points: Point[];
}

export const strokes = signal<Stroke[]>([]);
