import { effect, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll, Section } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { Board } from "./board";
import { ConflictPanel } from "./conflict";
import { LivePanel } from "./live_panel";
import { OpLog } from "./log";
import { NetworkPanel } from "./network";
import { Presence } from "./presence";
import { ReplicasPanel } from "./replicas";
import { Inspector, StatusLines, ToolBar } from "./toolbar";
import { TICK_MS } from "./session";
import { createMultiuser } from "./state";

export function MultiuserPage(): JSX.Element {
  const state = createMultiuser();
  effect(() => {
    const id = setInterval(() => state.tick(), TICK_MS);
    return () => clearInterval(id);
  });
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="mu-scroll">
        <PageBody class="max-w-[1100px]">
          <PageIntro heading={<Text>{t("multiuser.title")}</Text>} summary={<Text>{t("multiuser.summary")}</Text>} />
          <Presence state={state} />
          <View class="flex-col gap-3">
            <ToolBar state={state} />
            <Board state={state} height={420} />
            <StatusLines state={state} />
            <Inspector state={state} />
          </View>
          <LivePanel state={state} />
          <ConflictPanel state={state} />
          <View class="flex-row flex-wrap gap-4">
            <View class="flex-1 min-w-[300px]">
              <NetworkPanel state={state} />
            </View>
            <View class="flex-1 min-w-[300px]">
              <ReplicasPanel state={state} />
            </View>
          </View>
          <Section title={t("multiuser.op_log")}>
            <OpLog state={state} />
          </Section>
        </PageBody>
      </PageScroll>
    </View>
  );
}
