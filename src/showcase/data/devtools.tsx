import { effect, Text, token, View, signal, cleanup } from "nsh";
import type { Accessor, JSX } from "nsh";
import { Switch } from "nsh/base";
import { t, type TranslationKey } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { PageIntro, Muted, SectionTitle } from "../../ui/Text";
import { PageScroll } from "../../ui/Layout";
import { withAlpha } from "../../ui/Tokens";
import { nowMs } from "../../services/time";
import * as api from "../../services/fakeApi";
import { DETAIL_TTL_MS } from "../../services/fakeApi";
import { dataClient } from "./queries";
import { queryLog, type QueryInfo } from "./state";
import type { Comment, Post } from "../../services/fakeApi";

const LATENCIES = [0, 100, 400];
const FAILURES: { value: number; title: TranslationKey | null; label: string }[] = [
  { value: 0, title: "data.devtools.never", label: "Never" },
  { value: 2, title: "data.devtools.every_2nd", label: "Every 2nd" },
  { value: 1, title: "data.devtools.all", label: "All" },
];

export function DataDevtoolsPage(): JSX.Element {
  return (
    <PageScroll testID="devtools-scroll" top={0}>
      <View class="gap-6 p-4">
        <PageIntro heading={<Text>{t("data.devtools.title")}</Text>} summary={<Text>{t("data.devtools.summary")}</Text>} />
        <ApiSection />
        <CacheSection />
      </View>
    </PageScroll>
  );
}

function ApiSection(): JSX.Element {
  const state = api.api;
  return (
    <View class="gap-3">
      <SectionTitle>{t("data.devtools.api")}</SectionTitle>
      <View class="gap-2">
        <Muted>{t("data.devtools.latency_note")}</Muted>
        <View class="flex-row gap-2">
          {LATENCIES.map((ms) => (
            <ChoiceButton name={`${ms} ms`} selected={state().latencyMs === ms} onPress={() => api.setLatency(ms)}>
              {`${ms} ms`}
            </ChoiceButton>
          ))}
        </View>
      </View>
      <View class="gap-2">
        <Muted>{t("data.devtools.failures_note")}</Muted>
        <View class="flex-row gap-2">
          {FAILURES.map((choice) => (
            <ChoiceButton name={choice.label} selected={state().failEvery === choice.value} onPress={() => api.setFailEvery(choice.value)}>
              {choice.title === null ? choice.label : t(choice.title)}
            </ChoiceButton>
          ))}
        </View>
      </View>
      <View class="flex-row items-center gap-3">
        <View class="flex-1 gap-1">
          <Text class="text-sm font-medium text-foreground">{t("data.devtools.offline")}</Text>
          <Muted>{t("data.devtools.offline_note")}</Muted>
        </View>
        <Switch
          testID="devtools-offline"
          accessibilityLabel="Offline"
          checked={state().offline}
          onChange={(event) => api.setOffline(event.checked)}
          trackClass="rounded-full transition-colors checked:bg-primary"
          trackStyle={{ width: 44, height: 26, padding: 3, backgroundColor: withAlpha(token("muted-foreground"), 0.3) }}
          thumbClass="rounded-full shadow-sm transition-transform checked:translate-x-[18px]"
          thumbStyle={{ width: 20, height: 20, backgroundColor: token("background") }}
        />
      </View>
      <Muted testID="devtools-counters">
        {t("data.devtools.counters", { requests: state().requests, failed: state().failures, in_flight: state().inFlight })}
      </Muted>
    </View>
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
    <View class="gap-3">
      <SectionTitle>{t("data.devtools.cache")}</SectionTitle>
      {() => queryLog().map((entry) => <EntryRow entry={entry} now={now} />)}
      {queryLog().length === 0 ? <Muted>{t("data.devtools.empty")}</Muted> : null}
    </View>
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

function EntryRow(props: { entry: QueryInfo; now: Accessor<number> }): JSX.Element {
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
    <View class="gap-1 rounded-lg border border-border bg-card p-3">
      <View class="flex-row items-center gap-2">
        <Text class="text-xs font-medium text-card-foreground">{props.entry.key.map(String).join(", ")}</Text>
        <Text class="text-xs text-muted-foreground">{status()}</Text>
      </View>
      <Text class="text-xs text-muted-foreground">{note()}</Text>
      <Text class="text-xs text-muted-foreground">{String(props.entry.key[0]) === "post" ? `${ago()}, ${verdict()}` : ago()}</Text>
    </View>
  );
}
