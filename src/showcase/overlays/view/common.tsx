import { platform, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { KeyCombo } from "../../../ui/Keycap";
import { Card, Section } from "../../../ui/Layout";
import { Caption as SmallText } from "../../../ui/Text";
import { readSaid, type Said } from "../said";

export function Row(props: { children?: JSX.Element }): JSX.Element {
  return <View class="flex-row flex-wrap items-center gap-3">{props.children}</View>;
}

export function Readout(props: { children?: JSX.Element }): JSX.Element {
  return <View class="shrink flex-col gap-1">{props.children}</View>;
}

export function Caption(props: { note: TranslationKey }): JSX.Element {
  return <SmallText>{t(props.note)}</SmallText>;
}

export function StatusLine(props: { children?: JSX.Element }): JSX.Element {
  return <SmallText class="font-mono">{props.children}</SmallText>;
}

export function SaidLine(props: { note: Accessor<Said> }): JSX.Element {
  return <StatusLine>{readSaid(props.note())}</StatusLine>;
}

const COMMAND_PREFIX = platform.os === "macos" || platform.os === "ios" ? "⌘" : "Ctrl+";

export function commandKey(key: string): string {
  return `${COMMAND_PREFIX}${key}`;
}

export function Shortcut(props: { keys: string }): JSX.Element {
  return <KeyCombo label={commandKey(props.keys)} muted />;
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
