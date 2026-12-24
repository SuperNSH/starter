import { platform, type OS } from "nsh";
import { wideLayout } from "../ui/Layout";

export const TITLE_BAR = 52;

export function onMacos(): boolean {
  return process.platform === "macos" && platform.os === "macos";
}

export function onIos(): boolean {
  return process.platform === "ios" && platform.os === "ios";
}

export function commandBarAvailable(): boolean {
  return onMacos();
}

export function desktop(): boolean {
  return wideLayout();
}

export function sidebarKey(): string {
  return sidebarKeyOn(platform.os);
}

export function sidebarKeyOn(os: OS): string {
  return os === "macos" || os === "ios" ? "ctrl+mod+s" : "ctrl+alt+s";
}

export const THEME_KEY = "mod+shift+l";
export const STYLE_KEY = "mod+shift+g";

export function appKeys(keys: string, os: OS = platform.os): string[] {
  if (os !== "android") return [keys];
  return [keys, keys === sidebarKeyOn(os) ? "ctrl+cmd+s" : keys.replace("mod", "cmd")];
}

export function pageKey(n: number): string {
  return `mod+${n}`;
}
