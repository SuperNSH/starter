import { colorScheme, Image, platform, split, Text, token } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { Accessor, ImageStyle, JSX, ViewStyle } from "nsh";
import { shaderGlass, useLook, useMaterial } from "./Glass";
import type { Look, Material } from "./Glass";
import { controlFrost, controlSurface, glassPress, glassSurface, glassSwell, primaryVeil, selectedTint, SOLID_RADIUS } from "./GlassButton";
import { svgUri } from "./Icons";
import { LiquidGlass } from "./LiquidGlass";
import { disabledDim, focusRing, hoverDim, hoverWash, pressDim, pressWash } from "./State";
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
  return step(size, design.height.control);
}

function touchSlop(size: ButtonSize): number {
  return touch() ? Math.max(0, (design.height.bar - buttonHeight(size)) / 2) : 0;
}

export function buttonFontSize(size: ButtonSize): number {
  return step(size, design.font.button);
}

function frame(size: ButtonSize, cls: string | null | undefined): ViewStyle {
  const style: ViewStyle = {
    minHeight: buttonHeight(size),
    paddingHorizontal: step(size, design.space.button),
    gap: design.space.sm,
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
    backgroundColor: dark() ? withAlpha(token("input"), design.alpha.track) : token("background"),
    borderWidth: design.border.hairline,
    borderColor: dark() ? token("input") : token("border"),
    boxShadow: dark() ? undefined : [{ ...design.shadow.control, color: withAlpha(token("foreground"), design.alpha.hint) }],
  };
}

function dims(variant: ButtonVariant): boolean {
  return variant === "primary" || variant === "secondary" || variant === "danger";
}

function glassButtonSurface(variant: ButtonVariant): ViewStyle {
  if (variant === "ghost") return {};
  if (variant === "danger") return { backgroundColor: token("destructive") };
  if (variant === "primary") return glassSurface(true, "regular", token("primary"));
  if (variant === "outline") {
    return {
      backgroundColor: withAlpha(token("foreground"), design.glass.outline),
      borderWidth: design.border.hairline,
      borderColor: token("input"),
    };
  }
  const surface = glassSurface(true, "regular", null);
  return shaderGlass() ? surface : { ...surface, backgroundColor: withAlpha(token("foreground"), design.alpha.light) };
}

function labelColor(variant: ButtonVariant, look: Look): string {
  if (variant === "primary") return token("primary-foreground");
  if (variant === "danger") return token("destructive-foreground");
  if (variant === "secondary" && look === "solid") return token("secondary-foreground");
  return token("foreground");
}

function chosen(): ViewStyle {
  return { backgroundColor: selectedTint(), borderWidth: design.border.hairline, borderColor: token("primary") };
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
  const lensed = () => variant() === "primary" || variant() === "secondary";
  const marks = () => variant() === "outline";
  return (
    <BaseButton
      hitSlop={touchSlop(size())}
      {...rest}
      accessibilityLabel={own.name ?? undefined}
      class={classes("flex-row items-center justify-center transition-colors", variant() === "ghost" ? "bg-transparent" : null, rest.class)}
      style={[frame(size(), rest.class), glass() ? glassButtonSurface(variant()) : solidSurface(variant(), material()), rest.style]}
      selectedStyle={[marks() ? chosen() : {}, rest.selectedStyle]}
      hoverStyle={[dims(variant()) ? hoverDim() : marks() && rest.selected ? chosen() : hoverWash(), rest.selected ? rest.selectedStyle : {}, rest.hoverStyle]}
      activeStyle={[dims(variant()) ? pressDim() : pressWash(), glass() && lensed() ? glassSwell() : {}, rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[disabledDim(), rest.disabledStyle]}
    >
      <If when={lensed()}>
        <LiquidGlass inPage radius={SOLID_RADIUS} veil={variant() === "primary" ? primaryVeil() : null} />
      </If>
      {typeof own.children === "string" || typeof own.children === "number" || typeof own.children === "function" ? (
        <Text
          style={{
            fontWeight: design.weight.medium,
            numberOfLines: 1,
            fontSize: buttonFontSize(size()),
            color: labelColor(variant(), look()),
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
    <Button {...rest} variant="outline" size="small">
      {own.children}
    </Button>
  );
}

function circle(material: Material, quiet: boolean): ViewStyle {
  const side = buttonHeight("medium");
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
  const side = () => own.size ?? design.sized(design.icon.control);
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class={classes("items-center justify-center transition-colors", rest.class)}
      style={[circle(material(), own.quiet === true), rest.style]}
      selectedStyle={[{ backgroundColor: selectedTint() }, rest.selectedStyle]}
      hoverStyle={[!own.quiet ? hoverDim() : rest.selected ? [{ backgroundColor: selectedTint() }, rest.selectedStyle] : hoverWash(), rest.hoverStyle]}
      activeStyle={[own.quiet ? pressWash() : look() === "glass" ? glassPress() : pressDim(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[disabledDim(), rest.disabledStyle]}
    >
      <If when={!own.quiet}>
        <LiquidGlass inPage radius={buttonHeight("medium") / 2} veil={rest.selected ? selectedTint() : null} />
      </If>
      <Image src={svgUri(own.svg)} style={{ width: side(), height: side(), tintColor: token("foreground") } as ImageStyle} />
    </BaseButton>
  );
}
