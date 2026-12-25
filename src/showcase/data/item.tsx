import { effect, View } from "nsh";
import type { JSX } from "nsh";
import { LikeButton } from "../../ui/LikeButton";
import { t } from "nsh/i18n";
import { createForm, inputProps } from "nsh-form";
import { useMutation, useQuery } from "nsh-query";
import { Button } from "../../ui/Button";
import { Card, Divider, PageScroll, PageBody, Section } from "../../ui/Layout";
import { Body, Caption, Label, Muted, SectionTitle } from "../../ui/Text";
import { ErrorState } from "../../ui/States";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { TextField } from "../../ui/Field";
import { ErrorLine } from "../../ui/Form";
import { commentsKey, COMMENT_TTL_MS, DETAIL_TTL_MS, STALE_CACHE_MS, dataClient, postKey } from "./queries";
import { applyCommentCount, applyLike, recordQuery, revertLike } from "./state";
import * as api from "../../services/fakeApi";
import type { Comment, Post } from "../../services/fakeApi";
import { hugOnDesktop } from "../../ui/Style";

export function DataItemPage(props: { id: number }): JSX.Element {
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

  return (
    <PageScroll testID="data-item-scroll" top={0}>
      <PageBody>
        <Card class="gap-2">
          <SectionTitle>{post.data?.title ?? t("data.item.loading")}</SectionTitle>
          <Muted>{post.data ? t("data.item.by", { author: post.data.author }) : ""}</Muted>
          <Body>{post.data?.body ?? ""}</Body>
          <View class="flex-row items-center gap-2">
            <LikeButton name={`Like post ${id}`} liked={post.data?.liked ?? false} likes={post.data?.likes ?? null} onPress={() => like.mutate(!post.data?.liked)} />
            <Caption>{post.data ? t("data.item.revision", { n: post.data.revision }) : ""}</Caption>
            {post.isFetching && post.data ? <Caption>{t("data.item.refreshing")}</Caption> : null}
          </View>
          {post.isError ? <ErrorState message={String(post.error ?? t("data.request_failed"))} onRetry={() => void post.refetch()} /> : null}
        </Card>
        <GroupSection title={t("data.comments", { n: comments.data?.length ?? 0 })}>
          {(comments.data?.length ?? 0) > 0 ? (
            <GroupCard>
              {() =>
                (comments.data ?? []).map((comment: Comment, at: number) => (
                  <View class="w-full flex-col">
                    {at > 0 ? <Divider /> : null}
                    <View class="gap-1 py-3">
                      <Label>{comment.author}</Label>
                      <Body>{comment.body}</Body>
                    </View>
                  </View>
                ))
              }
            </GroupCard>
          ) : null}
          {comments.isSuccess && (comments.data?.length ?? 0) === 0 ? <Muted>{t("data.no_comments")}</Muted> : null}
        </GroupSection>
        <Section title={t("data.item.add_comment")}>
          <form.Field
            name="body"
            validators={{ onChange: ({ value }) => (value.trim() === "" ? t("data.comment_required") : undefined) }}
          >
            {(field) => (
              <View class="gap-2">
                <TextField {...inputProps(field)} onChange={(text) => field().handleChange(text)} accessibilityLabel={t("data.item.comment_placeholder")} placeholder={t("data.item.comment_placeholder")} testID="data-comment" />
                {field().state.meta.errors.length > 0 ? <ErrorLine error={String(field().state.meta.errors[0])} /> : null}
              </View>
            )}
          </form.Field>
          <Button name={t("data.item.post")} class={hugOnDesktop()} testID="data-comment-post" onPress={() => void form.handleSubmit()}>
            {form.useStore((s) => s.isSubmitting)() ? t("data.item.posting") : t("data.item.post")}
          </Button>
        </Section>
      </PageBody>
    </PageScroll>
  );
}

