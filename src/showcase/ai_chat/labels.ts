import { t } from "nsh/i18n";

export function modelTitle(id: string): string {
  if (id === "sage") return t("ai_chat.model.sage");
  if (id === "atlas") return t("ai_chat.model.atlas");
  return t("ai_chat.model.swift");
}

export function shownTitle(title: string, untitled: string): string {
  return title === untitled ? t("ai_chat.untitled") : title;
}
