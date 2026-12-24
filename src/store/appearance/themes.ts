import { colorScheme, setColorScheme, setTheme, signal, untracked, type Theme } from "nsh";
import { track } from "../../services/analytics";
import * as config from "../config";
import { record } from "../undo";
import { customTheme, customThemes, onThemesChanged } from "./custom";
import { DEFAULT_THEME, oneOf, SCHEME_CHOICES, SWATCH_TOKENS, type CustomTheme, type Mode, type SchemeChoice, type ThemeEntry } from "./model";
import { BASE, modes as presetModes, overlay, paletteOf, PALETTES, themeJson } from "./presets";

const preview = signal<string | null>(null);
const previewDraft = signal<CustomTheme | null>(null);

type Vars = Readonly<Record<string, string | number>>;

export function appearance(): Mode {
  return colorScheme();
}

export function schemeChoice(): SchemeChoice {
  return oneOf(SCHEME_CHOICES, config.load().colorScheme, "auto");
}

function swatchOf(vars: Vars): string[] {
  const out: string[] = [];
  for (const name of SWATCH_TOKENS) {
    const value = vars[name];
    if (value !== undefined) out.push(String(value));
  }
  return out;
}

export function entryOf(key: string): ThemeEntry | null {
  const custom = customTheme(key);
  if (custom !== null) return { key, name: custom.name, custom: true, mode: custom.mode, swatch: swatchOf(custom.tokens) };
  const palette = paletteOf(key);
  if (palette === null) return null;
  const [light, dark] = presetModes(palette);
  const mode = light && dark ? "both" : light ? "light" : "dark";
  const vars: Vars = themeJson(palette).cssVars[light ? "light" : "dark"] ?? {};
  return { key, name: palette.name, custom: false, mode, swatch: swatchOf(vars) };
}

function present(entry: ThemeEntry | null): entry is ThemeEntry {
  return entry !== null;
}

export function themesFor(mode: Mode): readonly ThemeEntry[] {
  const builtIn = PALETTES.map((palette) => entryOf(palette.key)).filter(
    (entry): entry is ThemeEntry => present(entry) && (entry.mode === "both" || entry.mode === mode),
  );
  const custom = customThemes()
    .filter((theme) => theme.mode === mode)
    .map((theme) => entryOf(theme.id))
    .filter(present);
  return [...builtIn, ...custom];
}

export function themeFor(mode: Mode): string {
  const stored = config.load();
  const key = mode === "light" ? stored.lightTheme : stored.darkTheme;
  return entryOf(key) === null ? DEFAULT_THEME : key;
}

export function activePalette(): string {
  return preview() ?? themeFor(appearance());
}

function previewFor(mode: Mode): string | null {
  const key = preview();
  if (key === null) return null;
  const entry = entryOf(key);
  if (entry === null) return null;
  const applies = entry.mode === "both" ? mode === appearance() : entry.mode === mode;
  return applies ? key : null;
}

export interface ThemePreview {
  readonly background: string;
  readonly foreground: string;
  readonly sidebar: string;
  readonly card: string;
  readonly border: string;
  readonly primary: string;
  readonly primaryForeground: string;
  readonly dots: readonly string[];
}

export function previewColors(key: string, mode: Mode): ThemePreview {
  const vars = varsOf(key, mode);
  const base = BASE.cssVars[mode] ?? {};
  const pick = (name: string, fallback = ""): string => String(vars[name] ?? base[name] ?? fallback);
  const bg = pick("background");
  const fg = pick("foreground");
  const primary = pick("primary");
  return {
    background: bg,
    foreground: fg,
    sidebar: pick("sidebar", bg),
    card: pick("card", bg),
    border: pick("border", fg),
    primary,
    primaryForeground: pick("primary-foreground", bg),
    dots: [
      primary,
      pick("chart-2", pick("info", primary)),
      pick("chart-3", pick("success", primary)),
      pick("chart-4", primary),
      pick("chart-5", pick("warning", primary)),
      pick("destructive", primary),
    ],
  };
}

function varsOf(key: string, mode: Mode): Vars {
  const custom = customTheme(key);
  if (custom !== null) return overlay(BASE.cssVars[mode] ?? {}, custom.tokens);
  const palette = paletteOf(key);
  return palette === null ? (BASE.cssVars[mode] ?? {}) : (themeJson(palette).cssVars[mode] ?? {});
}

function sectionOf(key: string): Vars {
  const palette = customTheme(key) === null ? paletteOf(key) : null;
  return palette === null ? (BASE.cssVars.theme ?? {}) : (themeJson(palette).cssVars.theme ?? {});
}

function modeVars(key: string, mode: Mode): Vars {
  const draft = untracked(previewDraft);
  if (draft === null || draft.mode !== mode) return varsOf(key, mode);
  return overlay(BASE.cssVars[mode] ?? {}, draft.tokens);
}

export function applyTheme(): void {
  const resolved = untracked(() => ({
    light: previewFor("light") ?? themeFor("light"),
    dark: previewFor("dark") ?? themeFor("dark"),
    mode: appearance(),
  }));
  const theme: Theme = {
    cssVars: {
      theme: sectionOf(resolved.mode === "dark" ? resolved.dark : resolved.light),
      light: modeVars(resolved.light, "light"),
      dark: modeVars(resolved.dark, "dark"),
    },
  };
  try {
    setTheme(theme);
  } catch (why) {
    console.warn(`theme: ${String(why)}`);
  }
}

onThemesChanged(() => applyTheme());

export function previewTheme(key: string | null): void {
  preview.set(key);
  applyTheme();
}

export function previewCustom(theme: CustomTheme | null): void {
  previewDraft.set(theme);
  applyTheme();
}

export function writeThemeFor(mode: Mode, key: string): void {
  config.update((stored) => (mode === "light" ? { ...stored, lightTheme: key } : { ...stored, darkTheme: key }));
  applyTheme();
}

export function setThemeFor(mode: Mode, key: string): void {
  const entry = entryOf(key);
  if (entry === null || (entry.mode !== "both" && entry.mode !== mode)) return;
  const before = themeFor(mode);
  if (before !== key) record("Mode theme change", { kind: "themeFor", mode, key: before });
  track("palette_change", { palette: key });
  writeThemeFor(mode, key);
}

export function applySchemeChoice(choice: SchemeChoice): void {
  const scheme = choice === "auto" ? "system" : choice;
  config.update((stored) => ({ ...stored, colorScheme: choice, theme: scheme }));
  setColorScheme(scheme);
  applyTheme();
}

export function setSchemeChoice(choice: SchemeChoice): void {
  const before = schemeChoice();
  if (before !== choice) {
    record("Color scheme change", { kind: "scheme", choice: before });
    track("theme_change", { theme: choice });
  }
  applySchemeChoice(choice);
}
