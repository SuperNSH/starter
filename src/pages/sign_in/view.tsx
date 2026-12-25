import { View } from "nsh";
import * as session from "../../store/session";
import { PageBody, PageScroll } from "../../ui/Layout";
import * as design from "../../ui/Design";
import { AccountCard, signedInAccount } from "./account";
import { clearEmailForm, createEmailForm, EmailFormCard } from "./form";
import { ProviderChooser } from "./chooser";

export function SignInPage() {
  const state = createEmailForm();
  return (
    <PageScroll top={0} testID="sign_in-scroll">
      <PageBody style={{ maxWidth: design.pages.signInWidth }}>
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
          <View class="flex-col gap-6">
            <EmailFormCard state={state} />
            <ProviderChooser />
          </View>
        </If>
      </PageBody>
    </PageScroll>
  );
}
