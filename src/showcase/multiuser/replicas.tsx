import { Badge, Card } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { computed, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { NAMES } from "./session";
import type { Multiuser } from "./state";
import { peerTint } from "./labels";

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
    <Card testID="mu-replicas">
      <Text class="text-base font-semibold">{t("multiuser.replicas.title")}</Text>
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
            <View class="size-2.5 rounded-full" style={{ backgroundColor: peerTint(r) }} />
            <Text class="text-sm flex-1">
              {t("multiuser.replicas.row", { name, objects: row().objects, ops: row().ops })}
            </Text>
            {row().same ? (
              <Badge tone="success">{t("multiuser.replicas.in_sync")}</Badge>
            ) : (
              <Badge tone="warning">{t("multiuser.replicas.behind")}</Badge>
            )}
          </View>
        );
      })}
      <Muted>{t("multiuser.replicas.note")}</Muted>
    </Card>
  );
}
