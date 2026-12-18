export const LINES = [
  "Did the build go out?",
  "Yes, 2.4 is live on both stores",
  "Crash rate?",
  "Flat at 0.02 %",
  "The list scrolls so much smoother now",
  "Recycling plus native layout, no JS per frame",
];

export const PAGE = 15;
export const OLDEST = 1;
export const ROOM_END = 300;
export const WINDOW_TOP = 280;
export const WINDOW_BOTTOM = 240;

export interface Message {
  id: number;
  body: string;
  mine: boolean;
}

export function history(id: number): Message {
  return { id, body: LINES[id % LINES.length], mine: id % 3 === 0 };
}

/** Ids held above `held`, up to `ceiling`, newest first. */
export function newerPage(held: number, ceiling: number): number[] {
  const last = Math.min(held + PAGE, ceiling);
  return Array.from({ length: Math.max(0, last - held) }, (_, i) => last - i);
}

/** Ids held below `held`, down to the room's floor, newest first. */
export function olderPage(held: number): number[] {
  const first = Math.max(held - PAGE, OLDEST);
  return Array.from({ length: Math.max(0, held - first) }, (_, i) => held - 1 - i);
}
