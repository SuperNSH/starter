import { View } from "nsh";
import { t } from "nsh/i18n";
import * as session from "../../store/session";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { AccountCard, signedInAccount } from "./account";
import { clearEmailForm, createEmailForm, EmailFormCard } from "./form";
import { ProviderChooser } from "./chooser";

export function SignInPage() {
  const state = createEmailForm();
  return (
    <PageScroll top={0} testID="sign_in-scroll">
      <PageBody class="max-w-[480px]">
        <PageIntro heading={t("sign_in.title")} summary={t("sign_in.summary")} />
        <If when={signedInAccount()}>
          {(account) => (
            <AccountCard
              account={account()}
              onSignOut={() => {
                session.signOut();
                clearEmailForm(state);
              }}
            />
          )}
        </If>
        <If when={signedInAccount() === null}>
          <View class="flex-col gap-4">
            <EmailFormCard state={state} />
            <ProviderChooser />
          </View>
        </If>
      </PageBody>
    </PageScroll>
  );
}
