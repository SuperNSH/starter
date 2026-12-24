import { Text, View, appInfo, token, type JSX } from "nsh";
import { Dialog } from "nsh/base";
import { t } from "nsh/i18n";
import { hideExitPrompt, exitPromptOpen } from "../store/shell";
import { Button } from "../ui/Button";
import { dialogGround } from "../ui/Glass";
import { backdrop } from "../ui/Tokens";
import { exitApp } from "./Back";
import * as design from "../ui/Design";
import { GlassPanel } from "../ui/LiquidGlass";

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
            backgroundColor: backdrop(),
          }}
        >
          <View
            testID="exit-prompt"
            class="items-center gap-2 rounded-(--radius-overlay) border border-border p-4 shadow-lg"
            style={{ width: design.layout.exitPromptWidth, ...dialogGround() }}
          >
            <GlassPanel surface="dialog" />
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
