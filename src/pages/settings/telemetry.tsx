import { View } from "nsh";
import { t } from "nsh/i18n";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { Segmented } from "../../ui/Segmented";
import { RowLabel } from "../../ui/Text";
import * as telemetry from "../../store/telemetry";
import type { TelemetryMode } from "../../services/telemetry";

const MODES: readonly TelemetryMode[] = ["off", "local", "remote"];

function label(mode: TelemetryMode): string {
  switch (mode) {
    case "off":
      return t("settings.telemetry.off");
    case "local":
      return t("settings.telemetry.local");
    case "remote":
      return t("settings.telemetry.remote");
  }
}

function note(mode: TelemetryMode): string {
  switch (mode) {
    case "off":
      return t("settings.telemetry.off_note");
    case "local":
      return t("settings.telemetry.local_note");
    case "remote":
      return t("settings.telemetry.remote_note");
  }
}

export function TelemetryCard(props: { untitled?: boolean }) {
  return (
    <GroupSection title={props.untitled ? undefined : t("settings.telemetry.title")} footnote={note(telemetry.mode())}>
      <GroupCard>
        <View class="w-full flex-col gap-2 py-3">
          <RowLabel>{t("settings.telemetry.label")}</RowLabel>
          <Segmented
            testID="settings-telemetry"
            accessibilityLabel={t("settings.telemetry.label")}
            options={MODES.map((mode) => ({ value: mode, label: label(mode) }))}
            selected={telemetry.mode}
            onSelect={(mode) => telemetry.setMode(mode as TelemetryMode)}
          />
        </View>
      </GroupCard>
    </GroupSection>
  );
}
