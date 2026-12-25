import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { useQuery } from "nsh-query";
import { Muted } from "../../ui/Text";
import { nowMs } from "../../services/time";
import { LabAction, LabCard, LabRow, Readout, StatusBadge, useNow } from "./parts";
import { cancelLoads, labClient, labKey, wasCancelled } from "./queries";
import type { Status } from "./registry";
import { labState, cacheTick } from "./state";
import { readSlow } from "./api";

const SLOW_SECONDS = 3;

export function CancelCard(): JSX.Element {
  const startedAt = signal(0);
  const now = useNow();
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
    cacheTick();
    if (slow.isFetching) return "loadingEmpty";
    if (wasCancelled(labClient.getQueryCache().find({ queryKey: labKey("slow") }))) return "cancelled";
    return slow.data === undefined ? "idle" : "success";
  };
  const elapsed = () => Math.floor(Math.max(0, now() - startedAt()) / 1000);
  return (
    <LabCard testID="query_lab-cancel" title="query_lab.cancel.title">
      <LabRow>
        <LabAction
          name="Start slow load"
          label={t("query_lab.cancel.start")}
          onPress={() => {
            startedAt.set(nowMs());
            now.set(nowMs());
            void slow.refetch();
          }}
        />
        <LabAction
          name="Cancel slow load"
          label={t("query_lab.cancel.cancel")}
          disabled={!slow.isFetching}
          onPress={() => cancelLoads("slow")}
        />
        <View>
          <StatusBadge status={status()} />
        </View>
        <View>{() => (slow.isFetching ? <Muted>{t("query_lab.cancel.loading", { s: elapsed() })}</Muted> : null)}</View>
      </LabRow>
      <LabRow>
        <Readout testID="query_lab-cancel-result" text={slow.data ?? t("query_lab.cancel.no_report")} />
        <View>
          {() => {
            cacheTick();
            return <Muted>{t("query_lab.cancel.finished", { n: labState().slowDone })}</Muted>;
          }}
        </View>
        <Muted>{t("query_lab.cancel.takes", { s: SLOW_SECONDS })}</Muted>
      </LabRow>
    </LabCard>
  );
}
