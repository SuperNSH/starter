import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appError } from "../../services/error";
import * as errors from "../../store/errors";
import { Button } from "../../ui/Button";
import { FieldGrid } from "../../ui/Columns";
import { Field, TextField } from "../../ui/Field";
import { ErrorLine } from "../../ui/Form";
import { notify } from "../../ui/Toast";
import { Muted } from "../../ui/Text";
import type { Log } from "./record";

export function Banner(props: { log: Log }): JSX.Element {
  const raise = (code: string, message: string, detail: string) => () => {
    errors.reportError(appError(code, message).withDetail(detail));
    props.log.record(code, message, "Banner");
  };
  const queued = () => errors.errors().length;
  return (
    <View class="gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="outline" onPress={raise("network", "Could not reach the server", "GET /reports: connection reset")}>
          {t("errors.banner.network")}
        </Button>
        <Button variant="outline" onPress={raise("storage", "The app's storage is full", "needed 2.4 MB, 0.3 MB free")}>
          {t("errors.banner.storage")}
        </Button>
        <Button variant="outline" onPress={raise("internal", "Something went wrong on our side", "invariant broken: cart total < 0")}>
          {t("errors.banner.internal")}
        </Button>
      </View>
      <View class="flex-row items-center gap-3">
        <Muted>{queuedText(queued())}</Muted>
        <Button variant="ghost" size="small" name={t("errors.banner.clear_queued")} disabled={queued() === 0} onPress={() => errors.clearErrors()}>
          {t("errors.banner.clear")}
        </Button>
      </View>
    </View>
  );
}

function queuedText(n: number): string {
  if (n === 0) return t("errors.banner.none");
  if (n === 1) return t("errors.banner.one");
  return t("errors.banner.many", { n: String(n) });
}

export function Toasts(props: { log: Log }): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-2">
      <Button
        variant="outline"
        onPress={() => {
          notify(t("errors.toasts.copy_failed"));
          props.log.record("clipboard.busy", "Could not copy: the clipboard is busy", "Toast");
        }}
      >
        {t("errors.toasts.copy")}
      </Button>
      <Button
        variant="outline"
        onPress={() => {
          notify(t("errors.toasts.conflict_failed"));
          props.log.record("save.conflict", "Not saved: someone else changed this note", "Toast");
        }}
      >
        {t("errors.toasts.conflict")}
      </Button>
    </View>
  );
}

export function emailProblem(email: string): string | null {
  const value = email.trim();
  if (value === "") return t("errors.fields.email_empty");
  const domain = value.split("@").at(-1) ?? "";
  if (!value.includes("@") || !domain.includes(".")) return t("errors.fields.email_invalid");
  return null;
}

export function ageProblem(age: string): string | null {
  const value = age.trim();
  if (!/^[0-9]+$/.test(value)) return t("errors.fields.age_whole");
  const years = Number(value);
  return years >= 1 && years <= 120 ? null : t("errors.fields.age_range");
}

export function Inline(props: { log: Log }): JSX.Element {
  const email = signal("");
  const age = signal("");
  const submitted = signal(false);
  const saved = signal(false);
  const emailError = () => (submitted() ? emailProblem(email()) : null);
  const ageError = () => (submitted() ? ageProblem(age()) : null);
  const validate = () => {
    submitted.set(true);
    const failed = [emailProblem(email()), ageProblem(age())].filter((problem) => problem !== null).length;
    saved.set(failed === 0);
    if (failed > 0) props.log.record("invalid", `${failed} field(s) need attention`, "Inline");
  };
  return (
    <View class="gap-3">
      <FieldGrid>
        <Field label={t("errors.fields.email")}>
          <View class="gap-1">
            <TextField
              testID="errors-email"
              value={email()}
              onChange={(text) => email.set(text)}
              placeholder="name@example.com"
            />
            <ErrorLine error={emailError()} />
          </View>
        </Field>
        <Field label={t("errors.fields.age")}>
          <View class="gap-1">
            <TextField testID="errors-age" value={age()} onChange={(text) => age.set(text)} placeholder="34" keyboardType="number-pad" />
            <ErrorLine error={ageError()} />
          </View>
        </Field>
      </FieldGrid>
      <View class="flex-row items-center gap-3">
        <Button variant="primary" onPress={validate}>
          {t("errors.fields.validate")}
        </Button>
        {saved() ? <Muted>{t("errors.fields.ok")}</Muted> : null}
      </View>
    </View>
  );
}
