import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Card, Section } from "../../../ui/Layout";
import { Chevron } from "../../../ui/Nav";
import { SwitchRow } from "../../../ui/Controls";
import { Body, Label, Muted, SectionTitle, Title } from "../../../ui/Text";

const CRUMBS = [
  { name: "Home", key: "gallery.layout.crumb.home" },
  { name: "Projects", key: "gallery.layout.crumb.projects" },
  { name: "NSH starter", key: "gallery.layout.crumb.starter" },
  { name: "Settings", key: "gallery.layout.crumb.settings" },
] as const;

function Breadcrumb(props: { depth: () => number; setDepth: (at: number) => void }): JSX.Element {
  return (
    <View class="flex-row flex-wrap items-center gap-1" style={{ marginLeft: -4 }} accessibilityLabel="Breadcrumb" testID="layout-breadcrumb">
      {CRUMBS.map((crumb, at) => (
        <If when={at <= props.depth()}>
          <View class="flex-row items-center gap-1">
            {at > 0 ? <Chevron /> : null}
            <Button variant="ghost" size="small" name={crumb.name} style={{ paddingHorizontal: 4 }} onPress={() => props.setDepth(at)}>
              {t(crumb.key)}
            </Button>
          </View>
        </If>
      ))}
    </View>
  );
}

function Separator(props: { label: string }): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      <View class="h-px flex-1 bg-border" />
      <Muted>{props.label}</Muted>
      <View class="h-px flex-1 bg-border" />
    </View>
  );
}

function StatCard(props: { title: string; value: string }): JSX.Element {
  return (
    <Card class="min-w-[150px] flex-1">
      <Muted>{props.title}</Muted>
      <Title class="tabular-nums">{props.value}</Title>
    </Card>
  );
}

export function LayoutSection(): JSX.Element {
  const depth = signal(CRUMBS.length - 1);
  const digests = signal(true);
  const compact = signal(false);
  return (
    <Section title={t("gallery.layout.title")}>
      <View class="flex-col gap-4">
        <Breadcrumb depth={depth} setDepth={(at: number) => depth.set(at)} />
        <Muted>{t("gallery.layout.at", { crumb: t(CRUMBS[depth()].key) })}</Muted>
        <View class="flex-col gap-3 rounded-(--radius-card) border border-border bg-card p-4">
          <Label>{t("gallery.layout.notifications")}</Label>
          <View class="gap-2">
            <SwitchRow
              label={t("gallery.layout.email_digests")}
              name="Email digests"
              checked={digests}
              onChange={(next: boolean) => digests.set(next)}
            />
            <SwitchRow
              label={t("gallery.layout.compact_rows")}
              name="Compact rows"
              checked={compact}
              onChange={(next: boolean) => compact.set(next)}
            />
          </View>
        </View>
        <Separator label={t("gallery.layout.or")} />
        <View class="h-6 flex-row items-center gap-3">
          <Body>{t("gallery.layout.edit")}</Body>
          <View class="w-px self-stretch bg-border" />
          <Body>{t("gallery.layout.share")}</Body>
          <View class="w-px self-stretch bg-border" />
          <Body>{t("gallery.layout.archive")}</Body>
        </View>
        <View class="flex-row flex-wrap" style={{ gap: compact() ? 8 : 16 }} testID="layout-grid">
          <StatCard title={t("gallery.layout.revenue")} value="$48.2k" />
          <StatCard title={t("gallery.layout.users")} value="2,340" />
          <StatCard title={t("gallery.layout.churn")} value="1.8 %" />
          <StatCard title={t("gallery.layout.nps")} value="62" />
        </View>
        <View class="flex-row flex-wrap gap-4">
          <Card class="min-w-[220px] flex-1">
            <SectionTitle>{t("gallery.layout.inbox")}</SectionTitle>
            <Muted>{t("gallery.layout.inbox_note")}</Muted>
          </Card>
          <Card class="min-w-[260px] flex-[2]">
            <SectionTitle>{t("gallery.layout.message")}</SectionTitle>
            <Muted>{t("gallery.layout.message_note")}</Muted>
          </Card>
        </View>
      </View>
    </Section>
  );
}
