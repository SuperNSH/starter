import { platform, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Card, Section } from "../../../ui/Layout";
import { Label, Muted } from "../../../ui/Text";
import {
  RADIUS_CARD,
  RADIUS_CARD_INNER,
  RADIUS_CHIP,
  RADIUS_CONTROL,
  RADIUS_CONTROL_INNER,
  RADIUS_OVERLAY,
  RADIUS_OVERLAY_INNER,
} from "../../../ui/Tokens";
import { dark, toggle } from "../../../store/appearance";
import { sectionTitle } from "./navigator";

const GROUPS = [
  { title: "Surfaces", tokens: ["background", "foreground", "card", "card-foreground", "popover", "popover-foreground", "muted", "muted-foreground", "border", "input", "ring", "backdrop"] },
  { title: "Actions", tokens: ["primary", "primary-foreground", "secondary", "secondary-foreground", "accent", "accent-foreground", "destructive", "destructive-foreground"] },
  { title: "Status", tokens: ["success", "success-foreground", "warning", "warning-foreground", "info", "info-foreground", "up", "down"] },
  { title: "Charts", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
  { title: "Sidebar", tokens: ["sidebar", "sidebar-foreground", "sidebar-primary", "sidebar-primary-foreground", "sidebar-accent", "sidebar-accent-foreground", "sidebar-border", "sidebar-ring"] },
] as const;

const SCALE = [
  { name: "2xs", size: 11, weight: 400 },
  { name: "xs", size: 12, weight: 400 },
  { name: "compact", size: 13, weight: 400 },
  { name: "sm", size: 14, weight: 400 },
  { name: "base", size: 16, weight: 500 },
  { name: "xl", size: 20, weight: 600 },
] as const;

const RADII = [
  { label: "chip · 4px", radius: RADIUS_CHIP },
  { label: "control inner · 4px", radius: RADIUS_CONTROL_INNER },
  { label: "card inner · 6px", radius: RADIUS_CARD_INNER },
  { label: "control · 8px", radius: RADIUS_CONTROL },
  { label: "overlay inner · 10px", radius: RADIUS_OVERLAY_INNER },
  { label: "card · 14px", radius: RADIUS_CARD },
  { label: "overlay · 14px", radius: RADIUS_OVERLAY },
] as const;

const GROUP_KEYS = {
  Surfaces: "gallery.theme.group.surfaces",
  Actions: "gallery.theme.group.actions",
  Status: "gallery.theme.group.status",
  Charts: "gallery.theme.group.charts",
  Sidebar: "gallery.theme.group.sidebar",
} as const;

function shortHex(value: string): string {
  return value.length === 9 && value.endsWith("ff") ? value.slice(0, 7) : value;
}

export function ThemeSection(): JSX.Element {
  return (
    <Section title={sectionTitle("Theme")}>
      <View class="flex-col gap-6">
        <View class="flex-row flex-wrap items-center gap-3">
          <Button variant="outline" size="small" name="Toggle appearance" onPress={() => toggle()}>
            {t("gallery.theme.toggle")}
          </Button>
          <Muted>{dark() ? t("gallery.theme.dark_values") : t("gallery.theme.light_values")}</Muted>
        </View>
        {GROUPS.map((group) => (
          <View class="flex-col gap-2">
            <Label>{t(GROUP_KEYS[group.title as keyof typeof GROUP_KEYS])}</Label>
            <View class="flex-row flex-wrap gap-2">
              {group.tokens.map((name) => (
                <View class={`min-w-[216px] basis-[240px] grow flex-row items-center gap-2 rounded-(--radius-card) border border-border bg-card p-2 ${platform.desktop ? "max-w-[242px]" : ""}`}>
                  <View
                    class="size-8 shrink-0 rounded-(--radius-card-inner) border border-input"
                    style={{ backgroundColor: String(token(name)) }}
                  />
                  <View class="flex-1 min-w-0 flex-col">
                    <Text class="font-mono text-[11px] text-foreground" style={{ numberOfLines: 1 }}>{name}</Text>
                    <Text class="font-mono text-[11px] text-muted-foreground" style={{ numberOfLines: 1 }}>
                      {shortHex(String(token(name)))}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
        <Card>
          <Label>{t("gallery.theme.type_scale")}</Label>
          <View class="flex-col gap-2">
            {SCALE.map((step) => (
              <Text
                class="text-foreground"
                style={{ fontSize: step.size, fontWeight: step.weight }}
              >
                {`${step.name} · ${step.size} pt · The quick brown fox`}
              </Text>
            ))}
          </View>
        </Card>
        <View class="flex-row flex-wrap gap-2">
          {RADII.map((item) => (
            <View
              class="min-w-[160px] max-w-[176px] grow items-center justify-center border border-border bg-card p-3"
              style={{ borderRadius: item.radius }}
            >
              <Text class="font-mono text-xs text-muted-foreground">{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
    </Section>
  );
}
