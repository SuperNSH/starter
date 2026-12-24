import { colorScheme, Image, platform, reduceMotion, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { ImageStyle, JSX, ViewStyle } from "nsh";
import { blursInApp, frost, FROST_WITHOUT_BLUR, frostOf, major, nativeGlass, shaderGlass, useGlass, useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { svgUri } from "./Icons";
import { LiquidGlass } from "./LiquidGlass";
import { backdrop, glassHighlight, withAlpha } from "./Tokens";
import * as design from "./Design";

export type GlassMaterial = "regular" | "clear";

export function focusRing(): ViewStyle {
  return { outlineWidth: design.focus.width, outlineOffset: design.focus.offset, outlineColor: token("ring") };
}

export function glassSide(): number {
  return design.sized(design.height.glassControl);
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
      backgroundImage: `linear-gradient(180deg, ${withAlpha(fg, design.alpha.tintedSheen)} 0%, transparent ${design.gradient.tintedSheenEnd}%)`,
      borderWidth: design.border.hairline,
      borderColor: withAlpha(fg, design.alpha.tintedEdge),
      boxShadow: [{ ...design.shadow.tintedControl, color: withAlpha(backdrop(), design.alpha.tintedShadow) }],
      backdropFilter: blur ? design.blurFilter(design.blur.tintedControl) : undefined,
    };
  }
  const baseFill = blur ? withAlpha(bg, design.alpha.fallbackFill[material]) : withAlpha(token("popover"), design.alpha.fallbackOpaque[material]);
  return {
    backgroundColor: baseFill,
    backgroundImage: `linear-gradient(180deg, ${withAlpha(fg, design.alpha.fallbackSheen[material])} 0%, ${withAlpha(fg, design.alpha.fallbackSheenMiddle)} ${design.gradient.fallbackSheenMiddle}%, ${withAlpha(bg, design.alpha.fallbackSheenFoot)} 100%)`,
    borderWidth: design.border.hairline,
    borderColor: clear ? withAlpha(fg, design.alpha.fallbackEdge) : glassHighlight(),
    boxShadow: [{ ...design.shadow.glassControl, color: withAlpha(backdrop(), design.alpha.fallbackShadow) }],
    backdropFilter: blur ? design.blurFilter(clear ? design.blur.clearControl : design.blur.regularControl) : undefined,
  };
}

export function glassSurface(glass: boolean, material: GlassMaterial, tint: string | null): ViewStyle {
  if (!glass) {
    return {
      backgroundColor: tint ?? withAlpha(token("muted-foreground"), design.alpha.flatFill),
      borderWidth: tint === null ? design.border.hairline : 0,
      borderColor: withAlpha(token("border"), design.alpha.flatEdge),
    };
  }
  if (shaderGlass()) {
    return {
      backgroundColor: "transparent",
      borderWidth: 0,
      boxShadow: [{ ...design.shadow.glassControl, color: withAlpha(backdrop(), design.alpha.fallbackShadow) }],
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
      borderColor: withAlpha(token("foreground"), design.alpha.nativeTintEdge),
    };
  }
  return {
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: withAlpha(token("foreground"), design.alpha.nativeEdge),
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
  return glass ? {} : { backgroundColor: withAlpha(token("foreground"), design.alpha.toolbarHover) };
}

export function solidControl(): ViewStyle {
  return {
    backgroundColor: colorScheme() === "dark" ? withAlpha(token("foreground"), design.alpha.solidControlDark) : token("background"),
    borderWidth: design.border.hairline,
    borderStyle: "solid",
    borderColor: token("input"),
    borderRadius: SOLID_RADIUS,
    boxShadow: colorScheme() === "dark" ? undefined : [{ ...design.shadow.control, color: withAlpha(token("foreground"), design.alpha.controlShadow) }],
  };
}

export function controlSurface(material: Material): ViewStyle {
  if (material === "glass") return glassSurface(true, "regular", null);
  return { ...solidControl(), ...controlFrost(token(colorScheme() === "dark" ? "popover" : "background"), material) };
}

export function selectedPill(): string {
  return colorScheme() === "dark" ? withAlpha(token("foreground"), design.alpha.selectedPill) : token("background");
}

function pillSurface(material: Material, kind: GlassMaterial, tint: string | null): ViewStyle {
  const base = glassSurface(material === "glass", kind, tint);
  return material === "glass" || tint !== null ? base : { ...base, ...controlFrost(token("secondary"), material) };
}

export function glassSwell(): ViewStyle {
  return shaderGlass() && !reduceMotion() ? { transform: [{ scale: design.liquid.pressScale }] } : {};
}

export function glassPress(): ViewStyle {
  return { opacity: design.opacity.press, ...glassSwell() };
}

export interface GlassIconButtonProps extends Omit<BaseButtonProps, "accessibilityLabel" | "children"> {
  svg: string;
  name: string;
  onPress: () => void;
  material?: GlassMaterial;
  prominent?: boolean;
}

const ICON_OWN = ["svg", "name", "material", "prominent"] as const;

export function GlassIconButton(props: GlassIconButtonProps): JSX.Element {
  const [own, rest] = split(props, ICON_OWN);
  const glass = useGlass();
  const material = useMaterial();
  const side = () => glassSide();
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class="items-center justify-center rounded-full"
      style={[
        { width: side(), height: side(), borderRadius: glass() ? side() / 2 : SOLID_RADIUS },
        own.prominent || own.material !== undefined ? pillSurface(material(), own.material ?? "regular", own.prominent ? token("primary") : null) : toolbarSurface(glass()),
        rest.style,
      ]}
      hoverStyle={[toolbarHover(glass()), rest.hoverStyle]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: design.opacity.disabled }, rest.disabledStyle]}
    >
      <LiquidGlass radius={side() / 2} clear={own.material === "clear"} veil={own.prominent ? primaryVeil() : null} />
      <Image
        src={svgUri(own.svg)}
        style={{ width: design.sized(design.icon.control), height: design.sized(design.icon.control), tintColor: own.prominent ? token("primary-foreground") : token("foreground") } as ImageStyle}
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
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name ?? own.label}
      class="flex-row items-center justify-center rounded-full"
      style={[
        { height: glassSide(), paddingHorizontal: design.sized(design.space.glassButton.side), gap: design.space.glassButton.gap, borderRadius: glass() ? glassSide() / 2 : SOLID_RADIUS },
        pillSurface(material(), own.material ?? "regular", own.prominent ? token("primary") : null),
        rest.style,
      ]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: design.opacity.disabled }, rest.disabledStyle]}
    >
      <LiquidGlass radius={glassSide() / 2} clear={own.material === "clear"} veil={own.prominent ? primaryVeil() : null} />
      <If when={own.svg !== undefined}>
        {() => <Image src={svgUri(own.svg ?? "")} style={{ width: design.sized(design.icon.glassButton), height: design.sized(design.icon.glassButton), tintColor: ink() } as ImageStyle} />}
      </If>
      <Text style={{ fontSize: design.sized(design.font.glassButton), fontWeight: design.weight.semibold, numberOfLines: 1, color: ink() }}>{own.label}</Text>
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
        { height: glassSide() + design.height.glassBarRim, paddingHorizontal: design.space.glassBar.side, gap: design.space.glassBar.gap, borderRadius: glass() ? (glassSide() + design.height.glassBarRim) / 2 : SOLID_RADIUS + design.radius.glassBarStep },
        glass() ? glassSurface(true, props.material ?? "regular", null) : { ...frost(token("background")), borderWidth: design.border.hairline, borderColor: token("border") },
      ]}
    >
      <LiquidGlass radius={(glassSide() + design.height.glassBarRim) / 2} clear={props.material === "clear"} />
      <Each of={props.items} key="index">
        {(item, index) => (
          <BaseButton
            accessibilityLabel={item().name}
            onPress={() => props.onPress(index())}
            class="items-center justify-center rounded-full"
            style={{ width: glassSide() + design.height.glassBarRim, height: glassSide(), borderRadius: glass() ? glassSide() / 2 : SOLID_RADIUS }}
            activeStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.barPress) }}
            focusVisibleStyle={focusRing()}
          >
            <Image src={svgUri(item().svg)} style={{ width: design.sized(design.icon.control), height: design.sized(design.icon.control), tintColor: token("foreground") } as ImageStyle} />
          </BaseButton>
        )}
      </Each>
    </View>
  );
}
