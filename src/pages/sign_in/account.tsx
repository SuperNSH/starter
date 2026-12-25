import { View } from "nsh";
import { t } from "nsh/i18n";
import type { Account } from "../../store/session";
import * as session from "../../store/session";
import { Button } from "../../ui/Button";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { Caption, RowLabel } from "../../ui/Text";
import { providerName } from "../../services/auth/providers";

export function AccountCard(props: { account: Account; onSignOut: () => void }) {
  return (
    <GroupSection title={t("sign_in.signed_in")}>
      <GroupCard testID="sign_in-account" class="gap-3 py-3">
        <View class="flex-col gap-1">
          <RowLabel>{props.account.user.displayName}</RowLabel>
          <Caption>{props.account.user.email}</Caption>
          <Caption>{t("sign_in.provider_label").replace("{name}", providerName(props.account.provider))}</Caption>
        </View>
        <View class="flex-row">
          <Button variant="outline" name={t("sign_in.sign_out")} onPress={props.onSignOut}>
            {t("sign_in.sign_out")}
          </Button>
        </View>
      </GroupCard>
    </GroupSection>
  );
}

export function signedInAccount(): Account | null {
  const state = session.sessionState();
  return state.kind === "signedIn" || state.kind === "refreshing" ? state.account : null;
}
