import { Text, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Card } from "../../../ui/Layout";
import { monoFamily, SectionTitle } from "../../../ui/Text";
import { readSaid, type Said } from "../said";

export function Caption(props: { note: TranslationKey }): JSX.Element {
  return <Text class="text-xs text-muted-foreground">{t(props.note)}</Text>;
}

export function StatusLine(props: { children?: JSX.Element }): JSX.Element {
  return (
    <Text class="text-xs text-muted-foreground" style={{ fontFamily: monoFamily() }}>
      {props.children}
    </Text>
  );
}

export function SaidLine(props: { note: Accessor<Said> }): JSX.Element {
  return <StatusLine>{readSaid(props.note())}</StatusLine>;
}

export function Shortcut(props: { keys: string }): JSX.Element {
  return (
    <Text class="text-xs text-muted-foreground" style={{ fontFamily: monoFamily() }}>
      {props.keys}
    </Text>
  );
}

export function Framed(props: { title: TranslationKey; children?: JSX.Element }): JSX.Element {
  return (
    <View class="w-full flex-col gap-2">
      <SectionTitle>{t(props.title)}</SectionTitle>
      <Card>{props.children}</Card>
    </View>
  );
}

export function TriggerChip(props: { testID: string; label: TranslationKey }): JSX.Element {
  return (
    <View
      testID={props.testID}
      role="button"
      class="min-h-9 flex-row items-center rounded-(--radius) border border-border bg-background px-4 py-2 transition-colors active:bg-accent"
    >
      <Text class="text-sm font-medium text-foreground">{t(props.label)}</Text>
    </View>
  );
}
