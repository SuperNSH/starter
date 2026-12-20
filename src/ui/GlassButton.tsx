import { Image, platform, reduceMotion, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { ImageStyle, JSX, ViewStyle } from "nsh";
import { nativeGlass, useGlass } from "./Glass";
import { svgUri } from "./Icons";
import { withAlpha } from "./Tokens";

export type GlassMaterial = "regular" | "clear";

// Android's glass shader brightens toward white whatever the color scheme, where UIKit's darkens in dark mode.
const ANDROID_SCRIM = 0.55;

function touch(): boolean {
  return !platform.desktop;
}

export function focusRing(): ViewStyle {
  return { outlineWidth: 2, outlineOffset: 2, outlineColor: token("ring") };
}

export function glassSide(): number {
  return touch() ? 44 : 32;
}

function windowsGlassSurface(material: GlassMaterial, tint: string | null): ViewStyle {
  const clear = material === "clear";
  const fg = token("foreground");
  const bg = token("background");
  return {
    backgroundColor: tint !== null ? withAlpha(tint, 0.55) : withAlpha(bg, clear ? 0.14 : 0.3),
    borderWidth: 1,
    borderColor: withAlpha(fg, clear ? 0.1 : 0.14),
    backdropFilter: clear ? "blur(10px) saturate(1.4)" : "blur(24px) saturate(1.6)",
  };
}

export function glassSurface(glass: boolean, material: GlassMaterial, tint: string | null): ViewStyle {
  if (!glass) {
    return {
      backgroundColor: tint ?? withAlpha(token("muted-foreground"), 0.14),
      borderWidth: tint === null ? 1 : 0,
      borderColor: withAlpha(token("border"), 0.6),
    };
  }
  const real = nativeGlass();
  if (!real && platform.os === "windows") {
    return windowsGlassSurface(material, tint);
  }
  return {
    backgroundColor: real ? "transparent" : tint === null ? withAlpha(token("background"), 0.5) : withAlpha(tint, 0.85),
    borderWidth: real ? 0 : 1,
    borderColor: withAlpha(token("foreground"), 0.1),
    glassEffect: material === "clear" ? "clear interactive" : "regular interactive",
    glassTintColor: tint ?? (platform.os === "android" ? withAlpha(token("background"), ANDROID_SCRIM) : undefined),
    backdropFilter: material === "clear" ? "blur(8px) saturate(1.4)" : "blur(24px) saturate(1.6)",
  };
}

export function glassPress(): ViewStyle {
  return reduceMotion() ? { opacity: 0.8 } : { opacity: 0.9, scale: 0.96 };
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
  const side = () => glassSide();
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name}
      class="items-center justify-center rounded-full"
      style={[
        { width: side(), height: side(), borderRadius: side() / 2 },
        glassSurface(glass() || platform.os === "windows", own.material ?? "regular", own.prominent ? token("primary") : null),
        rest.style,
      ]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.4 }, rest.disabledStyle]}
    >
      <Image
        src={svgUri(own.svg)}
        style={{ width: touch() ? 20 : 16, height: touch() ? 20 : 16, tintColor: own.prominent ? token("primary-foreground") : token("foreground") } as ImageStyle}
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
  const ink = () => (own.prominent ? token("primary-foreground") : token("foreground"));
  return (
    <BaseButton
      {...rest}
      accessibilityLabel={own.name ?? own.label}
      class="flex-row items-center justify-center rounded-full"
      style={[
        { height: glassSide(), paddingHorizontal: touch() ? 20 : 14, gap: 6, borderRadius: glassSide() / 2 },
        glassSurface(glass() || platform.os === "windows", own.material ?? "regular", own.prominent ? token("primary") : null),
        rest.style,
      ]}
      activeStyle={[glassPress(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[{ opacity: 0.4 }, rest.disabledStyle]}
    >
      <If when={own.svg !== undefined}>
        {() => <Image src={svgUri(own.svg ?? "")} style={{ width: touch() ? 18 : 14, height: touch() ? 18 : 14, tintColor: ink() } as ImageStyle} />}
      </If>
      <Text style={{ fontSize: touch() ? 16 : 13, fontWeight: 600, numberOfLines: 1, color: ink() }}>{own.label}</Text>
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
      style={[{ height: glassSide() + 4, paddingHorizontal: 4, gap: 2, borderRadius: (glassSide() + 4) / 2 }, glassSurface(glass() || platform.os === "windows", props.material ?? "regular", null)]}
    >
      <Each of={props.items} key="index">
        {(item, index) => (
          <BaseButton
            accessibilityLabel={item().name}
            onPress={() => props.onPress(index())}
            class="items-center justify-center rounded-full"
            style={{ width: glassSide() + 4, height: glassSide(), borderRadius: glassSide() / 2 }}
            activeStyle={{ backgroundColor: withAlpha(token("foreground"), 0.12) }}
            focusVisibleStyle={focusRing()}
          >
            <Image src={svgUri(item().svg)} style={{ width: touch() ? 20 : 16, height: touch() ? 20 : 16, tintColor: token("foreground") } as ImageStyle} />
          </BaseButton>
        )}
      </Each>
    </View>
  );
}
