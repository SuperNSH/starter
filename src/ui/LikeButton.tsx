import { Image, token, View } from "nsh";
import type { ImageStyle, JSX } from "nsh";
import { Button } from "./Button";
import * as design from "./Design";
import { HEART, HEART_FILLED, svgUri } from "./Icons";
import { classes } from "./Style";
import { Label } from "./Text";

export interface LikeButtonProps {
  name: string;
  liked: boolean;
  likes: number | null;
  quiet?: boolean;
  onPress: () => void;
}

export function LikeButton(props: LikeButtonProps): JSX.Element {
  const tint = () => (props.liked ? token("primary") : token("muted-foreground"));
  const side = () => (props.quiet ? design.icon.medium : design.icon.small);
  return (
    <Button name={props.name} variant={props.quiet ? "ghost" : "outline"} size="small" selected={props.liked} disabled={props.likes === null} onPress={props.onPress}>
      <View class={classes("w-12 flex-row items-center gap-1", props.quiet ? "justify-start" : "justify-center")}>
        <Image src={svgUri(props.liked ? HEART_FILLED : HEART)} style={{ width: side(), height: side(), tintColor: tint() } as ImageStyle} />
        <If when={props.likes !== null}>
          {() => (
            <Label class="tabular-nums">{props.likes ?? 0}</Label>
          )}
        </If>
      </View>
    </Button>
  );
}
