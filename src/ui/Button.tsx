import { Image, platform, split, Text, token } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { Accessor, ImageStyle, JSX, ViewStyle } from "nsh";
import { useGlass } from "./Glass";
import { focusRing, glassPress, glassSide, glassSurface } from "./GlassButton";
import { svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export { focusRing };

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "small" | "medium" | "large";

const CAPSULE = 9999;

function touch(): boolean {
  return !platform.desktop;
}

function step(size: ButtonSize, small: number, medium: number, large: number): number {
  return size === "small" ? small : size === "medium" ? medium : large;
}

export function buttonHeight(size: ButtonSize): number {
  return touch() ? step(size, 40, 46, 52) : step(size, 28, 34, 40);
}

export function buttonFontSize(size: ButtonSize): number {
  return touch() ? step(size, 15, 16, 17) : step(size, 13, 14, 15);
}

function frame(size: ButtonSize, cls: string | null | undefined): ViewStyle {
  const style: ViewStyle = {
    minHeight: buttonHeight(size),
    paddingHorizontal: touch() ? step(size, 16, 20, 24) : step(size, 12, 16, 20),
    gap: touch() ? 8 : 6,
  };
  return /(^|\s)rounded/.test(cls ?? "") ? style : { ...style, borderRadius: CAPSULE };
}

function tint(variant: ButtonVariant): string | null {
  if (variant === "primary") return token("primary");
  if (variant === "danger") return token("destructive");
  return null;
}

function surface(variant: ButtonVariant, glass: boolean): ViewStyle {
  return variant === "ghost" ? {} : glassSurface(glass, "regular", tint(variant));
}

function faintGlass(alpha: number): ViewStyle {
  return { backgroundColor: withAlpha(token("foreground"), alpha), backdropFilter: "blur(8px) saturate(1.4)" };
}

function hover(variant: ButtonVariant): ViewStyle {
  if (variant === "ghost") return faintGlass(0.08);
  return { opacity: 0.92 };
}

function press(variant: ButtonVariant): ViewStyle {
  return variant === "ghost" ? { ...faintGlass(0.14), ...glassPress() } : glassPress();
}

function labelColor(variant: ButtonVariant): string {
  if (variant === "primary") return token("primary-foreground");
  if (variant === "danger") return token("destructive-foreground");
  return token("foreground");
}

export interface ButtonControlProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  name?: string | null;
  children?: JSX.Element | string | number | Accessor<string | number>;
}

const BUTTON_OWN = ["variant", "size", "name", "children"] as const;

export function Button(props: ButtonControlProps): JSX.Element {
  const [own, rest] = split(props, BUTTON_OWN);
  const glass = useGlass();
  const variant = () => own.variant ?? "primary";
  const size = () => own.size ?? "medium";
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      class={classes("flex-row items-center justify-center", variant() === "ghost" ? "bg-transparent" : null, rest.class)}
      style={[frame(size(), rest.class), surface(variant(), glass()), rest.style]}
      hoverStyle={[hover(variant()), rest.hoverStyle]}
      activeStyle={[press(variant()), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.4 }, rest.disabledStyle]}
    >
      {typeof own.children === "string" || typeof own.children === "number" || typeof own.children === "function" ? (
        <Text
          style={{
            fontWeight: 600,
            numberOfLines: 1,
            fontSize: buttonFontSize(size()),
            color: labelColor(variant()),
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
      selectedStyle={{ backgroundColor: withAlpha(token("primary"), 0.18), borderWidth: 1, borderColor: token("primary") }}
    >
      {own.children}
    </Button>
  );
}

function circle(glass: boolean): ViewStyle {
  const side = glassSide();
  return { width: side, height: side, borderRadius: side / 2, ...glassSurface(glass, "regular", null) };
}

export interface IconButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  glyph: string;
  name: string;
  onPress: () => void;
}

export function IconButton(props: IconButtonProps): JSX.Element {
  const [own, rest] = split(props, ["glyph", "name"] as const);
  const glass = useGlass();
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes("items-center justify-center", rest.class)}
      style={[circle(glass()), rest.style]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.4 }, rest.disabledStyle]}
    >
      <Text style={{ fontSize: touch() ? 18 : 15, fontWeight: 600, color: token("foreground") }}>{own.glyph}</Text>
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
  const glass = useGlass();
  const side = () => own.size ?? (touch() ? 20 : 16);
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes("items-center justify-center", rest.class)}
      style={[circle(glass()), rest.style]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.4 }, rest.disabledStyle]}
    >
      <Image src={svgUri(own.svg)} style={{ width: side(), height: side(), tintColor: token("foreground") } as ImageStyle} />
    </BaseButton>
  );
}
