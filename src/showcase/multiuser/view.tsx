import { effect, signal, View, windowSize } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Columns, Stack } from "../../ui/Columns";
import * as design from "../../ui/Design";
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

const SIDE_PANEL = 340;
const BOARD_MIN = 420;
const BOARD_CHROME = 340;

export function MultiuserPage(): JSX.Element {
  const state = createMultiuser();
  const width = signal(0);
  const wide = () => width() >= design.layout.splitFrom;
  const boardHeight = () => (wide() ? Math.max(BOARD_MIN, windowSize().height - BOARD_CHROME) : BOARD_MIN);
  effect(() => {
    const id = setInterval(() => state.tick(), TICK_MS);
    return () => clearInterval(id);
  });
  return (
    <View class="flex-1 bg-background text-foreground">
      <PageScroll top={0} testID="mu-scroll">
        <PageBody>
          <PageIntro summary={t("multiuser.summary")} />
          <View
            class={wide() ? "w-full flex-row items-start gap-6" : "w-full flex-col gap-6"}
            onLayout={(e) => width.set(e.bounds.size.width)}
          >
            <View testID="mu-main" class={wide() ? "flex-1 min-w-0 flex-col gap-3" : "w-full flex-col gap-3"}>
              <ToolBar state={state} />
              <Board state={state} height={boardHeight()} />
              <StatusLines state={state} />
            </View>
            <View testID="mu-side" class="flex-col gap-6" style={{ width: wide() ? SIDE_PANEL : "100%" }}>
              <Presence state={state} />
              <Inspector state={state} />
              <ConflictPanel state={state} />
            </View>
          </View>
          <Columns>
            <Stack>
              <LivePanel state={state} />
              <NetworkPanel state={state} />
            </Stack>
            <Stack>
              <ReplicasPanel state={state} />
              <Section title={t("multiuser.op_log")}>
                <OpLog state={state} />
              </Section>
            </Stack>
          </Columns>
        </PageBody>
      </PageScroll>
    </View>
  );
}
