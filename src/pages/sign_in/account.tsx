import { View } from "nsh";
import { t } from "nsh/i18n";
import type { Account } from "../../store/session";
import * as session from "../../store/session";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Layout";
import { Body, Muted, SectionTitle } from "../../ui/Text";
import { providerName } from "../../services/auth/providers";

export function AccountCard(props: { account: Account; onSignOut: () => void }) {
  return (
    <Card testID="sign_in-account">
      <SectionTitle>{t("sign_in.signed_in")}</SectionTitle>
      <Body>{props.account.user.displayName}</Body>
      <Muted>{props.account.user.email}</Muted>
      <Muted>{t("sign_in.provider_label").replace("{name}", providerName(props.account.provider))}</Muted>
      <View class="flex-row">
        <Button variant="outline" name={t("sign_in.sign_out")} onPress={props.onSignOut}>
          {t("sign_in.sign_out")}
        </Button>
      </View>
    </Card>
  );
}

export function signedInAccount(): Account | null {
  const state = session.sessionState();
  return state.kind === "signedIn" || state.kind === "refreshing" ? state.account : null;
}
