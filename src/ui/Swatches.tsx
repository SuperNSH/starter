import { split, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX, ViewProps } from "nsh";
import { classes } from "./Style";
import { focusRing, hoverDim, pressDim } from "./State";
import * as design from "./Design";

export interface SwatchesProps extends ViewProps {
  colours: readonly string[];
}

const SWATCHES_OWN = ["colours", "children"] as const;

export function Swatches(props: SwatchesProps): JSX.Element {
  const [own, rest] = split(props, SWATCHES_OWN);
  return (
    <View {...rest} class={classes("flex-row items-center gap-1", rest.class)}>
      <Each of={own.colours as string[]} key="index">
        {(color) => <View testID="swatch-chip" style={{ width: design.height.swatch, height: design.height.swatch, borderRadius: design.radius.inner, backgroundColor: color() }} />}
      </Each>
    </View>
  );
}

export interface SwatchButtonProps {
  color: string;
  selected: boolean;
  name: string;
  onPress: () => void;
  size?: number;
  testID?: string;
}

export function SwatchButton(props: SwatchButtonProps): JSX.Element {
  const size = () => props.size ?? design.height.compact;
  return (
    <BaseButton
      testID={props.testID}
      accessibilityLabel={props.name}
      accessibilityState={{ selected: props.selected }}
      onPress={() => props.onPress()}
      class="rounded-full"
      hitSlop={Math.max(0, (design.sized(design.height.control.small) - size()) / 2)}
      style={{
        width: size(),
        height: size(),
        backgroundColor: props.color,
        borderWidth: design.border.hairline,
        borderColor: token("border"),
        outlineWidth: props.selected ? design.focus.width : 0,
        outlineOffset: design.focus.offset,
        outlineColor: token("ring"),
      }}
      hoverStyle={hoverDim()}
      activeStyle={pressDim()}
      focusVisibleStyle={focusRing()}
    />
  );
}
