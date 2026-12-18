import { Menu, titleBar } from "nsh/desktop";
import type { MenuItem, TitleBarArea, TitleBarStyle, WindowAttributes, WindowRef } from "nsh/desktop";

export function setTitleBar(window: WindowRef, style: TitleBarStyle, height: number | null): void {
  window.set({ titleBar: { style, height } } as Partial<WindowAttributes>);
}

export function setWindowTitle(window: WindowRef, title: string): void {
  window.set({ title });
}

export function toggleMaximize(window: WindowRef): void {
  const state = window.state();
  window.setMode(state !== null && state.mode === "maximized" ? "normal" : "maximized");
}

export function titleBarInset(): TitleBarArea {
  return titleBar();
}

export function setAppMenu(items: (MenuItem | null | undefined | false)[] | null): void {
  Menu.setApplicationMenu(items);
}

export function menuAction(label: string, onSelect: () => void): MenuItem {
  return { label, onSelect };
}

export function menuGroup(label: string, items: (MenuItem | null | undefined | false)[]): MenuItem {
  return { label, submenu: items };
}
