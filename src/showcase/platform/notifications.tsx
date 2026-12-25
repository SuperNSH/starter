import { Notifications, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import * as inbox from "../../store/inbox";
import { Button } from "../../ui/Button";
import { GroupRow } from "../../ui/GroupCard";
import { notify } from "../../ui/Toast";
import { EmptyState } from "../../ui/States";
import { Body, Caption } from "../../ui/Text";
import { ActionButton, Panel, QuietButton } from "./widgets";

type Permission = "default" | "granted" | "denied" | "unavailable";

const PERMISSION_KEYS = {
  default: "platform.notifications.default",
  granted: "platform.notifications.granted",
  denied: "platform.notifications.denied",
  unavailable: "platform.notifications.unavailable",
} as const;

function MarkRead(props: { id: number }): JSX.Element {
  return (
    <Button testID={`platform-inbox-${props.id}-mark`} variant="ghost" size="small" onPress={() => inbox.markRead(props.id)}>
      {t("platform.inbox.mark_one")}
    </Button>
  );
}

function Inbox(): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap items-center gap-2">
        <Body testID="platform-inbox-unread" class="font-medium">
          {t("platform.inbox.unread", { count: inbox.unread() })}
        </Body>
        <QuietButton id="platform-inbox-read" label="platform.inbox.mark_read" disabled={inbox.unread() === 0} onPress={inbox.markAllRead} />
        <QuietButton id="platform-inbox-clear" label="platform.inbox.clear" disabled={inbox.entries().length === 0} onPress={inbox.clear} />
      </View>
      {inbox.entries().length === 0 ? <EmptyState title={t("platform.inbox.empty")} /> : null}
      <View class="flex-col">
        {inbox.entries().map((entry, index) => (
          <GroupRow
            testID={`platform-inbox-${entry.id}`}
            first={index === 0}
            label={entry.title}
            description={`${entry.body} · ${t(entry.shownBySystem ? "platform.inbox.via_system" : "platform.inbox.via_toast")}`}
            control={entry.read ? <Caption>{t("platform.inbox.read")}</Caption> : <MarkRead id={entry.id} />}
          />
        ))}
      </View>
    </View>
  );
}

export function NotificationsCard(): JSX.Element {
  const permission = signal<Permission | null>(null);
  const sent = signal<boolean | null>(null);
  void Notifications.permission().then((answer) => permission.set(answer));
  return (
    <Panel title="platform.notifications.title">
      <View class="flex-col gap-2">
        <Body testID="platform-notifications-status">
          {(() => {
            const answer = permission();
            return answer === null ? t("platform.notifications.checking") : t(PERMISSION_KEYS[answer]);
          })()}
        </Body>
        <View class="flex-row flex-wrap items-center gap-3">
          <If when={permission() === "default"}>
            <QuietButton
              id="platform-notifications-ask"
              label="platform.notifications.ask"
              onPress={() => void Notifications.requestPermission().then((answer) => permission.set(answer))}
            />
          </If>
          <ActionButton
            id="platform-notifications-send"
            label="platform.notifications.send"
            onPress={() => {
              const title = t("platform.notifications.demo_title");
              const body = t("platform.notifications.demo_body");
              void Notifications.show({ id: "starter-demo", title, body }).then((shown) => {
                sent.set(shown);
                inbox.record(title, body, shown);
                if (!shown) notify(title);
              });
            }}
          />
          <If when={sent() !== null}>
            <Body testID="platform-notifications-result" class="shrink">
              {sent() ? t("platform.notifications.sent") : t("platform.notifications.refused")}
            </Body>
          </If>
        </View>
        <Inbox />
      </View>
    </Panel>
  );
}
