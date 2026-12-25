import { computed, effect, safeArea, signal, untracked, token, View } from "nsh";
import type { JSX } from "nsh";
import type { ReadonlyListSource } from "nsh";
import { t } from "nsh/i18n";
import { useInfiniteQuery, useMutation } from "nsh-query";
import { Button } from "../../ui/Button";
import { PageList, SkeletonOf } from "../../ui/Layout";
import { Caption, RowLabel } from "../../ui/Text";
import { ErrorState } from "../../ui/States";
import { MessageBanner } from "../../ui/Form";
import { LikeButton } from "../../ui/LikeButton";
import { online } from "../../store/connectivity";
import { dataClient, FEED_KEY } from "./queries";
import { applyLike, feedEdits, openPost, recordQuery, refreshFeed, reloads, revertLike, type FeedEdits } from "./state";
import * as api from "../../services/fakeApi";
import type { Post, PostPage } from "../../services/fakeApi";
import * as design from "../../ui/Design";

export function commentLine(count: number): string {
  if (count === 0) return t("data.no_comments");
  if (count === 1) return t("data.one_comment");
  return t("data.comments", { n: count });
}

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
      estimatedItemSize={120}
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
            <View class="items-center gap-3">
              <SkeletonOf height={design.showcase.feedSkeleton} />
              <SkeletonOf height={design.showcase.feedSkeleton} />
              <SkeletonOf height={design.showcase.feedSkeleton} />
              <SkeletonOf height={design.showcase.feedSkeleton} />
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
      {(post: () => Post) => <PostRow post={post} onLike={(to) => like.mutate({ postId: post().id, to })} />}
    </PageList>
  );
}

function PostRow(props: { post: () => Post; onLike: (to: boolean) => void }): JSX.Element {
  return <View class="flex-row items-center gap-3 pb-3">{() => PostCells(props.post(), props.onLike)}</View>;
}

function PostCells(post: Post, onLike: (to: boolean) => void): JSX.Element {
  return (
    <View class="flex-1 flex-row items-center gap-3">
      <Button name={`Post ${post.id}, ${post.title}`} variant="ghost" class="flex-1 items-stretch rounded-(--radius-card) border border-border bg-card p-4" onPress={() => openPost(post.id)}>
        <View class="flex-1 gap-1">
          <RowLabel>{post.title}</RowLabel>
          <Caption class="line-clamp-2">{post.body}</Caption>
          <Caption>{post.author}</Caption>
          <Caption>{commentLine(post.comments)}</Caption>
        </View>
      </Button>
      <LikeButton name={`Like post ${post.id}`} liked={post.liked} likes={post.likes} onPress={() => onLike(!post.liked)} />
    </View>
  );
}
