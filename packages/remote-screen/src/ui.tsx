import { type Accessor, type JSX, platform, Text, View } from "nsh";
import { Button as BaseButton, Input } from "nsh/base";
import { type AnyFieldApi, inputProps } from "nsh-form";

const touch = !platform.desktop;
const CONTROL_HEIGHT = touch ? 46 : 34;
const ROW_HEIGHT = 44;
const FIELD_BLOCK = touch ? 8 : 4;
const CONTROL_TEXT = touch ? "text-base" : "text-sm";
const HUG = touch ? "" : "self-start";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const variants = {
  primary: "bg-primary hover:opacity-90 active:opacity-80",
  outline: "border border-border bg-background hover:bg-foreground/6 active:bg-foreground/12",
  danger: "bg-destructive hover:opacity-90 active:opacity-80",
};

const labels = {
  primary: "text-primary-foreground",
  outline: "text-foreground",
  danger: "text-destructive-foreground",
};

export function Button(props: {
  label: string;
  variant?: keyof typeof variants;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const variant = () => props.variant ?? "primary";
  return (
    <BaseButton
      disabled={props.disabled}
      onPress={props.onPress}
      accessibilityLabel={props.label}
      class={`${HUG} flex-row items-center justify-center gap-2 rounded-(--radius-control) px-4 transition-colors disabled:opacity-50 ${FOCUS} ${variants[variant()]}`}
      style={{ minHeight: CONTROL_HEIGHT }}
    >
      <Text class={`font-medium ${CONTROL_TEXT} ${labels[variant()]}`}>{props.label}</Text>
    </BaseButton>
  );
}

export function TextField(props: { label: string; placeholder: string; field: Accessor<AnyFieldApi> }) {
  return (
    <View class="gap-2">
      <Text class="text-xs font-medium text-foreground">{props.label}</Text>
      <Input
        testID={props.field().name}
        placeholder={props.placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        class={`rounded-(--radius-control) border border-input bg-background px-3 text-foreground transition-colors placeholder:text-placeholder ${CONTROL_TEXT} ${FOCUS}`}
        style={{ minHeight: CONTROL_HEIGHT, paddingVertical: FIELD_BLOCK }}
        {...inputProps(props.field)}
      />
      <If when={props.field().state.meta.errors[0] as string | undefined}>
        {(message) => <Problem>{message()}</Problem>}
      </If>
    </View>
  );
}

export function Section(props: { title: string; children?: JSX.Element }) {
  return (
    <View class="gap-3">
      <Text class="text-base font-semibold text-foreground" role="header">
        {props.title}
      </Text>
      {props.children}
    </View>
  );
}

export function Card(props: { children?: JSX.Element }) {
  return (
    <View class="gap-3 rounded-(--radius-card) border border-border bg-card p-4">{props.children}</View>
  );
}

export function Row(props: { label: string; value: string }) {
  return (
    <View class="flex-row items-center justify-between gap-3 border-b border-border" style={{ minHeight: ROW_HEIGHT }}>
      <Text class={`font-medium text-foreground ${CONTROL_TEXT}`}>{props.label}</Text>
      <Text class="text-sm text-muted-foreground">{props.value}</Text>
    </View>
  );
}

export function Muted(props: { children?: JSX.Element }) {
  return <Text class="text-sm text-muted-foreground">{props.children}</Text>;
}

export function Body(props: { children?: JSX.Element }) {
  return <Text class="text-sm text-foreground">{props.children}</Text>;
}

export function Problem(props: { children?: JSX.Element }) {
  return <Text class="text-sm text-destructive">{props.children}</Text>;
}
