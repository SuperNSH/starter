import { split, Text, token, View } from "nsh";
import type { JSX, ViewProps } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import { focusRing } from "./Button";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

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
  const frameHeight = () => own.height ?? design.height.tile;
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.label}
      role="radio"
      accessibilityState={{ checked: own.selected, disabled: rest.disabled }}
      class={classes("flex-col items-center gap-2 transition-colors", rest.class)}
      style={[{ width: frameWidth() + design.space.tile.outset, paddingHorizontal: design.space.tile.side, paddingVertical: design.space.tile.block }, rest.style]}
      hoverStyle={{ opacity: design.opacity.tileHover }}
      activeStyle={{ opacity: design.opacity.tilePress }}
      disabledStyle={{ opacity: design.opacity.tileDisabled }}
      focusVisibleStyle={focusRing()}
    >
      <View
        class="overflow-hidden"
        style={{
          width: frameWidth(),
          height: frameHeight(),
          borderRadius: design.radius.control + design.radius.tileStep,
          padding: design.space.tile.well,
          borderWidth: design.border.strong,
          borderColor: own.selected ? token("primary") : "transparent",
        }}
      >
        <View
          class="flex-1 overflow-hidden"
          style={{
            borderRadius: design.radius.control - design.radius.tileStep,
            borderWidth: design.border.hairline,
            borderColor: own.selected ? withAlpha(token("primary"), design.alpha.tileEdge) : token("border"),
          }}
        >
          {own.children}
        </View>
      </View>
      <Text
        class="text-xs text-center"
        style={{
          fontWeight: own.selected ? design.weight.semibold : design.weight.regular,
          color: own.selected ? token("foreground") : token("muted-foreground"),
          numberOfLines: 1,
        }}
      >
        {own.label}
      </Text>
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

export { Text as TileText };
