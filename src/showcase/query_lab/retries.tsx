import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { useQuery } from "nsh-query";
import { IconSvgButton } from "../../ui/Button";
import { MINUS, PLUS } from "../../ui/Icons";
import { Muted } from "../../ui/Text";
import { nowMs } from "../../services/time";
import { LabAction, LabCard, Readout, StatusBadge } from "./parts";
import { labClient, labKey } from "./queries";

const MAX_FAILURES = 5;
const RETRIES = 3;
const BASE_DELAY_MS = 500;

interface Run {
  failFirst: number;
  attempt: number;
  startedAt: number;
}

export function RetryCard(): JSX.Element {
  const failures = signal(0);
  const log = signal<{ text: string; failed: boolean }[]>([]);
  const run: Run = { failFirst: 0, attempt: 0, startedAt: 0 };
  const flaky = useQuery(
    () => ({
      queryKey: labKey("flaky"),
      enabled: false,
      retry: RETRIES,
      retryDelay: (failureCount: number) => BASE_DELAY_MS * 2 ** (failureCount - 1),
      queryFn: async (): Promise<number> => {
        run.attempt += 1;
        const n = run.attempt;
        const seconds = ((nowMs() - run.startedAt) / 1000).toFixed(1);
        if (n <= run.failFirst) {
          log.update((lines) => [...lines, { text: t("query_lab.retries.log_failed", { n, s: seconds }), failed: true }]);
          throw new Error(`attempt ${n} refused`);
        }
        log.update((lines) => [...lines, { text: t("query_lab.retries.log_ok", { n, s: seconds }), failed: false }]);
        return n;
      },
    }),
    labClient,
  );
  const status = () => (flaky.isFetching ? "loadingEmpty" : flaky.isError ? "failure" : flaky.data !== undefined ? "success" : "idle");
  const result = () => {
    if (flaky.isError) return t("query_lab.retries.gave_up", { error: flaky.error?.message ?? "" });
    if (flaky.data !== undefined) return t("query_lab.retries.result_ok", { n: flaky.data });
    return t("query_lab.retries.not_run");
  };
  return (
    <LabCard testID="query_lab-retry" title="query_lab.retries.title" note="query_lab.retries.note">
      <View class="flex-row items-center gap-2">
        <IconSvgButton svg={MINUS} name="Fewer failures" disabled={failures() === 0} onPress={() => failures.update((n) => Math.max(0, n - 1))} />
        <Muted>{t("query_lab.retries.failures", { n: failures() })}</Muted>
        <IconSvgButton svg={PLUS} name="More failures" disabled={failures() === MAX_FAILURES} onPress={() => failures.update((n) => Math.min(MAX_FAILURES, n + 1))} />
      </View>
      <Muted>{t("query_lab.retries.backoff", { delays: "500 ms, 1000 ms, 2000 ms" })}</Muted>
      <StatusBadge status={status()} />
      {() => <Muted>{t("query_lab.retries.failed", { n: log().filter((line) => line.failed).length })}</Muted>}
      <Readout testID="query_lab-retry-result" text={result()} />
      {() => (
        <View class="gap-1">
          {log().map((line) => (
            <Muted>{line.text}</Muted>
          ))}
        </View>
      )}
      <LabAction
        name="Run flaky query"
        label={t("query_lab.retries.run")}
        onPress={() => {
          run.failFirst = failures();
          run.attempt = 0;
          run.startedAt = nowMs();
          log.set([]);
          void flaky.refetch();
        }}
      />
    </LabCard>
  );
}
