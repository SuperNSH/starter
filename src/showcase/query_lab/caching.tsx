import { signal, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { useQuery } from "nsh-query";
import { SwitchRow } from "../../ui/Controls";
import { Segmented } from "../../ui/Segmented";
import { Muted } from "../../ui/Text";
import { age, LabAction, LabCard, Readout, useNow } from "./parts";
import { Badge } from "../../ui/Layout";
import { labClient, labKey } from "./queries";
import { labState, cacheTick } from "./state";
import { readClock, readPoll, price } from "./api";

export function StaleCard(): JSX.Element {
  const stale = signal(30);
  const mounted = signal(true);
  return (
    <LabCard testID="query_lab-stale" title="query_lab.stale_card.title">
      <Segmented
        testID="query_lab-stale-time"
        accessibilityLabel={t("query_lab.stale_card.title")}
        options={[0, 5, 30].map((seconds) => ({ value: String(seconds), label: `${seconds} s` }))}
        selected={() => String(stale())}
        onSelect={(seconds) => stale.set(Number(seconds))}
      />
      <SwitchRow label={t("query_lab.stale_card.mounted")} checked={() => mounted()} onChange={(on) => mounted.set(on)} />
      {() => (mounted() ? <ClockObserver stale={stale} /> : <Muted>{t("query_lab.stale_card.unmounted")}</Muted>)}
      {() => {
        cacheTick();
        return <Muted>{t("query_lab.stale_card.served", { n: labState().clockReads })}</Muted>;
      }}
    </LabCard>
  );
}

function ClockObserver(props: { stale: Accessor<number> }): JSX.Element {
  const clock = useQuery(
    () => ({
      queryKey: labKey("clock", `${props.stale()}s`),
      queryFn: readClock,
      staleTime: props.stale() * 1000,
    }),
    labClient,
  );
  const now = useNow();
  const readout = () =>
    clock.data === undefined ? t("query_lab.stale_card.nothing") : t("query_lab.stale_card.read", { n: clock.data });
  return (
    <View class="gap-2">
      <Readout testID="query_lab-clock-read" text={readout()} />
      {clock.data === undefined ? null : <Badge tone="neutral">{t(clock.isStale ? "query_lab.stale" : "query_lab.fresh")}</Badge>}
      <Muted>{clock.dataUpdatedAt ? t("query_lab.stale_card.loaded", { age: age(Math.max(now(), clock.dataUpdatedAt), clock.dataUpdatedAt) }) : ""}</Muted>
      <View class="flex-row flex-wrap gap-2">
        <LabAction name="Refetch clock" label={t("query_lab.refetch")} onPress={() => void clock.refetch()} />
        <LabAction name="Invalidate clock" label={t("query_lab.invalidate")} onPress={() => void labClient.invalidateQueries({ queryKey: labKey("clock") })} />
      </View>
    </View>
  );
}

export function PollingCard(): JSX.Element {
  const on = signal(false);
  const every = signal(1);
  const poll = useQuery(
    () => ({
      queryKey: labKey("poll"),
      queryFn: readPoll,
      refetchInterval: on() ? every() * 1000 : false,
    }),
    labClient,
  );
  return (
    <LabCard testID="query_lab-polling" title="query_lab.polling.title">
      <SwitchRow label={t("query_lab.polling.title")} checked={() => on()} onChange={(next) => {
          on.set(next);
          if (next) void poll.refetch();
        }} />
      <Segmented
        testID="query_lab-poll-every"
        accessibilityLabel={t("query_lab.polling.title")}
        options={[1, 3].map((seconds) => ({ value: String(seconds), label: `${t("query_lab.polling.every")} ${seconds} s` }))}
        selected={() => String(every())}
        onSelect={(seconds) => every.set(Number(seconds))}
      />
      <Readout
        testID="query_lab-poll-value"
        text={poll.data === undefined ? t("query_lab.polling.waiting") : t("query_lab.polling.value", { n: poll.data, price: price(poll.data) })}
      />
      {() => {
        cacheTick();
        return <Muted>{t("query_lab.polling.answered", { n: labState().polls })}</Muted>;
      }}
    </LabCard>
  );
}

