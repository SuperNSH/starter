import { Image, platform, reduceMotion, split, Text, token } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { Accessor, JSX, ViewStyle } from "nsh";
import { svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "small" | "medium" | "large";

export function focusRing(): ViewStyle {
  return { outlineWidth: 2, outlineOffset: 2, outlineColor: token("ring") };
}

function touch(): boolean {
  return !platform.desktop;
}

function minHeight(size: ButtonSize): number {
  if (touch()) return size === "small" ? 40 : size === "medium" ? 44 : 48;
  return size === "small" ? 24 : size === "medium" ? 28 : 34;
}

function frame(size: ButtonSize): ViewStyle {
  return {
    minHeight: minHeight(size),
    paddingHorizontal: size === "small" ? 8 : touch() || size === "large" ? 16 : 12,
    gap: size === "small" ? 4 : 6,
    borderRadius: touch() ? token("radius") : 6,
  };
}

function pressed(opacity: number, scale?: number): ViewStyle {
  return reduceMotion() || scale === undefined ? { opacity } : { opacity, scale };
}

const FRAME_CLASS = "flex-row items-center justify-center transition-colors";

function variantClass(variant: ButtonVariant): string {
  switch (variant) {
    case "primary":
      return "bg-primary shadow-xs";
    case "secondary":
      return "bg-secondary";
    case "outline":
      return "border border-border bg-card shadow-xs";
    case "ghost":
      return "bg-transparent";
    case "danger":
      return "bg-destructive shadow-xs";
  }
}

function labelColor(variant: ButtonVariant): string {
  switch (variant) {
    case "primary":
      return token("primary-foreground");
    case "secondary":
      return token("secondary-foreground");
    case "danger":
      return token("destructive-foreground");
    default:
      return token("foreground");
  }
}

function hover(variant: ButtonVariant): ViewStyle {
  if (variant === "primary") return { backgroundColor: withAlpha(token("primary"), 0.88) };
  if (variant === "danger") return { backgroundColor: withAlpha(token("destructive"), 0.88) };
  return { backgroundColor: token("accent") };
}

function fontSize(size: ButtonSize): number {
  if (touch()) return size === "small" ? 12 : size === "medium" ? 14 : 16;
  return size === "small" ? 12 : size === "medium" ? 13 : 14;
}

export interface ButtonControlProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** What screen readers say. */
  name?: string | null;
  /** A label, or an accessor of one that follows its signals. */
  children?: JSX.Element | string | number | Accessor<string | number>;
}

const BUTTON_OWN = ["variant", "size", "name", "children"] as const;

export function Button(props: ButtonControlProps): JSX.Element {
  const [own, rest] = split(props, BUTTON_OWN);
  const variant = own.variant ?? "primary";
  const size = own.size ?? "medium";
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      class={classes(FRAME_CLASS, variantClass(variant), rest.class)}
      style={[frame(size), rest.style]}
      hoverStyle={[hover(variant), rest.hoverStyle]}
      activeStyle={[pressed(0.85, touch() ? 0.98 : undefined), rest.activeStyle]}
      focusStyle={[focusRing(), rest.focusStyle]}
      disabledStyle={[{ opacity: 0.5 }, rest.disabledStyle]}
    >
      {typeof own.children === "string" || typeof own.children === "number" || typeof own.children === "function" ? (
        <Text
          style={{
            fontWeight: 500,
            numberOfLines: 1,
            fontSize: fontSize(size),
            color: labelColor(variant),
          }}
        >
          {typeof own.children === "function" ? own.children() : own.children}
        </Text>
      ) : (
        own.children as JSX.Element
      )}
    </BaseButton>
  );
}

export interface ChoiceButtonProps extends Omit<ButtonControlProps, "variant" | "size"> {
  name: string;
  selected?: boolean;
}

export function ChoiceButton(props: ChoiceButtonProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  return (
    <Button
      {...rest}
      variant="outline"
      size="small"
      selectedStyle={{ backgroundColor: token("accent"), borderColor: token("primary") }}
    >
      {own.children}
    </Button>
  );
}

const ICON_CLASS = "flex-row items-center justify-center transition-colors hover:bg-accent";

function iconFrame(): ViewStyle {
  const side = touch() ? 40 : 28;
  return { minHeight: side, minWidth: side, borderRadius: touch() ? token("radius") : 6 };
}

export interface IconButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  glyph: string;
  name: string;
  onPress: () => void;
}

export function IconButton(props: IconButtonProps): JSX.Element {
  const [own, rest] = split(props, ["glyph", "name"] as const);
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes(ICON_CLASS, rest.class)}
      style={[iconFrame(), rest.style]}
      activeStyle={[pressed(0.7), rest.activeStyle]}
      focusStyle={[focusRing(), rest.focusStyle]}
      disabledStyle={[{ opacity: 0.5 }, rest.disabledStyle]}
    >
      <Text class="text-base text-foreground">{own.glyph}</Text>
    </BaseButton>
  );
}

export interface IconSvgButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  svg: string;
  name: string;
  onPress: () => void;
  size?: number;
}

export function IconSvgButton(props: IconSvgButtonProps): JSX.Element {
  const [own, rest] = split(props, ["svg", "name", "size"] as const);
  const side = own.size ?? 16;
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes(ICON_CLASS, rest.class)}
      style={[iconFrame(), rest.style]}
      activeStyle={[pressed(0.7), rest.activeStyle]}
      focusStyle={[focusRing(), rest.focusStyle]}
      disabledStyle={[{ opacity: 0.5 }, rest.disabledStyle]}
    >
      <Image src={svgUri(own.svg)} style={{ width: side, height: side, tintColor: token("muted-foreground") }} />
    </BaseButton>
  );
}
