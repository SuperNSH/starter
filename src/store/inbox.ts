import { signal, untracked } from "nsh";
import { nowMs } from "../services/time";

export const INBOX_MAX = 50;

export interface Entry {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly atMs: number;
  readonly read: boolean;
  readonly shownBySystem: boolean;
}

export interface Inbox {
  readonly entries: readonly Entry[];
  readonly nextId: number;
}

export function push(inbox: Inbox, title: string, body: string, atMs: number, shownBySystem: boolean): { inbox: Inbox; id: number } {
  const id = inbox.nextId;
  const entry: Entry = { id, title, body, atMs, read: false, shownBySystem };
  return { inbox: { entries: [entry, ...inbox.entries].slice(0, INBOX_MAX), nextId: id + 1 }, id };
}

export function unreadOf(inbox: Inbox): number {
  return inbox.entries.filter((entry) => !entry.read).length;
}

export const EMPTY: Inbox = { entries: [], nextId: 1 };

const state = signal<Inbox>(EMPTY);

export function entries(): readonly Entry[] {
  return state().entries;
}

export function unread(): number {
  return unreadOf(state());
}

export function record(title: string, body: string, shownBySystem: boolean): number {
  const at = nowMs();
  const result = push(untracked(state), title, body, at, shownBySystem);
  state.set(result.inbox);
  return result.id;
}

export function markRead(id: number): void {
  state.update((inbox) => ({ ...inbox, entries: inbox.entries.map((entry) => (entry.id === id ? { ...entry, read: true } : entry)) }));
}

export function markAllRead(): void {
  state.update((inbox) => ({ ...inbox, entries: inbox.entries.map((entry) => (entry.read ? entry : { ...entry, read: true })) }));
}

export function clear(): void {
  state.update((inbox) => ({ ...inbox, entries: [] }));
}
