import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Columns, Stack } from "../../ui/Columns";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import * as design from "../../ui/Design";
import { Sketch } from "./sketch";
import { FrameLoop } from "./frame_loop";
import { Charts } from "./charts";
import { ShaderDemo } from "./shader";
import { SvgDemo } from "./svg";
import { Media } from "./media";
import { Messaging } from "./web";
import { WorldBoard } from "./world";
import { ShapeEditing } from "./shapes";
import { BezierEditor } from "./bezier";
import { NodeGraph } from "./graph";
import { ParticleField } from "./particles";
import { TextOnCanvas, ImageOnCanvas } from "./text_image";
import { SharedBoard } from "./collab";

export function CanvasPage(): JSX.Element {
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={t("canvas.summary")} />
          <Columns min={design.layout.listPane}>
            <Stack testID="canvas-left">
              <Sketch />
              <Charts />
              <Messaging />
              <ShapeEditing />
              <NodeGraph />
              <TextOnCanvas />
              <SharedBoard />
            </Stack>
            <Stack testID="canvas-right">
              <FrameLoop />
              <ShaderDemo />
              <Media />
              <SvgDemo />
              <WorldBoard />
              <BezierEditor />
              <ParticleField />
              <ImageOnCanvas />
            </Stack>
          </Columns>
        </PageBody>
      </PageScroll>
    </View>
  );
}
