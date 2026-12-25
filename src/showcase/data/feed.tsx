import { computed, effect, safeArea, signal, untracked, token, View } from "nsh";
import type { JSX } from "nsh";
import type { ReadonlyListSource } from "nsh";
import { t } from "nsh/i18n";
import { useMutation } from "nsh-query";
import { PageList } from "../../ui/Layout";
import { Caption } from "../../ui/Text";
import { ErrorState } from "../../ui/States";
import { MessageBanner } from "../../ui/Form";
import { online } from "../../store/connectivity";
import { PostCard, PostSkeleton } from "./post";
import { dataClient, postKey, type Feed } from "./queries";
import { applyLike, feedEdits, refreshFeed, reloads, revertLike, type FeedEdits } from "./state";
import * as api from "../../services/fakeApi";
import type { Post } from "../../services/fakeApi";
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

export interface FeedPageProps {
  feed: Feed;
  selected: () => number | null;
  open: (id: number) => void;
}

export function FeedPage(props: FeedPageProps): JSX.Element {
  const feed = props.feed;
  const rows = computed(() => {
    const edits = feedEdits();
    return (feed.data?.pages ?? []).flatMap((page) => page.posts).map((post) => applyEdits(post, edits));
  });
  const source = computed((): ReadonlyListSource<Post> => {
    const posts = rows();
    return { length: posts.length, at: (index: number) => posts[index] };
  });
  const like = useMutation<Post, unknown, LikeVariables, { detail?: Post }>(
    () => ({
      mutationFn: ({ postId, to }: LikeVariables) => api.like(postId, to),
      onMutate: ({ postId, to }: LikeVariables) => {
        const post = untracked(rows).find((candidate) => candidate.id === postId);
        if (!post || post.liked === to) return {};
        const likes = to ? post.likes + 1 : Math.max(0, post.likes - 1);
        applyLike(postId, to, likes);
        const detail = dataClient.getQueryData<Post>(postKey(postId));
        if (detail) dataClient.setQueryData<Post>(postKey(postId), { ...detail, liked: to, likes });
        return { detail };
      },
      onSuccess: (post: Post) => {
        applyLike(post.id, post.liked, post.likes);
        if (dataClient.getQueryData<Post>(postKey(post.id))) dataClient.setQueryData<Post>(postKey(post.id), post);
      },
      onError: (_error: unknown, variables: LikeVariables, context?: { detail?: Post }) => {
        revertLike(variables.postId);
        if (context?.detail) dataClient.setQueryData<Post>(postKey(variables.postId), context.detail);
      },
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
          <PostCard post={post()} selected={props.selected() === post().id} onOpen={() => props.open(post().id)} onLike={(to) => like.mutate({ postId: post().id, to })} />
        </View>
      )}
    </PageList>
  );
}
