import { Image, platform, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Native } from "starter-native";
import backdrop from "../../../assets/canvas/photo.png";
import { Badge } from "../../ui/Layout";
import type { BadgeTone } from "../../ui/Layout";
import { nativeFor } from "../../ui/Mix";
import type { MixControl } from "../../ui/Mix";
import { Code, Muted, SectionTitle } from "../../ui/Text";

export function OverPhoto(props: { children: JSX.Element }): JSX.Element {
  return (
    <View class="w-full h-[220px] rounded-lg overflow-hidden">
      <Image src={backdrop} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, objectFit: "cover" }} />
      <View class="absolute inset-0 p-4 flex-col justify-between">{props.children}</View>
    </View>
  );
}

function Column(props: { tag: string; tone: BadgeTone; chosen: boolean; testID: string; children: JSX.Element }): JSX.Element {
  return (
    <View testID={props.testID} class="flex-1 min-w-[260px] flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <View class="flex-row gap-2">
        <Badge tone={props.tone}>{props.tag}</Badge>
        <If when={props.chosen}>
          <Badge tone="success" testID={`${props.testID}-default`}>{t("native_vs_app.starter_default")}</Badge>
        </If>
      </View>
      {props.children}
    </View>
  );
}

export interface CompareProps {
  title: string;
  advice: string;
  app: JSX.Element;
  native: () => JSX.Element;
  systemHere?: boolean;
  android?: boolean;
  starter?: "app" | MixControl;
  id?: string;
  readout: () => string;
}

function systemControls(): boolean {
  return Native.onMacOs() || Native.onIos();
}

function systemChosen(starter: CompareProps["starter"]): boolean {
  return starter !== undefined && starter !== "app" && nativeFor(starter);
}

export function Compare(props: CompareProps): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <SectionTitle>{props.title}</SectionTitle>
      <Muted>{props.advice}</Muted>
      <View class="flex-row flex-wrap gap-3">
        <Column tag={t("native_vs_app.app")} tone="neutral" chosen={props.starter !== undefined && !systemChosen(props.starter)} testID={`compare-${props.id ?? "row"}-app`}>
          {props.app}
        </Column>
        <If when={props.systemHere ?? (systemControls() || (props.android === true && platform.os === "android"))}>
          {() => (
            <Column tag={t("native_vs_app.system")} tone="primary" chosen={systemChosen(props.starter)} testID={`compare-${props.id ?? "row"}-system`}>
              {props.native()}
            </Column>
          )}
        </If>
      </View>
      <Code>{props.readout()}</Code>
    </View>
  );
}
