import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { SelectField } from "../../ui/Select";
import { choice } from "../../ui/Select";
import { TextField } from "../../ui/Field";
import { SwitchRow } from "../../ui/Controls";
import { Card, PageBody, PageScroll, pageTop } from "../../ui/Layout";
import { SheetOf } from "../../ui/Sheet";
import { TabBar } from "../../ui/Tabs";
import { Muted, PageIntro, SectionTitle } from "../../ui/Text";
import { DetailSheet } from "./detail";
import { KpiGrid, KpiSkeletons } from "./kpis";
import { ChartRow, ChartSkeletons } from "./charts";
import { OrdersTable, TableSkeleton } from "./table";
import { CHANNELS, REGIONS, RANGES, type Range } from "./model";
import { createWorkspace, type Preview, type Workspace } from "./state";

const RANGE_KEYS: Record<Range, TranslationKey> = {
  "7d": "analytics.range.7d",
  "30d": "analytics.range.30d",
  "90d": "analytics.range.90d",
};

const PREVIEWS: readonly { name: "Loading" | "Empty" | "Error"; key: TranslationKey; kind: Preview }[] = [
  { name: "Loading", key: "analytics.preview.loading", kind: "loading" },
  { name: "Empty", key: "analytics.preview.empty", kind: "empty" },
  { name: "Error", key: "analytics.preview.error", kind: "error" },
];

function segmentItems(all: TranslationKey, names: readonly string[]) {
  return [choice("all", t(all)), ...names.map((name, at) => choice(String(at), name))];
}

function segmentValue(value: number | null): string {
  return value === null ? "all" : String(value);
}

function segmentChange(next: string | null): number | null {
  return next === null || next === "all" ? null : Number(next);
}

function Filters(props: { ws: Workspace }): JSX.Element {
  const ws = props.ws;
  return (
    <View class="flex-row flex-wrap items-end gap-3">
      <TabBar
        selected={() => RANGES.indexOf(ws.range())}
        labels={RANGES.map((r) => t(RANGE_KEYS[r]))}
        onSelect={(at) => ws.range.set(RANGES[at])}
      />
      <View class="grow basis-[160px]">
        <SelectField
          name="Region"
          items={segmentItems("analytics.filter.all_regions", REGIONS)}
          value={() => segmentValue(ws.region())}
          onChange={(next) => ws.region.set(segmentChange(next))}
        />
      </View>
      <View class="grow basis-[160px]">
        <SelectField
          name="Channel"
          items={segmentItems("analytics.filter.all_channels", CHANNELS)}
          value={() => segmentValue(ws.channel())}
          onChange={(next) => ws.channel.set(segmentChange(next))}
        />
      </View>
      <View class="grow-[2] basis-[220px]">
        <TextField
          accessibilityLabel="Search orders"
          placeholder={t("analytics.filter.search")}
          value={ws.search()}
          onChange={(text) => ws.search.set(text)}
        />
      </View>
      <Button variant="outline" name="Export CSV" disabled={ws.shown() !== "live"} onPress={() => ws.exportCsv()}>
        {t("analytics.export")}
      </Button>
    </View>
  );
}

function Previews(props: { ws: Workspace }): JSX.Element {
  const ws = props.ws;
  return (
    <View class="flex-row flex-wrap items-center gap-4">
      <Text class="text-xs font-medium text-muted-foreground">{t("analytics.preview.title")}</Text>
      {PREVIEWS.map((p) => (
        <SwitchRow
          label={t(p.key)}
          name={p.name}
          checked={() => ws.preview() === p.kind}
          onChange={(on) => ws.preview.set(on ? p.kind : "live")}
        />
      ))}
    </View>
  );
}

function Message(props: { testID: string; heading: TranslationKey; detail: TranslationKey; action: TranslationKey; run: () => void }): JSX.Element {
  return (
    <Card testID={props.testID} class="items-center py-10 gap-2">
      <SectionTitle>{t(props.heading)}</SectionTitle>
      <Muted class="text-sm">{t(props.detail)}</Muted>
      <View class="pt-2">
        <Button variant="secondary" onPress={props.run}>
          {t(props.action)}
        </Button>
      </View>
    </Card>
  );
}

function LoadingBody(): JSX.Element {
  return (
    <View testID="analytics-loading" accessibilityLabel="Loading analytics" class="flex-col gap-4">
      <KpiSkeletons />
      <ChartSkeletons />
      <TableSkeleton />
    </View>
  );
}

function Body(props: { ws: Workspace }): JSX.Element {
  const ws = props.ws;
  return (
    <View class="flex-col gap-4">
      {(() => {
        const shown = ws.shown();
        if (shown === "live")
          return (
            <View class="flex-col gap-4">
              <KpiGrid ws={ws} />
              <ChartRow ws={ws} />
              <OrdersTable ws={ws} />
            </View>
          );
        if (shown === "loading") return <LoadingBody />;
        if (shown === "empty")
          return (
            <Message testID="analytics-empty" heading="analytics.empty.title" detail="analytics.empty.hint" action="analytics.empty.clear" run={() => ws.clearFilters()} />
          );
        return (
          <Message testID="analytics-error" heading="analytics.error.title" detail="analytics.error.hint" action="analytics.error.retry" run={() => ws.retry()} />
        );
      })()}
    </View>
  );
}

export function AnalyticsPage(): JSX.Element {
  const ws = createWorkspace();
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={pageTop()}>
        <PageBody>
          <PageIntro heading={t("analytics.title")} summary={t("analytics.summary")} />
          <View class="flex-col gap-3">
            <Filters ws={ws} />
            <Previews ws={ws} />
          </View>
          <Body ws={ws} />
        </PageBody>
      </PageScroll>
      <SheetOf open={ws.sheetOpen} side="right">
        <DetailSheet ws={ws} />
      </SheetOf>
    </View>
  );
}

