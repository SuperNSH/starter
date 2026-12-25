import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { access, listen, type Listening, type SpeechAccess } from "../../services/speech";
import { ErrorLine } from "../../ui/Form";
import { Body } from "../../ui/Text";
import { ActionButton, Panel } from "./widgets";

const ACCESS_TEXT: Record<SpeechAccess, TranslationKey> = {
  checking: "platform.speech.checking",
  ready: "platform.speech.available",
  unavailable: "platform.speech.unavailable",
  needs_package: "platform.speech.needs_package",
};

export function SpeechCard(): JSX.Element {
  const speech = access();
  const session = signal<Listening | null>(null);
  const heard = () => session()?.state().text ?? "";
  const listening = () => {
    const state = session()?.state();
    return state !== undefined && state.started && !state.ended;
  };
  const failure = () => {
    const reason = session()?.state().error;
    return reason ? t("platform.speech.failed", { reason }) : null;
  };
  return (
    <Panel title="platform.speech.title">
      <View class="flex-col gap-2">
        <Body>{t(ACCESS_TEXT[speech()])}</Body>
        <View class="flex-row flex-wrap items-center gap-3">
          <ActionButton
            id="platform-speech-start"
            label={listening() ? "platform.speech.listening" : "platform.speech.start"}
            disabled={listening() || speech() === "unavailable" || speech() === "needs_package"}
            onPress={() => session.set(listen())}
          />
          <Body testID="platform-speech-transcript" class="shrink">
            {heard() === "" ? t("platform.speech.transcript_empty") : heard()}
          </Body>
        </View>
        <ErrorLine error={failure()} testID="platform-speech-error" />
      </View>
    </Panel>
  );
}
