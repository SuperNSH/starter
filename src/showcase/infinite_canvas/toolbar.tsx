import { Text, View, computed } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { IconSvgButton } from "../../ui/Button";
import { lucide } from "../../ui/Icons";
import { TabBar, ToggleControl, ToolbarBar, ToolbarDivider, ToolbarGroupOf } from "../../ui/Tabs";
import { zoomLabel } from "./perf";
import type { Stage } from "./state";
import { ZOOM_STEP } from "./state";

const MINUS = lucide('<path d="M5 12h14"/>');
const PLUS = lucide('<path d="M5 12h14"/><path d="M12 5v14"/>');
const FIT = lucide('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>');
const HOME = lucide('<circle cx="12" cy="12" r="10"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>');
const ADD = lucide('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>');
const TRASH = lucide('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>');

export function Toolbar(props: { stage: Stage }): JSX.Element {
  const stage = props.stage;
  const hasSelection = computed(() => stage.selection().length > 0);
  return (
    <View class="flex-row px-3 py-1.5">
      <ToolbarBar>
        <TabBar selected={() => stage.sizeIx()} labels={["1k", "5k", "20k"]} onSelect={(ix) => stage.setSize(ix)} />
        <ToolbarDivider />
        <ToolbarGroupOf>
          <IconSvgButton svg={MINUS} name="Zoom out" onPress={() => stage.zoomBy(1 / ZOOM_STEP)} />
          <Text testID="ic-zoom" class="min-w-10 text-center text-xs text-foreground">
            {zoomLabel(stage.camera().zoom)}
          </Text>
          <IconSvgButton svg={PLUS} name="Zoom in" onPress={() => stage.zoomBy(ZOOM_STEP)} />
          <IconSvgButton svg={FIT} name="Fit all" onPress={() => stage.fit()} />
          <IconSvgButton svg={HOME} name="Reset view" onPress={() => stage.reset()} />
        </ToolbarGroupOf>
        <ToolbarDivider />
        <TabBar
          selected={() => (stage.tool() === "select" ? 1 : 0)}
          labels={["Pan", "Select"]}
          onSelect={(ix) => stage.setTool(ix === 1 ? "select" : "pan")}
        />
        <ToolbarDivider />
        <ToolbarGroupOf>
          <IconSvgButton svg={ADD} name="Add note" onPress={() => stage.addCentered()} />
          <IconSvgButton svg={TRASH} name="Delete selected" disabled={!hasSelection()} onPress={() => stage.deleteSelection()} />
        </ToolbarGroupOf>
        <ToolbarDivider />
        <ToolbarGroupOf>
          <Button variant="ghost" size="small" onPress={() => stage.flyToRandom()}>
            {t("infinite_canvas.random_note")}
          </Button>
          <Button variant="ghost" size="small" onPress={() => stage.nextCluster()}>
            {t("infinite_canvas.next_cluster")}
          </Button>
          <ToggleControl pressed={() => stage.hud()} onChange={(on) => stage.setHud(on)}>
            <Text class="text-xs">HUD</Text>
          </ToggleControl>
        </ToolbarGroupOf>
      </ToolbarBar>
    </View>
  );
}
