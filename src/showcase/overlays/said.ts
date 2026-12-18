import { t, type TranslationKey } from "nsh/i18n";

export type Value = { kind: "none" } | { kind: "text"; text: string } | { kind: "key"; key: TranslationKey };

export interface Said {
  key: TranslationKey;
  value: Value;
}

export function sayOf(key: TranslationKey): Said {
  return { key, value: { kind: "none" } };
}

export function sayWith(key: TranslationKey, text: string): Said {
  return { key, value: { kind: "text", text } };
}

export function sayKeyed(key: TranslationKey, value: TranslationKey): Said {
  return { key, value: { kind: "key", key: value } };
}

export function readSaid(said: Said): string {
  const v = said.value.kind === "none" ? "" : said.value.kind === "text" ? said.value.text : t(said.value.key);
  return t(said.key, { v });
}
