import { split, Text, token, View } from "nsh";
import type { JSX, ViewProps } from "nsh";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import { Button, focusRing } from "./Button";
import { Label } from "./Text";
import { classes } from "./Style";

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

/** A choice drawn as a card: a radio that reports `checked` to screen readers. */
export function Tile(props: TileProps): JSX.Element {
  const [own, rest] = split(props, TILE_OWN);
  return (
    <Button
      {...rest}
      name={own.label}
      role="radio"
      accessibilityState={{ checked: own.selected, disabled: rest.disabled }}
      variant="outline"
      class={classes("flex-col items-center justify-center gap-2 p-2 rounded-(--radius)", rest.class)}
      style={[
        { width: own.width ?? 112, minHeight: own.height ?? 96 },
        { borderWidth: own.selected ? 2 : 1, borderColor: own.selected ? token("primary") : token("border") },
        rest.style,
      ]}
      focusVisibleStyle={focusRing()}
    >
      <View class="flex-1 w-full items-center justify-center gap-2">
        {own.children}
        <Label>{own.label}</Label>
      </View>
    </Button>
  );
}

export interface TileGroupProps extends ViewProps {
  accessibilityLabel: string;
}

const TILE_GROUP_OWN = ["accessibilityLabel", "children"] as const;

/** The tiles of one choice, read by screen readers as one radio group. */
export function TileGroup(props: TileGroupProps): JSX.Element {
  const [own, rest] = split(props, TILE_GROUP_OWN);
  return (
    <View {...rest} role="radiogroup" accessibilityLabel={own.accessibilityLabel} class={classes("flex-row flex-wrap gap-3", rest.class)}>
      {own.children}
    </View>
  );
}

export { Text as TileText };
