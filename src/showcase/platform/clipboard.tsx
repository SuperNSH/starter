import { signal, Clipboard, View } from "nsh";
import type { JSX } from "nsh";
import { ActionButton, DraftField, Hint, Panel, QuietButton } from "./widgets";

export function ClipboardCard(): JSX.Element {
  const draft = signal("");
  return (
    <Panel title="platform.clipboard.title">
      <View class="flex-col gap-2">
        <DraftField id="platform-clipboard-draft" placeholder="platform.clipboard.placeholder" value={() => draft()} onChange={(text) => draft.set(text)} />
        <Hint text="platform.clipboard.hint" />
        <View class="flex-row gap-2">
          <ActionButton id="platform-clipboard-copy" label="platform.clipboard.copy" onPress={() => void Clipboard.writeText(draft())} />
          <QuietButton
            id="platform-clipboard-paste"
            label="platform.clipboard.paste"
            onPress={() => void Clipboard.readText().then((text) => draft.set(text))}
          />
        </View>
      </View>
    </Panel>
  );
}
