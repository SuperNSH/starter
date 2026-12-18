import { colorScheme, Storage, signal, token, untracked } from "nsh";
import { parseColor } from "../../services/color";
import { appError, asAppError, type AppError } from "../../services/error";
import { newId } from "../../services/id";
import { logError } from "../../services/logging";
import { importFile } from "../../services/themeImport";
import * as config from "../config";
import { reportError } from "../errors";
import { DEFAULT_THEME, TOKEN_NAMES, type CustomTheme, type Mode } from "./model";
import { BASE, paletteOf, themeJson } from "./presets";

export const THEMES_KEY = "app.themes.v1";

const list = signal<readonly CustomTheme[]>([]);
const listeners = new Set<() => void>();
let writes: Promise<void> = Promise.resolve();

export function onThemesChanged(listener: () => void): void {
  listeners.add(listener);
}

function replaceAll(next: readonly CustomTheme[]): void {
  list.set(next);
  for (const listener of listeners) listener();
}

function persist(next: readonly CustomTheme[]): void {
  writes = writes
    .then(() => Storage.setItem(THEMES_KEY, JSON.stringify(next)))
    .catch((error: unknown) => {
      reportError(asAppError(error));
    });
}

export function customThemes(): readonly CustomTheme[] {
  return list();
}

export function customTheme(id: string): CustomTheme | null {
  return untracked(list).find((theme) => theme.id === id) ?? null;
}

export function seedTokens(source: string, mode: Mode): Record<string, string> {
  const stored = config.peek();
  const applied = untracked(colorScheme) === mode && (mode === "light" ? stored.lightTheme : stored.darkTheme) === source;
  const custom = customTheme(source);
  const palette = custom === null ? paletteOf(source) : null;
  const resolved: Readonly<Record<string, string | number>> =
    custom !== null ? { ...(BASE.cssVars[mode] ?? {}), ...custom.tokens } : (palette === null ? BASE.cssVars[mode] : themeJson(palette).cssVars[mode]) ?? {};
  const out: Record<string, string> = {};
  for (const name of TOKEN_NAMES) {
    const seeded = applied ? undefined : resolved[name];
    out[name] = seeded !== undefined ? String(seeded) : String(token(name));
  }
  return out;
}

function uniqueName(wanted: string, except: string): string {
  const taken = new Set(untracked(list).filter((theme) => theme.id !== except).map((theme) => theme.name));
  if (!taken.has(wanted)) return wanted;
  for (let n = 2; ; n += 1) {
    const candidate = `${wanted} ${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export function draftTheme(mode: Mode, from?: string): CustomTheme {
  const stored = config.peek();
  const source = from ?? (mode === "light" ? stored.lightTheme : stored.darkTheme);
  const name = customTheme(source)?.name ?? paletteOf(source)?.name ?? "Default";
  return { id: newId("theme"), name: uniqueName(`${name} copy`, ""), mode, tokens: seedTokens(source, mode) };
}

export function saveCustomTheme(theme: CustomTheme): CustomTheme {
  const wanted = theme.name.trim();
  if (wanted === "") throw appError("theme.name", "A theme needs a name");
  const saved: CustomTheme = { ...theme, name: uniqueName(wanted, theme.id), tokens: { ...theme.tokens } };
  const current = untracked(list);
  const next = current.some((entry) => entry.id === saved.id)
    ? current.map((entry) => (entry.id === saved.id ? saved : entry))
    : [...current, saved];
  replaceAll(next);
  persist(next);
  return saved;
}

export function deleteCustomTheme(id: string): void {
  const current = untracked(list);
  if (!current.some((entry) => entry.id === id)) return;
  const stored = config.peek();
  if (stored.lightTheme === id || stored.darkTheme === id) {
    config.save({
      ...stored,
      lightTheme: stored.lightTheme === id ? DEFAULT_THEME : stored.lightTheme,
      darkTheme: stored.darkTheme === id ? DEFAULT_THEME : stored.darkTheme,
    });
  }
  const next = current.filter((entry) => entry.id !== id);
  replaceAll(next);
  persist(next);
}

export function exportTheme(id: string): string {
  const theme = customTheme(id);
  if (theme === null) throw appError("theme.missing", "No such theme");
  return JSON.stringify({ name: theme.name, mode: theme.mode, tokens: theme.tokens }, null, 2);
}

export type ImportOutcome =
  | { readonly ok: true; readonly added: readonly CustomTheme[] }
  | { readonly ok: false; readonly error: AppError };

export function importTheme(fileName: string, text: string): ImportOutcome {
  const parsed = importFile(fileName, text, TOKEN_NAMES);
  if (!parsed.ok) return parsed;
  const added = parsed.themes.map((theme) =>
    saveCustomTheme({ id: newId("theme"), name: theme.name, mode: theme.mode, tokens: theme.tokens }),
  );
  return { ok: true, added };
}

function readTheme(entry: unknown): CustomTheme | null {
  if (typeof entry !== "object" || entry === null) return null;
  const { id, name, mode, tokens } = entry as Record<string, unknown>;
  if (typeof id !== "string" || typeof name !== "string" || name === "") return null;
  if (mode !== "light" && mode !== "dark") return null;
  if (typeof tokens !== "object" || tokens === null) return null;
  const clean: Record<string, string> = {};
  for (const [token, value] of Object.entries(tokens)) {
    if (typeof value !== "string" || parseColor(value) === null) return null;
    clean[token] = value;
  }
  return { id, name, mode, tokens: clean };
}

export async function loadCustomThemes(): Promise<void> {
  const raw = await Storage.getItem(THEMES_KEY);
  if (raw === null) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    reportError(appError("theme.load", "The saved themes could not be read").withDetail(String(error)));
    return;
  }
  const next: CustomTheme[] = [];
  for (const entry of Array.isArray(parsed) ? parsed : []) {
    const theme = readTheme(entry);
    if (theme === null) logError("a saved theme was skipped");
    else next.push(theme);
  }
  replaceAll(next);
}
