import { Text, View, effect, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { Card, PageBody, PageScroll } from "../../ui/Layout";
import { Muted, PageIntro } from "../../ui/Text";
import { readDeliveryState, shortSha, type DeliveryState } from "./queries";

function Fact(props: { label: () => string; value: () => string }): JSX.Element {
  return (
    <View class="flex-row items-start gap-3">
      <View style={{ width: 112 }}>
        <Text class="text-sm text-muted-foreground">{props.label()}</Text>
      </View>
      <Text class="flex-1 text-sm text-foreground">{props.value()}</Text>
    </View>
  );
}

function Facts(props: { state: () => DeliveryState | null }): JSX.Element {
  const facts = (s: DeliveryState): JSX.Element => {
    appLocale();
    const p = s.package;
    const g = s.signature;
    const r = s.revocation;
    return (
      <Card class="gap-2 p-4">
        <Fact label={text("remote_screen.fact.package")} value={() => t("remote_screen.fact.package_value", { id: p.id, version: p.version, build: p.build })} />
        <Fact label={text("remote_screen.fact.sha")} value={() => shortSha(p.sha256)} />
        <Fact label={text("remote_screen.fact.signed")} value={() => t("remote_screen.fact.signed_value", { key: g.release_key_id })} />
        <Fact label={text("remote_screen.fact.trust")} value={() => t("remote_screen.fact.trust_value", { root: g.root_key_id, apps: g.certified_apps, days: g.cert_days })} />
        <Fact label={text("remote_screen.fact.verified")} value={() => t("remote_screen.fact.verified_value", { bytes: p.bytes, runtime: g.min_runtime })} />
        <Fact label={text("remote_screen.fact.revocation")} value={() => t("remote_screen.fact.revocation_value", { sequence: r.sequence, error: r.verify_error })} />
      </Card>
    );
  };
  return (
    <View>
      {(() => {
        const s = props.state();
        return s === null ? <Muted>{text("remote_screen.no_record")()}</Muted> : facts(s);
      })()}
    </View>
  );
}

export function RemoteScreenPage(): JSX.Element {
  const state = signal<DeliveryState | null>(null);
  const revoked = signal(false);
  effect(() => {
    void readDeliveryState().then((loaded) => state.set(loaded));
  });
  const statusLabel = (): string => {
    appLocale();
    const s = state();
    if (s === null) return t("remote_screen.status.not_built");
    if (revoked() && s.revocation.package_revoked) return t("remote_screen.status.revoked");
    return t("remote_screen.status.verified");
  };
  const statusColor = (): string => {
    const s = state();
    if (s === null) return "text-muted-foreground";
    if (revoked() && s.revocation.package_revoked) return "text-destructive";
    return "text-foreground";
  };
  const revokeNote = (): string => {
    appLocale();
    const listed = state()?.revocation.package_revoked ?? false;
    if (revoked() && !listed) return t("remote_screen.revoke.not_listed");
    if (revoked()) return t("remote_screen.revoke.refused");
    return t("remote_screen.revoke.note");
  };
  const revokeLabel = text("remote_screen.revoke");
  return (
    <PageScroll top={0}>
      <PageBody>
        <PageIntro heading={<Text>{text("remote_screen.title")()}</Text>} summary={<Text>{text("remote_screen.intro")()}</Text>} />
        <View class="flex-col gap-2">
          <View class="flex-row items-center gap-2">
            <Text class="text-sm text-muted-foreground">{text("remote_screen.status.label")()}</Text>
            <View testID="remote-screen-status">
              <Text class={"text-sm " + statusColor()}>{statusLabel()}</Text>
            </View>
          </View>
        </View>
        <Facts state={state} />
        <View class="flex-col gap-2">
          <View class="self-start">
            <Button variant="danger" size="medium" disabled={revoked() || state() === null} onPress={() => revoked.set(true)}>
              {revokeLabel()}
            </Button>
          </View>
          <Muted>{revokeNote()}</Muted>
        </View>
        <Card class="gap-2 p-4">
          <Text class="text-sm font-semibold text-foreground">{text("remote_screen.embed.title")()}</Text>
          <Text class="text-sm text-foreground">{text("remote_screen.embed.body")()}</Text>
          <Text class="text-sm text-foreground">{text("remote_screen.embed.calls")()}</Text>
          <Muted>{text("remote_screen.embed.denied")()}</Muted>
          <Muted>{text("remote_screen.embed.host_error")()}</Muted>
          <Muted>{text("remote_screen.embed.unavailable")()}</Muted>
        </Card>
      </PageBody>
    </PageScroll>
  );
}
