import { t } from "nsh/i18n";

type Key = Parameters<typeof t>[0];

export interface Step {
  target: number;
  title: Key;
  body: Key;
}

export const TARGETS = [
  "tutorial-search",
  "tutorial-range",
  "tutorial-metrics",
  "tutorial-chart",
  "tutorial-filters",
  "tutorial-restart",
] as const;

export const STEPS: Step[] = [
  { target: 0, title: "tutorial.step.search.title", body: "tutorial.step.search.body" },
  { target: 1, title: "tutorial.step.range.title", body: "tutorial.step.range.body" },
  { target: 2, title: "tutorial.step.metrics.title", body: "tutorial.step.metrics.body" },
  { target: 3, title: "tutorial.step.chart.title", body: "tutorial.step.chart.body" },
  { target: 4, title: "tutorial.step.filters.title", body: "tutorial.step.filters.body" },
  { target: 5, title: "tutorial.step.restart.title", body: "tutorial.step.restart.body" },
];

export interface Progress {
  at: number;
  total: number;
}

export function startProgress(total: number): Progress {
  return { at: 0, total };
}

export function isFirst(p: Progress): boolean {
  return p.at === 0;
}

export function isLast(p: Progress): boolean {
  return p.at + 1 >= p.total;
}

export function nextProgress(p: Progress): Progress | null {
  return isLast(p) ? null : { at: p.at + 1, total: p.total };
}

export function backProgress(p: Progress): Progress {
  return { at: Math.max(0, p.at - 1), total: p.total };
}

export function progressLabel(p: Progress): string {
  return t("tutorial.progress", { n: String(p.at + 1), total: String(p.total) });
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function cutout(target: Rect, pad: number, w: number, h: number): Rect {
  const x = Math.max(target.x - pad, 0);
  const y = Math.max(target.y - pad, 0);
  const right = Math.min(target.x + target.w + pad, w);
  const bottom = Math.min(target.y + target.h + pad, h);
  return { x, y, w: Math.max(right - x, 0), h: Math.max(bottom - y, 0) };
}

export function bands(hole: Rect, w: number, h: number): Rect[] {
  const bottom = hole.y + hole.h;
  const right = hole.x + hole.w;
  return [
    { x: 0, y: 0, w, h: hole.y },
    { x: 0, y: bottom, w, h: Math.max(h - bottom, 0) },
    { x: 0, y: hole.y, w: hole.x, h: hole.h },
    { x: right, y: hole.y, w: Math.max(w - right, 0), h: hole.h },
  ];
}

export function placeCard(hole: Rect, cardW: number, cardH: number, w: number, h: number, margin: number): { x: number; y: number } {
  const gap = 12;
  const x = Math.max(Math.min(hole.x + hole.w / 2 - cardW / 2, w - cardW - margin), margin);
  let y: number;
  if (hole.y + hole.h + gap + cardH <= h - margin) y = hole.y + hole.h + gap;
  else if (hole.y - gap - cardH >= margin) y = hole.y - gap - cardH;
  else y = Math.max(h - cardH - margin, margin);
  return { x, y };
}
