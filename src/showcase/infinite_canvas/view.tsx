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
  const side = design.sized(design.space.page);
  const editorWidth = computed(() => Math.min(340, Math.max(160, stage.view()[0] - frameFor(stage.view()[0])[0] - 2 * side - design.space.md)));
  const headerRoom = PageTopRoom();
  const nothingSelected = (): boolean => stage.selection().length === 0;

  return (
    <View class="flex-1 bg-background" style={{ paddingTop: headerRoom() }}>
      <Toolbar stage={stage} />
      <View class="flex-1 overflow-hidden bg-muted">
        <Board stage={stage} />
        <If when={stage.hud()}>
          <View class="absolute top-3" style={{ left: side }}>
            <Hud stage={stage} counts={counts} frames={frames} />
          </View>
        </If>
        <View class="absolute" style={{ right: side, bottom: pageBottom(design.space.md) }}>
          <Minimap stage={stage} frame={mapFrame} />
        </View>
        <If when={!nothingSelected()}>
          <View class="absolute" style={{ left: side, bottom: pageBottom(design.space.md) }}>
            <Editor stage={stage} width={editorWidth} />
          </View>
        </If>
        <If when={nothingSelected() && wide()}>
          <View class="absolute flex-row" style={{ left: side, right: mapFrame()[0] + side + design.space.md, bottom: pageBottom(design.space.md) }}>
            <Hint />
          </View>
        </If>
      </View>
    </View>
  );
}
