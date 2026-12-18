import { cleanup, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { useQuery } from "nsh-query";
import { Muted } from "../../ui/Text";
import { nowMs } from "../../services/time";
import { LabAction, LabCard, Readout, StatusBadge } from "./parts";
import { labClient, labKey } from "./queries";
import type { Status } from "./registry";
import { labState, cacheTick } from "./state";
import { readSlow } from "./api";

const SLOW_SECONDS = 3;

export function CancelCard(): JSX.Element {
  const startedAt = signal(0);
  const cancelled = signal(false);
  const now = signal(nowMs());
  const timer = setInterval(() => now.set(nowMs()), 1000);
  cleanup(() => clearInterval(timer));
  const slow = useQuery(
    () => ({
      queryKey: labKey("slow"),
      queryFn: ({ signal: abort }: { signal: AbortSignal }) => readSlow(abort),
      enabled: false,
      retry: false,
    }),
    labClient,
  );
  const status = (): Status => {
    if (slow.isFetching) return "loadingEmpty";
    if (cancelled()) return "cancelled";
    return slow.data === undefined ? "idle" : "success";
  };
  const elapsed = () => Math.floor(Math.max(0, now() - startedAt()) / 1000);
  return (
    <LabCard testID="query_lab-cancel" title="query_lab.cancel.title" note="query_lab.cancel.note">
      <View class="flex-row gap-2">
        <LabAction
          name="Start slow load"
          label={t("query_lab.cancel.start")}
          onPress={() => {
            cancelled.set(false);
            startedAt.set(nowMs());
            now.set(nowMs());
            void slow.refetch();
          }}
        />
        <LabAction
          name="Cancel slow load"
          label={t("query_lab.cancel.cancel")}
          onPress={() => {
            cancelled.set(true);
            void labClient.cancelQueries({ queryKey: labKey("slow") });
          }}
        />
      </View>
      <StatusBadge status={status()} />
      {() => (slow.isFetching ? <Muted>{t("query_lab.cancel.loading", { s: elapsed() })}</Muted> : null)}
      <Readout testID="query_lab-cancel-result" text={slow.data ?? t("query_lab.cancel.no_report")} />
      {() => {
        cacheTick();
        return <Muted>{t("query_lab.cancel.finished", { n: labState().slowDone })}</Muted>;
      }}
      <Muted>{t("query_lab.cancel.takes", { s: SLOW_SECONDS })}</Muted>
    </LabCard>
  );
}
