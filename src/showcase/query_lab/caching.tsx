import { signal, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { useQuery } from "nsh-query";
import { ChoiceButton } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { Muted } from "../../ui/Text";
import { age } from "./parts";
import { LabAction, LabCard, Readout } from "./parts";
import { Badge } from "../../ui/Layout";
import { nowMs } from "../../services/time";
import { labClient, labKey } from "./queries";
import { labState, cacheTick } from "./state";
import { readClock, readPoll, price } from "./api";

export function StaleCard(): JSX.Element {
  const stale = signal(30);
  const mounted = signal(true);
  return (
    <LabCard testID="query_lab-stale" title="query_lab.stale_card.title" note="query_lab.stale_card.note">
      <View class="flex-row gap-2">
        {[0, 5, 30].map((seconds) => (
          <ChoiceButton name={`${seconds} s`} selected={stale() === seconds} onPress={() => stale.set(seconds)}>
            {`${seconds} s`}
          </ChoiceButton>
        ))}
      </View>
      <SwitchRow label={t("query_lab.stale_card.mounted")} name="Observer mounted" checked={() => mounted()} onChange={(on) => mounted.set(on)} />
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
  const readout = () =>
    clock.data === undefined ? t("query_lab.stale_card.nothing") : t("query_lab.stale_card.read", { n: clock.data });
  return (
    <View class="gap-2">
      <Readout testID="query_lab-clock-read" text={readout()} />
      {clock.data === undefined ? null : <Badge tone="neutral">{t(clock.isStale ? "query_lab.stale" : "query_lab.fresh")}</Badge>}
      <Muted>{clock.dataUpdatedAt ? t("query_lab.stale_card.loaded", { age: age(nowMs(), clock.dataUpdatedAt) }) : ""}</Muted>
      <LabAction name="Refetch clock" label={t("query_lab.refetch")} onPress={() => void clock.refetch()} />
      <LabAction name="Invalidate clock" label={t("query_lab.invalidate")} onPress={() => void labClient.invalidateQueries({ queryKey: labKey("clock") })} />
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
    <LabCard testID="query_lab-polling" title="query_lab.polling.title" note="query_lab.polling.note">
      <SwitchRow label={t("query_lab.polling.title")} name="Polling" checked={() => on()} onChange={(next) => {
          on.set(next);
          if (next) void poll.refetch();
        }} />
      <View class="flex-row gap-2">
        {[1, 3].map((seconds) => (
          <ChoiceButton name={`${t("query_lab.polling.every")} ${seconds} s`} selected={every() === seconds} onPress={() => every.set(seconds)}>
            {`${t("query_lab.polling.every")} ${seconds} s`}
          </ChoiceButton>
        ))}
      </View>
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

