import { Clipboard, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Columns, Stack } from "../../../ui/Columns";
import { SearchField } from "../../../ui/Field";
import { Divider, Section } from "../../../ui/Layout";
import { hoverWash, rowSelectedWash } from "../../../ui/State";
import { Caption, Label, Muted, RowLabel } from "../../../ui/Text";
import { GroupCard } from "../../../ui/GroupCard";
import { notify } from "../../../ui/Toast";
import { matches, shortHex } from "./format";
import * as design from "../../../ui/Design";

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
  const chosen = signal<TokenName>("background");
  return (
    <Section title={t("gallery.theme_colors.title")}>
      <View class="flex-col gap-4">
        <View class="w-full" style={{ maxWidth: design.layout.textMax }}>
          <SearchField
            value={query()}
            onChange={(next: string) => query.set(next)}
            placeholder={t("gallery.theme_colors.search")}
            testID="theme-color-search"
          />
        </View>
        <Columns>
          {[0, 1].map((side) => (
            <Stack>
              {matchingTokens(query())
                .filter((_, at) => at % 2 === side)
                .map((group) => (
                  <View class="flex-col gap-2">
                    <Label>{t(group.title)}</Label>
                    <GroupCard class="py-1">
                      {group.tokens.map((name, index) => (
                        <View class="w-full flex-col">
                          {index > 0 ? <Divider /> : null}
                          <View class="flex-row items-center gap-2 py-1">
                            <Button
                              variant="ghost"
                              size="small"
                              name={`Choose ${name}`}
                              selected={chosen() === name}
                              class="flex-1"
                              style={{ marginLeft: -design.space.sm, paddingHorizontal: design.space.sm }}
                              selectedStyle={rowSelectedWash()}
                              hoverStyle={chosen() === name ? rowSelectedWash() : hoverWash()}
                              onPress={() => chosen.set(name)}
                            >
                              <View class="flex-1 flex-row items-center gap-2">
                                <View class="size-5 shrink-0 rounded-(--radius-chip) border border-input" style={{ backgroundColor: String(token(name)) }} />
                                <RowLabel class="flex-1" numberOfLines={1}>{name}</RowLabel>
                                <Caption class="font-mono">{shortHex(String(token(name)))}</Caption>
                              </View>
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              name={`Copy ${name}`}
                              style={{ marginRight: -design.sized(design.space.button.small) }}
                              onPress={() => {
                                Clipboard.writeText(name);
                                notify(t("gallery.theme_colors.copied", { name }));
                              }}
                            >
                              {t("gallery.theme_colors.copy")}
                            </Button>
                          </View>
                        </View>
                      ))}
                    </GroupCard>
                  </View>
                ))}
            </Stack>
          ))}
        </Columns>
        <Muted>{t("gallery.theme_colors.chosen", { name: chosen() })}</Muted>
      </View>
    </Section>
  );
}
