import { effect, View, signal, cleanup } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Caption, Label, PageIntro, RowLabel } from "../../ui/Text";
import { Columns, Stack } from "../../ui/Columns";
import { Card, Divider, PageBody, PageScroll, Section } from "../../ui/Layout";
import { GroupCard } from "../../ui/GroupCard";
import { EmptyState } from "../../ui/States";
import { SwitchRow } from "../../ui/Controls";
import { Segmented } from "../../ui/Segmented";
import { nowMs } from "../../services/time";
import * as api from "../../services/fakeApi";
import { DETAIL_TTL_MS } from "../../services/fakeApi";
import { dataClient } from "./queries";
import { queryLog, type QueryInfo } from "./state";
import type { Comment, Post } from "../../services/fakeApi";

const LATENCIES = [0, 100, 400];
const FAILURES: { value: number; title: TranslationKey }[] = [
  { value: 0, title: "data.devtools.never" },
  { value: 2, title: "data.devtools.every_2nd" },
  { value: 1, title: "data.devtools.all" },
];

export function DataDevtoolsPage(): JSX.Element {
  return (
    <PageScroll testID="devtools-scroll" top={0}>
      <PageBody>
        <PageIntro summary={t("data.devtools.summary")} />
        <Columns>
          <Stack>
            <ApiSection />
          </Stack>
          <Stack>
            <CacheSection />
          </Stack>
        </Columns>
      </PageBody>
    </PageScroll>
  );
}

function ApiSection(): JSX.Element {
  const state = api.api;
  return (
    <Section title={t("data.devtools.api")}>
      <Card class="gap-4">
        <View class="gap-2">
          <RowLabel>{t("data.devtools.latency_note")}</RowLabel>
          <Segmented
            testID="devtools-latency"
            accessibilityLabel={t("data.devtools.latency_note")}
            options={LATENCIES.map((ms) => ({ value: String(ms), label: `${ms} ms` }))}
            selected={() => String(state().latencyMs)}
            onSelect={(ms) => api.setLatency(Number(ms))}
          />
        </View>
        <View class="gap-2">
          <RowLabel>{t("data.devtools.failures_note")}</RowLabel>
          <Segmented
            testID="devtools-failures"
            accessibilityLabel={t("data.devtools.failures_note")}
            options={FAILURES.map((choice) => ({ value: String(choice.value), label: t(choice.title) }))}
            selected={() => String(state().failEvery)}
            onSelect={(every) => api.setFailEvery(Number(every))}
          />
        </View>
        <View class="gap-1">
          <SwitchRow
            label={t("data.devtools.offline")}
            testID="devtools-offline"
            checked={() => state().offline}
            onChange={(on) => api.setOffline(on)}
          />
          <Caption>{t("data.devtools.offline_note")}</Caption>
        </View>
        <Caption testID="devtools-counters">
          {t("data.devtools.counters", { requests: state().requests, failed: state().failures, in_flight: state().inFlight })}
        </Caption>
      </Card>
    </Section>
  );
}

function CacheSection(): JSX.Element {
  const now = signal(nowMs());
  const timer = setInterval(() => now.set(nowMs()), 1000);
  cleanup(() => clearInterval(timer));
  effect(() => {
    queryLog();
    now.set(nowMs());
  });
  return (
    <Section title={t("data.devtools.cache")}>
      {queryLog().length === 0 ? (
        <EmptyState title={t("data.devtools.empty")} />
      ) : (
        <GroupCard>{() => queryLog().map((entry, at) => <EntryRow entry={entry} now={now} first={at === 0} />)}</GroupCard>
      )}
    </Section>
  );
}

function cachedNote(key: readonly unknown[]): string | null {
  const first = String(key[0]);
  const id = Number(key[1]);
  if (first === "post") {
    const post = dataClient.getQueryData<Post>(["post", String(id)] as const);
    return post ? `${post.title} by ${post.author}, rev ${post.revision}` : null;
  }
  if (first === "comments") {
    const comments = dataClient.getQueryData<Comment[]>(["comments", String(id)] as const);
    return comments ? `${comments.length} comments` : null;
  }
  return null;
}

function EntryRow(props: { entry: QueryInfo; now: Accessor<number>; first: boolean }): JSX.Element {
  const ageS = () => Math.max(0, props.now() - props.entry.updatedMs) / 1000;
  const status = () => {
    const current = props.entry.status;
    return current === "loaded" ? t("data.devtools.loaded") : current === "loading" ? t("data.devtools.loading") : t("data.devtools.error");
  };
  const note = () => {
    const current = props.entry;
    const cached = cachedNote(current.key);
    return cached === null ? current.note : `${current.note} — ${cached}`;
  };
  const ago = () => t("data.devtools.ago", { s: Math.floor(ageS()) });
  const verdict = () => (ageS() < DETAIL_TTL_MS / 1000 ? t("data.devtools.fresh") : t("data.devtools.stale"));
  return (
    <View class="w-full flex-col">
      {props.first ? null : <Divider />}
      <View class="gap-1 py-3">
        <View class="flex-row flex-wrap items-center gap-2">
          <Label>{props.entry.key.map(String).join(", ")}</Label>
          <Caption>{status()}</Caption>
          <View class="flex-1 flex-row justify-end">
            <Caption>{String(props.entry.key[0]) === "post" ? `${ago()}, ${verdict()}` : ago()}</Caption>
          </View>
        </View>
        <Caption>{note()}</Caption>
      </View>
    </View>
  );
}
