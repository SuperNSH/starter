import { View, computed } from "nsh";
import type { JSX } from "nsh";
import { Board } from "./board";
import { Editor, Hint } from "./editor";
import { Hud } from "./hud";
import type { Counts } from "./hud";
import { Minimap } from "./minimap_view";
import { frameFor } from "./minimap";
import { Toolbar } from "./toolbar";
import { createStage } from "./state";
import { pageBottom, PageTopRoom } from "../../ui/Layout";
import { lodAt, visibleRect } from "../../store/viewport";
import * as design from "../../ui/Design";

export function InfiniteCanvasPage(): JSX.Element {
  const stage = createStage();
  const counts = computed<Counts>(() => {
    stage.rev();
    const cam = stage.camera();
    const b = stage.board();
    return { total: b.length, visible: b.within(visibleRect(cam, stage.view())).length, lod: lodAt(cam.zoom), zoom: cam.zoom };
  });
  let paints = 0;
  const frames = computed(() => {
    stage.rev();
    stage.camera();
    stage.view();
    stage.selection();
    stage.band();
    paints += 1;
    return paints;
  });
  const wide = computed(() => stage.view()[0] >= 600);
  const mapFrame = computed(() => frameFor(wide() ? 1024 : 390));
  const editorWidth = computed(() => Math.min(340, Math.max(160, stage.view()[0] - frameFor(stage.view()[0])[0] - 36)));
  const headerRoom = PageTopRoom();
  const nothingSelected = (): boolean => stage.selection().length === 0;

  return (
    <View class="flex-1 bg-background" style={{ paddingTop: headerRoom() }}>
      <Toolbar stage={stage} />
      <View class="flex-1 overflow-hidden bg-muted">
        <Board stage={stage} />
        <If when={stage.hud()}>
          <View class="absolute top-3 left-3">
            <Hud stage={stage} counts={counts} frames={frames} />
          </View>
        </If>
        <View class="absolute right-3" style={{ bottom: pageBottom(design.demo.overlayInset) }}>
          <Minimap stage={stage} frame={mapFrame} />
        </View>
        <If when={!nothingSelected()}>
          <View class="absolute left-3" style={{ bottom: pageBottom(design.demo.overlayInset) }}>
            <Editor stage={stage} width={editorWidth} />
          </View>
        </If>
        <If when={nothingSelected() && wide()}>
          <View class="absolute left-3" style={{ bottom: pageBottom(design.demo.overlayInset) }}>
            <Hint />
          </View>
        </If>
      </View>
    </View>
  );
}
