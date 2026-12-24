import { Clipboard, signal, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { Section } from "../../../ui/Layout";
import { Label, Muted } from "../../../ui/Text";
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

function shortHex(value: string): string {
  return value.length === 9 && value.endsWith("ff") ? value.slice(0, 7) : value;
}

export function ThemeColorsSection(): JSX.Element {
  const query = signal("");
  const chosen = signal<TokenName | null>(null);
  return (
    <Section title={t("gallery.theme_colors.title")}>
      <View class="flex-col gap-4">
        <TextField
          value={query()}
          onChange={(next: string) => query.set(next)}
          placeholder={t("gallery.theme_colors.search")}
          testID="theme-color-search"
        />
        {matchingTokens(query()).map((group) => (
          <View class="flex-col gap-2">
            <Label>{t(group.title)}</Label>
            <View class="flex-col rounded-(--radius-card) border border-border bg-card py-1 pl-4 pr-1">
              {group.tokens.map((name, index) => (
                <View class={index === 0 ? "flex-row items-center gap-2 py-1" : "flex-row items-center gap-2 border-t border-border py-1"}>
                  <View class="size-5 shrink-0 rounded-(--radius-chip) border border-input" style={{ backgroundColor: String(token(name)) }} />
                  <View class="flex-1 items-start">
                    <Button variant="ghost" size="small" name={`Choose ${name}`} onPress={() => chosen.set(name)}>
                      {name}
                    </Button>
                  </View>
                  <Text class="font-mono text-xs text-muted-foreground">{shortHex(String(token(name)))}</Text>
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
          </View>
        ))}
        <Muted>{chosen() === null ? t("gallery.theme_colors.none") : t("gallery.theme_colors.chosen", { name: chosen()! })}</Muted>
      </View>
    </Section>
  );
}
