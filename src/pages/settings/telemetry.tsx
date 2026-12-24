import { Text, token, View } from "nsh";
import { t } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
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
          <Text class="text-sm font-medium" style={{ color: token("foreground") }}>
            {t("settings.telemetry.label")}
          </Text>
          <View testID="settings-telemetry" class="flex-row flex-wrap gap-2">
            {MODES.map((mode) => (
              <ChoiceButton name={label(mode)} selected={telemetry.mode() === mode} onPress={() => telemetry.setMode(mode)}>
                {label(mode)}
              </ChoiceButton>
            ))}
          </View>
        </View>
      </GroupCard>
    </GroupSection>
  );
}
