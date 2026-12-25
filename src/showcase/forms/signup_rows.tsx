import type { JSX } from "nsh";
import { PasswordField, TextField } from "../../ui/Field";
import { inputProps } from "nsh-form";
import { t } from "nsh/i18n";
import { HintLine } from "../../ui/Form";
import { FieldRow, FieldSection } from "./chrome";
import { FieldGrid } from "../../ui/Columns";
import { link, shownError, withRef, type SignUpContext } from "./signup_form";
import { confirmError, emailError, passwordError, phoneError, referralError, usernameError, usernameTaken, USERNAME_CHECK_LATENCY_MS, USERNAME_DEBOUNCE_MS } from "./rules";
import { sleep } from "../../services/time";

export function usernameHint(ctx: SignUpContext, value: string): { text: string; testID: string } | null {
  if (value.trim() === "") return null;
  const answer = ctx.answer();
  if (answer !== null && answer.name === value) {
    return { text: answer.taken ? t("forms.sign_up.username_taken") : t("forms.sign_up.username_available"), testID: "signup-username-hint" };
  }
  return [...value].length >= 3 ? { text: t("forms.sign_up.checking"), testID: "signup-username-hint" } : null;
}

export function AccountSection(props: SignUpContext): JSX.Element {
  const { form, refs } = props;
  const attempts = props.attempts;
  return (
    <FieldSection title="forms.sign_up.account">
      <FieldGrid>
        <form.Field name="email" validators={{ onChange: ({ value }) => emailError(value) }}>
          {(field) => (
            <FieldRow label="forms.sign_up.email" error={shownError(field().state.meta.errors, attempts())}>
              <TextField
                {...withRef(inputProps(field), (node) => link(refs, "email", node))}
                onChange={(text) => field().handleChange(text)}
                testID="signup-email"
                onSubmit={() => refs.get("username")?.focus()}
                placeholder="ada@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field
          name="username"
          validators={{
            onChange: ({ value }) => usernameError(value),
            onChangeAsyncDebounceMs: USERNAME_DEBOUNCE_MS,
            onChangeAsync: async ({ value, fieldApi }) => {
              await sleep(USERNAME_CHECK_LATENCY_MS);
              if (value === fieldApi.form.getFieldValue("username")) props.answer.set({ name: value, taken: usernameTaken(value) });
              return undefined;
            },
          }}
        >
          {(field) => {
            const name = field().state.value as string;
            const error = props.outcome.lost() === name ? t("forms.sign_up.username_lost") : shownError(field().state.meta.errors, attempts());
            return (
              <FieldRow label="forms.sign_up.username" error={error}>
                <TextField
                  {...withRef(inputProps(field), (node) => link(refs, "username", node))}
                  onChange={(text) => field().handleChange(text)}
                  testID="signup-username"
                  onSubmit={() => refs.get("password")?.focus()}
                  placeholder={t("forms.sign_up.username_placeholder")}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {() => {
                  const hint = usernameHint(props, field().state.value as string);
                  return hint !== null && error === undefined ? <HintLine hint={hint.text} testID={hint.testID} /> : null;
                }}
              </FieldRow>
            );
          }}
        </form.Field>
        <form.Field name="password" validators={{ onChange: ({ value }) => passwordError(value) }}>
          {(field) => (
            <FieldRow label="forms.sign_up.password" error={shownError(field().state.meta.errors, attempts())}>
              <PasswordField
                {...withRef(inputProps(field), (node) => link(refs, "password", node))}
                onChange={(text) => field().handleChange(text)}
                testID="signup-password"
                onSubmit={() => refs.get("confirm")?.focus()}
                placeholder={t("forms.sign_up.password_placeholder")}
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field
          name="confirmPassword"
          validators={{ onChange: ({ value, fieldApi }) => confirmError(value, fieldApi.form.getFieldValue("password")) }}
        >
          {(field) => (
            <FieldRow label="forms.sign_up.confirm" error={shownError(field().state.meta.errors, attempts())}>
              <PasswordField
                {...withRef(inputProps(field), (node) => link(refs, "confirm", node))}
                onChange={(text) => field().handleChange(text)}
                testID="signup-confirm"
                onSubmit={() => refs.get("phone")?.focus()}
                placeholder={t("forms.sign_up.confirm_placeholder")}
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="phone" validators={{ onChange: ({ value }) => phoneError(value) }}>
          {(field) => (
            <FieldRow label="forms.sign_up.phone" error={shownError(field().state.meta.errors, attempts())}>
              <TextField
                {...withRef(inputProps(field), (node) => link(refs, "phone", node))}
                onChange={(text) => field().handleChange(text)}
                testID="signup-phone"
                onSubmit={() => refs.get("referral")?.focus()}
                placeholder="+1 555 0100"
                keyboardType="phone-pad"
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="referral" validators={{ onChange: ({ value }) => referralError(value) }}>
          {(field) => (
            <FieldRow label="forms.sign_up.referral" error={shownError(field().state.meta.errors, attempts())}>
              <TextField
                {...withRef(inputProps(field), (node) => link(refs, "referral", node))}
                onChange={(text) => field().handleChange(text)}
                testID="signup-referral"
                placeholder={t("forms.sign_up.referral_placeholder")}
                keyboardType="number-pad"
              />
            </FieldRow>
          )}
        </form.Field>
      </FieldGrid>
    </FieldSection>
  );
}
