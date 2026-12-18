import { Card } from "../../ui/Layout";
import { Field } from "../../ui/Field";
import { ErrorLine, HintLine, MessageBanner } from "../../ui/Form";
import { SectionTitle } from "../../ui/Text";
import { confirmDestructive } from "../../ui/Dialog";
import { token } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";

export function FieldSection(props: { title: TranslationKey; children: JSX.Element }): JSX.Element {
  return (
    <Card class="gap-4 p-4">
      <SectionTitle>{t(props.title)}</SectionTitle>
      {props.children}
    </Card>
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

export function Hint(props: { text: string; testID?: string }): JSX.Element {
  return <HintLine hint={props.text} testID={props.testID} />;
}

export function Notice(props: { message: string }): JSX.Element {
  return <MessageBanner message={props.message} tone={token("primary")} />;
}

export function confirmDiscard(title: TranslationKey, body: TranslationKey, confirm: TranslationKey, onDiscard: () => void): void {
  confirmDestructive(t(title), t(body), t(confirm), (discard) => {
    if (discard) onDiscard();
  });
}

export function firstError(errors: readonly unknown[] | undefined): string | undefined {
  const found = errors?.find((item) => item !== undefined && item !== null && item !== "");
  return found === undefined ? undefined : String(found);
}
