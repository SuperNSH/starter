import { Badge, Card, Section } from "../../ui/Layout";
import { Body, Muted } from "../../ui/Text";
import { computed, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { NAMES } from "./session";
import type { Multiuser } from "./state";
import { peerTint } from "./labels";
import * as design from "../../ui/Design";

export function ReplicasPanel(props: { state: Multiuser }): JSX.Element {
  const { session, rev } = props.state;
  const agreement = computed(() => {
    rev();
    const n = session.replicas.length;
    return session.agreed()
      ? t("multiuser.replicas.agree", { n })
      : t("multiuser.replicas.differ", { differ: session.differing(), n });
  });
  return (
    <Section title={t("multiuser.replicas.title")}>
      <Card testID="mu-replicas">
        <Muted testID="mu-agreement">{agreement()}</Muted>
        {NAMES.map((name, r) => {
          const row = computed(() => {
            rev();
            const replica = session.replicas[r];
            return {
              objects: replica.items().length,
              ops: replica.opsSeen(),
              same: replica.digest() === session.me().digest(),
            };
          });
          return (
            <View class="flex-row items-center gap-2">
              <View class="size-3 rounded-full" style={{ backgroundColor: peerTint(r) }} />
              <Body style={{ width: design.layout.fieldMin, flexShrink: 1 }}>
                {t("multiuser.replicas.row", { name, objects: row().objects, ops: row().ops })}
              </Body>
              {row().same ? (
                <Badge tone="success">{t("multiuser.replicas.in_sync")}</Badge>
              ) : (
                <Badge tone="warning">{t("multiuser.replicas.behind")}</Badge>
              )}
            </View>
          );
        })}
      </Card>
    </Section>
  );
}
