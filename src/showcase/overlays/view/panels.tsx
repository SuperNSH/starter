import { ResizablePanel, ResizablePanelGroup } from "nsh/base";
import { Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { withAlpha } from "../../../ui/Tokens";
import { sayOf, sayWith, type Said } from "../said";
import { Caption, SaidLine } from "./common";
import * as design from "../../../ui/Design";

const MIN = 120;
const MAX = 560;
const STEP = 40;

function Lane(props: { title: TranslationKey; note: TranslationKey }): JSX.Element {
  return (
    <View
      class="min-h-0 flex-1 flex-col gap-1 overflow-hidden rounded-(--radius) p-4"
      style={{ backgroundColor: withAlpha(token("muted"), design.demo.mutedPane) }}
    >
      <Text class="text-sm font-semibold text-foreground">{t(props.title)}</Text>
      <Text class="text-xs text-muted-foreground">{t(props.note)}</Text>
    </View>
  );
}

export function PanelsSection(): JSX.Element {
  const sizes = signal<number[]>([200, 0]);
  const status = signal<Said>(sayOf("overlays.panels.start"));
  const step = (delta: number) => {
    const next = Math.min(MAX, Math.max(MIN, sizes()[0] + delta));
    sizes.set([next, sizes()[1]]);
    status.set(sayWith("overlays.panels.first_at", String(Math.trunc(next))));
  };
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="outline" onPress={() => step(STEP)}>
          {t("overlays.panels.wider")}
        </Button>
        <Button variant="outline" onPress={() => step(-STEP)}>
          {t("overlays.panels.narrower")}
        </Button>
      </View>
      <ResizablePanelGroup
        axis="horizontal"
        style={{ height: 260 }}
        handleAccessibilityLabel="Resize the panels"
        handleStyle={{ width: 5, borderRadius: design.radius.pill, backgroundColor: token("border") }}
        handleThumbStyle={{ height: 24, width: 3, borderRadius: design.radius.pill, backgroundColor: token("muted-foreground"), opacity: 0.5 }}
        onResize={(e) => {
          if (e.sizes.length > 0) sizes.set([e.sizes[0], sizes()[1]]);
          status.set(sayWith("overlays.panels.resized", e.sizes.map((size) => String(Math.trunc(size))).join(", ")));
        }}
      >
        <ResizablePanel size={sizes()[0]} minSize={MIN} maxSize={MAX} class="min-w-0 flex-col">
          <Lane title="overlays.panels.explorer" note="overlays.panels.explorer_note" />
        </ResizablePanel>
        <ResizablePanel class="min-w-0 flex-col">
          <Lane title="overlays.panels.viewer" note="overlays.panels.viewer_note" />
        </ResizablePanel>
      </ResizablePanelGroup>
      <Caption note="overlays.panels.note" />
      <SaidLine note={status} />
    </View>
  );
}
