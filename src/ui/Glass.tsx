import { View, colorScheme, context, platform, split, token } from "nsh";
import { windowState } from "nsh/desktop";
import type { Backdrop } from "nsh/desktop";
import type { Accessor, JSX, MacOSProps, MacOsBackdrop, OS, ViewProps, ViewStyle } from "nsh";
import { mixWithWhite, withAlpha } from "./Tokens";

export const GROUND_MAC = 0.8;
export const GROUND_WINDOWS = 0.84;
export const TINT_DARK = 0.65;
export const TINT_LIGHT = 0.28;
export const WASH_DARK = 0.66;
export const WASH_LIGHT = 0.56;
export const PANEL = 0.72;
export const TOAST = 0.48;
export const DIALOG = 0.72;
export const IN_APP = 0.85;
export const PANE_INSET = 8;
export const PANE_RADIUS = 8;

export type Surface = "popover" | "toast" | "dialog";

export interface Blur {
  radius: number;
  saturate: number;
}

/** What a view draws behind its content. */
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

/** The window's material for `<Window {...windowAttributes(glass, os)}>`. */
export function windowAttributes(glass: boolean, os: OS): { transparent: boolean; backdrop: Backdrop } {
  // Windows ignores `transparent` changes after the window opens, so there only the backdrop follows the style.
  return {
    transparent: glass && os === "macos",
    backdrop: glass && os === "windows" ? "popover" : "none",
  };
}

export function showsMaterial(os: OS): boolean {
  return os === "macos" || os === "windows";
}

export function major(version: string): number {
  const major = parseInt(version, 10);
  return Number.isNaN(major) ? 0 : major;
}

export function liquid(os: OS, version: number): boolean {
  return os === "macos" && version >= 26;
}

export function liquidGlass(): boolean {
  return liquid(platform.os, major(platform.version));
}

export function hasWindowMaterial(glass: boolean, os: OS = platform.os): boolean {
  return glass && showsMaterial(os);
}

export function ground(background: string, active: boolean, glass: boolean, os: OS, version: number, dark: boolean, tint = true): Ground {
  if (!glass || !active || !showsMaterial(os)) return plain(background);
  if (os === "windows") return plain(withAlpha(background, GROUND_WINDOWS));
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

export function overlay(fill: string, surface: Surface, glass: boolean, os: OS, version: number): Ground {
  if (!glass) return plain(fill);
  switch (os) {
    case "macos": {
      const liquidMac = liquid(os, version);
      const alpha = surface === "popover" ? PANEL : surface === "toast" ? TOAST : DIALOG;
      const blur = liquidMac ? { radius: 28, saturate: 1.7 } : { radius: 24, saturate: 1.4 };
      return { fill: withAlpha(fill, alpha), glass: liquidMac, tint: null, blur, macosBackdrop: null };
    }
    case "ios": {
      const liquidIos = version >= 26;
      return { fill: withAlpha(fill, IN_APP), glass: liquidIos, tint: null, blur: { radius: 24, saturate: 1.6 }, macosBackdrop: null };
    }
    case "android": {
      const shaderGlass = version >= 33;
      return { fill: withAlpha(fill, IN_APP), glass: shaderGlass, tint: null, blur: { radius: 24, saturate: 1.6 }, macosBackdrop: null };
    }
    case "web":
      return { fill: withAlpha(fill, IN_APP), glass: false, tint: null, blur: { radius: 24, saturate: 1.6 }, macosBackdrop: null };
    default:
      return plain(fill);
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

/** Binds a `Ground` to a view's `style`: call it inside the JSX prop so the reads stay reactive. */
export function paint(spec: () => Ground): ViewStyle {
  return groundStyle(spec());
}

export function macosProps(ground: Ground): MacOSProps {
  // An explicit backdrop would override Liquid Glass, so it is left out on macOS 26 and later.
  return ground.macosBackdrop === null ? {} : { backdrop: ground.macosBackdrop };
}

export function windowsProps(isGlass: boolean) {
  return isGlass ? { backdrop: { material: "blur" as const } } : {};
}

const NEVER: Accessor<boolean> = () => false;
const ALWAYS: Accessor<boolean> = () => true;
// The provider's value is read once (nsh-js dom.rs provider_run), so the context carries the
// accessor itself and every reader tracks the signal where it reads it.
const GlassContext = context<Accessor<boolean>>(NEVER);

/** The interface style under a `ShellRoot`: Glass while it reads `true`. */
export function useGlass(): Accessor<boolean> {
  return GlassContext();
}

function glass(): boolean {
  return GlassContext()();
}

function active(): boolean {
  const state = windowState();
  return state === null || state.focused;
}

export function shellGround(tint: Accessor<boolean> = ALWAYS): Ground {
  return ground(token("background"), active(), glass(), platform.os, major(platform.version), colorScheme() === "dark", tint());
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
  /** Off, the glass ground drops the theme's tint and only the system material shows. */
  tint?: Accessor<boolean>;
}

const SHELL_ROOT_OWN = ["glass", "tint", "children"] as const;

/** The app's root view: it paints the shell's ground and hands `glass` to everything under it. */
export function ShellRoot(props: ShellRootProps): JSX.Element {
  const [own, rest] = split(props, SHELL_ROOT_OWN);
  const tint = own.tint ?? ALWAYS;
  return (
    <GlassContext.Provider value={own.glass}>
      <View {...rest} style={[paint(() => shellGround(tint)), rest.style]} macos={macosProps(shellGround(tint))}>
        <If when={shellGround(tint).tint !== null}>
          <View testID="shell-tint" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, pointerEvents: "none" }} />
        </If>
        {own.children}
      </View>
    </GlassContext.Provider>
  );
}
