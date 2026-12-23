import { platform } from "nsh";
import type { MenuItem, WindowRef } from "nsh/desktop";

export function setWindowTitle(window: WindowRef, title: string): void {
  window.set({ title });
}

export function toggleMaximize(window: WindowRef): void {
  const state = window.state();
  window.setMode(state !== null && state.mode === "maximized" ? "normal" : "maximized");
}

export function menuAction(label: string, onSelect: () => void): MenuItem {
  return { label, onSelect };
}

export function menuGroup(label: string, items: (MenuItem | null | undefined | false)[]): MenuItem {
  return { label, submenu: items };
}

export function opensWindows(): boolean {
  return platform.desktop && platform.os !== "web";
}
