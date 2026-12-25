import { split, token, View } from "nsh";
import type { JSX, ViewProps } from "nsh";
import { Body, Caption } from "./Text";
import * as design from "./Design";

export interface HintLineProps {
  hint: string;
  testID?: string;
}

export function HintLine(props: HintLineProps): JSX.Element {
  return (
    <If when={props.hint.length > 0}>
      <Caption testID={props.testID}>{props.hint}</Caption>
    </If>
  );
}

export interface ErrorLineProps {
  error: string | null;
  testID?: string;
}

export function ErrorLine(props: ErrorLineProps): JSX.Element {
  return (
    <If when={props.error !== null && props.error !== undefined}>
      <Body testID={props.testID} style={{ color: token("destructive") }}>
        {props.error ?? ""}
      </Body>
    </If>
  );
}

export interface MessageBannerProps extends ViewProps {
  message: string;
  tone: string;
}

const BANNER_OWN = ["message", "tone", "children"] as const;

export function MessageBanner(props: MessageBannerProps): JSX.Element {
  const [own, rest] = split(props, BANNER_OWN);
  return (
    <View {...rest} class="flex-row items-center gap-2 rounded-(--radius-control) px-3 py-2" style={[{ borderWidth: design.border.hairline, borderStyle: "solid", borderColor: own.tone }, rest.style]}>
      <Body style={{ color: own.tone }}>
        {own.message}
      </Body>
    </View>
  );
}
