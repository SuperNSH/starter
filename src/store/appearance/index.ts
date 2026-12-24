import { setColorScheme, signal, untracked } from "nsh";
import { track } from "../../services/analytics";
import * as config from "../config";
import { contrast, parseColor } from "../../services/color";
import { record } from "../undo";
import { HIGH_CONTRAST, modes, PALETTES, paletteOf, themeJson, type Palette } from "./presets";
import { activePalette, appearance, applySchemeChoice, applyTheme, schemeChoice } from "./themes";
import { loadCustomThemes } from "./custom";
import { INTERFACE_STYLES, oneOf, type InterfaceStyle, type SchemeChoice } from "./model";

export { HIGH_CONTRAST, modes, PALETTES, paletteOf, themeJson, type Palette };
export function contrastRatio(a: string, b: string): number | null {
  const first = parseColor(a);
  const second = parseColor(b);
  return first === null || second === null ? null : contrast(first, second);
}
export * from "./model";
export * from "./themes";
export * from "./custom";
export * from "./layout";
export * from "./motion";

const DEFAULT_STYLE: InterfaceStyle = "glass";

export function dark(): boolean {
  return appearance() === "dark";
}

export function toggle(): void {
  const wasDark = untracked(dark);
  record("Theme change", { kind: "dark", wasDark });
  setDark(!wasDark);
  track("theme_change", { theme: wasDark ? "light" : "dark" });
}

export function setDark(on: boolean): void {
  applySchemeChoice(on ? "dark" : "light");
}

const style = signal<InterfaceStyle>("classic");

export function interfaceStyle(): InterfaceStyle {
  return style();
}

export function material(): InterfaceStyle {
  return offersMaterials() ? interfaceStyle() : "solid";
}

export function offersMaterials(): boolean {
  return palette() !== HIGH_CONTRAST;
}

export function applyStyle(next: InterfaceStyle): void {
  style.set(next);
  const stored = config.peek();
  if (stored.interfaceStyle !== next) config.save({ ...stored, interfaceStyle: next });
}

export function setInterfaceStyle(next: InterfaceStyle): void {
  const before = untracked(interfaceStyle);
  if (next !== before) {
    record("Interface style change", { kind: "interfaceStyle", style: before });
    track("interface_style_change", { style: next });
  }
  applyStyle(next);
}

export function nextInterfaceStyle(): InterfaceStyle {
  return INTERFACE_STYLES[(INTERFACE_STYLES.indexOf(interfaceStyle()) + 1) % INTERFACE_STYLES.length];
}

export function cycleInterfaceStyle(): void {
  setInterfaceStyle(untracked(nextInterfaceStyle));
}

export function palette(): string {
  return activePalette();
}

export function setPalette(key: string): void {
  const next = paletteOf(key);
  if (!next) return;
  const before = untracked(palette);
  if (before !== next.key) {
    record("Palette change", { kind: "palette", key: before });
    track("palette_change", { palette: next.key });
  }
  applyKey(next.key);
}

export function applyKey(key: string): void {
  const next = paletteOf(key);
  if (!next) return;
  const [light, dark] = modes(next);
  const stored = config.peek();
  const scheme: SchemeChoice = light && !dark ? "light" : !light && dark ? "dark" : schemeChoice();
  config.save({
    ...stored,
    palette: next.key,
    colorScheme: scheme,
    theme: scheme === "auto" ? "system" : scheme,
    lightTheme: light ? next.key : stored.lightTheme,
    darkTheme: dark ? next.key : stored.darkTheme,
  });
  setColorScheme(scheme === "auto" ? "system" : scheme);
  applyTheme();
}

export async function restore(): Promise<void> {
  const choice = schemeChoice();
  setColorScheme(choice === "auto" ? "system" : choice);
  style.set(oneOf(INTERFACE_STYLES, config.peek().interfaceStyle, DEFAULT_STYLE));
  applyTheme();
  await loadCustomThemes();
}
