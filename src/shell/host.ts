import { platform, windowSize, type OS } from "nsh";

export const TITLE_BAR = 52;
const DESKTOP_WIDTH = 700;
const PHONE_WIDTH = 900;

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
  return windowSize().width >= (platform.desktop ? DESKTOP_WIDTH : PHONE_WIDTH);
}

export function sidebarKey(): string {
  return sidebarKeyOn(platform.os);
}

export function sidebarKeyOn(os: OS): string {
  return os === "macos" || os === "ios" ? "ctrl+mod+s" : "ctrl+alt+s";
}

export function pageKey(n: number): string {
  return `mod+${n}`;
}
