import { effect, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { System } from "starter-native";
import { simulatedForProcess } from "../../services/system";
import { PageBody, PageScroll, pageTop, Section } from "../../ui/Layout";
import { Muted, PageIntro } from "../../ui/Text";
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
      <PageScroll top={pageTop()} testID="system-scroll">
        <PageBody>
          <PageIntro heading={t("system.title")} summary={t("system.summary")} />
          <Section title={t("system.section.controls")}>
            <View class="flex-col gap-2">
              <Muted>{words(sys.source.note())}</Muted>
              <View style={{ maxWidth: 560 }}>
                <ControlsPanel sys={sys} />
              </View>
            </View>
          </Section>
          <Section title={t("system.section.widgets")}>
            <View class="flex-col gap-2">
              <Muted>{t("system.widgets_note")}</Muted>
              <WidgetBoard sys={sys} />
            </View>
          </Section>
          <Section title={t("system.section.floaters")}>
            <FloatersSection sys={sys} />
          </Section>
          <Section title={t("system.section.menu_bar")}>
            <View class="flex-col gap-2">
              <Muted>{t("system.menu_bar_note")}</Muted>
              <MenuBarPreview sys={sys} />
            </View>
          </Section>
        </PageBody>
      </PageScroll>
    </View>
  );
}
