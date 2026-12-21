import { signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Clipboard } from "nsh";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { Section } from "../../../ui/Layout";
import { Body, Muted } from "../../../ui/Text";
import { notify } from "../../../ui/Toast";
import { matches } from "./format";

export const TOKEN_GROUPS = [
  { title: "gallery.theme_colors.surfaces", tokens: ["background", "card", "muted", "popover"] },
  { title: "gallery.theme_colors.text", tokens: ["foreground", "muted-foreground", "primary-foreground"] },
  { title: "gallery.theme_colors.actions", tokens: ["primary", "secondary", "destructive", "ring"] },
  { title: "gallery.theme_colors.charts", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
] as const;

export type TokenGroup = (typeof TOKEN_GROUPS)[number];
export type TokenName = TokenGroup["tokens"][number];

export function matchingTokens(query: string): { title: TokenGroup["title"]; tokens: TokenName[] }[] {
  return TOKEN_GROUPS.map((group) => ({
    title: group.title,
    tokens: group.tokens.filter((name) => matches(query, name, t(group.title))),
  })).filter((group) => group.tokens.length > 0);
}

export function ThemeColorsSection(): JSX.Element {
  const query = signal("");
  const chosen = signal<TokenName | null>(null);
  return (
    <Section title={t("gallery.theme_colors.title")}>
      <View class="flex-col gap-3">
        <TextField
          value={query()}
          onChange={(next: string) => query.set(next)}
          placeholder={t("gallery.theme_colors.search")}
          testID="theme-color-search"
        />
        {matchingTokens(query()).map((group) => (
          <View class="gap-1">
            <Body>{t(group.title)}</Body>
            {group.tokens.map((name) => (
              <View class="flex-row items-center gap-2">
                <View class="size-4 rounded-sm border border-input" style={{ backgroundColor: String(token(name)) }} />
                <View class="flex-1 items-start">
                  <Button variant="ghost" size="small" name={`Choose ${name}`} onPress={() => chosen.set(name)}>
                    {name}
                  </Button>
                </View>
                <Button
                  variant="ghost"
                  size="small"
                  name={`Copy ${name}`}
                  onPress={() => {
                    Clipboard.writeText(name);
                    notify(t("gallery.theme_colors.copied", { name }));
                  }}
                >
                  {t("gallery.theme_colors.copy")}
                </Button>
              </View>
            ))}
          </View>
        ))}
        <Muted>{chosen() === null ? t("gallery.theme_colors.none") : t("gallery.theme_colors.chosen", { name: chosen()! })}</Muted>
      </View>
    </Section>
  );
}
