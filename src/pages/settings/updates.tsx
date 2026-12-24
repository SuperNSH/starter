import { View } from "nsh";
import { t } from "nsh/i18n";
import { AppIcon } from "../../ui/AppIcon";
import { Button } from "../../ui/Button";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { DOWNLOAD } from "../../ui/Icons";
import { ProgressControl, ProgressIndeterminate } from "../../ui/Controls";
import { Body, Muted } from "../../ui/Text";
import * as update from "../../store/update";
import type { UpdatePhase } from "../../store/update";
import * as design from "../../ui/Design";

function megabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function statusText(phase: UpdatePhase): string {
  switch (phase.kind) {
    case "notConfigured":
      return t("settings.updates.not_configured");
    case "unsupported":
      return phase.why;
    case "idle":
      return t("settings.updates.idle");
    case "checking":
      return t("settings.updates.checking");
    case "upToDate":
      return t("settings.updates.up_to_date");
    case "available":
      return t("settings.updates.available", { version: phase.release.version });
    case "downloading": {
      const amount = phase.total === null ? megabytes(phase.received) : `${megabytes(phase.received)} / ${megabytes(phase.total)}`;
      return t("settings.updates.downloading", { version: phase.version, amount });
    }
    case "ready":
      return t("settings.updates.ready", { version: phase.version });
    case "installing":
      return t("settings.updates.installing");
    case "failed":
      return t("settings.updates.failed", { message: phase.message });
  }
}

function downloadedPercent(phase: UpdatePhase): number {
  return phase.kind === "downloading" && phase.total !== null && phase.total > 0 ? (phase.received * 100) / phase.total : 0;
}

function Action(props: { testID: string; label: string; onPress: () => void }) {
  return (
    <View testID={props.testID} class="flex-row">
      <Button name={props.label} onPress={props.onPress}>
        {props.label}
      </Button>
    </View>
  );
}

export function UpdatesCard(props: { untitled?: boolean }) {
  return (
    <GroupSection
      title={props.untitled ? undefined : t("settings.updates.title")}
      footnote={update.phase().kind === "notConfigured" ? t("settings.updates.how") : undefined}
    >
      <GroupCard testID="settings-updates">
        <GroupRow
          first
          icon={<AppIcon tone="updates" svg={DOWNLOAD} size={design.settings.updatesIcon} />}
          label={statusText(update.phase())}
          labelTestID="settings-updates-status"
          description={t("settings.updates.version", { version: update.currentVersion() })}
          control={
            <>
              <If when={update.phase().kind === "idle" || update.phase().kind === "upToDate"}>
                <Action testID="settings-updates-check" label={t("settings.updates.check")} onPress={() => update.check()} />
              </If>
              <If when={update.phase().kind === "checking"}>
                <ProgressIndeterminate />
              </If>
              <If when={update.phase().kind === "available"}>
                <Action testID="settings-updates-download" label={t("settings.updates.download")} onPress={() => update.download()} />
              </If>
              <If when={update.phase().kind === "ready"}>
                <Action testID="settings-updates-restart" label={t("settings.updates.restart")} onPress={() => update.install()} />
              </If>
              <If when={update.phase().kind === "failed"}>
                <Action testID="settings-updates-retry" label={t("settings.updates.retry")} onPress={() => update.retry()} />
              </If>
            </>
          }
        />
        <If when={update.phase().kind === "available"}>
          <View testID="settings-updates-notes" class="pb-3">
            <Muted>{update.phase().kind === "available" ? (update.phase() as { release: { notes?: string | null } }).release.notes ?? "" : ""}</Muted>
          </View>
        </If>
        <If when={update.phase().kind === "downloading"}>
          <View testID="settings-updates-progress" class="pb-3">
            <ProgressControl value={downloadedPercent(update.phase())} />
          </View>
        </If>
      </GroupCard>
    </GroupSection>
  );
}
