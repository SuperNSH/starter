import { Card, Section } from "../../ui/Layout";
import { Field } from "../../ui/Field";
import { ErrorLine } from "../../ui/Form";
import { RadioGroupControl } from "../../ui/Controls";
import { confirmDestructive } from "../../ui/Dialog";
import { linkedSignal } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";

export function FieldSection(props: { title: TranslationKey; children: JSX.Element }): JSX.Element {
  return (
    <Section title={t(props.title)}>
      <Card>{props.children}</Card>
    </Section>
  );
}

export function FieldRow(props: { label: TranslationKey; error?: string; children: JSX.Element }): JSX.Element {
  return (
    <Field label={t(props.label)}>
      {props.children}
      <ErrorLine error={props.error ?? null} />
    </Field>
  );
}

export interface RadioChoice {
  value: string;
  title: TranslationKey;
}

export function RadioChoices(props: { name: string; testID: string; choices: readonly RadioChoice[]; value: Accessor<string>; onPick: (value: string) => void }): JSX.Element {
  const picked = () => props.choices.find((choice) => choice.value === props.value());
  const shown = linkedSignal(() => {
    const choice = picked();
    return choice === undefined ? "" : t(choice.title);
  });
  return (
    <RadioGroupControl
      accessibilityLabel={props.name}
      testID={props.testID}
      options={props.choices.map((choice) => t(choice.title))}
      value={shown}
      onChange={(title) => {
        const next = props.choices.find((choice) => t(choice.title) === title);
        if (next !== undefined) props.onPick(next.value);
      }}
    />
  );
}

export function confirmDiscard(title: TranslationKey, body: TranslationKey, confirm: TranslationKey, onDiscard: () => void): void {
  confirmDestructive(t(title), t(body), t(confirm), (discard) => {
    if (discard) onDiscard();
  });
}
