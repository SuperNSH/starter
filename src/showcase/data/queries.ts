import { QueryClient } from "nsh-query";
import { DETAIL_TTL_MS } from "../../services/fakeApi";

export const dataClient = new QueryClient();

export const FEED_KEY = ["feed"] as const;
export const COMMENT_TTL_MS = 60_000;
export const STALE_CACHE_MS = 300_000;
export { DETAIL_TTL_MS };

export function postKey(id: number): readonly ["post", string] {
  return ["post", String(id)] as const;
}

export function commentsKey(id: number): readonly ["comments", string] {
  return ["comments", String(id)] as const;
}
