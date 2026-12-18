import { Keyboard, keyboardFrame, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ActionButton, DraftField, Hint, InfoRow, Panel } from "./widgets";

export function KeyboardCard(): JSX.Element {
  const draft = signal("");
  return (
    <Panel title="platform.keyboard.title">
      <View class="flex-col gap-2">
        <InfoRow label="platform.keyboard.height" value={() => `${Math.round(keyboardFrame().height)} pt`} />
        <Hint text="platform.keyboard.hint" />
        <DraftField id="platform-keyboard-draft" placeholder="platform.keyboard.placeholder" value={() => draft()} onChange={(text) => draft.set(text)} />
        <View class="flex-row justify-end">
          <ActionButton id="platform-keyboard-dismiss" label="platform.keyboard.dismiss" onPress={() => Keyboard.dismiss()} />
        </View>
      </View>
    </Panel>
  );
}
