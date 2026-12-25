import { signal, View } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { AdjustPanel, FilePanel, HistoryPanel } from "./panels";
import { Stage } from "./stage";
import { Readout, Toolbar } from "./toolbar";
import { createEditor } from "./state";
import * as design from "../../ui/Design";

const SIDE_PANEL = 340;

export function ImageEditorPage() {
  const ed = createEditor();
  const width = signal(0);
  const wide = () => width() >= design.layout.splitFrom;
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={t("image_editor.summary")} />
          <View
            class={wide() ? "w-full flex-row items-start gap-6" : "w-full flex-col gap-6"}
            onLayout={(e) => width.set(e.bounds.size.width)}
          >
            <View class={wide() ? "flex-1 min-w-0 gap-3" : "w-full gap-3"}>
              <Toolbar ed={ed} />
              <Stage ed={ed} />
              <Readout ed={ed} />
            </View>
            <View testID="editor-side" class="gap-6" style={{ width: wide() ? SIDE_PANEL : "100%" }}>
              <AdjustPanel ed={ed} />
              <HistoryPanel ed={ed} />
              <FilePanel ed={ed} />
            </View>
          </View>
        </PageBody>
      </PageScroll>
    </View>
  );
}
