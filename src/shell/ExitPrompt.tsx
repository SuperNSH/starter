import { View, appInfo, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { hideExitPrompt, exitPromptOpen } from "../store/shell";
import { Button } from "../ui/Button";
import { DialogCard } from "../ui/Dialog";
import { Muted } from "../ui/Text";
import { exitApp } from "./Back";

export function ExitPrompt(): JSX.Element {
  const name = appInfo().name ?? "";
  return (
    <DialogCard
      testID="exit-prompt"
      closeOnEscape={false}
      open={exitPromptOpen}
      onCancel={hideExitPrompt}
      title={t("shell.exit.title", { name })}
      body={<Muted>{t("shell.exit.body")}</Muted>}
      actions={
        <View class="flex-row justify-end gap-2">
          <Button variant="ghost" size="medium" onPress={hideExitPrompt}>
            {t("shell.exit.cancel")}
          </Button>
          <Button variant="danger" size="medium" onPress={exitApp}>
            {t("shell.exit.confirm")}
          </Button>
        </View>
      }
    />
  );
}
