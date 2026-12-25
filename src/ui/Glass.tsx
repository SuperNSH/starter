import { View, colorScheme, context, platform, shadersAvailable, split, token } from "nsh";
import type { Backdrop } from "nsh/desktop";
import type { Accessor, JSX, MacOSProps, MacOsBackdrop, OS, ViewProps, ViewStyle, WindowsProps } from "nsh";
import { Native } from "starter-native";
import { glassHighlight, withAlpha } from "./Tokens";
import { Pacing } from "./Motion";
import type { Pacer } from "./Motion";
import * as design from "./Design";

export const GROUND_MAC = design.material.groundMac;
export const GROUND_WINDOWS = design.material.groundWindows;
export const GROUND_LINUX = design.material.groundLinux;
export const GROUND_LINUX_BLURRED = design.material.groundLinuxBlurred;
export const TINT_DARK = design.material.tintDark;
export const TINT_LIGHT = design.material.tintLight;
export const WASH_DARK = design.material.washDark;
export const WASH_LIGHT = design.material.washLight;
export const PANEL = design.material.panel;
export const TOAST = design.material.toast;
export const DIALOG = design.material.dialog;
export const IN_APP = design.material.inApp;
export const POPUP_FROST = design.material.popupFrost;
export const PANE_INSET = design.space.sm;
export const PANE_RADIUS = design.radius.panel;

export const GROUND_CLEAR = design.material.groundClear;
export const OVERLAY_CLEAR = design.material.overlayClear;

export const FROST = design.material.frost;
export const FROST_WITHOUT_BLUR = design.material.frostWithoutBlur;

export function blursInApp(os: OS, version: number): boolean {
  // why: Android draws backdrop blur from API 31, and GTK before 4.24 has none.
  return os === "android" ? version >= 31 : os !== "linux";
}

export type Material = "glass" | "classic" | "transparent" | "solid";

export function blurs(material: Material): boolean {
  return material === "glass" || material === "classic";
}

export function frostOf(fill: string, material: Material, os: OS, version: number): ViewStyle {
  if (material === "solid") return { backgroundColor: fill };
  if (material === "transparent") return { backgroundColor: withAlpha(fill, OVERLAY_CLEAR) };
  if (!blursInApp(os, version)) return { backgroundColor: withAlpha(fill, FROST_WITHOUT_BLUR) };
  return { backgroundColor: withAlpha(fill, FROST), backdropFilter: design.blurFilter(design.blur.frost) };
}

export function frost(fill: string): ViewStyle {
  return frostOf(fill, shownMaterial(), platform.os, major(platform.version));
}

export type Surface = "popover" | "menu" | "toast" | "dialog";

export type Blur = design.Blur;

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

export function windowAttributes(material: Material, os: OS): { transparent: boolean; backdrop: Backdrop } {
  // why: Windows creates the Acrylic surface only when the window opens, so its backdrop stays on in every style.
  return {
    transparent: material !== "solid" && (os === "macos" || os === "linux"),
    backdrop: os === "windows" ? "popover" : "none",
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

export function shaderGlass(): boolean {
  return (platform.os === "windows" || platform.os === "linux") && shadersAvailable();
}

export function webGlass(): boolean {
  return platform.os === "web";
}

export function drawnGlass(): boolean {
  return shaderGlass() || webGlass();
}

export function hasWindowMaterial(material: Material, os: OS = platform.os): boolean {
  return material !== "solid" && showsMaterial(os);
}

export function ground(background: string, material: Material, os: OS, version: number, dark: boolean, tint = true, windowBlurs = false): Ground {
  if (!dark || !hasWindowMaterial(material, os)) return plain(background);
  if (material === "transparent") return plain(withAlpha(background, GROUND_CLEAR));
  if (os === "windows") return plain(withAlpha(background, GROUND_WINDOWS));
  // why: Linux desktops without compositor blur show sharp details through the wash.
  if (os === "linux") return plain(withAlpha(background, windowBlurs ? GROUND_LINUX_BLURRED : GROUND_LINUX));
  if (material === "glass" && liquid(os, version)) {
    return {
      fill: withAlpha(background, WASH_DARK),
      glass: true,
      tint: tint ? withAlpha(background, TINT_DARK) : null,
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

function menuGlass(fill: string, os: OS, version: number): Ground {
  // why: macOS draws each popup in a window of its own, where only the system's glass sees the app behind it.
  if (liquid(os, version)) return { ...plain(withAlpha(fill, design.material.menuLiquid)), glass: true };
  return frosted(fill, design.material.menu, design.blur.menu, os, version);
}

export function overlay(fill: string, surface: Surface, material: Material, os: OS, version: number, dark = true): Ground {
  if (!dark || material === "solid") return plain(fill);
  if (material === "transparent") return plain(withAlpha(fill, OVERLAY_CLEAR));
  if (material === "classic") return frosted(fill, POPUP_FROST, design.blur.frost, os, version);
  if (surface === "menu") return menuGlass(fill, os, version);
  switch (os) {
    case "macos": {
      const liquidMac = liquid(os, version);
      const alpha = surface === "popover" ? PANEL : surface === "toast" ? TOAST : DIALOG;
      const blur = liquidMac ? design.blur.liquidMac : design.blur.mac;
      return { fill: withAlpha(fill, alpha), glass: liquidMac, tint: null, blur, macosBackdrop: null };
    }
    case "ios": {
      return { fill: withAlpha(fill, IN_APP), glass: supportsGlass(os, version), tint: null, blur: design.blur.mobile, macosBackdrop: null };
    }
    case "android": {
      if (supportsGlass(os, version)) return { fill: withAlpha(fill, IN_APP), glass: true, tint: null, blur: design.blur.mobile, macosBackdrop: null };
      return frosted(fill, IN_APP, design.blur.mobile, os, version);
    }
    default:
      return frosted(fill, IN_APP, design.blur.mobile, os, version);
  }
}

export function specularOverlaySheen(glass: boolean, dark: boolean, os: OS = platform.os, version: number = major(platform.version)): ViewStyle {
  return glass && dark && !supportsGlass(os, version) ? sheen() : {};
}

function sheen(): ViewStyle {
  const fg = token("foreground");
  return {
    backgroundImage: `linear-gradient(180deg, ${withAlpha(fg, design.alpha.faint)} 0%, ${withAlpha(fg, design.glass.sheenMiddle)} ${design.glass.stops.sheenMiddle}%, transparent 100%)`,
    borderColor: glassHighlight(),
  };
}

export function groundStyle(ground: Ground): ViewStyle {
  return {
    backgroundColor: ground.fill,
    glassEffect: ground.glass ? "regular" : "none",
    glassTintColor: ground.tint === null ? undefined : ground.tint,
    backdropFilter: ground.blur === null ? undefined : design.blurFilter(ground.blur),
  };
}

export function paint(spec: () => Ground): ViewStyle {
  return groundStyle(spec());
}

export function macosProps(ground: Ground): MacOSProps {
  // why: an explicit backdrop overrides Liquid Glass, so it is left out on macOS 26 and later.
  return ground.macosBackdrop === null ? {} : { backdrop: ground.macosBackdrop };
}

export function windowsProps(material: Material): WindowsProps {
  // why: the window's own Acrylic adds a grey tint and turns off when the window loses focus; the view blur does neither.
  return material === "glass" ? { backdrop: { material: "blur" } } : {};
}

export function popupWindowsProps(): WindowsProps {
  // why: Windows draws each popup in a window of its own, whose backdropFilter cannot see the app behind it.
  return windowsProps(shownMaterial());
}

const OPAQUE: Accessor<Material> = () => "solid";
const ALWAYS: Accessor<boolean> = () => true;
// why: the provider reads its value once in nsh-js dom.rs provider_run, so the context carries the accessor itself.
const MaterialContext = context<Accessor<Material>>(OPAQUE);

export function useChosenMaterial(): Accessor<Material> {
  return MaterialContext();
}

export function materialOf(chosen: Material, dark: boolean): Material {
  return dark || (chosen === "glass" && webGlass()) ? chosen : "solid";
}

export function useMaterial(): Accessor<Material> {
  const chosen = MaterialContext();
  return () => materialOf(chosen(), dark());
}

export function useGlass(): Accessor<boolean> {
  const material = useMaterial();
  return () => material() === "glass";
}

export type Look = "glass" | "solid";

export function lookOf(chosen: Material, dark: boolean): Look {
  return materialOf(chosen, dark) === "glass" ? "glass" : "solid";
}

export function useLook(): Accessor<Look> {
  const chosen = MaterialContext();
  return () => lookOf(chosen(), dark());
}

function shownMaterial(): Material {
  return materialOf(MaterialContext()(), dark());
}

function dark(): boolean {
  return colorScheme() === "dark";
}

export function shellGround(tint: Accessor<boolean> = ALWAYS): Ground {
  return ground(token("background"), shownMaterial(), platform.os, major(platform.version), dark(), tint(), Native.windowBlurs());
}

function holdsGlass(): boolean {
  return shownMaterial() === "glass" && drawnGlass();
}

function panelFill(surface: Surface): "popover" | "card" {
  return webGlass() || surface === "popover" || surface === "menu" ? "popover" : "card";
}

export function panelVeil(surface: Surface): string {
  const alpha = design.material[surface === "popover" ? "panel" : surface];
  return withAlpha(token(panelFill(surface)), webGlass() ? Math.min(alpha, design.lens[colorScheme()].panel) : alpha);
}

function surfaceGround(fill: "popover" | "card", surface: Surface, holdsShader = true): ViewStyle {
  const material = shownMaterial();
  if (holdsShader && holdsGlass()) return { backgroundColor: "transparent", borderWidth: 0 };
  const ground = overlay(token(fill), surface, material, platform.os, major(platform.version));
  return { ...groundStyle(ground), ...(material === "glass" && !ground.glass ? sheen() : {}) };
}

export function popoverGround(): ViewStyle {
  return surfaceGround("popover", "popover");
}

export function menuGround(): ViewStyle {
  const ground = surfaceGround("popover", "menu");
  return holdsGlass() ? { ...ground, padding: 0 } : ground;
}

export function listGround(): ViewStyle {
  return surfaceGround("popover", "menu", false);
}

export function sheetGround(): ViewStyle {
  return surfaceGround("card", "popover");
}

export function toastGround(): ViewStyle {
  return surfaceGround("card", "toast");
}

export function dialogGround(): ViewStyle {
  return surfaceGround("card", "dialog");
}

export interface ShellRootProps extends ViewProps {
  material: Accessor<Material>;
  tint?: Accessor<boolean>;
  pace: Pacer;
}

const SHELL_ROOT_OWN = ["material", "tint", "pace", "children"] as const;

export function ShellRoot(props: ShellRootProps): JSX.Element {
  const [own, rest] = split(props, SHELL_ROOT_OWN);
  const tint = own.tint ?? ALWAYS;
  const shown = () => materialOf(own.material(), dark());
  return (
    <MaterialContext.Provider value={own.material}>
      <View {...rest} style={[paint(() => shellGround(tint)), rest.style]} macos={macosProps(shellGround(tint))} windows={windowsProps(shown())}>
        <If when={shellGround(tint).tint !== null}>
          <View testID="shell-tint" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, pointerEvents: "none" }} />
        </If>
        <Pacing.Provider value={own.pace}>{own.children}</Pacing.Provider>
      </View>
    </MaterialContext.Provider>
  );
}
