import { View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { choice, SelectField } from "../../ui/Select";
import { SearchField } from "../../ui/Field";
import { Card, PageBody, PageScroll } from "../../ui/Layout";
import { Segmented } from "../../ui/Segmented";
import { EmptyState, ErrorState } from "../../ui/States";
import { Caption, PageIntro } from "../../ui/Text";
import { DetailSheet } from "./detail";
import { KpiGrid, KpiSkeletons } from "./kpis";
import { ChartRow, ChartSkeletons } from "./charts";
import { OrdersTable, TableSkeleton } from "./table";
import { CHANNELS, REGIONS, RANGES, type Range } from "./model";
import { createWorkspace, type Preview, type Workspace } from "./state";
import * as design from "../../ui/Design";

const RANGE_KEYS: Record<Range, TranslationKey> = {
  "7d": "analytics.range.7d",
  "30d": "analytics.range.30d",
  "90d": "analytics.range.90d",
};

const PREVIEWS: readonly { key: TranslationKey; kind: Preview }[] = [
  { key: "analytics.preview.live", kind: "live" },
  { key: "analytics.preview.loading", kind: "loading" },
  { key: "analytics.preview.empty", kind: "empty" },
  { key: "analytics.preview.error", kind: "error" },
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
      <Segmented
        testID="analytics-range"
        options={RANGES.map((range) => ({ value: range, label: t(RANGE_KEYS[range]) }))}
        selected={ws.range}
        onSelect={(range) => ws.range.set(range as Range)}
      />
      <View class="grow basis-[160px]" style={{ maxWidth: design.layout.selectMinWidth }}>
        <SelectField
          name={t("analytics.column.region")}
          items={segmentItems("analytics.filter.all_regions", REGIONS)}
          value={() => segmentValue(ws.region())}
          onChange={(next) => ws.region.set(segmentChange(next))}
        />
      </View>
      <View class="grow basis-[160px]" style={{ maxWidth: design.layout.selectMinWidth }}>
        <SelectField
          name={t("analytics.column.channel")}
          items={segmentItems("analytics.filter.all_channels", CHANNELS)}
          value={() => segmentValue(ws.channel())}
          onChange={(next) => ws.channel.set(segmentChange(next))}
        />
      </View>
      <View testID="analytics-search" class="grow-[2] basis-[220px]" style={{ maxWidth: design.layout.dialogWidth.small }}>
        <SearchField
          label="Search orders"
          placeholder={t("analytics.filter.search")}
          value={ws.search()}
          onChange={(text) => ws.search.set(text)}
        />
      </View>
      <View class="grow flex-row justify-end">
        <Button variant="outline" name="Export CSV" disabled={ws.shown() !== "live"} onPress={() => ws.exportCsv()}>
          {t("analytics.export")}
        </Button>
      </View>
    </View>
  );
}

function Previews(props: { ws: Workspace }): JSX.Element {
  const ws = props.ws;
  return (
    <View class="flex-row flex-wrap items-center gap-4">
      <Caption>{t("analytics.preview.title")}</Caption>
      <Segmented
        testID="analytics-preview"
        accessibilityLabel={t("analytics.preview.title")}
        options={PREVIEWS.map(({ kind, key }) => ({ value: kind, label: t(key) }))}
        selected={ws.preview}
        onSelect={(kind) => ws.preview.set(kind as Preview)}
      />
    </View>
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
            <Card testID="analytics-empty">
              <EmptyState
                title={t("analytics.empty.title")}
                message={t("analytics.empty.hint")}
                action={
                  <Button variant="outline" onPress={() => ws.clearFilters()}>
                    {t("analytics.empty.clear")}
                  </Button>
                }
              />
            </Card>
          );
        return (
          <Card testID="analytics-error">
            <ErrorState message={t("analytics.error.title")} onRetry={() => ws.retry()} />
          </Card>
        );
      })()}
    </View>
  );
}

export function AnalyticsPage(): JSX.Element {
  const ws = createWorkspace();
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={t("analytics.summary")} />
          <View class="flex-col gap-3">
            <Filters ws={ws} />
            <Previews ws={ws} />
          </View>
          <Body ws={ws} />
        </PageBody>
      </PageScroll>
      <DetailSheet ws={ws} />
    </View>
  );
}

