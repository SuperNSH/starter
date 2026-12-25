import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import type { Query } from "nsh-query";
import { ChoiceButton } from "../../ui/Button";
import { Fact, Facts, fitColumns } from "../../ui/Columns";
import * as design from "../../ui/Design";
import { Segmented } from "../../ui/Segmented";
import { Divider } from "../../ui/Layout";
import { Label, Muted } from "../../ui/Text";
import { LabAction, LabCard, StatusBadge, age, keyName, useNow } from "./parts";
import { cancelLoads, labClient, wasCancelled } from "./queries";
import { cacheTick, cancelledAt, labState } from "./state";
import { nowMs } from "../../services/time";
import { registry, summary, type Entry, type Filter, type Sort, type Status } from "./registry";

const PREFIX = "lab::";

function statusOf(query: Query): Status {
  if (query.state.fetchStatus === "fetching") return query.state.data === undefined ? "loadingEmpty" : "loadingWithData";
  if (wasCancelled(query)) return "cancelled";
  if (query.state.status === "error") return "failure";
  if (query.state.status === "success") return "success";
  return "idle";
}

function toEntry(query: Query, now: number): Entry {
  return {
    key: keyName(query.queryKey),
    status: statusOf(query),
    ageMs: query.state.dataUpdatedAt ? now - query.state.dataUpdatedAt : null,
    hits: Math.max(0, query.state.dataUpdateCount - 1),
    retries: query.state.fetchFailureCount,
  };
}

const SORTS: { value: Sort; label: TranslationKey }[] = [
  { value: "key", label: "query_lab.sort.key" },
  { value: "status", label: "query_lab.sort.status" },
  { value: "age", label: "query_lab.sort.age" },
  { value: "hits", label: "query_lab.sort.hits" },
];

const FILTERS: { value: Filter; name: string; label: TranslationKey }[] = [
  { value: "none", name: "Show all statuses", label: "query_lab.filter.all" },
  { value: "success", name: "Show success", label: "query_lab.status.success" },
  { value: "loadingWithData", name: "Show loading", label: "query_lab.loading" },
  { value: "failure", name: "Show failed", label: "query_lab.filter.failed" },
  { value: "cancelled", name: "Show cancelled", label: "query_lab.status.cancelled" },
];

export function InspectorCard(): JSX.Element {
  const sort = signal<Sort>("key");
  const filter = signal<Filter>("none");
  const now = useNow();
  const entries = (): Entry[] => {
    cacheTick();
    const at = nowMs();
    return labClient.getQueryCache().getAll().map((query) => toEntry(query, at));
  };
  const mutations = () => {
    cacheTick();
    return labClient.getMutationCache().getAll();
  };
  const fetching = () => entries().filter((entry) => entry.status.startsWith("loading")).length;
  const totals = () => summary(entries(), PREFIX, mutations().length);
  const rows = () => registry(entries(), PREFIX, filter(), sort());
  return (
    <LabCard testID="query_lab-inspector" title="query_lab.inspector.title">
      <Facts>
        <Tile testID="query_lab-total" label={t("query_lab.inspector.queries")} value={() => totals().queries} />
        <Tile testID="query_lab-fetching" label={t("query_lab.inspector.fetching")} value={fetching} />
        <Tile testID="query_lab-failed" label={t("query_lab.filter.failed")} value={() => totals().failed} />
        <Tile testID="query_lab-cached" label={t("query_lab.inspector.cached")} value={() => totals().cached} />
        <Tile testID="query_lab-mutations" label={t("query_lab.inspector.mutations")} value={() => mutations().length} />
      </Facts>
      <Muted>{t("query_lab.inspector.totals", { hits: totals().hits, retries: totals().retries, requests: requestCount() })}</Muted>
      <View class="w-full flex-row flex-wrap items-start gap-6">
        <View class="gap-2">
          <Label>{t("query_lab.sort.status")}</Label>
          <View class="flex-row flex-wrap gap-2">
            {FILTERS.map((choice) => (
              <ChoiceButton name={choice.name} selected={filter() === choice.value} onPress={() => filter.set(choice.value)}>
                {t(choice.label)}
              </ChoiceButton>
            ))}
          </View>
        </View>
        <View class="gap-2">
          <Label>{t("query_lab.inspector.sort")}</Label>
          <Segmented
            testID="query_lab-sort"
            accessibilityLabel={t("query_lab.inspector.sort")}
            options={SORTS.map((choice) => ({ value: choice.value, label: t(choice.label) }))}
            selected={sort}
            onSelect={(next) => sort.set(next as Sort)}
          />
        </View>
        <View class="gap-2">
          <Label>{t("query_lab.inspector.mutations")}</Label>
          <View testID="query_lab-mutation-log" class="gap-1">
            {() => {
              const list = mutations();
              if (list.length === 0) return <Muted>{t("query_lab.inspector.no_mutation")}</Muted>;
              return list.map((mutation) => (
                <Muted>
                  {t("query_lab.inspector.mutation_line", {
                    key: mutation.options.mutationKey ? keyName(mutation.options.mutationKey) : t("query_lab.inspector.anonymous"),
                    status: mutationStatus(mutation.state.status),
                    retries: mutation.state.failureCount,
                  })}
                </Muted>
              ));
            }}
          </View>
        </View>
      </View>
      <View class="flex-row flex-wrap gap-2">
        <LabAction name="Invalidate all lab keys" label={t("query_lab.inspector.invalidate_all")} onPress={() => void labClient.invalidateQueries({ queryKey: ["lab"] })} />
        <LabAction name="Cancel all lab loads" label={t("query_lab.inspector.cancel_all")} disabled={fetching() === 0} onPress={() => cancelLoads()} />
        <LabAction
          name="Remove all lab keys"
          label={t("query_lab.inspector.remove_all")}
          onPress={() => {
            cancelledAt.set({});
            labClient.removeQueries({ queryKey: ["lab"] });
          }}
        />
        <LabAction
          name="Reset all lab keys"
          label={t("query_lab.inspector.reset_all")}
          onPress={() => {
            cancelledAt.set({});
            void labClient.resetQueries({ queryKey: ["lab"] });
            labClient.getMutationCache().clear();
          }}
        />
      </View>
      <View
        testID="query_lab-registry"
        class="w-full"
        style={{ display: "grid", gridTemplateColumns: fitColumns(design.layout.tileMin, "auto-fill"), columnGap: design.space.xl, rowGap: design.space.md }}
      >
        {() => {
          const shown = rows();
          if (shown.length === 0) return <Muted>{t("query_lab.inspector.no_match")}</Muted>;
          return shown.map((entry) => <RegistryRow entry={entry} now={now} />);
        }}
      </View>
    </LabCard>
  );
}

function requestCount(): number {
  const state = labState();
  return state.clockReads + state.polls + state.detailReads + state.slowDone;
}

function mutationStatus(status: string): string {
  if (status === "pending") return t("query_lab.inspector.running");
  if (status === "success") return t("query_lab.inspector.succeeded");
  if (status === "error") return t("query_lab.inspector.failed");
  return t("query_lab.inspector.idle");
}

function Tile(props: { testID: string; label: string; value: () => number }): JSX.Element {
  return (
    <View testID={props.testID}>
      <Fact label={props.label} value={String(props.value())} />
    </View>
  );
}

function RegistryRow(props: { entry: Entry; now: () => number }): JSX.Element {
  const parts = props.entry.key.split("::");
  const entry = props.entry;
  const query = () => labClient.getQueryCache().find({ queryKey: parts });
  const observers = () => query()?.getObserversCount() ?? 0;
  const loadedAt = () => query()?.state.dataUpdatedAt ?? 0;
  const stale = () => loadedAt() === 0 || query()?.isStale() === true;
  return (
    <View class="gap-1">
      <Divider />
      <View class="flex-row items-center gap-2">
        <Label class="flex-1 font-mono">{entry.key}</Label>
        <StatusBadge status={entry.status} />
      </View>
      <Muted>{`${t("query_lab.inspector.hits", { n: entry.hits })} · ${t("query_lab.inspector.retries", { n: entry.retries })}`}</Muted>
      <Muted>
        {t("query_lab.inspector.state", {
          fresh: t(stale() ? "query_lab.stale" : "query_lab.fresh"),
          age: age(Math.max(props.now(), loadedAt()), loadedAt()),
          observers: t("query_lab.inspector.observers", { n: observers() }),
        })}
      </Muted>
      <View class="flex-row gap-2">
        <LabAction name={`Invalidate ${entry.key}`} label={t("query_lab.invalidate")} onPress={() => void labClient.invalidateQueries({ queryKey: parts })} />
        <LabAction name={`Remove ${entry.key}`} label={t("query_lab.remove")} onPress={() => labClient.removeQueries({ queryKey: parts })} />
      </View>
    </View>
  );
}

