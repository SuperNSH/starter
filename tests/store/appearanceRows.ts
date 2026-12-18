import { signal } from "nsh";
import * as appearance from "../../src/store/appearance";

const lastImport = signal("none");

export function setImport(text: string): void {
  lastImport.set(text);
}

export function modesRow(): string {
  return [
    appearance.schemeChoice(),
    appearance.appearance(),
    appearance.themeFor("light"),
    appearance.themeFor("dark"),
    appearance.tintWithTheme(),
    appearance.paneStyle(),
    appearance.sidebarSide(),
    appearance.animationStyle(),
    appearance.activePalette(),
    appearance.motionMs("normal"),
  ].join("|");
}

export function themesRow(): string {
  const keys = (mode: "light" | "dark") => appearance.themesFor(mode).map((entry) => entry.key).join(",");
  return `light:${keys("light")}|dark:${keys("dark")}`;
}

export function customRow(): string {
  return appearance.customThemes().map((theme) => `${theme.name}/${theme.mode}`).join(",");
}

export function importRow(): string {
  return lastImport();
}
