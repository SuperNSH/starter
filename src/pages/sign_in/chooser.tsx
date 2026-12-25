import { View, token } from "nsh";
import { t } from "nsh/i18n";
import { asAppError } from "../../services/error";
import type { ProviderId } from "../../services/auth";
import { SOCIAL } from "../../services/auth";
import * as session from "../../store/session";
import { Button } from "../../ui/Button";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { MessageBanner } from "../../ui/Form";
import { Caption } from "../../ui/Text";
import { availability, label, reasonText } from "../../services/auth/providers";

function failure(): string | null {
  const state = session.sessionState();
  if (state.kind !== "error") return null;
  const error = asAppError(state.error);
  if (error.code === "state_mismatch") return t("sign_in.error.state_mismatch");
  if (error.code === "unavailable") return t("sign_in.error.unavailable");
  if (error.code === "expired") return t("sign_in.error.expired");
  return error.message;
}

function signingIn(): ProviderId | null {
  const state = session.sessionState();
  return state.kind === "signingIn" ? state.provider : null;
}

export function ProviderChooser() {
  return (
    <GroupSection title={t("sign_in.or")}>
      <GroupCard testID="sign_in-providers" class="gap-3 py-3">
        <If when={failure() !== null}>
          <MessageBanner message={failure() ?? ""} tone={token("destructive")} />
        </If>
        {SOCIAL.map((id) => (
          <ProviderRow id={id} />
        ))}
      </GroupCard>
    </GroupSection>
  );
}

function ProviderRow(props: { id: ProviderId }) {
  const reason = () => reasonText(availability(props.id));
  const waiting = () => signingIn() === props.id;
  const busy = () => signingIn() !== null;
  const name = () => label(props.id);
  const buttonLabel = () =>
    (waiting() ? t("sign_in.provider.waiting") : t("sign_in.provider.continue")).replace("{name}", name());
  return (
    <View testID={`sign_in-provider-${props.id}`} class="flex-col gap-1">
      <View class="flex-row flex-wrap items-center gap-2">
        <Button variant="outline" name={buttonLabel()} disabled={reason() !== null || busy()} onPress={() => session.signInWith(props.id)}>
          {buttonLabel()}
        </Button>
        <If when={waiting()}>
          <Button variant="ghost" onPress={() => session.signOut()}>
            {t("sign_in.provider.cancel")}
          </Button>
        </If>
      </View>
      <If when={reason() !== null}>
        <Caption>{reason() ?? ""}</Caption>
      </If>
    </View>
  );
}
