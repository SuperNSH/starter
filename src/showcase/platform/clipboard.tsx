import { signal, Clipboard, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import * as design from "../../ui/Design";
import { Body } from "../../ui/Text";
import { ActionButton, DraftField, Panel, QuietButton } from "./widgets";

export function ClipboardCard(): JSX.Element {
  const draft = signal("");
  const outcome = signal<TranslationKey | null>(null);
  const edit = (text: string) => {
    draft.set(text);
    outcome.set(null);
  };
  const copy = () => void Clipboard.writeText(draft()).then(() => outcome.set("platform.clipboard.copied"));
  const paste = () =>
    void Clipboard.readText().then((text) => {
      if (text !== "") draft.set(text);
      outcome.set(text === "" ? "platform.clipboard.nothing" : "platform.clipboard.pasted");
    });
  return (
    <Panel title="platform.clipboard.title">
      <View class="flex-col gap-2">
        <View class="flex-row flex-wrap items-center gap-2">
          <View class="flex-1" style={{ minWidth: design.layout.factMin, maxWidth: design.layout.fieldMax }}>
            <DraftField id="platform-clipboard-draft" placeholder="platform.clipboard.placeholder" value={() => draft()} onChange={edit} />
          </View>
          <ActionButton id="platform-clipboard-copy" label="platform.clipboard.copy" disabled={draft() === ""} onPress={copy} />
          <QuietButton id="platform-clipboard-paste" label="platform.clipboard.paste" onPress={paste} />
        </View>
        <If when={outcome()}>{(key) => <Body testID="platform-clipboard-outcome">{t(key())}</Body>}</If>
      </View>
    </Panel>
  );
}
