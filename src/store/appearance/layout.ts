import * as config from "../config";
import { oneOf, PANE_STYLES, SIDES, type PaneStyle, type SidebarSide } from "./model";

export function tintWithTheme(): boolean {
  return config.load().tintWithTheme;
}

export function setTintWithTheme(on: boolean): void {
  config.update((stored) => ({ ...stored, tintWithTheme: on }));
}

export function paneStyle(): PaneStyle {
  return oneOf(PANE_STYLES, config.load().paneStyle, "comfortable");
}

export function setPaneStyle(style: PaneStyle): void {
  config.update((stored) => ({ ...stored, paneStyle: style }));
}

export function sidebarSide(): SidebarSide {
  return oneOf(SIDES, config.load().sidebarSide, "left");
}

export function setSidebarSide(side: SidebarSide): void {
  config.update((stored) => ({ ...stored, sidebarSide: side }));
}
