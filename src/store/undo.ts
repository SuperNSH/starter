import { signal, untracked } from "nsh";
import type { Route } from "../app/routes";
import { applyKey, applySchemeChoice, applyStyle, dark, type InterfaceStyle, interfaceStyle, type Mode, palette, schemeChoice, setDark, type SchemeChoice, themeFor, writeThemeFor } from "./appearance";
import { replace, pushed } from "./nav";

export const LIMIT = 50;

export type Change =
  | { readonly kind: "nav"; readonly routes: readonly Route[] }
  | { readonly kind: "dark"; readonly wasDark: boolean }
  | { readonly kind: "palette"; readonly key: string }
  | { readonly kind: "interfaceStyle"; readonly style: InterfaceStyle }
  | { readonly kind: "scheme"; readonly choice: SchemeChoice }
  | { readonly kind: "themeFor"; readonly mode: Mode; readonly key: string };

export interface Entry {
  readonly label: string;
  readonly change: Change;
}

export class UndoHistory {
  private past: readonly Entry[] = [];
  private future: readonly Entry[] = [];

  constructor(
    past: readonly Entry[] = [],
    future: readonly Entry[] = [],
  ) {
    this.past = past;
    this.future = future;
  }

  push(entry: Entry): UndoHistory {
    const past = [...this.past, entry];
    return new UndoHistory(past.length > LIMIT ? past.slice(past.length - LIMIT) : past, []);
  }

  record(current: readonly Route[]): UndoHistory {
    return this.push({ label: "Navigation", change: { kind: "nav", routes: current } });
  }

  stepBack(current: (change: Change) => Change): { history: UndoHistory; entry: Entry } | null {
    const entry = this.past[this.past.length - 1];
    if (!entry) return null;
    return {
      history: new UndoHistory(this.past.slice(0, -1), [...this.future, { label: entry.label, change: current(entry.change) }]),
      entry,
    };
  }

  stepForward(current: (change: Change) => Change): { history: UndoHistory; entry: Entry } | null {
    const entry = this.future[this.future.length - 1];
    if (!entry) return null;
    return {
      history: new UndoHistory([...this.past, { label: entry.label, change: current(entry.change) }], this.future.slice(0, -1)),
      entry,
    };
  }

  labels(): readonly string[] {
    return [...this.past].reverse().map((entry) => entry.label);
  }

  depth(): readonly [number, number] {
    return [this.past.length, this.future.length];
  }

  entries(): readonly Entry[] {
    return this.past;
  }
}

const steps = signal<UndoHistory>(new UndoHistory());

export function history(): Readonly<UndoHistory> {
  return steps();
}

export function depth(): readonly [number, number] {
  return steps().depth();
}

export function labels(): readonly string[] {
  return steps().labels();
}

export function record(label: string, change: Change): void {
  steps.update((current) => current.push({ label, change }));
}

function current(like: Change): Change {
  switch (like.kind) {
    case "nav":
      return { kind: "nav", routes: untracked(pushed) };
    case "dark":
      return { kind: "dark", wasDark: untracked(dark) };
    case "palette":
      return { kind: "palette", key: untracked(palette) };
    case "interfaceStyle":
      return { kind: "interfaceStyle", style: untracked(interfaceStyle) };
    case "scheme":
      return { kind: "scheme", choice: untracked(schemeChoice) };
    case "themeFor":
      return { kind: "themeFor", mode: like.mode, key: untracked(() => themeFor(like.mode)) };
  }
}

function apply(change: Change): void {
  switch (change.kind) {
    case "nav":
      replace(change.routes);
      break;
    case "dark":
      setDark(change.wasDark);
      break;
    case "palette":
      applyKey(change.key);
      break;
    case "interfaceStyle":
      applyStyle(change.style);
      break;
    case "scheme":
      applySchemeChoice(change.choice);
      break;
    case "themeFor":
      writeThemeFor(change.mode, change.key);
      break;
  }
}

export function undo(): void {
  const step = untracked(steps).stepBack(current);
  if (!step) return;
  steps.set(step.history);
  apply(step.entry.change);
}

export function redo(): void {
  const step = untracked(steps).stepForward(current);
  if (!step) return;
  steps.set(step.history);
  apply(step.entry.change);
}
