import { View } from "nsh";
import { t } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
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

function name(mode: TelemetryMode): string {
  switch (mode) {
    case "off":
      return "Telemetry off";
    case "local":
      return "Telemetry local";
    case "remote":
      return "Telemetry remote";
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

export function TelemetryCard() {
  return (
    <GroupSection title={t("settings.telemetry.title")} footnote={note(telemetry.mode())}>
      <GroupCard>
        <GroupRow
          first
          label={t("settings.telemetry.label")}
          control={
            <View testID="settings-telemetry" class="flex-row flex-wrap gap-2">
              {MODES.map((mode) => (
                <ChoiceButton name={name(mode)} selected={telemetry.mode() === mode} onPress={() => telemetry.setMode(mode)}>
                  {label(mode)}
                </ChoiceButton>
              ))}
            </View>
          }
        />
      </GroupCard>
    </GroupSection>
  );
}
