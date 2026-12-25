import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Stage } from "../../../ui/Layout";
import { ResizablePanelOf, ResizablePanels } from "../../../ui/Resizable";
import { Caption as SmallText, RowLabel } from "../../../ui/Text";
import { sayWith, type Said } from "../said";
import { SaidLine } from "./common";

const MIN = 120;
const MAX = 560;
const STEP = 40;

function Lane(props: { title: TranslationKey; note: TranslationKey }): JSX.Element {
  return (
    <Stage class="min-h-0 flex-1 flex-col gap-1 p-4">
      <RowLabel>{t(props.title)}</RowLabel>
      <SmallText>{t(props.note)}</SmallText>
    </Stage>
  );
}

export function PanelsSection(): JSX.Element {
  const sizes = signal<number[]>([200, 0]);
  const status = signal<Said>(sayWith("overlays.panels.start", String(STEP)));
  const step = (delta: number) => {
    const next = Math.min(MAX, Math.max(MIN, sizes()[0] + delta));
    sizes.set([next, sizes()[1]]);
    status.set(sayWith("overlays.panels.first_at", String(Math.trunc(next))));
  };
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="outline" disabled={sizes()[0] >= MAX} onPress={() => step(STEP)}>
          {t("overlays.panels.wider")}
        </Button>
        <Button variant="outline" disabled={sizes()[0] <= MIN} onPress={() => step(-STEP)}>
          {t("overlays.panels.narrower")}
        </Button>
      </View>
      <ResizablePanels
        axis="horizontal"
        sizes={sizes}
        style={{ height: 260 }}
        handleAccessibilityLabel="Resize the panels"
        onResize={(next) => status.set(sayWith("overlays.panels.resized", next.map((size) => String(Math.trunc(size))).join(", ")))}
      >
        <ResizablePanelOf size={sizes()[0]} minSize={MIN} maxSize={MAX}>
          <Lane title="overlays.panels.explorer" note="overlays.panels.explorer_note" />
        </ResizablePanelOf>
        <ResizablePanelOf minSize={0}>
          <Lane title="overlays.panels.viewer" note="overlays.panels.viewer_note" />
        </ResizablePanelOf>
      </ResizablePanels>
      <SaidLine note={status} />
    </View>
  );
}
