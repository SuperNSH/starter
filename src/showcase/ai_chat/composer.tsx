import { platform, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { MultilineField } from "../../ui/Field";
import { choice, SelectField } from "../../ui/Select";
import { pageBottom } from "../../ui/Layout";
import { Caption } from "../../ui/Text";
import { modelTitle } from "./labels";
import { MODELS } from "./model";
import { send, stop } from "./state";
import * as design from "../../ui/Design";
import type { Chat } from "./state";

export function Composer(props: { chat: Chat }): JSX.Element {
  const streaming = (): boolean => props.chat.busy() !== null;
  const empty = (): boolean => props.chat.draft().trim() === "";
  return (
    <View class="gap-2 pt-3 border-t border-border bg-background" style={{ paddingHorizontal: design.sized(design.space.page), paddingBottom: pageBottom(design.space.lg) }}>
      <MultilineField
        testID="ai_chat-draft"
        value={props.chat.draft()}
        onChange={(text) => props.chat.draft.set(text)}
        placeholder={t("ai_chat.placeholder")}
        submitBehavior="submit"
        onSubmit={() => send(props.chat)}
        style={{ maxWidth: "100%", maxHeight: design.height.editor }}
      />
      <View class="flex-row items-center gap-2">
        <View style={{ width: design.sized(design.settings.selectWidth) }}>
          <SelectField
            name={t("ai_chat.model")}
            items={MODELS.map((m) => choice(m.id, modelTitle(m.id)))}
            value={props.chat.model}
            onChange={(next) => props.chat.model.set(next)}
            placeholder={t("ai_chat.model")}
          />
        </View>
        <View class="flex-1">{platform.desktop ? <Caption>{t("ai_chat.send_hint")}</Caption> : null}</View>
        {streaming() ? (
          <Button variant="outline" size="medium" name={t("ai_chat.stop_reply")} onPress={() => stop(props.chat)}>
            {t("ai_chat.stop")}
          </Button>
        ) : (
          <Button variant="primary" size="medium" name={t("ai_chat.send")} disabled={empty()} onPress={() => send(props.chat)}>
            {t("ai_chat.send")}
          </Button>
        )}
      </View>
    </View>
  );
}
