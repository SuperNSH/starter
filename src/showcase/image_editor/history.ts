import type { AdjustSpec } from "./adjust";
import { IDENTITY } from "./adjust";

export const LIMIT = 24;

export interface Entry<I> {
  label: string;
  image: I;
  adjust: AdjustSpec;
}

export interface History<I> {
  entries: Entry<I>[];
  at: number;
  limit: number;
  dropped: number;
}

export function newHistory<I>(label: string, image: I, limit: number = LIMIT): History<I> {
  return { entries: [{ label, image, adjust: IDENTITY }], at: 0, limit: Math.max(limit, 2), dropped: 0 };
}

export function current<I>(h: History<I>): I {
  return h.entries[h.at].image;
}

export function entryAt<I>(h: History<I>): Entry<I> {
  return h.entries[h.at];
}

export function keepAdjust<I>(h: History<I>, adjust: AdjustSpec): History<I> {
  const entries = h.entries.slice();
  entries[h.at] = { ...entries[h.at], adjust };
  return { ...h, entries };
}

export function push<I>(h: History<I>, label: string, image: I, adjust: AdjustSpec): History<I> {
  let entries = [...h.entries.slice(0, h.at + 1), { label, image, adjust }];
  let dropped = h.dropped;
  if (entries.length > h.limit) {
    const extra = entries.length - h.limit;
    entries = entries.slice(extra);
    dropped += extra;
  }
  return { ...h, entries, dropped, at: entries.length - 1 };
}

export function canUndo<I>(h: History<I>): boolean {
  return h.at > 0;
}

export function canRedo<I>(h: History<I>): boolean {
  return h.at + 1 < h.entries.length;
}

export function undo<I>(h: History<I>): History<I> {
  return canUndo(h) ? { ...h, at: h.at - 1 } : h;
}

export function redo<I>(h: History<I>): History<I> {
  return canRedo(h) ? { ...h, at: h.at + 1 } : h;
}

export function jump<I>(h: History<I>, i: number): History<I> {
  return i < h.entries.length ? { ...h, at: i } : h;
}

export function numberOf<I>(h: History<I>, i: number): number {
  return h.dropped + i;
}
