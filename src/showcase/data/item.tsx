import { effect, Text, View } from "nsh";
import type { JSX } from "nsh";
import { LikeButton } from "./like";
import { Input } from "nsh/base";
import { t } from "nsh/i18n";
import { createForm, inputProps } from "nsh-form";
import { useMutation, useQuery } from "nsh-query";
import { Button, IconSvgButton } from "../../ui/Button";
import { CHEVRON_LEFT } from "../../ui/Icons";
import { Card, PageScroll, PageBody } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";
import { ErrorLine } from "../../ui/Form";
import { commentsKey, COMMENT_TTL_MS, DETAIL_TTL_MS, STALE_CACHE_MS, dataClient, postKey } from "./queries";
import { applyCommentCount, applyLike, closePost, recordQuery, revertLike } from "./state";
import * as api from "../../services/fakeApi";
import type { Comment, Post } from "../../services/fakeApi";
import { hugOnDesktop } from "../../ui/Style";

export function DataItemPage(props: { id: number }): JSX.Element {
  return <PostDetail id={props.id} withBack={false} />;
}

export function PostDetail(props: { id: number; withBack: boolean }): JSX.Element {
  const id = props.id;
  const post = useQuery(
    () => ({
      queryKey: postKey(id),
      queryFn: async (): Promise<Post> => {
        recordQuery(postKey(id), "loading", `post ${id}`);
        try {
          const found = await api.post(id);
          recordQuery(postKey(id), "loaded", `rev ${found.revision}, ${found.likes} likes`);
          return found;
        } catch (error) {
          recordQuery(postKey(id), "error", String(error));
          throw error;
        }
      },
      staleTime: DETAIL_TTL_MS,
      gcTime: STALE_CACHE_MS,
      retry: 2,
      retryDelay: 200,
    }),
    dataClient,
  );
  const comments = useQuery(
    () => ({
      queryKey: commentsKey(id),
      queryFn: async (): Promise<Comment[]> => {
        recordQuery(commentsKey(id), "loading", `comments of post ${id}`);
        try {
          const found = await api.comments(id);
          recordQuery(commentsKey(id), "loaded", `${found.length} comments`);
          return [...found];
        } catch (error) {
          recordQuery(commentsKey(id), "error", String(error));
          throw error;
        }
      },
      staleTime: COMMENT_TTL_MS,
      retry: 2,
      retryDelay: 200,
    }),
    dataClient,
  );
  const like = useMutation(
    () => ({
      mutationFn: (to: boolean) => api.like(id, to),
      onMutate: (to: boolean) => {
        const previous = dataClient.getQueryData<Post>(postKey(id));
        if (previous && previous.liked !== to) {
          const likes = to ? previous.likes + 1 : Math.max(0, previous.likes - 1);
          dataClient.setQueryData<Post>(postKey(id), { ...previous, liked: to, likes });
          applyLike(id, to, likes);
        }
        return { previous };
      },
      onError: (_error: unknown, _to: boolean, context?: { previous?: Post }) => {
        if (context?.previous) dataClient.setQueryData<Post>(postKey(id), context.previous);
        revertLike(id);
      },
      onSuccess: (next: Post) => {
        dataClient.setQueryData<Post>(postKey(id), next);
        applyLike(id, next.liked, next.likes);
      },
    }),
    dataClient,
  );
  const addComment = useMutation(
    () => ({
      mutationFn: (body: string) => api.addComment(id, body),
      onSuccess: () => {
        void dataClient.invalidateQueries({ queryKey: postKey(id) });
        void dataClient.invalidateQueries({ queryKey: commentsKey(id) });
      },
    }),
    dataClient,
  );
  effect(() => {
    const current = post.data;
    if (current) applyCommentCount(current.id, current.comments);
  });

  const form = createForm(() => ({
    defaultValues: { body: "" },
    onSubmit: async ({ value }) => {
      await addComment.mutateAsync(value.body);
      form.reset();
    },
  }));

  const body = (
    <PageScroll testID="data-item-scroll" top={0}>
      <PageBody>
        <Card class="gap-2">
          <SectionTitle>{post.data?.title ?? t("data.item.loading")}</SectionTitle>
          <Muted>{post.data ? t("data.item.by", { author: post.data.author }) : ""}</Muted>
          <Text class="text-sm text-card-foreground">{post.data?.body ?? ""}</Text>
          <View class="flex-row items-center gap-2">
            <LikeButton postId={id} liked={post.data?.liked ?? false} likes={post.data?.likes ?? null} onPress={() => like.mutate(!post.data?.liked)} />
            <Muted>{post.data ? t("data.item.revision", { n: post.data.revision }) : ""}</Muted>
            {post.isFetching && post.data ? <Muted>{t("data.item.refreshing")}</Muted> : null}
          </View>
          {post.isError ? <ErrorLine error={String(post.error ?? t("data.request_failed"))} /> : null}
          {post.isError ? (
            <Button variant="secondary" size="small" onPress={() => void post.refetch()}>
              {t("data.retry")}
            </Button>
          ) : null}
        </Card>
        <Card class="gap-2 p-4">
          <View class="gap-2">
            <SectionTitle>{t("data.comments", { n: comments.data?.length ?? 0 })}</SectionTitle>
            {() =>
              (comments.data ?? []).map((comment: Comment) => (
                <View class="gap-1 rounded-lg border border-border bg-card p-3">
                  <Text class="text-xs font-medium text-card-foreground">{comment.author}</Text>
                  <Text class="text-xs text-card-foreground">{comment.body}</Text>
                </View>
              ))
            }
            {comments.isSuccess && (comments.data?.length ?? 0) === 0 ? <Muted>{t("data.no_comments")}</Muted> : null}
          </View>
        </Card>
        <View class="gap-2">
          <SectionTitle>{t("data.item.add_comment")}</SectionTitle>
          <form.Field
            name="body"
            validators={{ onChange: ({ value }) => (value.trim() === "" ? t("data.comment_required") : undefined) }}
          >
            {(field) => (
              <View class="gap-2">
                <Input {...inputProps(field)} accessibilityLabel="Say something about this post" placeholder={t("data.item.comment_placeholder")} testID="data-comment" />
                {field().state.meta.errors.length > 0 ? <ErrorLine error={String(field().state.meta.errors[0])} /> : null}
              </View>
            )}
          </form.Field>
          <Button name="Post" class={hugOnDesktop()} testID="data-comment-post" onPress={() => void form.handleSubmit()}>
            {form.useStore((s) => s.isSubmitting)() ? t("data.item.posting") : t("data.item.post")}
          </Button>
        </View>
      </PageBody>
    </PageScroll>
  );

  if (!props.withBack) return body;
  return (
    <View class="flex-1 gap-1">
      <View class="flex-row items-center px-2 py-2">
        <IconSvgButton svg={CHEVRON_LEFT} name="Back to feed" onPress={closePost} />
      </View>
      {body}
    </View>
  );
}

