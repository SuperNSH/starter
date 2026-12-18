import { Badge, Card } from "../../ui/Layout";
import { Button, IconButton } from "../../ui/Button";
import { Muted, SectionTitle } from "../../ui/Text";
import { Text } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import type { JSX } from "nsh";
import type { Status } from "./registry";
import { labKey } from "./queries";

export function key(parts: readonly string[]): readonly string[] {
  return labKey(...parts);
}

export function keyName(parts: readonly unknown[]): string {
  return parts.map(String).join("::");
}

export function age(now: number, at: number): string {
  return at === 0 ? "never" : `${Math.floor((now - at) / 1000)} s ago`;
}

export function LabCard(props: { testID: string; title: TranslationKey; note: TranslationKey; children: JSX.Element }): JSX.Element {
  return (
    <Card testID={props.testID} class="gap-3 p-4">
      <SectionTitle>{t(props.title)}</SectionTitle>
      <Muted>{t(props.note)}</Muted>
      {props.children}
    </Card>
  );
}

export function LabAction(props: { name: string; label: TranslationKey | string; disabled?: boolean; onPress: () => void }): JSX.Element {
  return (
    <Button name={props.name} variant="outline" size="small" disabled={props.disabled} onPress={props.onPress}>
      {props.label}
    </Button>
  );
}

export function Readout(props: { testID: string; text: string }): JSX.Element {
  return <Text testID={props.testID} class="text-sm font-medium text-foreground">{props.text}</Text>;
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

export function Step(props: { name: string; glyph: string; disabled?: boolean; onPress: () => void }): JSX.Element {
  return <IconButton glyph={props.glyph} name={props.name} disabled={props.disabled} onPress={props.onPress} />;
}
