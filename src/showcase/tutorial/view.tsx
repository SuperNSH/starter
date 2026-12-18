import { View, cleanup, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import * as config from "../../store/config";
import { Dashboard } from "./dashboard";
import { Overlay } from "./overlay";
import { measure, optedOut, progress, refs, setOptedOut, size, spot, start, startUnlessOptedOut } from "./state";

export function TutorialPage(): JSX.Element {
  const started = signal(false);
  optedOut.set(config.peek().tutorialDismissed);
  cleanup(() => {
    progress.set(null);
    spot.set(null);
  });
  return (
    <View
      class="flex-1 bg-background"
      ref={(node) => {
        refs.root = node;
      }}
      onLayout={(e) => {
        size.set({ w: e.bounds.size.width, h: e.bounds.size.height });
        if (!started()) {
          started.set(true);
          startUnlessOptedOut();
        }
        measure();
      }}
    >
      <PageScroll top={0} testID="tutorial-page" disabled={progress() !== null} accessibilityElementsHidden={progress() !== null} onScroll={() => measure()}>
        <PageBody>
          <PageIntro heading={t("tutorial.title")} summary={t("tutorial.summary")} />
          <View class="flex-row">
            <Button variant="primary" name="Take the tour" onPress={start}>
              {t("tutorial.take")}
            </Button>
          </View>
          <Dashboard />
        </PageBody>
      </PageScroll>
      <Overlay />
    </View>
  );
}
