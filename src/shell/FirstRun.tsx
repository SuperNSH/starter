import { Scroll, Storage, Text, View, appInfo, signal, token, type JSX, platform } from "nsh";
import { NavPage } from "nsh/base";
import { t } from "nsh/i18n";
import { newId } from "../services/id";
import { storageError } from "../services/error";
import { FIRST_RUN_KEY, load as loadConfig, save as saveConfig } from "../store/config";
import * as errors from "../store/errors";
import * as eventBus from "../store/eventBus";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Field";
import { hugOnDesktop } from "../ui/Style";
import * as design from "../ui/Design";

export function isDone(): Promise<boolean> {
  return Storage.getItem(FIRST_RUN_KEY).then((marker) => marker !== null);
}

export async function complete(): Promise<void> {
  await Storage.setItem(FIRST_RUN_KEY, newId("first-run"));
  eventBus.publish(eventBus.TOPIC_FIRST_RUN, "completed");
}

function FirstRunHeader(props: { title: string }): JSX.Element {
  return (
    <View
      class="flex-row items-center"
      style={{ height: design.height.firstRunHeader, paddingHorizontal: design.space.firstRun.side, backgroundColor: token("background") }}
    >
      <Text role="header" class={platform.desktop ? "text-[13px] font-semibold" : "text-[17px] font-semibold"} style={{ color: token("foreground") }}>
        {props.title}
      </Text>
    </View>
  );
}

export function FirstRunPage(props: { onComplete: () => void }): JSX.Element {
  const name = signal("");
  const title = t("shell.first_run.title");
  const getStarted = async () => {
    const displayName = name().trim();
    const config = loadConfig();
    saveConfig(displayName === "" ? config : { ...config, displayName });
    try {
      await complete();
      props.onComplete();
    } catch (error) {
      errors.reportError(storageError(error));
    }
  };
  return (
    <NavPage title={title} header={<FirstRunHeader title={title} />} style={{ backgroundColor: token("background") }}>
      <Scroll class="flex-1">
        <View class="flex-1" style={{ padding: design.space.firstRun.body, justifyContent: "center", gap: design.space.firstRun.body }}>
          <View class="gap-2">
            <Text class="text-xl font-semibold" style={{ color: token("foreground") }}>
              {t("shell.first_run.welcome", { name: appInfo().name ?? "" })}
            </Text>
            <Text class="text-sm" style={{ color: token("muted-foreground") }}>
              {t("shell.first_run.body")}
            </Text>
          </View>
          <View class="gap-2">
            <Text class="text-sm" style={{ color: token("foreground") }}>
              {t("shell.first_run.name")}
            </Text>
            <TextField
              value={name()}
              onChange={(text) => name.set(text)}
              placeholder={t("shell.first_run.placeholder")}
              testID="first-run-name"
              autoCapitalize="words"
            />
          </View>
          <Button class={hugOnDesktop()} onPress={() => void getStarted()}>{t("shell.first_run.start")}</Button>
        </View>
      </Scroll>
    </NavPage>
  );
}
