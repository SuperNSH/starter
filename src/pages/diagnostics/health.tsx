import { Notifications, platform, signal } from "nsh";
import { openPath } from "nsh/desktop";
import { t } from "nsh/i18n";
import { Clipboard } from "nsh";
import { dataDir, logsDir } from "../../services/logging";
import { read as readSecret } from "../../services/secrets";
import { Card } from "../../ui/Layout";
import * as undo from "../../store/undo";
import * as config from "../../store/config";
import * as connectivity from "../../store/connectivity";
import * as crash from "../../store/crash";
import * as errors from "../../store/errors";
import * as hotkey from "../../store/hotkey";
import type { Probe } from "../../store/connectivity";
import { Action, Actions, Muted, Row, Section } from "./parts";
import { summary } from "./summary";

export function ActionsCard() {
  const note = signal<string | null>(null);
  const copy = () => {
    void Clipboard.writeText(summary());
    note.set(t("diagnostics.actions.copied"));
  };
  return (
    <Card testID="diagnostics-actions">
      <Section title={t("diagnostics.actions.title")} />
      <Actions>
        <Action name="Copy all diagnostics" label={t("diagnostics.actions.copy_all")} onPress={copy} />
        <Action
          name="Reset first-run"
          label={t("diagnostics.actions.reset_first_run")}
          onPress={() => {
            config.resetFirstRun();
            note.set(t("diagnostics.actions.first_run_reset"));
          }}
        />
        <Action
          name="Trigger test panic"
          label={t("diagnostics.actions.panic")}
          onPress={() => {
            void crash.triggerTestPanic();
            note.set(t("diagnostics.actions.panicked"));
          }}
        />
        <Action
          name="Dismiss latest error"
          label={t("diagnostics.actions.dismiss_error")}
          onPress={() => {
            const newest = errors.errors().at(-1);
            if (newest) errors.dismissError(newest.id);
          }}
        />
        <If when={platform.desktop}>
          <Action
            name="Open logs folder"
            label={t("diagnostics.actions.open_logs")}
            onPress={() => {
              const dir = logsDir();
              if (dir !== null) void openPath(dir);
            }}
          />
        </If>
      </Actions>
      <Muted value={note() ?? ""} />
    </Card>
  );
}

export function PathsCard() {
  const data = dataDir();
  const logs = logsDir();
  const crashes = crash.dir();
  return (
    <Card>
      <Section title={t("diagnostics.folders.title")} />
      <Row label={t("diagnostics.folders.data")} value={data ?? t("diagnostics.folders.none")} />
      <Row
        label={t("diagnostics.folders.config")}
        value={`${data === null ? t("diagnostics.folders.none") : `${data}/storage.json`} (${t("diagnostics.folders.key")} ${config.CONFIG_KEY})`}
      />
      <Row label={t("diagnostics.folders.crashes")} value={crashes ?? t("diagnostics.folders.none")} />
      <Row label={t("diagnostics.folders.logs")} value={logs ?? t("diagnostics.folders.none")} />
      <Row label={t("diagnostics.folders.cache")} value={t("diagnostics.folders.cache_engine")} />
    </Card>
  );
}

export function probeText(probe: Probe): string {
  switch (probe.kind) {
    case "notChecked":
      return "Not checked";
    case "off":
      return "Off (no probe URL in the config)";
    case "checking":
      return "Checking…";
    case "reachable":
      return `Reachable in ${Math.round(probe.ms)} ms`;
    case "unreachable":
      return `Unreachable: ${probe.why}`;
  }
}

function probeLabel(probe: Probe): string {
  switch (probe.kind) {
    case "notChecked":
      return t("diagnostics.probe.not_checked");
    case "off":
      return t("diagnostics.probe.off");
    case "checking":
      return t("diagnostics.probe.checking");
    case "reachable":
      return t("diagnostics.probe.reachable", { ms: String(Math.round(probe.ms)) });
    case "unreachable":
      return t("diagnostics.probe.unreachable", { why: probe.why });
  }
}

export function ConnectivityCard() {
  const net = () => connectivity.status();
  const networkLine = () => {
    const current = net();
    return current.network + (current.expensive ? t("diagnostics.connectivity.expensive") : "") + (current.constrained ? t("diagnostics.connectivity.constrained") : "");
  };
  return (
    <Card testID="diagnostics-connectivity">
      <Section title={t("diagnostics.connectivity.title")} />
      <Row label={t("diagnostics.connectivity.status")} value={t(net().online ? "diagnostics.connectivity.online" : "diagnostics.connectivity.offline")} />
      <Row label={t("diagnostics.connectivity.network")} value={networkLine()} />
      <Row label={t("diagnostics.connectivity.probe")} value={probeLabel(net().probe)} />
      <Actions>
        <Action name="Check connectivity" label={t("diagnostics.connectivity.check")} onPress={() => connectivity.check()} />
      </Actions>
    </Card>
  );
}

export function PlatformCard() {
  const permission = signal<string | null>(null);
  void Notifications.permission().then((answer) => permission.set(answer));
  const secure = signal<string | null>(null);
  const checking = signal(false);
  const checkSecure = () => {
    checking.set(true);
    readSecret("diagnostics.check").then(
      () => secure.set(t("diagnostics.platform.available")),
      (error: unknown) => secure.set(t("diagnostics.platform.unavailable", { error: String(error) })),
    );
  };
  return (
    <Card>
      <Section title={t("diagnostics.platform.title")} />
      <Row label={t("diagnostics.platform.notifications")} value={permission() ?? t("diagnostics.platform.asking")} />
      <Row
        label={t("diagnostics.platform.secure_storage")}
        value={secure() ?? (checking() ? t("diagnostics.probe.checking") : t("diagnostics.probe.not_checked"))}
      />
      <Row label={t("diagnostics.platform.shortcut")} value={shortcutText()} />
      <Row label={t("diagnostics.platform.undo")} value={undoText()} />
      <Row label={t("diagnostics.platform.undo_labels")} value={undoLabels()} />
      <Actions>
        <Action name="Check secure storage" label={t("diagnostics.platform.check_secure")} onPress={checkSecure} />
      </Actions>
    </Card>
  );
}

function shortcutText(): string {
  const current = hotkey.status();
  switch (current.status) {
    case "registered":
      return t("diagnostics.platform.registered", { key: current.keystroke });
    case "refused":
      return t("diagnostics.platform.refused", { key: current.keystroke });
    case "notRegistered":
      return t("diagnostics.platform.not_registered");
  }
}

function undoText(): string {
  const [back, forward] = undo.depth();
  return t("diagnostics.platform.undo_depth", { back: String(back), forward: String(forward) });
}

function undoLabels(): string {
  const labels = undo.labels();
  return labels.length === 0 ? t("diagnostics.platform.nothing_to_undo") : labels.slice(0, 3).join(", ");
}
