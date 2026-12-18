import { Text, View, network, platform, safeArea, token, windowSize, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { title as routeTitle } from "../app/pages";
import * as errors from "../store/errors";
import * as hotkey from "../store/hotkey";
import * as inbox from "../store/inbox";
import * as lifecycle from "../store/lifecycle";
import * as nav from "../store/nav";
import * as session from "../store/session";
import { tasks } from "../store/tasks";
import { hasWindowMaterial, useGlass } from "../ui/Glass";
import { NativeMaterial } from "starter-native";
import { onMacos } from "./host";

export const HEIGHT = 25;
const WIDE = 1000;

export function runningTasks(): number {
  return tasks().filter((task) => task.state === "running").length;
}

export function degradedNote(): string | null {
  const current = hotkey.status();
  if (current.status === "refused") return t("shell.status.degraded_hotkey", { key: current.keystroke });
  const first = inbox.entries()[0];
  return first !== undefined && !first.shownBySystem ? t("shell.status.degraded_notifications") : null;
}

function errorLine(): string {
  const queue = errors.errors();
  const last = queue.length > 0 ? queue[queue.length - 1] : null;
  return last === null ? "" : t("shell.status.error", { message: last.message });
}

function sessionLine(): string {
  const user = session.user();
  return user === null ? t("shell.status.signed_out") : t("shell.status.signed_in", { name: user.displayName });
}

function networkLine(): string {
  return network().online ? t("shell.status.online") : t("shell.status.offline");
}

function Segment(props: { testID?: string; text: string; flex?: boolean; tone?: "muted" | "danger"; live?: boolean }): JSX.Element {
  const id = props.testID;
  return (
    <View testID={id} class={props.flex ? "flex-1" : undefined}>
      <Text
        class="text-xs"
        style={{ color: token(props.tone === "danger" ? "destructive" : "muted-foreground"), numberOfLines: 1 }}
        accessibilityLiveRegion={props.live ? "polite" : undefined}
      >
        {props.text}
      </Text>
    </View>
  );
}

export function StatusBar(): JSX.Element {
  const glass = useGlass();
  const native = onMacos();
  const wide = () => windowSize().width >= WIDE;
  return (
    <View
      class="flex-row items-center gap-3"
      style={{
        paddingHorizontal: 12,
        paddingVertical: 4,
        paddingBottom: safeArea().bottom + 4,
        borderTopWidth: 1,
        borderColor: token("border"),
        backgroundColor: hasWindowMaterial(glass()) ? token("background") : native ? "transparent" : token("card"),
      }}
    >
      <If when={native && !hasWindowMaterial(glass())}>{() => <NativeMaterial material="titlebar" />}</If>
      <If when={wide()}>
        {() => (
          <View class="flex-row gap-3">
            <Segment testID="status-app" text={t("app.name")} />
            <Segment testID="status-route" text={routeTitle(nav.current())} />
          </View>
        )}
      </If>
      <Segment testID="status-tasks" text={t("shell.status.tasks", { count: runningTasks() })} />
      <Segment testID="status-unread" text={t("shell.status.unread", { count: inbox.unread() })} />
      <Segment testID="status-network" text={networkLine()} />
      <Segment testID="status-error" text={errorLine()} flex tone="danger" live />
      <If when={wide()}>
        {() => (
          <View class="flex-row gap-3">
            <If when={degradedNote() !== null}>{() => <Segment testID="status-degraded" text={degradedNote() ?? ""} />}</If>
            <Segment testID="status-session" text={sessionLine()} />
            <Segment testID="status-phase" text={lifecycle.phaseName(lifecycle.currentPhase())} />
          </View>
        )}
      </If>
    </View>
  );
}

