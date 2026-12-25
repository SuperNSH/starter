import { ChoiceButton, Button } from "../../ui/Button";
import { Caption } from "../../ui/Text";
import { View, token } from "nsh";
import { t } from "nsh/i18n";
import { SwatchButton } from "../../ui/Swatches";
import { SliderRow } from "./widgets";
import { SWATCH_NAME, SWATCH_TOKEN, TOOLS, TOOL_NAME } from "./state";
import type { Editor, Tool } from "./state";
import { TOOL_KEY } from "./keys";
import { canRedo, canUndo, redo, undo, current } from "./history";
import * as design from "../../ui/Design";

function selectTool(ed: Editor, tool: Tool): void {
  ed.tool.set(tool);
  if (tool !== "crop") ed.crop.set(null);
  ed.status.set(t("image_editor.status.tool", { tool: t(TOOL_KEY[tool]) }));
}

function Tools(props: { ed: Editor }) {
  const { ed } = props;
  return (
    <View testID="editor-tools" class="flex-row flex-wrap items-center gap-2">
      {TOOLS.map((tool) => (
        <ChoiceButton name={TOOL_NAME[tool]} selected={ed.tool() === tool} onPress={() => selectTool(ed, tool)}>
          {t(TOOL_KEY[tool])}
        </ChoiceButton>
      ))}
    </View>
  );
}

function Ink(props: { ed: Editor }) {
  const { ed } = props;
  return (
    <View class="flex-row flex-wrap items-center gap-3">
      <View class="flex-row flex-wrap items-center gap-2" style={{ flexShrink: 1, minWidth: 0 }}>
        {SWATCH_NAME.map((name, i) => (
          <SwatchButton
            name={name}
            selected={ed.swatch() === i}
            color={token(SWATCH_TOKEN[i])}
            onPress={() => ed.swatch.set(i)}
          />
        ))}
      </View>
      <View style={{ flexGrow: 1, minWidth: 180, maxWidth: design.layout.fieldMin }}>
        <SliderRow name="Size" label={t("image_editor.size")} value={ed.size} min={1} max={40} />
      </View>
    </View>
  );
}

function Actions(props: { ed: Editor }) {
  const { ed } = props;
  return (
    <View class="flex-row flex-wrap items-center gap-2">
      <Button variant="outline" size="small" disabled={!canUndo(ed.history())} onPress={() => ed.travel(t("image_editor.undo"), undo)}>
        {t("image_editor.undo")}
      </Button>
      <Button variant="outline" size="small" disabled={!canRedo(ed.history())} onPress={() => ed.travel(t("image_editor.redo"), redo)}>
        {t("image_editor.redo")}
      </Button>
      <Button variant="outline" size="small" onPress={() => ed.transform(t("image_editor.rotate_left"), (i) => i.rotateCcw())}>
        {t("image_editor.rotate_left")}
      </Button>
      <Button variant="outline" size="small" onPress={() => ed.transform(t("image_editor.rotate_right"), (i) => i.rotateCw())}>
        {t("image_editor.rotate_right")}
      </Button>
      <Button variant="outline" size="small" onPress={() => ed.transform(t("image_editor.flip_horizontal"), (i) => i.flipH())}>
        {t("image_editor.flip_h")}
      </Button>
      <Button variant="outline" size="small" onPress={() => ed.transform(t("image_editor.flip_vertical"), (i) => i.flipV())}>
        {t("image_editor.flip_v")}
      </Button>
      <View class="flex-row flex-wrap items-center gap-2">
        <Button variant="outline" size="small" onPress={() => ed.zoomBy(1 / 1.25)}>
          {t("image_editor.zoom_out")}
        </Button>
        <Button variant="outline" size="small" onPress={() => ed.zoomBy(1.25)}>
          {t("image_editor.zoom_in")}
        </Button>
        <Button variant="outline" size="small" onPress={() => ed.fit()}>
          {t("image_editor.fit")}
        </Button>
      </View>
    </View>
  );
}

function cropHint(ed: Editor): string {
  const r = ed.crop();
  if (r !== null) return t("image_editor.crop_to", { w: r.w, h: r.h });
  return ed.tool() === "crop" ? t("image_editor.crop_hint") : "";
}

function CropBar(props: { ed: Editor }) {
  const { ed } = props;
  return (
    <View class="flex-row flex-wrap items-center gap-2">
      <Caption>{cropHint(ed)}</Caption>
      <Button variant="outline" size="small" disabled={ed.crop() === null} onPress={() => ed.applyCrop()}>
        {t("image_editor.apply_crop")}
      </Button>
      <Button variant="outline" size="small" disabled={ed.crop() === null} onPress={() => ed.crop.set(null)}>
        {t("image_editor.cancel_crop")}
      </Button>
    </View>
  );
}

export function Toolbar(props: { ed: Editor }) {
  const { ed } = props;
  return (
    <View class="gap-3">
      <Tools ed={ed} />
      <Ink ed={ed} />
      <Actions ed={ed} />
      <If when={ed.tool() === "crop" || ed.crop() !== null}>
        <CropBar ed={ed} />
      </If>
    </View>
  );
}

function readoutText(ed: Editor): string {
  const doc = current(ed.history());
  return t("image_editor.readout", { w: doc.width, h: doc.height, zoom: Math.round(ed.zoom() * 100) });
}

export function Readout(props: { ed: Editor }) {
  const { ed } = props;
  return (
    <View class="flex-row flex-wrap justify-between gap-2">
      <View testID="editor-size">
        <Caption>{readoutText(ed)}</Caption>
      </View>
      <View testID="editor-status">
        <Caption>{ed.status()}</Caption>
      </View>
    </View>
  );
}

