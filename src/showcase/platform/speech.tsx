import { signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { available, listen, type Listening } from "../../services/speech";
import { ActionButton, Hint, Panel } from "./widgets";

export function SpeechCard(): JSX.Element {
  const ready = signal<boolean | null>(null);
  const session = signal<Listening | null>(null);
  void available().then((ok) => ready.set(ok));
  const heard = () => session()?.state().text ?? "";
  const listening = () => {
    const state = session()?.state();
    return state !== undefined && state.started && !state.ended;
  };
  return (
    <Panel title="platform.speech.title">
      <View class="flex-col gap-2">
        <Text class="text-sm">
          {(() => {
            const ok = ready();
            return ok === null ? t("platform.speech.checking") : ok ? t("platform.speech.available") : t("platform.speech.unavailable");
          })()}
        </Text>
        <ActionButton
          id="platform-speech-start"
          label={listening() ? "platform.speech.listening" : "platform.speech.start"}
          onPress={() => {
            if (listening()) return;
            session.set(listen());
          }}
        />
        <Text testID="platform-speech-transcript" class="text-sm">
          {heard() === "" ? t("platform.speech.transcript_empty") : heard()}
        </Text>
        <Hint text="platform.speech.note" />
      </View>
    </Panel>
  );
}
