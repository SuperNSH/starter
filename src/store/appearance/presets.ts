import type { Theme } from "nsh";
import base from "../../../themes/theme.json";
import adventure from "../../../themes/presets/adventure.json";
import alduin from "../../../themes/presets/alduin.json";
import asciinema from "../../../themes/presets/asciinema.json";
import ayu from "../../../themes/presets/ayu.json";
import catppuccin from "../../../themes/presets/catppuccin.json";
import crush from "../../../themes/presets/crush.json";
import everforest from "../../../themes/presets/everforest.json";
import fahrenheit from "../../../themes/presets/fahrenheit.json";
import flexoki from "../../../themes/presets/flexoki.json";
import gruvbox from "../../../themes/presets/gruvbox.json";
import harper from "../../../themes/presets/harper.json";
import high_contrast from "../../../themes/presets/high-contrast.json";
import hybrid from "../../../themes/presets/hybrid.json";
import jellybeans from "../../../themes/presets/jellybeans.json";
import kibble from "../../../themes/presets/kibble.json";
import macos_classic from "../../../themes/presets/macos-classic.json";
import matrix from "../../../themes/presets/matrix.json";
import mellifluous from "../../../themes/presets/mellifluous.json";
import molokai from "../../../themes/presets/molokai.json";
import nex from "../../../themes/presets/nex.json";
import solarized from "../../../themes/presets/solarized.json";
import spaceduck from "../../../themes/presets/spaceduck.json";
import tokyonight from "../../../themes/presets/tokyonight.json";
import twilight from "../../../themes/presets/twilight.json";

export interface Palette {
  readonly key: string;
  readonly name: string;
  readonly file: Theme | null;
}

type Vars = Record<string, string | number>;

export const BASE: Theme = base;

const PRESETS: readonly Palette[] = [

  { key: "adventure", name: "Adventure", file: adventure },
  { key: "alduin", name: "Alduin", file: alduin },
  { key: "asciinema", name: "Asciinema", file: asciinema },
  { key: "ayu", name: "Ayu", file: ayu },
  { key: "catppuccin", name: "Catppuccin", file: catppuccin },
  { key: "crush", name: "Crush", file: crush },
  { key: "everforest", name: "Everforest", file: everforest },
  { key: "fahrenheit", name: "Fahrenheit", file: fahrenheit },
  { key: "flexoki", name: "Flexoki", file: flexoki },
  { key: "gruvbox", name: "Gruvbox", file: gruvbox },
  { key: "harper", name: "Harper", file: harper },
  { key: "high-contrast", name: "High contrast", file: high_contrast },
  { key: "hybrid", name: "Hybrid", file: hybrid },
  { key: "jellybeans", name: "Jellybeans", file: jellybeans },
  { key: "kibble", name: "Kibble", file: kibble },
  { key: "macos-classic", name: "macOS Classic", file: macos_classic },
  { key: "matrix", name: "Matrix", file: matrix },
  { key: "mellifluous", name: "Mellifluous", file: mellifluous },
  { key: "molokai", name: "Molokai", file: molokai },
  { key: "nex", name: "Nex", file: nex },
  { key: "solarized", name: "Solarized", file: solarized },
  { key: "spaceduck", name: "Spaceduck", file: spaceduck },
  { key: "tokyonight", name: "Tokyo Night", file: tokyonight },
  { key: "twilight", name: "Twilight", file: twilight },
];

export const PALETTES: readonly Palette[] = [{ key: "default", name: "Default", file: null }, ...PRESETS];

export const HIGH_CONTRAST = "high-contrast";

export function paletteOf(key: string): Palette | null {
  return PALETTES.find((palette) => palette.key === key) ?? null;
}

export function overlay(base: Vars, over: Vars): Vars {
  const muted = over["muted-foreground"];
  return { ...base, ...(muted === undefined ? {} : { placeholder: muted }), ...over };
}

export function themeJson(palette: Palette): Theme {
  const over = palette.file;
  if (!over) return BASE;
  return {
    cssVars: {
      theme: overlay(BASE.cssVars.theme ?? {}, over.cssVars.theme ?? {}),
      light: overlay(BASE.cssVars.light ?? {}, over.cssVars.light ?? {}),
      dark: overlay(BASE.cssVars.dark ?? {}, over.cssVars.dark ?? {}),
    },
  };
}

export function modes(palette: Palette): readonly [boolean, boolean] {
  const vars = palette.file?.cssVars;
  if (!vars) return [true, true];
  return [vars.light !== undefined, vars.dark !== undefined];
}
