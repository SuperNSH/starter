import { colorScheme, Image, platform, split, Text, token } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { Accessor, ImageStyle, JSX, ViewStyle } from "nsh";
import { shaderGlass, useLook, useMaterial } from "./Glass";
import type { Look, Material } from "./Glass";
import { controlFrost, controlSurface, focusRing, glassPress, glassSide, glassSurface, glassSwell, primaryVeil, SOLID_RADIUS, toolbarHover } from "./GlassButton";
import { svgUri } from "./Icons";
import { LiquidGlass } from "./LiquidGlass";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export { focusRing };

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "small" | "medium" | "large";

function touch(): boolean {
  return !platform.desktop;
}

function step(size: ButtonSize, steps: Record<ButtonSize, design.Sized>): number {
  return design.sized(steps[size]);
}

export function buttonHeight(size: ButtonSize): number {
  return step(size, design.height.button);
}

function touchSlop(size: ButtonSize): number {
  return touch() ? Math.max(0, (design.height.touchTarget - buttonHeight(size)) / 2) : 0;
}

export function buttonFontSize(size: ButtonSize): number {
  return step(size, design.font.button);
}

function frame(size: ButtonSize, cls: string | null | undefined): ViewStyle {
  const style: ViewStyle = {
    minHeight: buttonHeight(size),
    paddingHorizontal: step(size, design.space.button),
    gap: design.sized(design.space.button.gap),
  };
  if (/(^|\s)rounded/.test(cls ?? "")) return style;
  return { ...style, borderRadius: SOLID_RADIUS };
}

function dark(): boolean {
  return colorScheme() === "dark";
}

function solidSurface(variant: ButtonVariant, material: Material): ViewStyle {
  if (variant === "primary") return { backgroundColor: token("primary") };
  if (variant === "danger") return { backgroundColor: token("destructive") };
  if (variant === "secondary") return controlFrost(token("secondary"), material);
  if (variant === "ghost") return {};
  return {
    backgroundColor: dark() ? withAlpha(token("input"), design.alpha.outlineFillDark) : token("background"),
    borderWidth: design.border.hairline,
    borderColor: dark() ? token("input") : token("border"),
    boxShadow: dark() ? undefined : [{ ...design.shadow.control, color: withAlpha(token("foreground"), design.alpha.controlShadow) }],
  };
}

function disabledSurface(variant: ButtonVariant, disabled: boolean): ViewStyle {
  return variant === "danger" && disabled ? { backgroundColor: withAlpha(token("destructive"), design.alpha.dangerDisabled) } : {};
}

function solidHover(variant: ButtonVariant): ViewStyle {
  if (variant === "primary" || variant === "danger") return { opacity: design.opacity.buttonHover };
  if (variant === "secondary") return { opacity: design.opacity.secondaryHover };
  if (variant === "outline") return { backgroundColor: dark() ? withAlpha(token("input"), design.alpha.outlineHoverDark) : token("accent") };
  return { backgroundColor: dark() ? withAlpha(token("accent"), design.alpha.ghostHoverDark) : token("accent") };
}

function glassButtonSurface(variant: ButtonVariant): ViewStyle {
  if (variant === "ghost") return {};
  if (variant === "danger") return { backgroundColor: token("destructive") };
  if (variant === "primary") return glassSurface(true, "regular", token("primary"));
  if (variant === "outline") {
    return {
      backgroundColor: withAlpha(token("foreground"), design.alpha.glassOutline),
      borderWidth: design.border.hairline,
      borderColor: token("input"),
    };
  }
  const surface = glassSurface(true, "regular", null);
  return shaderGlass() ? surface : { ...surface, backgroundColor: withAlpha(token("foreground"), design.alpha.glassSecondary) };
}

function glassHoverStyle(variant: ButtonVariant): ViewStyle {
  if (variant === "ghost") return { backgroundColor: withAlpha(token("foreground"), design.alpha.glassGhostHover) };
  if (variant === "outline") return { backgroundColor: withAlpha(token("foreground"), design.alpha.glassOutlineHover) };
  return { opacity: design.opacity.glassHover };
}

function labelColor(variant: ButtonVariant, look: Look, disabled: boolean): string {
  if (variant === "primary") return disabled && dark() ? token("foreground") : token("primary-foreground");
  if (variant === "danger") return disabled ? token("destructive") : token("destructive-foreground");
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
  const material = useMaterial();
  const variant = () => own.variant ?? "primary";
  const size = () => own.size ?? "medium";
  const glass = () => look() === "glass";
  const filled = () => variant() === "primary" || variant() === "secondary";
  return (
    <BaseButton
      hitSlop={touchSlop(size())}
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      class={classes("flex-row items-center justify-center transition-colors", variant() === "ghost" ? "bg-transparent" : null, rest.class)}
      style={[frame(size(), rest.class), glass() ? glassButtonSurface(variant()) : solidSurface(variant(), material()), disabledSurface(variant(), rest.disabled === true), rest.style]}
      hoverStyle={[glass() ? glassHoverStyle(variant()) : solidHover(variant()), rest.hoverStyle]}
      activeStyle={[glass() ? { ...glassHoverStyle(variant()), ...(filled() ? glassSwell() : {}), opacity: design.opacity.glassPressed } : { ...solidHover(variant()), opacity: design.opacity.solidPressed }, rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: variant() === "danger" ? design.opacity.disabledDanger : design.opacity.disabled }, rest.disabledStyle]}
    >
      <If when={filled()}>
        <LiquidGlass inPage radius={SOLID_RADIUS} veil={variant() === "primary" ? primaryVeil() : null} />
      </If>
      {typeof own.children === "string" || typeof own.children === "number" || typeof own.children === "function" ? (
        <Text
          style={{
            fontWeight: design.weight.medium,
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
      selectedStyle={{ backgroundColor: withAlpha(token("primary"), design.alpha.choiceSelected), borderWidth: design.border.hairline, borderColor: token("primary") }}
    >
      {own.children}
    </Button>
  );
}

function circle(material: Material, quiet: boolean): ViewStyle {
  const side = glassSide();
  const shape: ViewStyle = { width: side, height: side, borderRadius: material === "glass" ? side / 2 : SOLID_RADIUS };
  return quiet ? shape : { ...controlSurface(material), ...shape };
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
  const material = useMaterial();
  const side = () => own.size ?? (design.sized(design.icon.control));
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes("items-center justify-center transition-colors", rest.class)}
      style={[circle(material(), own.quiet === true), rest.style]}
      hoverStyle={[toolbarHover(look() === "glass" && !own.quiet), rest.hoverStyle]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: design.opacity.disabled }, rest.disabledStyle]}
    >
      <If when={!own.quiet}>
        <LiquidGlass inPage radius={glassSide() / 2} />
      </If>
      <Image src={svgUri(own.svg)} style={{ width: side(), height: side(), tintColor: token("foreground") } as ImageStyle} />
    </BaseButton>
  );
}
