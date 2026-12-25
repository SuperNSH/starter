import { View, effect, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { Columns, Fact, Facts } from "../../ui/Columns";
import * as design from "../../ui/Design";
import { Badge, Card, PageBody, PageScroll, Section, type BadgeTone } from "../../ui/Layout";
import { Body, Caption, Muted, PageIntro } from "../../ui/Text";
import { readDeliveryState, shortSha, type DeliveryState } from "./queries";

function DeliveryFacts(props: { state: () => DeliveryState | null }): JSX.Element {
  const facts = (s: DeliveryState): JSX.Element => {
    appLocale();
    const p = s.package;
    const g = s.signature;
    const r = s.revocation;
    return (
      <Facts>
        <Fact label={text("remote_screen.fact.package")()} value={t("remote_screen.fact.package_value", { id: p.id, version: p.version, build: p.build })} />
        <Fact label={text("remote_screen.fact.sha")()} value={shortSha(p.sha256)} />
        <Fact label={text("remote_screen.fact.signed")()} value={t("remote_screen.fact.signed_value", { key: g.release_key_id })} />
        <Fact label={text("remote_screen.fact.trust")()} value={t("remote_screen.fact.trust_value", { root: g.root_key_id, apps: g.certified_apps, days: g.cert_days })} />
        <Fact label={text("remote_screen.fact.verified")()} value={t("remote_screen.fact.verified_value", { bytes: p.bytes, runtime: g.min_runtime })} />
        <Fact label={text("remote_screen.fact.revocation")()} value={t("remote_screen.fact.revocation_value", { sequence: r.sequence, error: r.verify_error })} />
      </Facts>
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
  const statusTone = (): BadgeTone => {
    const s = state();
    if (s === null) return "neutral";
    if (revoked() && s.revocation.package_revoked) return "danger";
    return "success";
  };
  const revokeNote = (): string => {
    appLocale();
    const listed = state()?.revocation.package_revoked ?? false;
    if (revoked() && !listed) return t("remote_screen.revoke.not_listed");
    if (revoked()) return t("remote_screen.revoke.refused");
    return "";
  };
  const revokeLabel = text("remote_screen.revoke");
  return (
    <PageScroll top={0}>
      <PageBody>
        <PageIntro summary={text("remote_screen.intro")()} />
        <Columns min={design.layout.fieldMax}>
          <Section title={text("remote_screen.status.label")()}>
            <Card>
              <View testID="remote-screen-status" class="self-start">
                <Badge tone={statusTone()}>{statusLabel()}</Badge>
              </View>
              <DeliveryFacts state={state} />
              <View class="self-start">
                <Button variant="danger" size="medium" disabled={revoked() || state() === null} onPress={() => revoked.set(true)}>
                  {revokeLabel()}
                </Button>
              </View>
              <If when={revokeNote()}>{(note) => <Caption>{note()}</Caption>}</If>
            </Card>
          </Section>
          <Section title={text("remote_screen.embed.title")()}>
            <Card>
              <View class="flex-col gap-3" style={{ maxWidth: design.layout.textMax }}>
                <Body>{text("remote_screen.embed.body")()}</Body>
                <Body>{text("remote_screen.embed.calls")()}</Body>
                <Caption>{text("remote_screen.embed.denied")()}</Caption>
                <Caption>{text("remote_screen.embed.host_error")()}</Caption>
                <Caption>{text("remote_screen.embed.unavailable")()}</Caption>
              </View>
            </Card>
          </Section>
        </Columns>
      </PageBody>
    </PageScroll>
  );
}
