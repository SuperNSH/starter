import { Text, View, appInfo, token, type JSX } from "nsh";
import { Dialog } from "nsh/base";
import { t } from "nsh/i18n";
import { hideExitPrompt, exitPromptOpen } from "../store/shell";
import { Button } from "../ui/Button";
import { withAlpha } from "../ui/Tokens";
import { exitApp } from "./Back";

const WIDTH = 280;
const BACKDROP = 0.25;

export function ExitPrompt(): JSX.Element {
  const name = appInfo().name ?? "";
  return (
    <If when={exitPromptOpen()}>
      {() => (
        <Dialog
          open
          closeOnEscape={false}
          onCancel={hideExitPrompt}
          style={{
            flex: 1,
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: withAlpha(token("foreground"), BACKDROP),
          }}
        >
          <View
            testID="exit-prompt"
            class="items-center"
            style={{ width: WIDTH, gap: 8, padding: 16, borderRadius: token("radius"), backgroundColor: token("popover"), borderWidth: 1, borderColor: token("border") }}
          >
            <Text class="text-sm font-semibold" style={{ color: token("popover-foreground") }}>
              {t("shell.exit.title", { name })}
            </Text>
            <Text class="text-xs" style={{ color: token("muted-foreground") }}>
              {t("shell.exit.body")}
            </Text>
            <View class="flex-row justify-end gap-2">
              <Button variant="ghost" size="medium" onPress={hideExitPrompt}>
                {t("shell.exit.cancel")}
              </Button>
              <Button variant="danger" size="medium" onPress={exitApp}>
                {t("shell.exit.confirm")}
              </Button>
            </View>
          </View>
        </Dialog>
      )}
    </If>
  );
}
