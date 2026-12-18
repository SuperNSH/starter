import { signal, untracked } from "nsh";
import { setLocale, t, type TranslationKey } from "nsh/i18n";
import * as config from "./config";
import { reportError } from "./errors";

export const CHOICES: readonly (readonly [string, string])[] = [
  ["en", "English"],
  ["zh-CN", "中文"],
];

const current = signal("");

export function appLocale(): string {
  return current();
}

export function setAppLocale(code: string): void {
  apply(code);
  const stored = config.peek();
  if (stored.locale !== code) config.save({ ...stored, locale: code });
}

function apply(code: string): void {
  setLocale(code);
  current.set(code);
}

export function restore(): void {
  const saved = config.peek().locale;
  if (CHOICES.some(([code]) => code === saved)) apply(saved);
}

export function text(key: TranslationKey): () => string {
  return () => {
    appLocale();
    return t(key);
  };
}

export function labels(keys: readonly TranslationKey[]): string[] {
  return keys.map((key) => t(key));
}

export function pageTitle(key: TranslationKey, fallback: string): string {
  appLocale();
  const found = t(key);
  const bare = key.split(".").pop() ?? key;
  return found === key || found.endsWith(`.${bare}`) ? fallback : found;
}
