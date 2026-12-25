import type { JSX, ScrollEvent, ScrollRef, Signal } from "nsh";
import { cleanup, effect, platform, signal, token, View } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Muted, PageIntro } from "../../ui/Text";
import { NavPage } from "nsh/base";
import { PageScroll, PageBody } from "../../ui/Layout";
import { Columns, Stack } from "../../ui/Columns";
import { MessageBanner } from "../../ui/Form";
import { success } from "../../ui/Tokens";
import { confirmDiscard } from "./chrome";
import { createOutcome, createSignUpForm, type Answer, type FocusNode, type SignUpContext } from "./signup_form";
import { AccountSection } from "./signup_rows";
import { PreferencesSection, ProfileSection } from "./signup_profile";
import { ConsentSection, VerifySection, type CodeVerdict } from "./signup_verify";
import { CODE_CHECK_LATENCY_MS, REFUSED_CODE } from "./rules";
import { clearDraft, EMPTY_SIGNUP, loadDraft, saveDraft } from "./draft";
import { sleep } from "../../services/time";
import * as nav from "../../store/nav";
import { hugOnDesktop } from "../../ui/Style";

export interface SignUpPageProps {
  onOpenSettings: () => void;
  onBack: () => void;
}

export function SignUpPage(props: SignUpPageProps): JSX.Element {
  const outcome = createOutcome();
  const form = createSignUpForm(outcome);
  const answer: Signal<Answer | null> = signal<Answer | null>(null);
  const verdict = signal<CodeVerdict>("");
  const ready = signal(false);
  const attempts = form.useStore((s) => s.submissionAttempts);
  const dirty = form.useStore((s) => s.isDirty);
  const submitting = form.useStore((s) => s.isSubmitting);
  const values = form.useStore((s) => s.values);
  const ctx: SignUpContext = { form, refs: new Map<string, FocusNode>(), attempts, answer, outcome };
  let scroll: ScrollRef | null = null;
  let offset = 0;
  const submit = async () => {
    await form.handleSubmit();
    await revealFirstError(ctx, scroll, offset);
  };

  void loadDraft().then((draft) => {
    if (draft !== null) form.reset(draft);
    ready.set(true);
  });
  effect(() => {
    const current = values();
    if (ready()) void saveDraft(current);
  });
  effect(() => {
    const code = values().verificationCode;
    if (code.length !== 6) {
      verdict.set("");
      return;
    }
    verdict.set("checking");
    void sleep(CODE_CHECK_LATENCY_MS).then(() => {
      if (values().verificationCode === code) verdict.set(code === REFUSED_CODE ? "rejected" : "good");
    });
  });

  const discard = () => {
    form.reset(EMPTY_SIGNUP);
    outcome.created.set(null);
    void clearDraft();
  };
  const back = () => {
    if (dirty()) confirmDiscard("forms.sign_up.discard_title", "forms.sign_up.discard_body", "forms.sign_up.discard", discard);
    else props.onBack();
  };
  cleanup(
    nav.guardLeaving(() => {
      if (!dirty()) return true;
      back();
      return false;
    }),
  );

  return (
    <NavPage headerVisible={false} popOnBack={false} testID="forms-sign-up" style={{ backgroundColor: token("background") }} onBackPress={back}>
      <PageScroll
        testID="forms-scroll"
        top={0}
        ref={(node: ScrollRef) => {
          scroll = node;
        }}
        onScroll={(event: ScrollEvent) => {
          offset = event.offset.y;
        }}
      >
        <PageBody>
          <PageIntro summary={t("forms.page_summary")} />
          <Columns testID="signup-columns">
            <Stack testID="signup-column-start">
              <AccountSection {...ctx} />
              <ProfileSection {...ctx} />
            </Stack>
            <Stack testID="signup-column-end">
              <PreferencesSection {...ctx} />
              <VerifySection {...ctx} verdict={verdict} refused={() => outcome.refused()} />
            </Stack>
          </Columns>
          <View testID="signup-actions" class="w-full flex-col gap-3">
            <ConsentSection {...ctx} />
            <View class={platform.desktop ? "flex-row flex-wrap items-center gap-2" : "gap-3"}>
              <Button testID="signup-submit" class={hugOnDesktop()} onPress={() => void submit()}>
                {submitting() ? t("forms.sign_up.creating") : t("forms.sign_up.create")}
              </Button>
              <Button variant="outline" testID="signup-open-settings" class={hugOnDesktop()} onPress={props.onOpenSettings}>
                {t("forms.sign_up.open_settings")}
              </Button>
              {submitting() ? <Muted testID="signup-status">{t("forms.sign_up.contacting")}</Muted> : null}
            </View>
            {outcome.created() === null ? null : <MessageBanner message={t("forms.sign_up.created", { email: outcome.created() ?? "" })} tone={success()} />}
          </View>
        </PageBody>
      </PageScroll>
    </NavPage>
  );
}

async function revealFirstError(ctx: SignUpContext, scroll: ScrollRef | null, offset: number): Promise<void> {
  if (scroll === null) return;
  const order = [["email", "email"], ["username", "username"], ["password", "password"], ["confirm", "confirmPassword"], ["phone", "phone"], ["referral", "referral"]] as const;
  for (const [key, name] of order) {
    if ((ctx.form.getFieldMeta(name)?.errors ?? []).length === 0) continue;
    const row = await ctx.refs.get(key)?.measure();
    const box = await scroll.measure();
    if (!row || !box) return;
    scroll.scrollTo({ y: Math.max(0, row.pagePosition.y - box.pagePosition.y + offset - 16), animated: false });
    return;
  }
}
