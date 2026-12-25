import { Keyboard, keyboardFrame, platform, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Fact } from "../../ui/Columns";
import { Body } from "../../ui/Text";
import { ActionButton, DraftField, Hint, Panel } from "./widgets";

function SoftKeyboard(): JSX.Element {
  const draft = signal("");
  return (
    <View class="flex-col gap-2">
      <Fact label={t("platform.keyboard.height")} value={`${Math.round(keyboardFrame().height)} pt`} />
      <DraftField id="platform-keyboard-draft" placeholder="platform.keyboard.placeholder" value={() => draft()} onChange={(text) => draft.set(text)} />
      <View class="flex-row justify-end">
        <ActionButton id="platform-keyboard-dismiss" label="platform.keyboard.dismiss" onPress={() => Keyboard.dismiss()} />
      </View>
      <Hint text="platform.keyboard.hint" />
    </View>
  );
}

export function KeyboardCard(): JSX.Element {
  return (
    <Panel title="platform.keyboard.title">
      {platform.desktop ? <Body>{t("platform.keyboard.unavailable")}</Body> : <SoftKeyboard />}
    </Panel>
  );
}
