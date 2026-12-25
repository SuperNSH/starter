import { Scroll, Storage, View, appInfo, safeArea, signal, token, type JSX } from "nsh";
import { titleBar as titleBarArea } from "nsh/desktop";
import { t } from "nsh/i18n";
import { newId } from "../services/id";
import { storageError } from "../services/error";
import { FIRST_RUN_KEY, load as loadConfig, save as saveConfig } from "../store/config";
import * as errors from "../store/errors";
import * as eventBus from "../store/eventBus";
import { BrandMark } from "../ui/BrandMark";
import { Button } from "../ui/Button";
import { Field, TextField } from "../ui/Field";
import { hugOnDesktop } from "../ui/Style";
import { HeaderTitle, Title } from "../ui/Text";
import * as design from "../ui/Design";

export function isDone(): Promise<boolean> {
  return Storage.getItem(FIRST_RUN_KEY).then((marker) => marker !== null);
}

export async function complete(): Promise<void> {
  await Storage.setItem(FIRST_RUN_KEY, newId("first-run"));
  eventBus.publish(eventBus.TOPIC_FIRST_RUN, "completed");
}

function side(): number {
  return design.sized(design.space.page);
}

function FirstRunHeader(): JSX.Element {
  const width = signal(0);
  const lead = () => Math.max(titleBarArea().left + side(), Math.max(0, (width() - design.pages.signInWidth) / 2) + side() + safeArea().left);
  return (
    <View
      class="flex-row items-center"
      style={{
        height: design.height.titleBar + safeArea().top,
        paddingTop: safeArea().top,
        paddingLeft: lead(),
        paddingRight: side(),
      }}
      desktop={{ windowDrag: true }}
      onLayout={(e) => width.set(e.bounds.size.width)}
    >
      <HeaderTitle role="header">{t("shell.first_run.title")}</HeaderTitle>
    </View>
  );
}

export function FirstRunPage(props: { onComplete: () => void }): JSX.Element {
  const name = signal("");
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
    <View testID="first-run" class="flex-1 flex-col" style={{ backgroundColor: token("background") }}>
      <FirstRunHeader />
      <Scroll class="flex-1">
        <View
          class="w-full self-center"
          style={{
            maxWidth: design.pages.signInWidth,
            paddingVertical: design.space.xl,
            paddingLeft: side() + safeArea().left,
            paddingRight: side() + safeArea().right,
            gap: design.space.xl,
          }}
        >
          <View class="gap-3">
            <BrandMark size={design.height.bar} />
            <Title>{t("shell.first_run.welcome", { name: appInfo().name ?? "" })}</Title>
          </View>
          <Field label={t("shell.first_run.name")}>
            <TextField
              value={name()}
              onChange={(text) => name.set(text)}
              placeholder={t("shell.first_run.placeholder")}
              testID="first-run-name"
              autoCapitalize="words"
            />
          </Field>
          <Button class={hugOnDesktop()} onPress={() => void getStarted()}>{t("shell.first_run.start")}</Button>
        </View>
      </Scroll>
    </View>
  );
}
