import { View } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { AdjustPanel, FilePanel, HistoryPanel } from "./panels";
import { Stage } from "./stage";
import { Readout, Toolbar } from "./toolbar";
import { createEditor } from "./state";

export function ImageEditorPage() {
  const ed = createEditor();
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro heading={t("image_editor.title")} summary={t("image_editor.summary")} />
          <View class="flex-row flex-wrap items-start gap-4">
            <View class="gap-3" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 520, minWidth: 0 }}>
              <Toolbar ed={ed} />
              <Stage ed={ed} />
              <Readout ed={ed} />
            </View>
            <View class="gap-4" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0 }}>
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
