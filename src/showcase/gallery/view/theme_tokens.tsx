import { signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import { Body, Code, Muted } from "../../../ui/Text";
import { dark, toggle } from "../../../store/appearance";
import { sectionTitle } from "./navigator";

const GROUPS = [{"title":"Surfaces","tokens":["background","foreground","card","card-foreground","popover","popover-foreground","muted","muted-foreground","border","input","ring","backdrop"]},{"title":"Actions","tokens":["primary","primary-foreground","secondary","secondary-foreground","accent","accent-foreground","destructive","destructive-foreground"]},{"title":"Status","tokens":["success","success-foreground","warning","warning-foreground","info","info-foreground","up","down"]},{"title":"Charts","tokens":["chart-1","chart-2","chart-3","chart-4","chart-5"]},{"title":"Sidebar","tokens":["sidebar","sidebar-foreground","sidebar-primary","sidebar-primary-foreground","sidebar-accent","sidebar-accent-foreground","sidebar-border","sidebar-ring"]}] as const;

const SCALE = [
  { name: "xs", size: 12 },
  { name: "sm", size: 14 },
  { name: "base", size: 16 },
  { name: "lg", size: 18 },
  { name: "xl", size: 20 },
  { name: "2xl", size: 24 },
] as const;

const GROUP_KEYS = {
  Surfaces: "gallery.theme.group.surfaces",
  Actions: "gallery.theme.group.actions",
  Status: "gallery.theme.group.status",
  Charts: "gallery.theme.group.charts",
  Sidebar: "gallery.theme.group.sidebar",
} as const;

export function ThemeSection(): JSX.Element {
  return (
    <Section title={sectionTitle("Theme")}>
      <View class="flex-col gap-4">
        <Button variant="outline" size="small" class="self-start" name="Toggle appearance" onPress={() => toggle()}>
          {t("gallery.theme.toggle")}
        </Button>
        <Muted>{dark() ? t("gallery.theme.dark_values") : t("gallery.theme.light_values")}</Muted>
        {GROUPS.map((group) => (
          <View class="gap-2">
            <Body>{t(GROUP_KEYS[group.title as keyof typeof GROUP_KEYS])}</Body>
            {group.tokens.map((name) => (
              <View class="flex-row items-center gap-3">
                <View class="size-8 rounded-md border border-input" style={{ backgroundColor: String(token(name)) }} />
                <View class="flex-1 items-start">
                  <Code>{name}</Code>
                </View>
              </View>
            ))}
          </View>
        ))}
        <Body>{t("gallery.theme.type_scale")}</Body>
        {SCALE.map((step) => (
          <Muted>{`${step.name} · ${step.size} pt · The quick brown fox`}</Muted>
        ))}
      </View>
    </Section>
  );
}
