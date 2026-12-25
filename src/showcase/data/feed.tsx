import { computed, effect, safeArea, signal, untracked, token, View } from "nsh";
import type { JSX } from "nsh";
import type { ReadonlyListSource } from "nsh";
import { t } from "nsh/i18n";
import { useInfiniteQuery, useMutation } from "nsh-query";
import { PageList } from "../../ui/Layout";
import { Caption } from "../../ui/Text";
import { ErrorState } from "../../ui/States";
import { MessageBanner } from "../../ui/Form";
import { online } from "../../store/connectivity";
import { PostCard, PostSkeleton } from "./post";
import { dataClient, FEED_KEY } from "./queries";
import { applyLike, feedEdits, openPost, recordQuery, refreshFeed, reloads, revertLike, type FeedEdits } from "./state";
import * as api from "../../services/fakeApi";
import type { Post, PostPage } from "../../services/fakeApi";
import * as design from "../../ui/Design";

export function applyEdits(post: Post, edits: FeedEdits): Post {
  const like = edits.likes[post.id];
  const count = edits.comments[post.id];
  return {
    ...post,
    liked: like?.liked ?? post.liked,
    likes: like?.likes ?? post.likes,
    comments: count ?? post.comments,
  };
}

interface LikeVariables {
  postId: number;
  to: boolean;
}

export function FeedPage(): JSX.Element {
  const feed = useInfiniteQuery(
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
  const rows = computed(() => {
    const edits = feedEdits();
    return (feed.data?.pages ?? []).flatMap((page) => page.posts).map((post) => applyEdits(post, edits));
  });
  const source = computed((): ReadonlyListSource<Post> => {
    const posts = rows();
    return { length: posts.length, at: (index: number) => posts[index] };
  });
  const like = useMutation<Post, unknown, LikeVariables>(
    () => ({
      mutationFn: ({ postId, to }: LikeVariables) => api.like(postId, to),
      onMutate: ({ postId, to }: LikeVariables) => {
        const post = untracked(rows).find((candidate) => candidate.id === postId);
        if (!post || post.liked === to) return;
        applyLike(postId, to, to ? post.likes + 1 : Math.max(0, post.likes - 1));
      },
      onSuccess: (post: Post) => applyLike(post.id, post.liked, post.likes),
      onError: (_error: unknown, variables: LikeVariables) => revertLike(variables.postId),
    }),
    dataClient,
  );
  const refreshing = signal(false);
  const refreshedFrom = signal(0);
  const pull = {
    get refreshing() {
      return refreshing();
    },
    onRefresh: () => {
      feedEdits.set({ likes: {}, comments: {} });
      refreshedFrom.set(untracked(() => feed.dataUpdatedAt));
      refreshing.set(true);
      refreshFeed();
    },
  };
  effect(() => {
    const landed = feed.dataUpdatedAt !== refreshedFrom();
    if (refreshing() && (landed || feed.isError)) refreshing.set(false);
  });
  let seen = untracked(reloads);
  effect(() => {
    const now = reloads();
    if (now === seen) return;
    seen = now;
    void feed.refetch();
  });

  const loaded = () => (feed.data?.pages.length ?? 0) > 0;
  const failed = () => !loaded() && feed.isError;
  const offline = () => api.api().offline || !online();

  return (
    <PageList
      {...pull}
      testID="feed-list"
      each={source()}
      estimatedItemSize={design.showcase.feedPost}
      contentStyle={{ paddingLeft: design.sized(design.space.page) + safeArea().left, paddingRight: design.sized(design.space.page) + safeArea().right }}
      keyExtractor={(post: Post) => String(post.id)}
      loadMoreThreshold={1}
      onLoadMore={() => {
        if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
      }}
      header={
        <View class="gap-3">
          {offline() ? <MessageBanner message={online() ? t("data.feed.offline_switch") : t("data.feed.offline_device")} tone={token("warning")} /> : null}
          {loaded() || failed() ? null : (
            <View class="gap-3">
              <PostSkeleton />
              <PostSkeleton />
              <PostSkeleton />
              <PostSkeleton />
            </View>
          )}
          {failed() ? <ErrorState message={t("data.feed.failed")} onRetry={() => void feed.refetch()} retryTestID="feed-retry" /> : null}
        </View>
      }
      footer={
        <View class="items-center gap-2 py-2">
          {feed.isFetchingNextPage ? <Caption>{t("data.feed.loading_more")}</Caption> : null}
          {!feed.hasNextPage && loaded() ? <Caption>{t("data.feed.caught_up")}</Caption> : null}
        </View>
      }
    >
      {(post: () => Post) => (
        <View class="pb-3">
          <PostCard post={post()} onOpen={() => openPost(post().id)} onLike={(to) => like.mutate({ postId: post().id, to })} />
        </View>
      )}
    </PageList>
  );
}
