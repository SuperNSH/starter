import { Image, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import backdrop from "../../../assets/canvas/photo.png";
import { Badge } from "../../ui/Layout";
import type { BadgeTone } from "../../ui/Layout";
import { Code, Muted, SectionTitle } from "../../ui/Text";

export function OverPhoto(props: { children: JSX.Element }): JSX.Element {
  return (
    <View class="w-full h-[220px] rounded-lg overflow-hidden">
      <Image src={backdrop} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, objectFit: "cover" }} />
      <View class="absolute inset-0 p-4 flex-col justify-between">{props.children}</View>
    </View>
  );
}

function Column(props: { tag: string; tone: BadgeTone; children: JSX.Element }): JSX.Element {
  return (
    <View class="flex-1 min-w-[260px] flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <View class="flex-row">
        <Badge tone={props.tone}>{props.tag}</Badge>
      </View>
      {props.children}
    </View>
  );
}

export interface CompareProps {
  title: string;
  advice: string;
  app: JSX.Element;
  native: JSX.Element;
  readout: () => string;
}

export function Compare(props: CompareProps): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <SectionTitle>{props.title}</SectionTitle>
      <Muted>{props.advice}</Muted>
      <View class="flex-row flex-wrap gap-3">
        <Column tag={t("native_vs_app.app")} tone="neutral">
          {props.app}
        </Column>
        <Column tag={t("native_vs_app.system")} tone="primary">
          {props.native}
        </Column>
      </View>
      <Code>{props.readout()}</Code>
    </View>
  );
}
