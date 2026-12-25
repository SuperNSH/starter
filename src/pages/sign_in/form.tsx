import { signal, token, View } from "nsh";
import { t } from "nsh/i18n";
import { createForm, inputProps, revalidateLogic } from "nsh-form";
import { asAppError } from "../../services/error";
import { emailError, passwordConfirmError, passwordError } from "../../services/validation";
import * as session from "../../store/session";
import { Button } from "../../ui/Button";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { ErrorLine, MessageBanner } from "../../ui/Form";
import { Field, PasswordField, TextField } from "../../ui/Field";
import { Caption } from "../../ui/Text";

export type Mode = "signIn" | "signUp";

const EMPTY = { email: "", password: "", confirm: "" };

function refusalText(error: unknown): string {
  const failure = asAppError(error);
  if (failure.code === "denied") return t("sign_in.denied");
  if (failure.code === "taken") return t("sign_in.taken");
  return failure.message;
}

export function createEmailForm() {
  const mode = signal<Mode>("signIn");
  const refusal = signal<string | null>(null);
  const form = createForm(() => ({
    defaultValues: EMPTY,
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value }) => {
      refusal.set(null);
      try {
        if (mode() === "signIn") await session.signIn(value.email, value.password);
        else await session.signUp(value.email, value.password);
      } catch (error) {
        refusal.set(refusalText(error));
      }
    },
  }));
  return { form, mode, refusal };
}

export type EmailForm = ReturnType<typeof createEmailForm>;

export function clearEmailForm(state: EmailForm): void {
  state.mode.set("signIn");
  state.form.reset(EMPTY);
}

function submitLabel(mode: Mode, submitting: boolean): string {
  if (mode === "signIn") return submitting ? t("sign_in.submitting") : t("sign_in.submit");
  return submitting ? t("sign_in.sign_up_submitting") : t("sign_in.sign_up_submit");
}

export function EmailFormCard(props: { state: EmailForm }) {
  const { form, mode, refusal } = props.state;
  const submitting = form.useStore((s) => s.isSubmitting);
  const submit = () => void form.handleSubmit();
  const switchMode = () => {
    const next: Mode = mode() === "signIn" ? "signUp" : "signIn";
    mode.set(next);
    form.reset({ email: form.state.values.email, password: "", confirm: "" });
  };
  return (
    <GroupSection title={t("sign_in.email_title")}>
      <GroupCard testID="sign_in-form" class="gap-3 py-3">
        <form.Field
          name="email"
          validators={{
            onSubmit: ({ value }) => (emailError(value) === null ? undefined : t("sign_in.email_invalid")),
            onDynamic: ({ value }) => (emailError(value) === null ? undefined : t("sign_in.email_invalid")),
          }}
        >
          {(field) => {
            const bound = inputProps(field);
            return (
              <Field label={t("sign_in.email")}>
                <TextField
                  {...bound}
                  value={bound.value}
                  onChange={(text) => bound.onChange({ value: text })}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  testID="sign_in-email"
                />
                <ErrorLine error={(field().state.meta.errors[0] as string | undefined) ?? null} />
              </Field>
            );
          }}
        </form.Field>
        <form.Field
          name="password"
          validators={{
            onSubmit: ({ value }) => passwordProblem(value, mode()),
            onDynamic: ({ value }) => passwordProblem(value, mode()),
          }}
        >
          {(field) => {
            const bound = inputProps(field);
            return (
              <Field label={t("sign_in.password")}>
                <PasswordField
                  {...bound}
                  value={bound.value}
                  onChange={(text) => bound.onChange({ value: text })}
                  testID="sign_in-password"
                  onSubmit={submit}
                />
                <ErrorLine error={(field().state.meta.errors[0] as string | undefined) ?? null} />
              </Field>
            );
          }}
        </form.Field>
        <If when={mode() === "signUp"}>
          <form.Field
            name="confirm"
            validators={{
              onSubmit: ({ value, fieldApi }) => confirmProblem(value, fieldApi.form.state.values.password, mode()),
              onDynamic: ({ value, fieldApi }) => confirmProblem(value, fieldApi.form.state.values.password, mode()),
            }}
          >
            {(field) => {
              const bound = inputProps(field);
              return (
                <Field label={t("sign_in.confirm")}>
                  <PasswordField
                    {...bound}
                    value={bound.value}
                    onChange={(text) => bound.onChange({ value: text })}
                    testID="sign_in-confirm"
                    onSubmit={submit}
                  />
                  <ErrorLine error={(field().state.meta.errors[0] as string | undefined) ?? null} />
                </Field>
              );
            }}
          </form.Field>
        </If>
        <If when={refusal() !== null}>
          <MessageBanner message={refusal() ?? ""} tone={token("destructive")} />
        </If>
        <View class="flex-row flex-wrap items-center gap-2">
          <Button name={submitLabel(mode(), submitting())} disabled={submitting()} onPress={submit}>
            {submitLabel(mode(), submitting())}
          </Button>
          <View testID="sign_in-mode">
            <Button variant="ghost" disabled={submitting()} onPress={switchMode}>
              {mode() === "signIn" ? t("sign_in.to_sign_up") : t("sign_in.to_sign_in")}
            </Button>
          </View>
        </View>
        <Caption>{t("sign_in.hint")}</Caption>
      </GroupCard>
    </GroupSection>
  );
}

function passwordProblem(value: string, mode: Mode): string | undefined {
  if (value === "") return t("sign_in.password_required");
  if (mode === "signUp" && passwordError(value) !== null) return t("sign_in.password_short");
  return undefined;
}

function confirmProblem(value: string, password: string, mode: Mode): string | undefined {
  if (mode !== "signUp") return undefined;
  return passwordConfirmError(password, value) === null ? undefined : t("sign_in.confirm_mismatch");
}
