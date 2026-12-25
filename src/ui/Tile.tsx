import { split, token, View } from "nsh";
import type { JSX, ViewProps, ViewStyle } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import { disabledDim, focusRing, hoverDim, pressDim } from "./State";
import { classes } from "./Style";
import { Label } from "./Text";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export function tileBox(width: number): ViewStyle {
  return { width: width + design.space.sm, paddingHorizontal: design.space.xs, paddingVertical: design.space.tight };
}

export interface TileFaceProps {
  label: string;
  selected: boolean;
  width: number;
  height: number;
  children?: JSX.Element;
}

export function TileFace(props: TileFaceProps): JSX.Element {
  return (
    <>
      <View
        class="overflow-hidden"
        style={{
          width: props.width,
          height: props.height,
          borderRadius: design.radius.control + design.radius.step,
          padding: design.space.tight,
          borderWidth: design.border.strong,
          borderColor: props.selected ? token("primary") : "transparent",
        }}
      >
        <View
          class="flex-1 overflow-hidden"
          style={{
            borderRadius: design.radius.control - design.radius.step,
            borderWidth: design.border.hairline,
            borderColor: props.selected ? withAlpha(token("primary"), design.alpha.third) : token("border"),
          }}
        >
          {props.children}
        </View>
      </View>
      <Label class="text-center" numberOfLines={1} style={{ color: props.selected ? token("foreground") : token("muted-foreground") }}>
        {props.label}
      </Label>
    </>
  );
}

export interface TileProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children" | "role" | "accessibilityState"> {
  label: string;
  selected: boolean;
  width?: number;
  height?: number;
  testID?: string;
  onPress: () => void;
  children?: JSX.Element;
}

const TILE_OWN = ["label", "selected", "width", "height", "children"] as const;

export function Tile(props: TileProps): JSX.Element {
  const [own, rest] = split(props, TILE_OWN);
  const frameWidth = () => own.width ?? design.layout.tileWidth;
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.label}
      role="radio"
      accessibilityState={{ checked: own.selected, disabled: rest.disabled }}
      class={classes("flex-col items-center gap-2 transition-colors", rest.class)}
      style={[tileBox(frameWidth()), rest.style]}
      hoverStyle={hoverDim()}
      activeStyle={pressDim()}
      disabledStyle={disabledDim()}
      focusVisibleStyle={focusRing()}
    >
      <TileFace label={own.label} selected={own.selected} width={frameWidth()} height={own.height ?? design.height.tile}>
        {own.children}
      </TileFace>
    </BaseButton>
  );
}

export interface TileGroupProps extends ViewProps {
  accessibilityLabel: string;
}

const TILE_GROUP_OWN = ["accessibilityLabel", "children"] as const;

export function TileGroup(props: TileGroupProps): JSX.Element {
  const [own, rest] = split(props, TILE_GROUP_OWN);
  return (
    <View {...rest} role="radiogroup" accessibilityLabel={own.accessibilityLabel} class={classes("flex-row flex-wrap gap-2", rest.class)}>
      {own.children}
    </View>
  );
}
