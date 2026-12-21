import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Field";
import { Card } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";

export function Panel(props: { title: TranslationKey; children: JSX.Element }): JSX.Element {
  return (
    <Card>
      <View class="flex-col gap-2">
        <SectionTitle>{t(props.title)}</SectionTitle>
        {props.children}
      </View>
    </Card>
  );
}

export function InfoRow(props: { label: TranslationKey; value: () => string; testID?: string }): JSX.Element {
  return (
    <View class="flex-row justify-between gap-3">
      <Muted class="flex-1 text-sm">{t(props.label)}</Muted>
      <Text testID={props.testID} class="text-sm tabular-nums text-right">
        {props.value()}
      </Text>
    </View>
  );
}

export function Hint(props: { text: TranslationKey }): JSX.Element {
  return <Muted class="text-xs">{t(props.text)}</Muted>;
}

export function ActionButton(props: { id: string; label: TranslationKey; onPress: () => void }): JSX.Element {
  return (
    <Button testID={props.id} name={t(props.label)} variant="primary" class="self-start" onPress={props.onPress}>
      {t(props.label)}
    </Button>
  );
}

export function QuietButton(props: { id: string; label: TranslationKey; onPress: () => void }): JSX.Element {
  return (
    <Button testID={props.id} name={t(props.label)} variant="outline" class="self-start" onPress={props.onPress}>
      {t(props.label)}
    </Button>
  );
}

export function DraftField(props: { id: string; placeholder: TranslationKey; value: () => string; onChange: (text: string) => void }): JSX.Element {
  return (
    <TextField
      testID={props.id}
      placeholder={t(props.placeholder)}
      value={props.value()}
      onChange={props.onChange}
    />
  );
}
