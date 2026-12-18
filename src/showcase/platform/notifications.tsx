import { Notifications, signal, View, Text } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import * as inbox from "../../store/inbox";
import { notify } from "../../ui/Toast";
import { ActionButton, Hint, Panel, QuietButton } from "./widgets";

type Permission = "default" | "granted" | "denied" | "unavailable";

const PERMISSION_KEYS = {
  default: "platform.notifications.default",
  granted: "platform.notifications.granted",
  denied: "platform.notifications.denied",
  unavailable: "platform.notifications.unavailable",
} as const;

function Inbox(): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap items-center gap-2">
        <Text testID="platform-inbox-unread" class="text-sm font-medium">
          {t("platform.inbox.unread", { count: inbox.unread() })}
        </Text>
        <QuietButton id="platform-inbox-read" label="platform.inbox.mark_read" onPress={inbox.markAllRead} />
        <QuietButton id="platform-inbox-clear" label="platform.inbox.clear" onPress={inbox.clear} />
      </View>
      {inbox.entries().length === 0 ? <Hint text="platform.inbox.empty" /> : null}
      {inbox.entries().map((entry) => (
        <View testID={`platform-inbox-${entry.id}`} class="flex-col gap-1 rounded-md p-2" onPress={() => inbox.markRead(entry.id)}>
          <Text class="text-sm font-medium">{entry.title}</Text>
          <Text class="text-xs">{`${entry.body} · ${t(entry.shownBySystem ? "platform.inbox.via_system" : "platform.inbox.via_toast")}`}</Text>
        </View>
      ))}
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
        <Text testID="platform-notifications-status" class="text-sm">
          {(() => {
            const answer = permission();
            return answer === null ? t("platform.notifications.checking") : t(PERMISSION_KEYS[answer]);
          })()}
        </Text>
        <QuietButton
          id="platform-notifications-ask"
          label="platform.notifications.ask"
          onPress={() => void Notifications.requestPermission().then((answer) => permission.set(answer))}
        />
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
        <Text testID="platform-notifications-result" class="text-sm">
          {(() => {
            const answer = sent();
            return answer === null ? "" : answer ? t("platform.notifications.sent") : t("platform.notifications.refused");
          })()}
        </Text>
        <Hint text="platform.notifications.note" />
        <Inbox />
      </View>
    </Panel>
  );
}
