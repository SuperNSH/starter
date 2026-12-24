import { Image, Text, token, View } from "nsh";
import type { ImageStyle, JSX } from "nsh";
import { Button } from "../../ui/Button";
import { HEART, HEART_FILLED, svgUri } from "../../ui/Icons";
import * as design from "../../ui/Design";

export function LikeButton(props: { postId: number; liked: boolean; likes: number | null; onPress: () => void }): JSX.Element {
  const tint = () => (props.liked ? token("primary") : token("muted-foreground"));
  return (
    <Button name={`Like post ${props.postId}`} variant="outline" size="small" selected={props.liked} disabled={props.likes === null} onPress={props.onPress}>
      <View class="w-12 flex-row items-center justify-center gap-1.5">
        <Image src={svgUri(props.liked ? HEART_FILLED : HEART)} style={{ width: design.demo.icon.inline, height: design.demo.icon.inline, tintColor: tint() } as ImageStyle} />
        <If when={props.likes !== null}>
          {() => (
            <Text class="text-xs font-medium tabular-nums" style={{ color: token("foreground") }}>
              {props.likes ?? 0}
            </Text>
          )}
        </If>
      </View>
    </Button>
  );
}
