import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Card, Divider, Section } from "../../../ui/Layout";
import { Chevron } from "../../../ui/Nav";
import { SwitchRow } from "../../../ui/Controls";
import { Body, Label, Muted, SectionTitle, Title } from "../../../ui/Text";
import * as design from "../../../ui/Design";

const CRUMBS = [
  { name: "Home", key: "gallery.layout.crumb.home" },
  { name: "Projects", key: "gallery.layout.crumb.projects" },
  { name: "NSH starter", key: "gallery.layout.crumb.starter" },
  { name: "Settings", key: "gallery.layout.crumb.settings" },
] as const;

function Breadcrumb(props: { depth: () => number; setDepth: (at: number) => void }): JSX.Element {
  return (
    <View class="flex-row flex-wrap items-center gap-1" style={{ marginLeft: -design.space.sm }} accessibilityLabel="Breadcrumb" testID="layout-breadcrumb">
      {CRUMBS.map((crumb, at) => (
        <If when={at <= props.depth()}>
          <View class="flex-row items-center gap-1">
            {at > 0 ? <Chevron /> : null}
            <Button variant="ghost" size="small" name={crumb.name} selected={at === props.depth()} style={{ paddingHorizontal: design.space.sm }} onPress={() => props.setDepth(at)}>
              <If when={at === props.depth()} else={<Muted class="font-medium">{t(crumb.key)}</Muted>}>
                <Body class="font-medium">{t(crumb.key)}</Body>
              </If>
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
      <Divider class="flex-1" />
      <Muted>{props.label}</Muted>
      <Divider class="flex-1" />
    </View>
  );
}

function StatCard(props: { title: string; value: string }): JSX.Element {
  return (
    <Card class="min-w-[104px] flex-1 gap-2">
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
        <View class="flex-row items-center gap-3">
          <Muted>{t("gallery.layout.at", { crumb: t(CRUMBS[depth()].key) })}</Muted>
          <If when={depth() < CRUMBS.length - 1}>
            {() => (
              <Button variant="outline" size="small" onPress={() => depth.update((at) => at + 1)}>
                {t("gallery.layout.open", { crumb: t(CRUMBS[Math.min(depth() + 1, CRUMBS.length - 1)].key) })}
              </Button>
            )}
          </If>
        </View>
        <Card>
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
        </Card>
        <Separator label={t("gallery.layout.or")} />
        <View class="h-6 flex-row items-center gap-3">
          <Muted>{t("gallery.layout.pages")}</Muted>
          <View class="w-px self-stretch bg-border" />
          <Muted>{t("gallery.layout.edited")}</Muted>
          <View class="w-px self-stretch bg-border" />
          <Muted>{t("gallery.layout.shared")}</Muted>
        </View>
        <View class="flex-row flex-wrap" style={{ gap: compact() ? design.space.sm : design.space.lg }} testID="layout-grid">
          {[
            [
              { key: "gallery.layout.revenue", value: "$48.2k" },
              { key: "gallery.layout.users", value: "2,340" },
            ] as const,
            [
              { key: "gallery.layout.churn", value: "1.8 %" },
              { key: "gallery.layout.nps", value: "62" },
            ] as const,
          ].map((pair) => (
            <View class="flex-1 min-w-[224px] flex-row" style={{ gap: compact() ? design.space.sm : design.space.lg }}>
              {pair.map((stat) => (
                <StatCard title={t(stat.key)} value={stat.value} />
              ))}
            </View>
          ))}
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
