import { signal, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { confirmDestructive } from "../../ui/Dialog";
import { TextField } from "../../ui/Field";
import { withAlpha } from "../../ui/Tokens";
import { shownTitle } from "./labels";
import { deleteCurrent, rename, titleOf, UNTITLED } from "./state";
import type { Chat } from "./state";

export function Header(props: { chat: Chat; onList?: () => void }): JSX.Element {
  const renaming = signal(false);
  const name = signal("");
  const save = (): void => {
    rename(props.chat, name());
    renaming.set(false);
  };
  return (
    <View class="flex-row items-center gap-2 px-4 py-2">
      {props.onList ? (
        <Button variant="ghost" size="small" name={t("ai_chat.back")} onPress={() => props.onList?.()}>
          {t("ai_chat.chats")}
        </Button>
      ) : null}
      {renaming() ? (
        <View class="flex-1 flex-row items-center gap-2">
          <TextField
            testID="ai_chat-rename"
            class="flex-1"
            value={name()}
            onChange={(text) => name.set(text)}
            placeholder={t("ai_chat.chat_name")}
            submitBehavior="submit"
            onSubmit={save}
          />
          <Button variant="primary" size="small" name={t("ai_chat.save_name")} onPress={save}>
            {t("ai_chat.save")}
          </Button>
          <Button variant="ghost" size="small" name={t("ai_chat.cancel_renaming")} onPress={() => renaming.set(false)}>
            {t("ai_chat.cancel")}
          </Button>
        </View>
      ) : (
        <View class="flex-1 flex-row items-center gap-1">
          <Text testID="ai_chat-title" class="flex-1 text-base font-semibold" style={{ numberOfLines: 1 }}>
            {shownTitle(titleOf(props.chat), UNTITLED)}
          </Text>
          <Button
            variant="ghost"
            size="small"
            name={t("ai_chat.rename_chat")}
            onPress={() => {
              name.set(titleOf(props.chat));
              renaming.set(true);
            }}
          >
            {t("ai_chat.rename")}
          </Button>
          <Button
            variant="outline"
            size="small"
            style={{ backgroundColor: withAlpha(token("destructive"), 0.12) }}
            name={t("ai_chat.delete_chat")}
            onPress={() =>
              confirmDestructive(t("ai_chat.confirm.title"), t("ai_chat.confirm.body"), t("ai_chat.delete"), (yes) => {
                if (yes) deleteCurrent(props.chat);
              })
            }
          >
            {t("ai_chat.delete")}
          </Button>
        </View>
      )}
    </View>
  );
}
