import { token, View } from "nsh";
import type { JSX, ViewStyle } from "nsh";
import * as design from "./Design";
import { selectedTint } from "./GlassButton";
import { Body } from "./Text";

export interface BubbleProps {
  text: string;
  mine: boolean;
  footer?: JSX.Element;
}

function surface(mine: boolean): ViewStyle {
  return mine
    ? { backgroundColor: selectedTint(), borderBottomRightRadius: design.radius.inner }
    : { backgroundColor: token("card"), borderBottomLeftRadius: design.radius.inner };
}

export function Bubble(props: BubbleProps): JSX.Element {
  return (
    <View class={props.mine ? "max-w-[80%] gap-1 self-end items-end" : "max-w-[80%] gap-1 self-start items-start"}>
      <View class="rounded-(--radius-card) border border-border px-4 py-2" style={surface(props.mine)}>
        <Body>{props.text}</Body>
      </View>
      {props.footer}
    </View>
  );
}
