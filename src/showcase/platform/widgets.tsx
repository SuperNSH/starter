import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Field";
import { GroupRow } from "../../ui/GroupCard";
import { Card, Section } from "../../ui/Layout";
import { Body, Caption } from "../../ui/Text";

export function Panel(props: { title: TranslationKey; children: JSX.Element }): JSX.Element {
  return (
    <Section title={t(props.title)}>
      <Card>{props.children}</Card>
    </Section>
  );
}

export function InfoRow(props: { label: TranslationKey; value: () => string; first?: boolean; testID?: string }): JSX.Element {
  return (
    <GroupRow
      first={props.first}
      label={t(props.label)}
      control={
        <Body testID={props.testID} class="tabular-nums text-right">
          {props.value()}
        </Body>
      }
    />
  );
}

export function Hint(props: { text: TranslationKey }): JSX.Element {
  return <Caption>{t(props.text)}</Caption>;
}

interface PanelButtonProps {
  id: string;
  label: TranslationKey;
  disabled?: boolean;
  onPress: () => void;
}

export function ActionButton(props: PanelButtonProps): JSX.Element {
  return (
    <Button testID={props.id} name={t(props.label)} variant="primary" class="self-start" disabled={props.disabled} onPress={props.onPress}>
      {t(props.label)}
    </Button>
  );
}

export function QuietButton(props: PanelButtonProps): JSX.Element {
  return (
    <Button testID={props.id} name={t(props.label)} variant="outline" class="self-start" disabled={props.disabled} onPress={props.onPress}>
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
