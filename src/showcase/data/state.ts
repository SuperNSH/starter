import { signal } from "nsh";
import { pushChild } from "../../store/nav";
import { nowMs } from "../../services/time";

export interface QueryInfo {
  key: readonly unknown[];
  status: "loading" | "loaded" | "error";
  note: string;
  updatedMs: number;
}

export interface LikeEdit {
  liked: boolean;
  likes: number;
}

export interface FeedEdits {
  likes: Record<number, LikeEdit>;
  comments: Record<number, number>;
}

export const presented = signal<number | null>(null);
export const reloads = signal(0);
export const feedEdits = signal<FeedEdits>({ likes: {}, comments: {} });
export const queryLog = signal<QueryInfo[]>([]);

export function openPost(id: number): void {
  if (!pushChild(`data/item/${id}`)) presented.set(id);
}

export function closePost(): void {
  presented.set(null);
}

export function refreshFeed(): void {
  reloads.update((n) => n + 1);
}

export function applyLike(postId: number, liked: boolean, likes: number): void {
  feedEdits.update((edits) => ({ ...edits, likes: { ...edits.likes, [postId]: { liked, likes } } }));
}

export function revertLike(postId: number): void {
  feedEdits.update((edits) => ({
    ...edits,
    likes: Object.fromEntries(Object.entries(edits.likes).filter(([id]) => Number(id) !== postId)),
  }));
}

export function applyCommentCount(postId: number, count: number): void {
  feedEdits.update((edits) => ({ ...edits, comments: { ...edits.comments, [postId]: count } }));
}

export function recordQuery(key: readonly unknown[], status: QueryInfo["status"], note: string): void {
  const id = key.map(String).join(",");
  const info: QueryInfo = { key, status, note, updatedMs: nowMs() };
  queryLog.update((log) => {
    const at = log.findIndex((entry) => entry.key.map(String).join(",") === id);
    if (at === -1) return [...log, info];
    return log.map((entry, index) => (index === at ? info : entry));
  });
}
