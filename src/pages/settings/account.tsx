import { View } from "nsh";
import { t } from "nsh/i18n";
import { formatTime } from "../../services/time";
import { storeName } from "../../services/secrets";
import { providerName, storeText } from "../../services/auth/providers";
import * as session from "../../store/session";
import * as nav from "../../store/nav";
import { Button } from "../../ui/Button";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { Muted } from "../../ui/Text";

function signedInAccount(): session.Account | null {
  const state = session.sessionState();
  return state.kind === "signedIn" || state.kind === "refreshing" ? state.account : null;
}

function SignedIn(props: { account: session.Account }) {
  const expires = () =>
    props.account.expiresAt === null ? t("settings.account.expires_none") : `${formatTime(props.account.expiresAt * 1000)} UTC`;
  return (
    <View testID="settings-account" class="flex-col">
      <GroupRow
        first
        label={props.account.user.displayName}
        description={`${t("settings.account.provider")}: ${providerName(props.account.provider)}`}
        control={
          <Button variant="outline" name={t("settings.account.sign_out")} onPress={() => session.signOut()}>
            {t("settings.account.sign_out")}
          </Button>
        }
      />
      <GroupRow
        testID="settings-account-expiry"
        label={t("settings.account.expires")}
        control={<Muted>{expires()}</Muted>}
      />
      <GroupRow
        testID="settings-account-store"
        label={t("settings.account.store")}
        control={<Muted>{storeText(storeName())}</Muted>}
      />
    </View>
  );
}

export function AccountCard(props: { untitled?: boolean }) {
  return (
    <GroupSection title={props.untitled ? undefined : t("settings.account.title")}>
      <GroupCard>
        <If when={signedInAccount()}>{(account) => <SignedIn account={account()} />}</If>
        <If when={signedInAccount() === null}>
          <GroupRow
            first
            label={t("settings.account.signed_out")}
            control={
              <Button name={t("settings.account.sign_in")} onPress={() => nav.push("sign_in")}>
                {t("settings.account.sign_in")}
              </Button>
            }
          />
        </If>
      </GroupCard>
    </GroupSection>
  );
}
