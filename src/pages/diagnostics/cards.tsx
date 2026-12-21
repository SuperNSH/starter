import { View, signal, token } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { info } from "../../services/manifest";
import { registry } from "../../services/capabilities";
import { clearLog, logTail } from "../../services/logging";
import { formatTime, sleep } from "../../services/time";
import * as config from "../../store/config";
import { validate } from "../../store/config/validation";
import * as eventBus from "../../store/eventBus";
import * as errors from "../../store/errors";
import * as tasks from "../../store/tasks";
import { appError } from "../../services/error";
import { Card } from "../../ui/Layout";
import { success, warning } from "../../ui/Tokens";
import { Action, Actions, Muted, Row, Section } from "./parts";

export function AppCard() {
  const manifest = info();
  return (
    <Card>
      <Section title={t("diagnostics.app.title")} />
      <Row label={t("diagnostics.app.name")} value={manifest.name} />
      <Row label={t("diagnostics.app.id")} value={manifest.id} />
      <Row label={t("diagnostics.app.version")} value={manifest.version} />
    </Card>
  );
}

export function ConfigCard() {
  const current = config.peek();
  const lints = validate(current);
  return (
    <Card>
      <Section title={t("diagnostics.config.title")} />
      <Row label={t("diagnostics.config.schema")} value={`v${current.schemaVersion}`} />
      <Row label={t("diagnostics.config.display_name")} value={current.displayName === "" ? t("diagnostics.config.not_set") : current.displayName} />
      <Row label={t("diagnostics.config.theme")} value={current.theme} />
      <Row label={t("diagnostics.config.palette")} value={current.palette} />
      {config.quarantined() === null ? null : (
        <Row label={t("diagnostics.config.quarantined")} value={`${t("diagnostics.config.set_aside")} ${config.quarantined() ?? ""}`} />
      )}
      {lints.length === 0 ? <Row label={t("diagnostics.config.lints")} value={t("diagnostics.none")} /> : null}
      {lints.map((lint) => (
        <Row label={t("diagnostics.config.lint")} value={`${lint.severity}: ${lint.message} (${lint.field})`} />
      ))}
    </Card>
  );
}

function capabilityState(cap: { degraded: boolean; enabled: boolean; supported: boolean }): string {
  if (cap.degraded) return t("diagnostics.capabilities.degraded");
  if (cap.enabled) return t("diagnostics.capabilities.enabled");
  if (!cap.supported) return t("diagnostics.capabilities.unsupported");
  return t("diagnostics.capabilities.not_declared");
}

function capabilityValue(cap: { degraded: boolean; enabled: boolean; supported: boolean; reason: TranslationKey | null }): string {
  if (cap.reason === null) return capabilityState(cap);
  return cap.degraded ? `${capabilityState(cap)}: ${t(cap.reason)}` : t(cap.reason);
}

export function CapabilitiesCard() {
  return (
    <Card>
      <Section title={t("diagnostics.capabilities.title")} />
      {registry().map((cap) => (
        <Row
          label={cap.name}
          value={capabilityValue(cap)}
          tone={cap.degraded ? warning() : cap.enabled ? success() : token("muted-foreground")}
        />
      ))}
    </Card>
  );
}

function taskStateText(state: tasks.TaskState): string {
  switch (state) {
    case "running":
      return t("diagnostics.tasks.running");
    case "done":
      return t("diagnostics.tasks.done");
    case "cancelled":
      return t("diagnostics.tasks.cancelled");
  }
}

function startSample(): void {
  tasks.spawnTask("sample", async (signalAbort) => {
    for (let tick = 0; tick < 5; tick += 1) {
      await sleep(1000, signalAbort);
      eventBus.publish(eventBus.TOPIC_TASK, "sample tick");
    }
  });
}

export function TasksCard() {
  return (
    <Card>
      <Section title={t("diagnostics.tasks.title")} />
      {tasks.tasks().map((task) => (
        <View class="flex-row items-center justify-between gap-2">
          <Row label={task.name} value={`#${task.id} ${taskStateText(task.state)}`} />
          {task.state === "running" ? (
            <Action label={t("diagnostics.tasks.cancel")} onPress={() => tasks.cancel(task.id)} />
          ) : null}
        </View>
      ))}
      {tasks.tasks().length === 0 ? <Muted value={t("diagnostics.tasks.empty")} /> : null}
      <Actions>
        <Action label={t("diagnostics.tasks.start_sample")} onPress={startSample} />
        <Action label={t("diagnostics.tasks.cancel_all")} onPress={() => tasks.cancelAll()} />
      </Actions>
    </Card>
  );
}

export function EventsCard() {
  return (
    <Card>
      <Section title={t("diagnostics.events.title")} />
      {eventBus.events().slice(-20).map((event) => (
        <Row label={event.topic === event.payload ? formatTime(event.atMs) : `${formatTime(event.atMs)} · ${event.topic}`} value={event.payload} />
      ))}
      {eventBus.events().length === 0 ? <Muted value={t("diagnostics.events.empty")} /> : null}
      <Actions>
        <Action
          label={t("diagnostics.events.publish")}
          onPress={() => {
            for (const word of ["first", "second", "third"]) eventBus.publish("diagnostic.batch", word);
          }}
        />
        <Action
          label={t("diagnostics.events.send_error")}
          onPress={() =>
            errors.reportError(
              appError("diagnostic", t("diagnostics.events.test_error")).withDetail(t("diagnostics.events.test_error_detail")),
            )
          }
        />
      </Actions>
    </Card>
  );
}

export function LogCard() {
  const version = signal(0);
  const lines = () => {
    version();
    return logTail(6).map((line) => `[${line.level}] ${line.message}`);
  };
  return (
    <Card>
      <Section title={t("diagnostics.log.title")} />
      <Muted value={lines().join("\n")} />
      {lines().length === 0 ? <Muted value={t("diagnostics.log.empty")} /> : null}
      <Actions>
        <Action
          label={t("diagnostics.log.clear")}
          onPress={() => {
            clearLog();
            version.set(version() + 1);
          }}
        />
      </Actions>
    </Card>
  );
}
