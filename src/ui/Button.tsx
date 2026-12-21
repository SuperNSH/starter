import { colorScheme, Image, platform, split, Text, token } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { Accessor, ImageStyle, JSX, ViewStyle } from "nsh";
import { useLook } from "./Glass";
import type { Look } from "./Glass";
import { focusRing, glassPress, glassSide, glassSurface, SOLID_RADIUS, solidControl, toolbarHover } from "./GlassButton";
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

function frame(size: ButtonSize, cls: string | null | undefined, look: Look): ViewStyle {
  const style: ViewStyle = {
    minHeight: buttonHeight(size),
    paddingHorizontal: touch() ? step(size, 16, 20, 24) : step(size, 12, 16, 20),
    gap: touch() ? 8 : 6,
  };
  if (/(^|\s)rounded/.test(cls ?? "")) return style;
  return { ...style, borderRadius: look === "glass" ? CAPSULE : SOLID_RADIUS };
}

function tint(variant: ButtonVariant): string | null {
  if (variant === "primary") return token("primary");
  return null;
}

function dark(): boolean {
  return colorScheme() === "dark";
}

function solidSurface(variant: ButtonVariant): ViewStyle {
  if (variant === "primary") return { backgroundColor: token("primary") };
  if (variant === "danger") return { backgroundColor: dark() ? withAlpha(token("destructive"), 0.6) : token("destructive") };
  if (variant === "secondary") return { backgroundColor: token("secondary") };
  if (variant === "ghost") return {};
  return {
    backgroundColor: dark() ? withAlpha(token("input"), 0.3) : token("background"),
    borderWidth: 1,
    borderColor: dark() ? token("input") : token("border"),
    boxShadow: [{ x: 0, y: 1, blur: 2, color: withAlpha(token("foreground"), 0.05) }],
  };
}

function solidHover(variant: ButtonVariant): ViewStyle {
  if (variant === "primary" || variant === "danger") return { opacity: 0.9 };
  if (variant === "secondary") return { opacity: 0.8 };
  if (variant === "outline") return { backgroundColor: dark() ? withAlpha(token("input"), 0.5) : token("accent") };
  return { backgroundColor: dark() ? withAlpha(token("accent"), 0.5) : token("accent") };
}

function surface(variant: ButtonVariant): ViewStyle {
  if (variant === "ghost") return {};
  if (variant === "danger") return solidSurface("danger");
  if (variant === "outline") {
    return { ...glassSurface(true, "clear", null), borderWidth: 1, borderColor: withAlpha(token("foreground"), 0.16) };
  }
  return glassSurface(true, "regular", tint(variant));
}

function faintGlass(alpha: number): ViewStyle {
  return { backgroundColor: withAlpha(token("foreground"), alpha), backdropFilter: "blur(8px) saturate(1.4)" };
}

function hover(variant: ButtonVariant): ViewStyle {
  return variant === "ghost" ? faintGlass(0.08) : { opacity: 0.92 };
}

function press(variant: ButtonVariant): ViewStyle {
  return variant === "ghost" ? { ...faintGlass(0.14), ...glassPress() } : glassPress();
}

function labelColor(variant: ButtonVariant, look: Look, disabled: boolean): string {
  if (variant === "primary") return disabled && dark() ? token("foreground") : token("primary-foreground");
  if (variant === "danger") return token("destructive-foreground");
  if (variant === "secondary" && look === "solid") return token("secondary-foreground");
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
  const look = useLook();
  const variant = () => own.variant ?? "primary";
  const size = () => own.size ?? "medium";
  const glass = () => look() === "glass";
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      class={classes("flex-row items-center justify-center", variant() === "ghost" ? "bg-transparent" : null, rest.class)}
      style={[frame(size(), rest.class, look()), glass() ? surface(variant()) : solidSurface(variant()), rest.style]}
      hoverStyle={[glass() ? hover(variant()) : solidHover(variant()), rest.hoverStyle]}
      activeStyle={[glass() ? press(variant()) : { ...solidHover(variant()), scale: 0.98 }, rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.5 }, rest.disabledStyle]}
    >
      {typeof own.children === "string" || typeof own.children === "number" || typeof own.children === "function" ? (
        <Text
          style={{
            fontWeight: glass() ? 600 : 500,
            numberOfLines: 1,
            fontSize: buttonFontSize(size()),
            color: labelColor(variant(), look(), rest.disabled === true),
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

function circle(look: Look, quiet: boolean): ViewStyle {
  const side = glassSide();
  if (quiet) return { width: side, height: side, borderRadius: side / 2 };
  const surface = look === "glass" ? glassSurface(true, "regular", null) : solidControl();
  return { ...surface, width: side, height: side, borderRadius: side / 2 };
}

export interface IconSvgButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  svg: string;
  name: string;
  onPress: () => void;
  size?: number;
  quiet?: boolean;
}

export function IconSvgButton(props: IconSvgButtonProps): JSX.Element {
  const [own, rest] = split(props, ["svg", "name", "size", "quiet"] as const);
  const look = useLook();
  const side = () => own.size ?? (touch() ? 20 : 16);
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes("items-center justify-center", rest.class)}
      style={[circle(look(), own.quiet === true), rest.style]}
      hoverStyle={[toolbarHover(look() === "glass" && !own.quiet), rest.hoverStyle]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.5 }, rest.disabledStyle]}
    >
      <Image src={svgUri(own.svg)} style={{ width: side(), height: side(), tintColor: token("foreground") } as ImageStyle} />
    </BaseButton>
  );
}
