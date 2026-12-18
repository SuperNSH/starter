import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { PageBody, PageScroll, pageBottom, pageTop } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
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
      <PageScroll top={pageTop()}>
        <PageBody>
          <PageIntro heading={t("canvas.title")} summary={t("canvas.summary")} />
          <Sketch />
          <FrameLoop />
          <Charts />
          <ShaderDemo />
          <SvgDemo />
          <Media />
          <Messaging />
          <WorldBoard />
          <ShapeEditing />
          <BezierEditor />
          <NodeGraph />
          <ParticleField />
          <TextOnCanvas />
          <ImageOnCanvas />
          <SharedBoard />
          <View style={{ height: pageBottom(0) }} />
        </PageBody>
      </PageScroll>
    </View>
  );
}
