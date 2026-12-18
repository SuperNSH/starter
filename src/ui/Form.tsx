import { Input } from "nsh/base";
import type { InputProps } from "nsh/base";
import { platform, split, Text, token, View } from "nsh";
import type { InputStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { focusRing } from "./Button";
import { Label, Muted } from "./Text";

export type FieldLabelProps = ViewProps;

export function FieldLabel(props: FieldLabelProps): JSX.Element {
  return (
    <View {...props}>
      <Label class={props.class}>{props.children}</Label>
    </View>
  );
}

export interface HintLineProps {
  hint: string;
  testID?: string;
}

export function HintLine(props: HintLineProps): JSX.Element {
  return (
    <If when={props.hint.length > 0}>
      <Muted testID={props.testID}>{props.hint}</Muted>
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
      <Text testID={props.testID} class="text-sm text-destructive">
        {props.error ?? ""}
      </Text>
    </If>
  );
}

export interface InputShellProps extends InputProps {
  failed?: boolean;
}

function shell(failed: boolean): InputStyle {
  return {
    minHeight: platform.desktop ? 36 : 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: token("foreground"),
    borderRadius: token("radius"),
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: failed ? token("destructive") : token("input"),
    backgroundColor: token("background"),
    placeholderColor: token("muted-foreground"),
    caretColor: token("foreground"),
  };
}

function shellFocus(failed: boolean): InputStyle {
  return { borderColor: failed ? token("destructive") : token("ring"), ...focusRing() };
}

export function InputShell(props: InputShellProps): JSX.Element {
  return (
    <Input
      {...props}
      class="transition-colors"
      style={[shell(props.failed ?? false), props.style]}
      focusStyle={[shellFocus(props.failed ?? false), props.focusStyle]}
    />
  );
}

export interface MessageBannerProps extends ViewProps {
  message: string;
  tone: string;
}

const BANNER_OWN = ["message", "tone", "children"] as const;

export function MessageBanner(props: MessageBannerProps): JSX.Element {
  const [own, rest] = split(props, BANNER_OWN);
  const border: ViewStyle = { borderWidth: 1, borderStyle: "solid", borderColor: own.tone };
  return (
    <View {...rest} class="flex-row items-center gap-2 rounded-(--radius) bg-muted px-3 py-2" style={[border, rest.style]}>
      <Text class="text-sm" style={{ color: own.tone }}>
        {own.message}
      </Text>
    </View>
  );
}
