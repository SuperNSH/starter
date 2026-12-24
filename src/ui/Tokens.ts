import { token } from "nsh";
import type { Tokens } from "nsh";
import * as design from "./Design";

type ColorToken = keyof { [K in keyof Tokens as Tokens[K] extends string ? K : never]: string };

export const RADIUS_CONTROL = design.radius.control;
export const RADIUS_CONTROL_INNER = design.radius.controlInner;
export const RADIUS_CHIP = design.radius.chip;
export const RADIUS_CARD = design.radius.card;
export const RADIUS_CARD_INNER = design.radius.cardInner;
export const RADIUS_OVERLAY = design.radius.overlay;
export const RADIUS_OVERLAY_INNER = design.radius.overlayInner;

function read(name: ColorToken, fallback: () => string): string {
  const value = token(name);
  return value.length > 0 ? value : fallback();
}

export function placeholderInk(): string {
  return read("placeholder", () => token("muted-foreground"));
}

export function destructiveForeground(): string {
  return read("destructive-foreground", () => token("background"));
}

export function success(): string {
  return read("success", () => token("foreground"));
}

export function warning(): string {
  return read("warning", () => token("foreground"));
}

export function info(): string {
  return read("info", () => token("foreground"));
}

export function up(): string {
  return read("up", () => token("foreground"));
}

export function down(): string {
  return read("down", () => token("foreground"));
}

export function backdrop(): string {
  return read("backdrop", () => token("foreground"));
}

export function paneEdge(): string {
  return read("pane-edge", () => token("border"));
}

export function glassHover(): string {
  return read("glass-hover", () => token("accent"));
}

export function glassHighlight(): string {
  return read("glass-highlight", () => withAlpha(token("foreground"), design.alpha.glassHighlight));
}

export function glassSelected(): string {
  return read("glass-selected", () => token("accent"));
}

export function glassSelectedEdge(): string {
  return read("glass-selected-edge", () => token("border"));
}

export function glassSelectedTint(): string {
  return read("glass-selected-tint", () => withAlpha(token("foreground"), design.alpha.glassSelectedTint));
}

export function artWallpaper(): string {
  return read("art-wallpaper", () => token("background"));
}

export function artWallpaperMid(): string {
  return read("art-wallpaper-mid", () => token("muted"));
}

export function artWallpaperHi(): string {
  return read("art-wallpaper-hi", () => token("primary"));
}

export const CUSTOM_TOKENS = [
  "placeholder",
  "destructive-foreground",
  "success",
  "success-foreground",
  "warning",
  "warning-foreground",
  "info",
  "info-foreground",
  "up",
  "down",
  "backdrop",
  "pane-edge",
  "glass-hover",
  "glass-highlight",
  "glass-selected",
  "glass-selected-edge",
  "glass-selected-tint",
  "art-wallpaper",
  "art-wallpaper-mid",
  "art-wallpaper-hi",
  "icon-glyph",
  "icon-silver-glyph",
  "icon-general-hi",
  "icon-general-lo",
  "icon-appearance-hi",
  "icon-appearance-lo",
  "icon-language-hi",
  "icon-language-lo",
  "icon-privacy-hi",
  "icon-privacy-lo",
  "icon-updates-hi",
  "icon-updates-lo",
] as const;

export type CustomToken = (typeof CUSTOM_TOKENS)[number];

export function withAlpha(hex: string, alpha: number): string {
  const own = hex.length === 9 ? parseInt(hex.slice(7, 9), 16) / 255 : 1;
  return hex.slice(0, 7) + hexByte(Math.min(1, Math.max(0, own * alpha)));
}

function hexByte(unit: number): string {
  return Math.round(unit * 255)
    .toString(16)
    .padStart(2, "0");
}

function channels(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
}

function toHex(r: number, g: number, b: number): string {
  const part = (unit: number) => hexByte(Math.min(1, Math.max(0, unit)));
  return "#" + part(r) + part(g) + part(b);
}

function toLinear(unit: number): number {
  return unit <= 0.04045 ? unit / 12.92 : Math.pow((unit + 0.055) / 1.055, 2.4);
}

function toSrgb(light: number): number {
  return light <= 0.0031308 ? 12.92 * light : 1.055 * Math.pow(light, 1 / 2.4) - 0.055;
}

function toOklab(hex: string): [number, number, number] {
  const [r, g, b] = channels(hex).map(toLinear);
  const l = Math.cbrt(0.41222146 * r + 0.53633255 * g + 0.051445995 * b);
  const m = Math.cbrt(0.2119035 * r + 0.6806995 * g + 0.10739696 * b);
  const s = Math.cbrt(0.08830246 * r + 0.28171885 * g + 0.6299787 * b);
  return [
    0.21045426 * l + 0.7936178 * m - 0.004072047 * s,
    1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
    0.025904037 * l + 0.78277177 * m - 0.80867577 * s,
  ];
}

function fromOklab(l: number, a: number, b: number): string {
  const l_ = l + 0.39633778 * a + 0.21580376 * b;
  const m_ = l - 0.105561346 * a - 0.06385417 * b;
  const s_ = l - 0.08948418 * a - 1.2914855 * b;
  const [l3, m3, s3] = [l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_];
  return toHex(
    toSrgb(4.0767417 * l3 - 3.3077116 * m3 + 0.23096994 * s3),
    toSrgb(-1.268438 * l3 + 2.6097574 * m3 - 0.34131938 * s3),
    toSrgb(-0.0041960863 * l3 - 0.7034186 * m3 + 1.7076147 * s3),
  );
}

export function mixWithWhite(hex: string, amount: number): string {
  const [l, a, b] = toOklab(hex);
  const rest = 1 - amount;
  return fromOklab(l * amount + rest, a * amount, b * amount);
}

export function hue(hex: string): number {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  let degrees: number;
  if (max === r) degrees = ((g - b) / delta) % 6;
  else if (max === g) degrees = (b - r) / delta + 2;
  else degrees = (r - g) / delta + 4;
  return (degrees * 60 + 360) % 360;
}
