import { Input } from "nsh/base";
import { Image, platform, split, Text, token, View } from "nsh";
import type { InputProps } from "nsh/base";
import type { InputStyle, JSX, ViewProps } from "nsh";
import { focusRing } from "./Button";
import { SEARCH, svgUri } from "./Icons";
import { Label } from "./Text";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

const MULTILINE_FLOOR = 96;

function frame(floor: number): InputStyle {
  return {
    minHeight: Math.max(floor, platform.desktop ? 36 : 44),
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: token("foreground"),
    borderRadius: token("radius"),
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: token("input"),
    backgroundColor: token("background"),
    placeholderColor: token("muted-foreground"),
    caretColor: token("foreground"),
  };
}

function focus(): InputStyle {
  return { borderColor: token("ring"), ...focusRing() };
}

const FRAME_CLASS = "transition-colors";

export interface FieldProps extends ViewProps {
  label: string;
}

const FIELD_OWN = ["label", "children"] as const;

export function Field(props: FieldProps): JSX.Element {
  const [own, rest] = split(props, FIELD_OWN);
  return (
    <View {...rest} class={classes("flex-col gap-1.5", rest.class)}>
      <Label>{own.label}</Label>
      {own.children}
    </View>
  );
}

export type TextFieldFrameProps = InputProps;

export function TextFieldFrame(props: TextFieldFrameProps): JSX.Element {
  return (
    <Input
      {...props}
      class={classes(FRAME_CLASS, props.class)}
      style={[frame(0), props.style]}
      focusStyle={[focus(), props.focusStyle]}
    />
  );
}

export function PasswordFieldFrame(props: TextFieldFrameProps): JSX.Element {
  return <TextFieldFrame {...props} masked autoCapitalize="none" autoCorrect={false} />;
}

export function MultilineFieldFrame(props: TextFieldFrameProps): JSX.Element {
  return <TextFieldFrame {...props} multiline autoCapitalize="sentences" style={[frame(MULTILINE_FLOOR), props.style]} />;
}

export interface TextFieldProps extends Omit<InputProps, "onChange"> {
  value: string;
  onChange: (text: string) => void;
}

const TEXT_FIELD_OWN = ["value", "onChange", "children"] as const;

/** A controlled text field: `onChange` gets the whole text. */
export function TextField(props: TextFieldProps): JSX.Element {
  const [own, rest] = split(props, TEXT_FIELD_OWN);
  return (
    <TextFieldFrame {...rest} value={own.value} onChange={(e) => own.onChange(e.value)}>
      {own.children}
    </TextFieldFrame>
  );
}

export type PasswordFieldProps = TextFieldProps;

export function PasswordField(props: PasswordFieldProps): JSX.Element {
  return <TextField {...props} masked autoCapitalize="none" autoCorrect={false} />;
}

export type MultilineFieldProps = TextFieldProps;

export function MultilineField(props: MultilineFieldProps): JSX.Element {
  const [own, rest] = split(props, ["style"] as const);
  return <TextField {...rest} multiline autoCapitalize="sentences" style={[{ minHeight: MULTILINE_FLOOR }, own.style]} />;
}

export type NumericFieldProps = TextFieldProps;

export function NumericField(props: NumericFieldProps): JSX.Element {
  return <TextField {...props} keyboardType="numeric" />;
}

export interface SearchFieldProps {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  testID?: string;
  label?: string;
}

export function SearchField(props: SearchFieldProps): JSX.Element {
  return (
    <View
      class="w-full flex-row items-center rounded-full"
      style={{
        height: 28,
        paddingHorizontal: 10,
        gap: 6,
        backgroundColor: withAlpha(token("muted-foreground"), 0.14),
      }}
    >
      <Image src={svgUri(SEARCH)} style={{ width: 13, height: 13, tintColor: token("muted-foreground") }} />
      <Input
        testID={props.testID}
        accessibilityLabel={props.label ?? props.placeholder}
        placeholder={props.placeholder}
        value={props.value}
        autoCapitalize="none"
        autoCorrect={false}
        onChange={(e) => props.onChange(e.value)}
        class="flex-1"
        style={{
          fontSize: 13,
          color: token("foreground"),
          placeholderColor: token("muted-foreground"),
          caretColor: token("foreground"),
          backgroundColor: "transparent",
          borderWidth: 0,
          padding: 0,
          paddingHorizontal: 0,
          paddingVertical: 0,
          minHeight: 0,
        }}
      />
    </View>
  );
}
