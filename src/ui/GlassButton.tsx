import { colorScheme, Image, platform, reduceMotion, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { ImageStyle, JSX, ViewStyle } from "nsh";
import { blursInApp, drawnGlass, frost, FROST_WITHOUT_BLUR, frostOf, major, nativeGlass, useGlass, useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { svgUri } from "./Icons";
import { LiquidGlass } from "./LiquidGlass";
import { backdrop, glassHighlight, withAlpha } from "./Tokens";
import { disabledDim, focusRing, hoverDim, hoverWash, pressDim, pressWash } from "./State";
import * as design from "./Design";

export { focusRing };

export type GlassMaterial = "regular" | "clear";

export function glassSide(): number {
  return design.sized(design.height.row);
}

function controlBlurs(): boolean {
  // why: backdrop blur on Windows samples neighbouring controls and smears their colour into the button.
  return platform.os !== "windows" && blursInApp(platform.os, major(platform.version));
}

export function controlFrost(fill: string, material: Material): ViewStyle {
  if (material === "transparent") return { backgroundColor: withAlpha(fill, design.material.controlClear) };
  if (material !== "solid" && !controlBlurs()) return { backgroundColor: withAlpha(fill, FROST_WITHOUT_BLUR) };
  return frostOf(fill, material, platform.os, major(platform.version));
}

function fallbackGlassSurface(material: GlassMaterial, tint: string | null): ViewStyle {
  const clear = material === "clear";
  const fg = token("foreground");
  const bg = token("background");
  const blur = controlBlurs();
  if (tint !== null) {
    return {
      backgroundColor: withAlpha(tint, design.material.controlTint),
      backgroundImage: `linear-gradient(180deg, ${withAlpha(fg, design.alpha.line)} 0%, transparent ${design.glass.stops.tintedEnd}%)`,
      borderWidth: design.border.hairline,
      borderColor: withAlpha(fg, design.alpha.tint),
      boxShadow: [{ ...design.shadow.tintedControl, color: withAlpha(backdrop(), design.alpha.third) }],
      backdropFilter: blur ? design.blurFilter(design.blur.tintedControl) : undefined,
    };
  }
  const baseFill = blur ? withAlpha(bg, design.glass.fill[material]) : withAlpha(token("popover"), design.glass.opaque[material]);
  return {
    backgroundColor: baseFill,
    backgroundImage: `linear-gradient(180deg, ${withAlpha(fg, design.glass.sheen[material])} 0%, ${withAlpha(fg, design.glass.outline)} ${design.glass.stops.fallbackMiddle}%, ${withAlpha(bg, design.alpha.line)} 100%)`,
    borderWidth: design.border.hairline,
    borderColor: clear ? withAlpha(fg, design.alpha.line) : glassHighlight(),
    boxShadow: [{ ...design.shadow.glassControl, color: withAlpha(backdrop(), design.glass.shadow) }],
    backdropFilter: blur ? design.blurFilter(clear ? design.blur.clearControl : design.blur.regularControl) : undefined,
  };
}

export function glassSurface(glass: boolean, material: GlassMaterial, tint: string | null): ViewStyle {
  if (!glass) {
    return {
      backgroundColor: tint ?? withAlpha(token("muted-foreground"), design.alpha.line),
      borderWidth: tint === null ? design.border.hairline : 0,
      borderColor: withAlpha(token("border"), design.glass.flatEdge),
    };
  }
  if (drawnGlass()) {
    return {
      backgroundColor: "transparent",
      borderWidth: 0,
      boxShadow: [{ ...design.shadow.glassControl, color: withAlpha(backdrop(), design.glass.shadow) }],
      transitionProperty: "transform, opacity",
      transitionDuration: design.liquid.pressTime,
    };
  }
  const real = nativeGlass();
  if (!real) {
    return fallbackGlassSurface(material, tint);
  }
  // why: AppKit greys a glass tint while its window is inactive, and Android's glass shader browns it.
  if (tint !== null && platform.os !== "ios") {
    return {
      backgroundColor: withAlpha(tint, design.material.controlTint),
      borderWidth: design.border.hairline,
      borderColor: withAlpha(token("foreground"), design.alpha.line),
    };
  }
  return {
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: withAlpha(token("foreground"), design.alpha.light),
    glassEffect: material === "clear" ? "clear interactive" : "regular interactive",
    glassTintColor: tint ?? (platform.os === "android" ? withAlpha(token("background"), design.material.glassScrim) : undefined),
  };
}

export function primaryVeil(): string {
  return withAlpha(token("primary"), design.material.controlTint);
}

export const SOLID_RADIUS = design.radius.control;

export function toolbarSurface(glass: boolean): ViewStyle {
  return glass ? glassSurface(true, "regular", null) : { backgroundColor: "transparent", borderWidth: 0, borderRadius: SOLID_RADIUS };
}

export function toolbarHover(glass: boolean): ViewStyle {
  return glass ? {} : hoverWash();
}

export function solidControl(): ViewStyle {
  return {
    backgroundColor: colorScheme() === "dark" ? withAlpha(token("foreground"), design.alpha.hint) : token("background"),
    borderWidth: design.border.hairline,
    borderStyle: "solid",
    borderColor: token("input"),
    borderRadius: SOLID_RADIUS,
    boxShadow: colorScheme() === "dark" ? undefined : [{ ...design.shadow.control, color: withAlpha(token("foreground"), design.alpha.hint) }],
  };
}

export function controlSurface(material: Material): ViewStyle {
  if (material === "glass") return glassSurface(true, "regular", null);
  return { ...solidControl(), ...controlFrost(token(colorScheme() === "dark" ? "popover" : "background"), material) };
}

export function selectedPill(): string {
  return colorScheme() === "dark" ? withAlpha(token("foreground"), design.alpha.tint) : token("background");
}

function pillSurface(material: Material, kind: GlassMaterial, tint: string | null): ViewStyle {
  const base = glassSurface(material === "glass", kind, tint);
  return material === "glass" || tint !== null ? base : { ...base, ...controlFrost(token("secondary"), material) };
}

export function selectedTint(): string {
  return withAlpha(token("primary"), design.alpha.tint);
}

export function glassSwell(): ViewStyle {
  return drawnGlass() && !reduceMotion() ? { transform: [{ scale: design.liquid.pressScale }] } : {};
}

export function glassPress(): ViewStyle {
  return { ...pressDim(), ...glassSwell() };
}

export interface GlassIconButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  svg: string;
  name: string;
  onPress: () => void;
  material?: GlassMaterial;
  prominent?: boolean;
  size?: "small" | "regular";
}

const ICON_OWN = ["svg", "name", "material", "prominent", "size"] as const;

export function GlassIconButton(props: GlassIconButtonProps): JSX.Element {
  const [own, rest] = split(props, ICON_OWN);
  const glass = useGlass();
  const material = useMaterial();
  const small = () => own.size === "small";
  const side = () => (small() ? design.sized(design.height.control.small) : glassSide());
  const icon = () => design.sized(small() ? design.icon.compact : design.icon.control);
  const filled = () => own.prominent === true || own.material !== undefined;
  const veil = () => (own.prominent ? primaryVeil() : rest.selected ? selectedTint() : null);
  return (
    <BaseButton
      hitSlop={small() && !platform.desktop ? (design.height.bar - side()) / 2 : 0}
      {...rest}
      accessibilityLabel={own.name}
      selectedStyle={[{ backgroundColor: selectedTint() }, rest.selectedStyle]}
      class="items-center justify-center rounded-full"
      style={[
        { width: side(), height: side(), borderRadius: glass() ? side() / 2 : SOLID_RADIUS },
        filled() ? pillSurface(material(), own.material ?? "regular", own.prominent ? token("primary") : null) : toolbarSurface(glass()),
        rest.style,
      ]}
      hoverStyle={[filled() ? hoverDim() : rest.selected ? [{ backgroundColor: selectedTint() }, rest.selectedStyle] : toolbarHover(glass()), rest.hoverStyle]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[disabledDim(), rest.disabledStyle]}
    >
      <LiquidGlass inBar={own.material === undefined} radius={side() / 2} clear={own.material === "clear"} opaque={own.prominent} veil={veil()} />
      <Image
        src={svgUri(own.svg)}
        style={{ width: icon(), height: icon(), tintColor: own.prominent ? token("primary-foreground") : token("foreground") } as ImageStyle}
      />
    </BaseButton>
  );
}

export interface GlassButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  label: string;
  onPress: () => void;
  svg?: string;
  name?: string;
  material?: GlassMaterial;
  prominent?: boolean;
}

const BUTTON_OWN = ["label", "svg", "name", "material", "prominent"] as const;

export function GlassButton(props: GlassButtonProps): JSX.Element {
  const [own, rest] = split(props, BUTTON_OWN);
  const glass = useGlass();
  const material = useMaterial();
  const ink = () => (own.prominent ? token("primary-foreground") : token("foreground"));
  const height = () => design.sized(design.height.control.medium);
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name ?? own.label}
      class="flex-row items-center justify-center rounded-full"
      style={[
        { height: height(), paddingHorizontal: design.sized(design.space.button.medium), gap: design.space.sm, borderRadius: glass() ? height() / 2 : SOLID_RADIUS },
        pillSurface(material(), own.material ?? "regular", own.prominent ? token("primary") : null),
        rest.style,
      ]}
      hoverStyle={[hoverDim(), rest.hoverStyle]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[disabledDim(), rest.disabledStyle]}
    >
      <LiquidGlass radius={height() / 2} clear={own.material === "clear"} opaque={own.prominent} veil={own.prominent ? primaryVeil() : null} />
      <If when={own.svg !== undefined}>
        {() => <Image src={svgUri(own.svg ?? "")} style={{ width: design.sized(design.icon.compact), height: design.sized(design.icon.compact), tintColor: ink() } as ImageStyle} />}
      </If>
      <Text style={{ fontSize: design.sized(design.font.control), fontWeight: design.weight.medium, numberOfLines: 1, color: ink() }}>{own.label}</Text>
    </BaseButton>
  );
}

export interface GlassBarItem {
  svg: string;
  name: string;
}

export interface GlassBarProps {
  items: GlassBarItem[];
  onPress: (index: number) => void;
  material?: GlassMaterial;
  testID?: string;
}

export function GlassBar(props: GlassBarProps): JSX.Element {
  const glass = useGlass();
  return (
    <View
      testID={props.testID}
      role="toolbar"
      class="flex-row self-start items-center rounded-full"
      style={[
        { height: glassSide() + design.space.xs, paddingHorizontal: design.space.xs, gap: design.space.tight, borderRadius: glass() ? (glassSide() + design.space.xs) / 2 : SOLID_RADIUS + design.radius.step },
        glass() ? glassSurface(true, props.material ?? "regular", null) : { ...frost(token("background")), borderWidth: design.border.hairline, borderColor: token("border") },
      ]}
    >
      <LiquidGlass radius={(glassSide() + design.space.xs) / 2} clear={props.material === "clear"} />
      <Each of={props.items} key="index">
        {(item, index) => (
          <BaseButton
            accessibilityLabel={item().name}
            onPress={() => props.onPress(index())}
            class="items-center justify-center rounded-full"
            style={{ width: glassSide() + design.space.xs, height: glassSide(), borderRadius: glass() ? glassSide() / 2 : SOLID_RADIUS }}
            hoverStyle={hoverWash()}
            activeStyle={pressWash()}
            focusVisibleStyle={focusRing()}
          >
            <Image src={svgUri(item().svg)} style={{ width: design.sized(design.icon.control), height: design.sized(design.icon.control), tintColor: token("foreground") } as ImageStyle} />
          </BaseButton>
        )}
      </Each>
    </View>
  );
}
