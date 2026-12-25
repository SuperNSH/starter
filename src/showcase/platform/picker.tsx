import { Picker, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Body } from "../../ui/Text";
import { ActionButton, Panel } from "./widgets";

export function PickerCard(): JSX.Element {
  const picked = signal<File | null>(null);
  return (
    <Panel title="platform.picker.title">
      <View class="flex-row flex-wrap items-center gap-3">
        <ActionButton
          id="platform-picker-pick"
          label="platform.picker.pick"
          onPress={() => void Picker.pickImages().then((files) => picked.set(files[0]?.file ?? null))}
        />
        <Body class="shrink tabular-nums">
          {(() => {
            const file = picked();
            return file ? `${file.name} · ${file.type}` : t("platform.picker.none");
          })()}
        </Body>
      </View>
    </Panel>
  );
}
