import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { otpInputProps, richEditorProps } from "nsh-form";
import { CheckboxRow } from "../../ui/Controls";
import { ErrorLine, HintLine } from "../../ui/Form";
import { OtpField } from "../../ui/Number";
import { FieldRow, FieldSection } from "./chrome";
import { shownError, type SignUpContext } from "./signup_form";
import { codeError, docHasText } from "./rules";
import type { Signal } from "nsh";
import { RichEditorOf } from "../../ui/Editor";

export type CodeVerdict = "" | "checking" | "rejected" | "good";

export function VerifySection(props: SignUpContext & { verdict: Signal<CodeVerdict>; refused: () => boolean }): JSX.Element {
  const { form, attempts } = props;
  return (
    <FieldSection title="forms.sign_up.verify">
      <form.Field name="verificationCode" validators={{ onChange: ({ value }) => codeError(value) }}>
        {(field) => (
          <FieldRow label="forms.sign_up.code" error={props.refused() ? t("forms.sign_up.code_refused") : shownError(field().state.meta.errors, attempts())}>
            <OtpField
              ref={otpInputProps(field).ref}
              onFocus={otpInputProps(field).onFocus}
              onBlur={otpInputProps(field).onBlur}
              length={6}
              groups={2}
              testID="signup-code"
              name={t("forms.sign_up.code")}
              value={() => field().state.value as string}
              onChange={(code) => {
                props.outcome.refused.set(false);
                field().handleChange(code);
              }}
            />
            {props.verdict() === "" ? null : <HintLine hint={verdictText(props.verdict())} testID="signup-code-verdict" />}
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="bio" validators={{ onChange: ({ value }) => (docHasText(value) ? undefined : t("forms.sign_up.bio_required")) }}>
        {(field) => (
          <FieldRow label="forms.sign_up.bio" error={shownError(field().state.meta.errors, attempts())}>
            <RichEditorOf {...richEditorProps(field)} content={field().state.value} placeholder={t("forms.sign_up.bio_placeholder")} testID="signup-bio" />
          </FieldRow>
        )}
      </form.Field>
    </FieldSection>
  );
}

function verdictText(verdict: CodeVerdict): string {
  if (verdict === "checking") return t("forms.sign_up.code_checking");
  if (verdict === "rejected") return t("forms.sign_up.code_rejected");
  return t("forms.sign_up.code_good");
}

export function ConsentSection(props: SignUpContext): JSX.Element {
  const { form, attempts } = props;
  return (
    <form.Field name="terms" validators={{ onChange: ({ value }) => (value ? undefined : t("forms.sign_up.terms_required")) }}>
      {(field) => (
        <>
          <CheckboxRow
            label={t("forms.sign_up.terms")}
            testID="signup-terms"
            checked={() => field().state.value as boolean}
            onChange={(on) => field().handleChange(on)}
          />
          <ErrorLine error={shownError(field().state.meta.errors, attempts()) ?? null} />
        </>
      )}
    </form.Field>
  );
}
