import { View, computed } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { IconSvgButton } from "../../ui/Button";
import { lucide, MINUS, PLUS } from "../../ui/Icons";
import { SegmentedLabels } from "../../ui/Segmented";
import { ToggleControl, ToolbarBar, ToolbarDivider, ToolbarGroupOf } from "../../ui/Tabs";
import { Label } from "../../ui/Text";
import { zoomLabel } from "./perf";
import type { Stage } from "./state";
import { ZOOM_STEP } from "./state";
import * as design from "../../ui/Design";

const FIT = lucide('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>');
const HOME = lucide('<circle cx="12" cy="12" r="10"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>');
const ADD = lucide('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>');
const TRASH = lucide('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>');

const ONE_LINE = 900;

function Divider(props: { wide: () => boolean }): JSX.Element {
  return (
    <If when={props.wide()}>
      <ToolbarDivider />
    </If>
  );
}

export function Toolbar(props: { stage: Stage }): JSX.Element {
  const stage = props.stage;
  const wide = () => stage.view()[0] >= ONE_LINE;
  const hasSelection = computed(() => stage.selection().length > 0);
  return (
    <View class="flex-row py-2" style={{ paddingHorizontal: design.sized(design.space.page) }}>
      <ToolbarBar class="w-full flex-wrap">
        <SegmentedLabels selected={() => stage.sizeIx()} labels={["1k", "5k", "20k"]} onSelect={(ix) => stage.setSize(ix)} />
        <Divider wide={wide} />
        <ToolbarGroupOf>
          <IconSvgButton svg={MINUS} name="Zoom out" onPress={() => stage.zoomBy(1 / ZOOM_STEP)} />
          <Label testID="ic-zoom" class="min-w-12 text-center">
            {zoomLabel(stage.camera().zoom)}
          </Label>
          <IconSvgButton svg={PLUS} name="Zoom in" onPress={() => stage.zoomBy(ZOOM_STEP)} />
          <IconSvgButton svg={FIT} name="Fit all" onPress={() => stage.fit()} />
          <IconSvgButton svg={HOME} name="Reset view" onPress={() => stage.reset()} />
        </ToolbarGroupOf>
        <Divider wide={wide} />
        <SegmentedLabels
          selected={() => (stage.tool() === "select" ? 1 : 0)}
          labels={[t("infinite_canvas.tool.pan"), t("infinite_canvas.tool.select")]}
          onSelect={(ix) => stage.setTool(ix === 1 ? "select" : "pan")}
        />
        <Divider wide={wide} />
        <ToolbarGroupOf>
          <IconSvgButton svg={ADD} name="Add note" onPress={() => stage.addCentered()} />
          <IconSvgButton svg={TRASH} name="Delete selected" disabled={!hasSelection()} onPress={() => stage.deleteSelection()} />
        </ToolbarGroupOf>
        <Divider wide={wide} />
        <ToolbarGroupOf>
          <Button variant="ghost" size="small" onPress={() => stage.flyToRandom()}>
            {t("infinite_canvas.random_note")}
          </Button>
          <Button variant="ghost" size="small" onPress={() => stage.nextCluster()}>
            {t("infinite_canvas.next_cluster")}
          </Button>
          <ToggleControl pressed={() => stage.hud()} onChange={(on) => stage.setHud(on)}>
            {t("infinite_canvas.hud.toggle")}
          </ToggleControl>
        </ToolbarGroupOf>
      </ToolbarBar>
    </View>
  );
}
