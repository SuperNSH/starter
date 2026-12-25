import { Image, token, View } from "nsh";
import type { ImageStyle, JSX } from "nsh";
import { Button } from "./Button";
import * as design from "./Design";
import { HEART, HEART_FILLED, svgUri } from "./Icons";
import { Label } from "./Text";

export interface LikeButtonProps {
  name: string;
  liked: boolean;
  likes: number | null;
  onPress: () => void;
}

export function LikeButton(props: LikeButtonProps): JSX.Element {
  const tint = () => (props.liked ? token("primary") : token("muted-foreground"));
  return (
    <Button name={props.name} variant="outline" size="small" selected={props.liked} disabled={props.likes === null} onPress={props.onPress}>
      <View class="w-12 flex-row items-center justify-center gap-1">
        <Image src={svgUri(props.liked ? HEART_FILLED : HEART)} style={{ width: design.icon.small, height: design.icon.small, tintColor: tint() } as ImageStyle} />
        <If when={props.likes !== null}>
          {() => (
            <Label class="tabular-nums">{props.likes ?? 0}</Label>
          )}
        </If>
      </View>
    </Button>
  );
}
