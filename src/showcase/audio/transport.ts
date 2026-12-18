export const MAX_ZOOM = 64;
const MIN_SELECTION = 0.02;

export type Selection = readonly [number, number];

export interface Transport {
  readonly duration: number;
  readonly position: number;
  readonly playing: boolean;
  readonly selection: Selection | null;
  readonly looping: boolean;
  readonly zoom: number;
  readonly viewStart: number;
  readonly cue: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

export function newTransport(duration: number): Transport {
  return {
    duration,
    position: 0,
    playing: false,
    selection: null,
    looping: false,
    zoom: 1,
    viewStart: 0,
    cue: 0,
  };
}

export function visible(t: Transport): number {
  return t.duration / t.zoom;
}

function loopRegion(t: Transport): Selection | null {
  return t.looping && t.selection !== null ? t.selection : null;
}

function jumpTo(t: Transport, at: number): Transport {
  return { ...t, position: at, cue: (t.cue + 1) % 4294967296 };
}

function scrollTo(t: Transport, start: number): Transport {
  return { ...t, viewStart: clamp(start, 0, Math.max(t.duration - visible(t), 0)) };
}

function followView(t: Transport): Transport {
  const end = t.viewStart + visible(t);
  if (t.position < t.viewStart || t.position > end) return scrollTo(t, t.position);
  return t;
}

export function advance(t: Transport, seconds: number): Transport {
  if (!t.playing) return t;
  let next: Transport = { ...t, position: t.position + seconds };
  const loop = loopRegion(next);
  if (loop !== null) {
    if (next.position >= loop[1]) {
      next = jumpTo(next, loop[0] + ((next.position - loop[1]) % (loop[1] - loop[0])));
    }
  } else if (next.position >= next.duration) {
    next = { ...next, position: next.duration, playing: false };
  }
  return followView(next);
}

export function play(t: Transport): Transport {
  const loop = loopRegion(t);
  let next = t;
  if (loop !== null) {
    if (t.position < loop[0] || t.position >= loop[1]) next = jumpTo(t, loop[0]);
  } else if (t.position >= t.duration) {
    next = jumpTo(t, 0);
  }
  return { ...next, playing: true };
}

export function toggle(t: Transport): Transport {
  return t.playing ? { ...t, playing: false } : play(t);
}

export function stop(t: Transport): Transport {
  const loop = loopRegion(t);
  return followView(jumpTo({ ...t, playing: false }, loop !== null ? loop[0] : 0));
}

export function seek(t: Transport, at: number): Transport {
  return jumpTo(t, clamp(at, 0, t.duration));
}

export function follow(t: Transport, at: number): Transport {
  if (!t.playing) return t;
  return followView({ ...t, position: clamp(at, 0, t.duration) });
}

export function ended(t: Transport): Transport {
  if (t.playing && loopRegion(t) === null) return { ...t, position: t.duration, playing: false };
  return t;
}

export function clearSelection(t: Transport): Transport {
  return { ...t, selection: null, looping: false };
}

export function select(t: Transport, a: number, b: number): Transport {
  const low = Math.max(Math.min(a, b), 0);
  const high = Math.min(Math.max(a, b), t.duration);
  if (high - low < MIN_SELECTION) return clearSelection(t);
  return { ...t, selection: [low, high] };
}

export function setLooping(t: Transport, on: boolean): Transport {
  return { ...t, looping: on && t.selection !== null };
}

export function zoomBy(t: Transport, factor: number, anchor: number): Transport {
  const fraction = (anchor - t.viewStart) / visible(t);
  const zoomed = { ...t, zoom: clamp(t.zoom * factor, 1, MAX_ZOOM) };
  return scrollTo(zoomed, anchor - fraction * visible(zoomed));
}

export function fit(t: Transport): Transport {
  return { ...t, zoom: 1, viewStart: 0 };
}

export function zoomToSelection(t: Transport): Transport {
  if (t.selection === null) return t;
  const [a, b] = t.selection;
  const zoomed = { ...t, zoom: clamp(t.duration / ((b - a) * 1.1), 1, MAX_ZOOM) };
  return scrollTo(zoomed, (a + b) / 2 - visible(zoomed) / 2);
}

export function scroll(t: Transport, start: number): Transport {
  return scrollTo(t, start);
}

export function timeAt(t: Transport, x: number, width: number): number {
  const fraction = clamp(x / Math.max(width, 1), 0, 1);
  return t.viewStart + fraction * visible(t);
}

export function xOf(t: Transport, at: number, width: number): number {
  return ((at - t.viewStart) / visible(t)) * width;
}

function pad2(n: number): string {
  return n < 10 ? "0" + n : String(n);
}

export function formatSeconds(seconds: number): string {
  const cs = Math.round(seconds * 100);
  const m = Math.floor(cs / 6000);
  const s = Math.floor(cs / 100) % 60;
  const c = cs % 100;
  if (m > 0) return String(m) + ":" + pad2(s) + "." + pad2(c);
  return String(s) + "." + pad2(c) + " s";
}
