import { effect, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { System } from "starter-native";
import { simulatedForProcess } from "../../services/system";
import { Columns, Stack } from "../../ui/Columns";
import { PageBody, PageScroll, Section } from "../../ui/Layout";
import { Caption, PageIntro } from "../../ui/Text";
import { loadBoard } from "./catalog";
import { WidgetBoard } from "./board";
import { ControlsPanel } from "./controls";
import { FloatersSection } from "./floaters";
import { MenuBarPreview } from "./menubar";
import { platformSource } from "./platform";
import { bluetoothRemembered, createSystemModel, type SystemModel } from "./state";
import { Simulated, words, type SystemSource } from "./source";

function startSystem(): SystemModel {
  const source: SystemSource = platformSource() ?? new Simulated();
  const live = !simulatedForProcess() && System.METRICS_SUPPORTED;
  const sys = createSystemModel(source, live);
  if (live) effect(() => System.watchMetrics((sample) => sys.onSample(sample)));
  effect(() => {
    const timer = setInterval(() => sys.tick(), 1000);
    return () => clearInterval(timer);
  });
  void loadBoard().then((board) => sys.board.set(board));
  void bluetoothRemembered().then((on) => {
    if (on) sys.allow("bluetooth");
  });
  return sys;
}

export function SystemPage(): JSX.Element {
  const sys = startSystem();
  return (
    <View class="flex-1">
      <PageScroll top={0} testID="system-scroll">
        <PageBody>
          <PageIntro summary={t("system.summary")} />
          <Columns>
            <Stack testID="system-column-controls">
              <Section title={t("system.section.controls")}>
                <ControlsPanel sys={sys} />
                <Caption>{words(sys.source.note())}</Caption>
              </Section>
              <Section title={t("system.section.floaters")}>
                <FloatersSection sys={sys} />
              </Section>
            </Stack>
            <Stack testID="system-column-widgets">
              <Section title={t("system.section.widgets")}>
                <WidgetBoard sys={sys} />
              </Section>
              <Section title={t("system.section.menu_bar")}>
                <MenuBarPreview sys={sys} />
              </Section>
            </Stack>
          </Columns>
        </PageBody>
      </PageScroll>
    </View>
  );
}
