import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll } from "../../../ui/Layout";
import { PageIntro } from "../../../ui/Text";
import { Framed } from "./common";
import * as design from "../../../ui/Design";
import { AlertSection, DialogSection } from "./dialog";
import { EditorSection, DiffSection, TextSection } from "./code";
import { DockSection } from "./dock";
import { HoverSection, TooltipSection } from "./hovering";
import { PanelsSection } from "./panels";
import { ContextSection, MenuSection, PopoverSection } from "./menus";
import { SheetSection } from "./sheet";
import { ToastsSection } from "./toasts";

export function OverlaysPage(): JSX.Element {
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0} testID="overlays-scroll">
        <PageBody style={{ maxWidth: design.showcase.pageMax }}>
          <PageIntro summary={t("overlays.intro")} />
          <Framed title="overlays.dialog.title">
            <DialogSection />
          </Framed>
          <Framed title="overlays.alert.title">
            <AlertSection />
          </Framed>
          <Framed title="overlays.sheet.title">
            <SheetSection />
          </Framed>
          <Framed title="overlays.popover.title">
            <PopoverSection />
          </Framed>
          <Framed title="overlays.menu.title">
            <MenuSection />
          </Framed>
          <Framed title="overlays.context.title">
            <ContextSection />
          </Framed>
          <Framed title="overlays.hover.title">
            <HoverSection />
          </Framed>
          <Framed title="overlays.tooltip.title">
            <TooltipSection />
          </Framed>
          <Framed title="overlays.toasts.title">
            <ToastsSection />
          </Framed>
          <Framed title="overlays.dock.title">
            <DockSection />
          </Framed>
          <Framed title="overlays.panels.title">
            <PanelsSection />
          </Framed>
          <Framed title="overlays.editor.title">
            <EditorSection />
          </Framed>
          <Framed title="overlays.diff.title">
            <DiffSection />
          </Framed>
          <Framed title="overlays.text_view.title">
            <TextSection />
          </Framed>
        </PageBody>
      </PageScroll>
    </View>
  );
}
