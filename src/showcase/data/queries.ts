import { QueryClient, useInfiniteQuery } from "nsh-query";
import * as api from "../../services/fakeApi";
import { DETAIL_TTL_MS, type PostPage } from "../../services/fakeApi";
import { recordQuery } from "./state";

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

export function useFeed() {
  return useInfiniteQuery(
    () => ({
      queryKey: FEED_KEY,
      initialPageParam: 0,
      queryFn: async ({ pageParam }: { pageParam: number }): Promise<PostPage> => {
        recordQuery(FEED_KEY, "loading", `page ${pageParam}`);
        try {
          const page = await api.postsPage(pageParam);
          recordQuery(FEED_KEY, "loaded", `${page.posts.length} posts, more ${page.nextCursor !== null}`);
          return page;
        } catch (error) {
          recordQuery(FEED_KEY, "error", String(error));
          throw error;
        }
      },
      getNextPageParam: (page: PostPage) => page.nextCursor ?? undefined,
      retry: 2,
      retryDelay: 200,
    }),
    dataClient,
  );
}

export type Feed = ReturnType<typeof useFeed>;
