import { Text, token, View } from "nsh";
import type { ViewStyle } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Columns, fitColumns } from "../../../ui/Columns";
import { Card, Section } from "../../../ui/Layout";
import { Caption, Label, Muted } from "../../../ui/Text";
import { disabledDim, hoverWash, pressWash, rowSelectedWash } from "../../../ui/State";
import * as design from "../../../ui/Design";
import { dark, toggle } from "../../../store/appearance";
import { shortHex } from "./format";
import { sectionTitle } from "./navigator";

const GROUPS = [
  { title: "Surfaces", tokens: ["background", "foreground", "card", "card-foreground", "popover", "popover-foreground", "muted", "muted-foreground", "border", "input", "ring", "backdrop"] },
  { title: "Actions", tokens: ["primary", "primary-foreground", "secondary", "secondary-foreground", "accent", "accent-foreground", "destructive", "destructive-foreground"] },
  { title: "Status", tokens: ["success", "success-foreground", "warning", "warning-foreground", "info", "info-foreground", "up", "down"] },
  { title: "Charts", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
  { title: "Sidebar", tokens: ["sidebar", "sidebar-foreground", "sidebar-primary", "sidebar-primary-foreground", "sidebar-accent", "sidebar-accent-foreground", "sidebar-border", "sidebar-ring"] },
] as const;

const SCALE = [
  { name: "xs", size: design.font.caption, weight: design.weight.regular },
  { name: "sm", size: design.font.body, weight: design.weight.regular },
  { name: "base", size: design.font.heading, weight: design.weight.medium },
  { name: "lg", size: design.font.lead, weight: design.weight.medium },
  { name: "xl", size: design.font.title, weight: design.weight.semibold },
] as const;

const SPACING = [4, 8, 12, 16, 24, 32, 48, 64] as const;

const SHADOWS = ["shadow-raised", "shadow-overlay"] as const;

const STATES: readonly { key: TranslationKey; style: () => ViewStyle }[] = [
  { key: "gallery.theme.state.hover", style: hoverWash },
  { key: "gallery.theme.state.press", style: pressWash },
  { key: "gallery.theme.state.selected", style: rowSelectedWash },
  { key: "gallery.theme.state.disabled", style: disabledDim },
];

const RADII = [
  { label: "chip · 4px", radius: design.radius.inner },
  { label: "control inner · 4px", radius: design.radius.inner },
  { label: "card inner · 6px", radius: design.radius.media },
  { label: "control · 8px", radius: design.radius.control },
  { label: "overlay inner · 10px", radius: design.radius.panel },
  { label: "card · 14px", radius: design.radius.card },
  { label: "overlay · 14px", radius: design.radius.overlay },
  { label: "pill · full", radius: design.radius.pill },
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
            <View style={{ display: "grid", gridTemplateColumns: fitColumns(design.layout.fieldMin, "auto-fill"), gap: design.space.sm }}>
              {group.tokens.map((name) => (
                <View class="min-w-0 flex-row items-center gap-2 rounded-(--radius-card) border border-border bg-card p-2">
                  <View
                    class="size-8 shrink-0 rounded-(--radius-card-inner) border border-input"
                    style={{ backgroundColor: String(token(name)) }}
                  />
                  <View class="flex-1 min-w-0 flex-col">
                    <Caption class="font-mono text-foreground" numberOfLines={1}>{name}</Caption>
                    <Caption class="font-mono" numberOfLines={1}>{shortHex(String(token(name)))}</Caption>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
        <View class="flex-col gap-2">
          <Label>{t("gallery.theme.radii")}</Label>
          <View style={{ display: "grid", gridTemplateColumns: fitColumns(design.layout.fieldMin, "auto-fill"), gap: design.space.sm }}>
            {RADII.map((item) => (
              <View
                class="items-center justify-center border border-border bg-card p-3"
                style={{ borderRadius: item.radius }}
              >
                <Caption class="font-mono">{item.label}</Caption>
              </View>
            ))}
          </View>
        </View>
        <View class="flex-col gap-2">
          <Label>{t("gallery.theme.shadows")}</Label>
          <View class="flex-row flex-wrap gap-4">
            {SHADOWS.map((name) => (
              <View class={`min-w-[160px] grow items-center rounded-(--radius-card) border border-border bg-card p-4 ${name}`}>
                <Caption class="font-mono">{name}</Caption>
              </View>
            ))}
          </View>
        </View>
        <Columns>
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
          <Card>
            <Label>{t("gallery.theme.spacing")}</Label>
            <View class="flex-col gap-2">
              {SPACING.map((step) => (
                <View class="flex-row items-center gap-3">
                  <Caption class="w-8 font-mono">{String(step)}</Caption>
                  <View class="h-2 rounded-full" style={{ width: step, backgroundColor: token("primary") }} />
                </View>
              ))}
            </View>
          </Card>
        </Columns>
        <View class="flex-col gap-2">
          <Label>{t("gallery.theme.states")}</Label>
          <View class="flex-row flex-wrap gap-2">
            {STATES.map((state) => (
              <View class="min-w-[120px] grow overflow-hidden rounded-(--radius-control) border border-border bg-card">
                <View class="items-center p-3" style={state.style()}>
                  <Label>{t(state.key)}</Label>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Section>
  );
}
