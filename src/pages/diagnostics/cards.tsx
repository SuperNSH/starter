import { View, signal } from "nsh";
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
import { GroupRow } from "../../ui/GroupCard";
import { Badge } from "../../ui/Layout";
import { Action, Actions, Group, Note, Row } from "./parts";

export function AppCard() {
  const manifest = info();
  return (
    <Group title={t("diagnostics.app.title")}>
      <Row first label={t("diagnostics.app.name")} value={manifest.name} />
      <Row label={t("diagnostics.app.id")} value={manifest.id} />
      <Row label={t("diagnostics.app.version")} value={manifest.version} />
    </Group>
  );
}

export function ConfigCard() {
  const current = config.peek();
  const lints = validate(current);
  return (
    <Group title={t("diagnostics.config.title")}>
      <Row first label={t("diagnostics.config.schema")} value={`v${current.schemaVersion}`} />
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
    </Group>
  );
}

function capabilityState(cap: { degraded: boolean; enabled: boolean; supported: boolean }): string {
  if (cap.degraded) return t("diagnostics.capabilities.degraded");
  if (cap.enabled) return t("diagnostics.capabilities.enabled");
  if (!cap.supported) return t("diagnostics.capabilities.unsupported");
  return t("diagnostics.capabilities.not_declared");
}

function capabilityTone(cap: { degraded: boolean; enabled: boolean }): "warning" | "success" | "neutral" {
  if (cap.degraded) return "warning";
  return cap.enabled ? "success" : "neutral";
}

function capabilityReason(reason: TranslationKey | null): string | undefined {
  return reason === null ? undefined : t(reason);
}

export function CapabilitiesCard() {
  return (
    <Group title={t("diagnostics.capabilities.title")}>
      {registry().map((cap, index) => (
        <GroupRow
          first={index === 0}
          label={cap.name}
          description={capabilityReason(cap.reason)}
          control={
            <View>
              <Badge tone={capabilityTone(cap)}>{capabilityState(cap)}</Badge>
            </View>
          }
        />
      ))}
    </Group>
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
    <Group title={t("diagnostics.tasks.title")}>
      {tasks.tasks().map((task, index) => (
        <GroupRow
          first={index === 0}
          label={task.name}
          description={`#${task.id} ${taskStateText(task.state)}`}
          control={task.state === "running" ? <Action label={t("diagnostics.tasks.cancel")} onPress={() => tasks.cancel(task.id)} /> : undefined}
        />
      ))}
      {tasks.tasks().length === 0 ? <Note first value={t("diagnostics.tasks.empty")} /> : null}
      <Actions>
        <Action label={t("diagnostics.tasks.start_sample")} onPress={startSample} />
        <Action label={t("diagnostics.tasks.cancel_all")} disabled={!tasks.tasks().some((task) => task.state === "running")} onPress={() => tasks.cancelAll()} />
      </Actions>
    </Group>
  );
}

export function EventsCard() {
  return (
    <Group title={t("diagnostics.events.title")}>
      {eventBus.events().slice(-20).map((event, index) => (
        <Row first={index === 0} label={event.topic === event.payload ? formatTime(event.atMs) : `${formatTime(event.atMs)} · ${event.topic}`} value={event.payload} />
      ))}
      {eventBus.events().length === 0 ? <Note first value={t("diagnostics.events.empty")} /> : null}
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
    </Group>
  );
}

export function LogCard() {
  const version = signal(0);
  const lines = () => {
    version();
    return logTail(6).map((line) => `[${line.level}] ${line.message}`);
  };
  return (
    <Group title={t("diagnostics.log.title")}>
      {lines().length === 0 ? <Note first value={t("diagnostics.log.empty")} /> : <Note first class="font-mono text-xs" value={lines().join("\n")} />}
      <Actions>
        <Action
          label={t("diagnostics.log.clear")}
          disabled={lines().length === 0}
          onPress={() => {
            clearLog();
            version.set(version() + 1);
          }}
        />
      </Actions>
    </Group>
  );
}
