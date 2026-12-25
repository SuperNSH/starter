import { Image, token, View } from "nsh";
import type { ImageStyle, JSX } from "nsh";
import { t } from "nsh/i18n";
import type { Post } from "../../services/fakeApi";
import { AvatarImage } from "../../ui/Avatar";
import { Button } from "../../ui/Button";
import * as design from "../../ui/Design";
import { MESSAGE_CIRCLE, svgUri } from "../../ui/Icons";
import { Card, Skeleton } from "../../ui/Layout";
import { LikeButton } from "../../ui/LikeButton";
import { rowSelectedWash } from "../../ui/State";
import { Body, Caption, Label, RowLabel, SectionTitle } from "../../ui/Text";

const HOUR = 60;
const DAY = 24 * HOUR;

export function postAge(minutes: number): string {
  if (minutes < HOUR) return t("data.age.minutes", { n: minutes });
  if (minutes < DAY) return t("data.age.hours", { n: Math.floor(minutes / HOUR) });
  return t("data.age.days", { n: Math.floor(minutes / DAY) });
}

function commentLine(count: number): string {
  return count === 0 ? t("data.comment") : commentCount(count);
}

export function commentCount(count: number): string {
  return count === 1 ? t("data.one_comment") : t("data.comments", { n: count });
}

export function PostContent(props: { post: Post }): JSX.Element {
  return (
    <View class="flex-col gap-3" style={{ pointerEvents: "none" }}>
      <View class="flex-row items-center gap-3">
        <AvatarImage src={null} name={props.post.author} size={design.height.avatar} />
        <View class="flex-1 flex-col">
          <RowLabel numberOfLines={1}>{props.post.author}</RowLabel>
          <Caption>{postAge(props.post.ageMinutes)}</Caption>
        </View>
      </View>
      <View class="flex-col gap-1">
        <SectionTitle>{props.post.title}</SectionTitle>
        <Body style={{ maxWidth: design.layout.textMax }}>{props.post.body}</Body>
      </View>
    </View>
  );
}

export function PostSkeleton(): JSX.Element {
  return (
    <Card>
      <View class="flex-row items-center gap-3">
        <Skeleton style={{ width: design.height.avatar, height: design.height.avatar, borderRadius: design.radius.pill }} />
        <View class="flex-1 flex-col gap-2">
          <Skeleton style={{ width: "30%", height: design.space.md }} />
          <Skeleton style={{ width: "15%", height: design.space.sm }} />
        </View>
      </View>
      <Skeleton style={{ width: "40%" }} />
      <Skeleton style={{ width: "80%", height: design.space.md }} />
      <Skeleton style={{ width: "25%", height: design.space.md }} />
    </Card>
  );
}

export interface PostActionsProps {
  post: Post;
  onLike: (to: boolean) => void;
  children?: JSX.Element;
}

export function PostActions(props: PostActionsProps): JSX.Element {
  return (
    <View class="flex-row items-center gap-2" style={{ marginLeft: -design.sized(design.space.button.small), pointerEvents: "box-none" }}>
      <LikeButton quiet name={`Like post ${props.post.id}`} liked={props.post.liked} likes={props.post.likes} onPress={() => props.onLike(!props.post.liked)} />
      {props.children}
    </View>
  );
}

export interface PostCardProps {
  post: Post;
  selected?: boolean;
  onOpen: () => void;
  onLike: (to: boolean) => void;
}

export function PostCard(props: PostCardProps): JSX.Element {
  return (
    <Card testID={`data-post-${props.post.id}`}>
      <Button name={`Post ${props.post.id}, ${props.post.title}`} variant="ghost" class="absolute inset-0 rounded-(--radius-card)" selected={props.selected} selectedStyle={rowSelectedWash()} onPress={props.onOpen} />
      <PostContent post={props.post} />
      <PostActions post={props.post} onLike={props.onLike}>
        <Button name={`Comment on post ${props.post.id}`} variant="ghost" size="small" onPress={props.onOpen}>
          <View class="flex-row items-center gap-1">
            <Image src={svgUri(MESSAGE_CIRCLE)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("muted-foreground") } as ImageStyle} />
            <Label class="tabular-nums">{commentLine(props.post.comments)}</Label>
          </View>
        </Button>
      </PostActions>
    </Card>
  );
}
