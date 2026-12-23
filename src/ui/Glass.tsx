import { View, colorScheme, context, platform, split, token } from "nsh";
import type { Backdrop } from "nsh/desktop";
import type { Accessor, JSX, MacOSProps, MacOsBackdrop, OS, ViewProps, ViewStyle, WindowsProps } from "nsh";
import { Native } from "starter-native";
import { mixWithWhite, withAlpha } from "./Tokens";

export const GROUND_MAC = 0.62;
export const GROUND_WINDOWS = 0.7;
export const GROUND_LINUX = 0.88;
export const GROUND_LINUX_BLURRED = 0.74;
export const TINT_DARK = 0.42;
export const TINT_LIGHT = 0.16;
export const WASH_DARK = 0.4;
export const WASH_LIGHT = 0.34;
export const PANEL = 0.72;
export const TOAST = 0.48;
export const DIALOG = 0.72;
export const IN_APP = 0.85;
export const POPUP_FROST = 0.82;
export const PANE_INSET = 8;
export const PANE_RADIUS = 8;

export const FROST = 0.58;
export const FROST_WITHOUT_BLUR = 0.97;

export function blursInApp(os: OS, version: number): boolean {
  // why: Android draws backdrop blur from API 31, and GTK before 4.24 has none.
  return os === "android" ? version >= 31 : os !== "linux";
}

export function frost(fill: string, os: OS = platform.os, version: number = major(platform.version)): ViewStyle {
  if (!blursInApp(os, version)) return { backgroundColor: withAlpha(fill, FROST_WITHOUT_BLUR) };
  return { backgroundColor: withAlpha(fill, FROST), backdropFilter: "blur(14px) saturate(1.4)" };
}

export type Surface = "popover" | "toast" | "dialog";

export interface Blur {
  radius: number;
  saturate: number;
}

export interface Ground {
  fill: string;
  glass: boolean;
  tint: string | null;
  blur: Blur | null;
  macosBackdrop: MacOsBackdrop | null;
}

const UNDER_WINDOW: MacOsBackdrop = { material: "underWindowBackground", blending: "behindWindow", state: "active" };

export function plain(fill: string): Ground {
  return { fill, glass: false, tint: null, blur: null, macosBackdrop: null };
}

export function windowAttributes(glass: boolean, os: OS): { transparent: boolean; backdrop: Backdrop } {
  // why: Windows ignores `transparent` changes after the window opens, so there only the backdrop follows the style.
  return {
    transparent: glass && (os === "macos" || os === "linux"),
    backdrop: glass && os === "windows" ? "popover" : "none",
  };
}

export function showsMaterial(os: OS): boolean {
  return os === "macos" || os === "windows" || os === "linux";
}

export function major(version: string): number {
  const major = parseInt(version, 10);
  return Number.isNaN(major) ? 0 : major;
}

export function liquid(os: OS, version: number): boolean {
  return os === "macos" && version >= 26;
}

export function supportsGlass(os: OS, version: number): boolean {
  return (os === "macos" && version >= 26) || (os === "ios" && version >= 26) || (os === "android" && version >= 33);
}

export function liquidGlass(): boolean {
  return liquid(platform.os, major(platform.version));
}

export function nativeGlass(): boolean {
  return supportsGlass(platform.os, major(platform.version));
}

export function hasWindowMaterial(glass: boolean, os: OS = platform.os): boolean {
  return glass && showsMaterial(os);
}

export function ground(background: string, glass: boolean, os: OS, version: number, dark: boolean, tint = true, blurs = false): Ground {
  if (!glass || !showsMaterial(os)) return plain(background);
  if (os === "windows") return plain(withAlpha(background, GROUND_WINDOWS));
  // why: Linux desktops without compositor blur show sharp details through the wash.
  if (os === "linux") return plain(withAlpha(background, blurs ? GROUND_LINUX_BLURRED : GROUND_LINUX));
  if (liquid(os, version)) {
    if (dark) {
      return { fill: withAlpha(background, WASH_DARK), glass: true, tint: tint ? withAlpha(background, TINT_DARK) : null, blur: null, macosBackdrop: null };
    }
    return {
      fill: withAlpha(mixWithWhite(background, 0.45), WASH_LIGHT),
      glass: true,
      tint: tint ? withAlpha(background, TINT_LIGHT) : null,
      blur: null,
      macosBackdrop: null,
    };
  }
  return { fill: withAlpha(background, GROUND_MAC), glass: false, tint: null, blur: null, macosBackdrop: UNDER_WINDOW };
}

function frosted(fill: string, alpha: number, blur: Blur, os: OS, version: number): Ground {
  if (!blursInApp(os, version)) return plain(fill);
  return { fill: withAlpha(fill, alpha), glass: false, tint: null, blur, macosBackdrop: null };
}

export function overlay(fill: string, surface: Surface, glass: boolean, os: OS, version: number): Ground {
  if (!glass) return surface === "dialog" ? plain(fill) : frosted(fill, POPUP_FROST, { radius: 14, saturate: 1.4 }, os, version);
  switch (os) {
    case "macos": {
      const liquidMac = liquid(os, version);
      const alpha = surface === "popover" ? PANEL : surface === "toast" ? TOAST : DIALOG;
      const blur = liquidMac ? { radius: 28, saturate: 1.7 } : { radius: 24, saturate: 1.4 };
      return { fill: withAlpha(fill, alpha), glass: liquidMac, tint: null, blur, macosBackdrop: null };
    }
    case "ios": {
      return { fill: withAlpha(fill, IN_APP), glass: supportsGlass(os, version), tint: null, blur: { radius: 24, saturate: 1.6 }, macosBackdrop: null };
    }
    case "android": {
      if (supportsGlass(os, version)) return { fill: withAlpha(fill, IN_APP), glass: true, tint: null, blur: { radius: 24, saturate: 1.6 }, macosBackdrop: null };
      return frosted(fill, IN_APP, { radius: 24, saturate: 1.6 }, os, version);
    }
    default:
      return frosted(fill, IN_APP, { radius: 24, saturate: 1.6 }, os, version);
  }
}

export function groundStyle(ground: Ground): ViewStyle {
  return {
    backgroundColor: ground.fill,
    glassEffect: ground.glass ? "regular" : "none",
    glassTintColor: ground.tint === null ? undefined : ground.tint,
    backdropFilter: ground.blur === null ? undefined : `blur(${ground.blur.radius}px) saturate(${ground.blur.saturate})`,
  };
}

export function paint(spec: () => Ground): ViewStyle {
  return groundStyle(spec());
}

export function macosProps(ground: Ground): MacOSProps {
  // why: an explicit backdrop overrides Liquid Glass, so it is left out on macOS 26 and later.
  return ground.macosBackdrop === null ? {} : { backdrop: ground.macosBackdrop };
}

export function windowsProps(glass: boolean): WindowsProps {
  // why: the window's own Acrylic adds a grey tint and turns off when the window loses focus; the view blur does neither.
  return glass ? { backdrop: { material: "blur" } } : {};
}

const NEVER: Accessor<boolean> = () => false;
const ALWAYS: Accessor<boolean> = () => true;
// why: the provider reads its value once in nsh-js dom.rs provider_run, so the context carries the accessor itself.
const GlassContext = context<Accessor<boolean>>(NEVER);

export function useGlass(): Accessor<boolean> {
  return GlassContext();
}

export type Look = "glass" | "solid";

export function lookOf(glass: boolean, dark: boolean): Look {
  return glass && dark ? "glass" : "solid";
}

export function useLook(): Accessor<Look> {
  const glass = GlassContext();
  return () => lookOf(glass(), colorScheme() === "dark");
}

function glass(): boolean {
  return GlassContext()();
}

export function shellGround(tint: Accessor<boolean> = ALWAYS): Ground {
  return ground(token("background"), glass(), platform.os, major(platform.version), colorScheme() === "dark", tint(), Native.windowBlurs());
}

export function popoverGround(): ViewStyle {
  return paint(() => overlay(token("popover"), "popover", glass(), platform.os, major(platform.version)));
}

export function sheetGround(): ViewStyle {
  return paint(() => overlay(token("card"), "popover", glass(), platform.os, major(platform.version)));
}

export function toastGround(): ViewStyle {
  return paint(() => overlay(token("card"), "toast", glass(), platform.os, major(platform.version)));
}

export function dialogGround(): ViewStyle {
  return paint(() => overlay(token("card"), "dialog", glass(), platform.os, major(platform.version)));
}

export interface ShellRootProps extends ViewProps {
  glass: Accessor<boolean>;
  tint?: Accessor<boolean>;
}

const SHELL_ROOT_OWN = ["glass", "tint", "children"] as const;

export function ShellRoot(props: ShellRootProps): JSX.Element {
  const [own, rest] = split(props, SHELL_ROOT_OWN);
  const tint = own.tint ?? ALWAYS;
  return (
    <GlassContext.Provider value={own.glass}>
      <View {...rest} style={[paint(() => shellGround(tint)), rest.style]} macos={macosProps(shellGround(tint))} windows={windowsProps(own.glass())}>
        <If when={shellGround(tint).tint !== null}>
          <View testID="shell-tint" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, pointerEvents: "none" }} />
        </If>
        {own.children}
      </View>
    </GlassContext.Provider>
  );
}
