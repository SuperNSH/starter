import { Badge, Card, Section } from "../../ui/Layout";
import { Button } from "../../ui/Button";
import { Body } from "../../ui/Text";
import { View } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { cleanup, signal } from "nsh";
import type { JSX, Signal } from "nsh";
import { nowMs } from "../../services/time";
import type { Status } from "./registry";
import { labKey } from "./queries";

export function key(parts: readonly string[]): readonly string[] {
  return labKey(...parts);
}

export function keyName(parts: readonly unknown[]): string {
  return parts.map(String).join("::");
}

export function age(now: number, at: number): string {
  return at === 0 ? t("query_lab.never") : t("query_lab.ago", { s: Math.floor((now - at) / 1000) });
}

export function LabCard(props: { testID: string; title: TranslationKey; children: JSX.Element }): JSX.Element {
  return (
    <Section testID={props.testID} title={t(props.title)}>
      <Card>{props.children}</Card>
    </Section>
  );
}

export function LabRow(props: { children: JSX.Element }): JSX.Element {
  return <View class="w-full flex-row flex-wrap items-center gap-3">{props.children}</View>;
}

export function useNow(): Signal<number> {
  const now = signal(nowMs());
  const timer = setInterval(() => now.set(nowMs()), 1000);
  cleanup(() => clearInterval(timer));
  return now;
}

export function LabAction(props: { name: string; label: TranslationKey | string; disabled?: boolean; onPress: () => void }): JSX.Element {
  return (
    <Button name={props.name} variant="outline" size="small" class="self-start" disabled={props.disabled} onPress={props.onPress}>
      {props.label}
    </Button>
  );
}

export function Readout(props: { testID: string; text: string }): JSX.Element {
  return <Body testID={props.testID} class="font-medium">{props.text}</Body>;
}

const STATUS_KEY: Record<Status, TranslationKey> = {
  idle: "query_lab.status.idle",
  loadingEmpty: "query_lab.status.loading_empty",
  loadingWithData: "query_lab.status.loading_with_data",
  success: "query_lab.status.success",
  failure: "query_lab.status.failure",
  cancelled: "query_lab.status.cancelled",
};

export function StatusBadge(props: { status: Status }): JSX.Element {
  return <Badge tone={props.status === "failure" ? "danger" : "neutral"}>{t(STATUS_KEY[props.status])}</Badge>;
}

