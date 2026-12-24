import type { Tokens } from "nsh";

export type Mode = "light" | "dark";
export type SchemeChoice = "auto" | "light" | "dark";
export type PaneStyle = "comfortable" | "compact";
export type SidebarSide = "left" | "right";
export type AnimationStyle = "snappy" | "natural" | "off";
export type InterfaceStyle = "glass" | "classic" | "transparent" | "solid";

export interface CustomTheme {
  readonly id: string;
  readonly name: string;
  readonly mode: Mode;
  readonly tokens: Readonly<Record<string, string>>;
}

export interface ThemeEntry {
  readonly key: string;
  readonly name: string;
  readonly custom: boolean;
  readonly mode: Mode | "both";
  readonly swatch: readonly string[];
}

export const DEFAULT_THEME = "default";

export const TOKEN_NAMES = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "secondary", "secondary-foreground", "muted", "muted-foreground", "placeholder",
  "primary", "primary-foreground", "accent", "accent-foreground", "ring", "destructive", "destructive-foreground",
  "border", "input",
  "chart-1", "chart-2", "chart-3", "chart-4", "chart-5",
  "sidebar", "sidebar-foreground", "sidebar-primary", "sidebar-primary-foreground",
  "sidebar-accent", "sidebar-accent-foreground", "sidebar-border", "sidebar-ring",
  "success", "success-foreground", "warning", "warning-foreground", "info", "info-foreground",
  "up", "down", "backdrop", "pane-edge", "glass-selected", "glass-selected-edge", "glass-selected-tint", "glass-hover", "glass-highlight",
  "art-wallpaper", "art-wallpaper-mid", "art-wallpaper-hi",
  "icon-glyph", "icon-silver-glyph",
  "icon-general-hi", "icon-general-lo",
  "icon-appearance-hi", "icon-appearance-lo",
  "icon-language-hi", "icon-language-lo",
  "icon-privacy-hi", "icon-privacy-lo",
  "icon-updates-hi", "icon-updates-lo",
] as const satisfies readonly (keyof Tokens)[];

type ColourToken = Exclude<
  keyof Tokens,
  | "radius"
  | "radius-control"
  | "radius-control-inner"
  | "radius-chip"
  | "radius-card"
  | "radius-card-inner"
  | "radius-overlay"
  | "radius-overlay-inner"
  | "font-sans"
  | "font-mono"
>;
type UnlistedToken = Exclude<ColourToken, (typeof TOKEN_NAMES)[number]>;
export const TOKENS_COMPLETE: [UnlistedToken] extends [never] ? true : false = true;

export const SWATCH_TOKENS: readonly string[] = ["background", "foreground", "primary", "destructive", "success", "warning", "info", "chart-1", "chart-2", "chart-3"];

export const SCHEME_CHOICES: readonly SchemeChoice[] = ["auto", "light", "dark"];
export const INTERFACE_STYLES: readonly InterfaceStyle[] = ["glass", "classic", "transparent", "solid"];
export const PANE_STYLES: readonly PaneStyle[] = ["comfortable", "compact"];
export const SIDES: readonly SidebarSide[] = ["left", "right"];
export const ANIMATIONS: readonly AnimationStyle[] = ["snappy", "natural", "off"];

export function oneOf<T extends string>(allowed: readonly T[], value: string, fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}
