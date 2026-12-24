import { AppError, appError } from "./error";
import { CROSSOVER, formatColor, lift, luminance, mix, parseColor, type Rgba } from "./color";

export type Mode = "light" | "dark";

export interface TerminalColors {
  readonly background: Rgba;
  readonly foreground: Rgba;
  readonly ansi: readonly Rgba[];
}

export interface ImportedTheme {
  readonly name: string;
  readonly mode: Mode;
  readonly tokens: Readonly<Record<string, string>>;
}

export type ImportResult =
  | { readonly ok: true; readonly themes: readonly ImportedTheme[] }
  | { readonly ok: false; readonly error: AppError };

const TEXT_CONTRAST = 4.5;

function refused(detail: string): AppError {
  return appError("theme.import", "The theme file could not be read").withDetail(detail);
}

function colorOf(text: string | undefined, what: string): Rgba {
  const color = text === undefined ? null : parseColor(text);
  if (color === null) throw refused(`${what} is missing or not a hex colour`);
  return color;
}

function terminal(background: Rgba, foreground: Rgba, ansi: (index: number) => Rgba): TerminalColors {
  return { background, foreground, ansi: Array.from({ length: 16 }, (_, index) => ansi(index)) };
}

export function parseGhostty(text: string): TerminalColors {
  const keys = new Map<string, string>();
  const palette = new Map<number, string>();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    if (key !== "palette") {
      keys.set(key, value);
      continue;
    }
    const match = /^(\d+)\s*=\s*(.+)$/.exec(value);
    if (match === null) throw refused(`palette line "${value}"`);
    palette.set(Number(match[1]), match[2] ?? "");
  }
  return terminal(
    colorOf(keys.get("background"), "background"),
    colorOf(keys.get("foreground"), "foreground"),
    (index) => colorOf(palette.get(index), `palette ${index}`),
  );
}

function plistColor(text: string, name: string): Rgba {
  const block = new RegExp(`<key>${name}</key>\\s*<dict>([\\s\\S]*?)</dict>`).exec(text);
  const part = (channel: string): number => {
    const found = block === null ? null : new RegExp(`<key>${channel} Component</key>\\s*<real>([^<]+)</real>`).exec(block[1] ?? "");
    const value = found === null ? NaN : Number(found[1]);
    if (!Number.isFinite(value) || value < 0 || value > 1) throw refused(`${name} ${channel} is not a 0-1 component`);
    return value;
  };
  return { r: Math.round(part("Red") * 255), g: Math.round(part("Green") * 255), b: Math.round(part("Blue") * 255), a: 1 };
}

export function parseItermColors(text: string): TerminalColors {
  return terminal(
    plistColor(text, "Background Color"),
    plistColor(text, "Foreground Color"),
    (index) => plistColor(text, `Ansi ${index} Color`),
  );
}

export function parseOurJson(text: string): ImportedTheme {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw refused(String(error));
  }
  const fields = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const { name, mode, tokens } = fields;
  if (typeof name !== "string" || name.trim() === "") throw refused("name is missing");
  if (mode !== "light" && mode !== "dark") throw refused("mode is not light or dark");
  if (typeof tokens !== "object" || tokens === null) throw refused("tokens are missing");
  const clean: Record<string, string> = {};
  for (const [token, color] of Object.entries(tokens)) {
    if (typeof color !== "string" || parseColor(color) === null) throw refused(`token ${token} is not a hex colour`);
    clean[token] = color;
  }
  return { name: name.trim(), mode, tokens: clean };
}

export function modeFor(background: Rgba): Mode {
  return luminance(background) > CROSSOVER ? "light" : "dark";
}

export function tokensFrom(colors: TerminalColors, names: readonly string[]): Record<string, string> {
  const { background: bg, foreground: fg, ansi } = colors;
  const at = (index: number): Rgba => ansi[index] ?? fg;
  const onFill = (fill: Rgba): Rgba => lift(fg, fill, TEXT_CONTRAST);
  const alpha = (c: Rgba, a: number): Rgba => ({ ...c, a });
  const recipe: Record<string, Rgba> = {
    primary: at(4),
    "primary-foreground": onFill(at(4)),
    ring: at(4),
    destructive: at(1),
    "destructive-foreground": onFill(at(1)),
    success: at(2),
    "success-foreground": onFill(at(2)),
    warning: at(3),
    "warning-foreground": onFill(at(3)),
    info: at(6),
    "info-foreground": onFill(at(6)),
    placeholder: lift(mix(bg, fg, 0.6), bg, TEXT_CONTRAST),
    up: at(2),
    down: at(1),
    "chart-1": at(4),
    "chart-2": at(2),
    "chart-3": at(3),
    "chart-4": at(1),
    "chart-5": at(5),
    backdrop: mix(bg, at(0), 0.5),
    "pane-edge": mix(bg, fg, 0.12),
    "glass-selected": alpha(at(4), 0.2),
    "glass-selected-edge": alpha(at(4), 0.5),
    "glass-selected-tint": alpha(at(4), 0.12),
    "glass-hover": alpha(fg, 0.08),
  };
  const out: Record<string, string> = {};
  for (const name of names) out[name] = formatColor(recipe[name] ?? fg);
  return out;
}

function nameOf(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const stem = base.replace(/\.[^.]*$/, "").trim();
  return stem === "" ? "Imported" : stem;
}

export function importFile(fileName: string, text: string, names: readonly string[]): ImportResult {
  const lower = fileName.toLowerCase();
  try {
    if (lower.endsWith(".json")) return { ok: true, themes: [parseOurJson(text)] };
    const colors = lower.endsWith(".itermcolors") ? parseItermColors(text) : parseGhostty(text);
    return {
      ok: true,
      themes: [{ name: nameOf(fileName), mode: modeFor(colors.background), tokens: tokensFrom(colors, names) }],
    };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error };
    throw error;
  }
}
