import * as session from "../../store/session";
import { PageBody, PageScroll } from "../../ui/Layout";
import { Columns, Stack } from "../../ui/Columns";
import { AccountCard, signedInAccount } from "./account";
import { clearEmailForm, createEmailForm, EmailFormCard } from "./form";
import { ProviderChooser } from "./chooser";

export function SignInPage() {
  const state = createEmailForm();
  return (
    <PageScroll top={0} testID="sign_in-scroll">
      <PageBody>
        <Columns testID="sign_in-columns">
          <If when={signedInAccount()}>
            {(account) => (
              <Stack>
                <AccountCard
                  account={account()}
                  onSignOut={() => {
                    session.signOut();
                    clearEmailForm(state);
                  }}
                />
              </Stack>
            )}
          </If>
          <If when={signedInAccount() === null}>
            <Stack>
              <EmailFormCard state={state} />
            </Stack>
          </If>
          <Stack>
            <If when={signedInAccount() === null}>
              <ProviderChooser />
            </If>
          </Stack>
        </Columns>
      </PageBody>
    </PageScroll>
  );
}
