import { ChoiceButton } from "../../ui/Button";
import { Card, Section } from "../../ui/Layout";
import { Columns } from "../../ui/Columns";
import { SwitchRow } from "../../ui/Controls";
import * as design from "../../ui/Design";
import { SliderControl } from "../../ui/Slider";
import { Caption, Muted, RowLabel } from "../../ui/Text";
import { computed, effect, signal, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import type { Multiuser } from "./state";

type Preset = [number, string, () => string];

const LATENCIES: Preset[] = [
  [0, "0 ms", () => "0 ms"],
  [120, "120 ms", () => "120 ms"],
  [600, "600 ms", () => "600 ms"],
  [1500, "1500 ms", () => "1500 ms"],
];

const DROPS: Preset[] = [
  [0, "No loss", () => t("multiuser.loss.none")],
  [10, "10 % loss", () => t("multiuser.loss.10")],
  [30, "30 % loss", () => t("multiuser.loss.30")],
];

function Presets(props: { value: Signal<number>; options: Preset[] }): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-2">
      {props.options.map(([preset, name, label]) => (
        <ChoiceButton name={name} selected={props.value() === preset} onPress={() => props.value.set(preset)}>
          {label()}
        </ChoiceButton>
      ))}
    </View>
  );
}

export function NetworkPanel(props: { state: Multiuser }): JSX.Element {
  const { session, rev, changed } = props.state;
  const latency = signal(120);
  const loss = signal(0);
  effect(() => {
    session.net.latencyMs = Math.round(latency());
  });
  effect(() => {
    session.net.dropPct = Math.round(loss());
  });
  const offline = computed(() => {
    rev();
    return session.net.offline;
  });
  const live = computed(() => {
    rev();
    return session.live;
  });
  const queue = computed(() => {
    rev();
    return session.net.offline
      ? t("multiuser.net.offline", { queued: session.net.outboxLen(), held: session.net.heldLen() })
      : t("multiuser.net.online", { n: session.net.opsPending() });
  });
  const stats = computed(() => {
    rev();
    const s = session.net.stats;
    return t("multiuser.net.stats", {
      sent: s.sent,
      delivered: s.delivered,
      dropped: s.dropped,
      duplicated: s.duplicated,
      replayed: s.replayed,
    });
  });
  return (
    <Section title={t("multiuser.net.title")}>
      <Card testID="mu-network">
        <Columns min={design.layout.factMin * 2}>
          <View class="min-w-0 flex-col gap-3">
            <RowLabel testID="mu-latency">{t("multiuser.net.latency", { ms: Math.round(latency()) })}</RowLabel>
            <SliderControl name="Latency" value={latency} min={0} max={1500} />
            <Presets value={latency} options={LATENCIES} />
          </View>
          <View class="min-w-0 flex-col gap-3">
            <RowLabel testID="mu-loss">{t("multiuser.net.loss", { pct: Math.round(loss()) })}</RowLabel>
            <SliderControl name="Packet loss" value={loss} min={0} max={50} />
            <Presets value={loss} options={DROPS} />
          </View>
        </Columns>
        <View class="flex-row flex-wrap items-center gap-x-6 gap-y-2">
          <SwitchRow
            label={t("multiuser.net.work_offline")}
            checked={offline}
            onChange={(next: boolean) => {
              session.setOffline(next);
              changed();
            }}
          />
          <SwitchRow
            label={t("multiuser.net.peers_live")}
            checked={live}
            onChange={(next: boolean) => {
              session.live = next;
              changed();
            }}
          />
        </View>
        <Muted testID="mu-queue">{queue()}</Muted>
        <Caption testID="mu-stats">{stats()}</Caption>
      </Card>
    </Section>
  );
}
