import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { sleep } from "../../services/time";
import { Button } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { Body } from "../../ui/Text";
import type { Log } from "./record";

export const ATTEMPTS = 4;
const ATTEMPT_MS = 400;
const SLOW_SERVICE_MS = 5000;

export function backoff(n: number): number {
  return 500 * 2 ** (Math.min(Math.max(n - 1, 0), 8));
}

type Load = { kind: "idle" } | { kind: "trying"; n: number } | { kind: "waiting"; failed: number; wait: number } | { kind: "loaded"; attempts: number } | { kind: "gaveUp" };

export function Retry(props: { log: Log }): JSX.Element {
  const state = signal<Load>({ kind: "idle" });
  const alwaysFail = signal(false);
  let run = 0;
  const load = () => {
    run += 1;
    const me = run;
    const failing = alwaysFail();
    void (async () => {
      for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
        if (run !== me) return;
        state.set({ kind: "trying", n: attempt });
        await sleep(ATTEMPT_MS);
        if (run !== me) return;
        if (!failing && attempt > 2) {
          state.set({ kind: "loaded", attempts: attempt });
          return;
        }
        props.log.record("report.load", `Attempt ${attempt} failed: 503 Service Unavailable`, "Inline");
        if (attempt === ATTEMPTS) {
          state.set({ kind: "gaveUp" });
          return;
        }
        const wait = backoff(attempt);
        state.set({ kind: "waiting", failed: attempt, wait });
        await sleep(wait);
      }
    })();
  };
  const busy = () => state().kind === "trying" || state().kind === "waiting";
  return (
    <View class="gap-3">
      <SwitchRow label={t("errors.retry.always_fail")} checked={alwaysFail} onChange={alwaysFail.set} />
      <View class="flex-row flex-wrap items-center gap-3">
        <Button variant="primary" disabled={busy()} onPress={load}>
          {state().kind === "gaveUp" ? t("errors.retry.retry") : t("errors.retry.load")}
        </Button>
        <Body class="text-sm">{retryText(state())}</Body>
      </View>
    </View>
  );
}

function retryText(state: Load): string {
  switch (state.kind) {
    case "idle":
      return t("errors.retry.idle");
    case "trying":
      return t("errors.retry.trying", { n: String(state.n), total: String(ATTEMPTS) });
    case "waiting":
      return t("errors.retry.waiting", { n: String(state.failed), wait: (state.wait / 1000).toFixed(1) });
    case "loaded":
      return t("errors.retry.loaded", { n: String(state.attempts) });
    case "gaveUp":
      return t("errors.retry.gave_up", { n: String(ATTEMPTS) });
  }
}

type Call = { kind: "idle" } | { kind: "pending"; limit: number } | { kind: "answered" } | { kind: "timedOut"; limit: number };

export function Timeout(props: { log: Log }): JSX.Element {
  const state = signal<Call>({ kind: "idle" });
  let run = 0;
  const call = (limit: number) => () => {
    run += 1;
    const me = run;
    state.set({ kind: "pending", limit });
    void sleep(SLOW_SERVICE_MS).then(() => {
      if (run === me && state().kind === "pending") state.set({ kind: "answered" });
    });
    void sleep(limit * 1000).then(() => {
      if (run === me && state().kind === "pending") {
        state.set({ kind: "timedOut", limit });
        props.log.record("timeout", `The service did not answer within ${limit} s`, "Inline");
      }
    });
  };
  const pending = () => state().kind === "pending";
  return (
    <View class="gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="outline" disabled={pending()} onPress={call(2)}>
          {t("errors.timeout.call_2")}
        </Button>
        <Button variant="outline" disabled={pending()} onPress={call(8)}>
          {t("errors.timeout.call_8")}
        </Button>
      </View>
      <Body class="text-sm">{timeoutText(state())}</Body>
    </View>
  );
}

function timeoutText(state: Call): string {
  switch (state.kind) {
    case "idle":
      return t("errors.timeout.idle");
    case "pending":
      return t("errors.timeout.pending", { n: String(state.limit) });
    case "answered":
      return t("errors.timeout.answered");
    case "timedOut":
      return t("errors.timeout.timed_out", { n: String(state.limit) });
  }
}
