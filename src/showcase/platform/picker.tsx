import { Picker, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ActionButton, Hint, Panel } from "./widgets";

export function PickerCard(): JSX.Element {
  const picked = signal<File | null>(null);
  return (
    <Panel title="platform.picker.title">
      <View class="flex-col gap-2">
        <ActionButton
          id="platform-picker-pick"
          label="platform.picker.pick"
          onPress={() => void Picker.pickImages().then((files) => picked.set(files[0]?.file ?? null))}
        />
        <Text class="text-sm tabular-nums">
          {(() => {
            const file = picked();
            return file ? `${file.name} · ${file.type}` : t("platform.picker.none");
          })()}
        </Text>
        <Hint text="platform.picker.hint" />
      </View>
    </Panel>
  );
}
