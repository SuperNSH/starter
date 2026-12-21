import { Text } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { KeyCombo } from "../../../ui/Keycap";
import { Card, Section } from "../../../ui/Layout";
import { monoFamily } from "../../../ui/Text";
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
  return <KeyCombo label={props.keys} muted />;
}

export function Framed(props: { title: TranslationKey; children?: JSX.Element }): JSX.Element {
  return (
    <Section title={t(props.title)} class="w-full">
      <Card>{props.children}</Card>
    </Section>
  );
}

export function TriggerChip(props: { testID: string; label: TranslationKey }): JSX.Element {
  return (
    <Button testID={props.testID} variant="outline">
      {t(props.label)}
    </Button>
  );
}
