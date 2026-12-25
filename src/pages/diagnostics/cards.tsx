import { View, signal } from "nsh";
import { t } from "nsh/i18n";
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
import { Fact, Facts } from "../../ui/Columns";
import { Body, Caption, RowLabel } from "../../ui/Text";
import { Badge } from "../../ui/Layout";
import { Action, Actions, Block, Group, Note } from "./parts";

export function AppCard() {
  const manifest = info();
  return (
    <Group title={t("diagnostics.app.title")}>
      <Block first>
        <Facts>
          <Fact label={t("diagnostics.app.name")} value={manifest.name} />
          <Fact label={t("diagnostics.app.id")} value={manifest.id} />
          <Fact label={t("diagnostics.app.version")} value={manifest.version} />
        </Facts>
      </Block>
    </Group>
  );
}

export function ConfigCard() {
  const current = config.peek();
  const lints = validate(current);
  return (
    <Group title={t("diagnostics.config.title")}>
      <Block first>
        <Facts>
          <Fact label={t("diagnostics.config.schema")} value={`v${current.schemaVersion}`} />
          <Fact label={t("diagnostics.config.display_name")} value={current.displayName === "" ? t("diagnostics.config.not_set") : current.displayName} />
          <Fact label={t("diagnostics.config.theme")} value={current.theme} />
          <Fact label={t("diagnostics.config.palette")} value={current.palette} />
          {lints.length === 0 ? <Fact label={t("diagnostics.config.lints")} value={t("diagnostics.none")} /> : null}
        </Facts>
        {config.quarantined() === null ? null : (
          <Fact label={t("diagnostics.config.quarantined")} value={`${t("diagnostics.config.set_aside")} ${config.quarantined() ?? ""}`} />
        )}
        {lints.map((lint) => (
          <Fact label={t("diagnostics.config.lint")} value={`${lint.severity}: ${lint.message} (${lint.field})`} />
        ))}
      </Block>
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

export function CapabilitiesCard() {
  return (
    <Group title={t("diagnostics.capabilities.title")}>
      <Block first>
        <Facts>
          {registry().map((cap) => (
            <View class="min-w-0 flex-col items-start gap-1">
              <RowLabel>{cap.name}</RowLabel>
              <Badge tone={capabilityTone(cap)}>{capabilityState(cap)}</Badge>
              {cap.reason === null ? null : <Caption>{t(cap.reason)}</Caption>}
            </View>
          ))}
        </Facts>
      </Block>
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
        <Block first={index === 0}>
          <View class="flex-row items-center gap-3">
            <View class="flex-col gap-1">
              <RowLabel>{task.name}</RowLabel>
              <Caption>{`#${task.id} ${taskStateText(task.state)}`}</Caption>
            </View>
            {task.state === "running" ? <Action label={t("diagnostics.tasks.cancel")} onPress={() => tasks.cancel(task.id)} /> : null}
          </View>
        </Block>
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
      <If when={eventBus.events().length > 0}>
        <Block first>
          {eventBus.events().slice(-20).map((event) => (
            <View class="flex-row items-baseline gap-3">
              <Caption class="tabular-nums">{event.topic === event.payload ? formatTime(event.atMs) : `${formatTime(event.atMs)} · ${event.topic}`}</Caption>
              <Body class="min-w-0 flex-1">{event.payload}</Body>
            </View>
          ))}
        </Block>
      </If>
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
