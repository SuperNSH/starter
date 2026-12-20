import { Input } from "nsh/base";
import { Image, platform, split, token, View } from "nsh";
import type { InputProps } from "nsh/base";
import type { ImageStyle, InputStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { useGlass } from "./Glass";
import { glassSurface } from "./GlassButton";
import { SEARCH, svgUri } from "./Icons";
import { fieldText, primaryRing } from "./Popups";
import { Label } from "./Text";
import { classes } from "./Style";

const MULTILINE_FLOOR = 96;

function touch(): boolean {
  return !platform.desktop;
}

export function fieldHeight(): number {
  return touch() ? 48 : 36;
}

function ink(): InputStyle {
  return {
    fontSize: fieldText(),
    color: token("foreground"),
    placeholderColor: token("muted-foreground"),
    caretColor: token("primary"),
  };
}

function frame(glass: boolean): InputStyle {
  return {
    ...glassSurface(glass, "regular", null),
    ...ink(),
    minHeight: fieldHeight(),
    paddingHorizontal: touch() ? 16 : 12,
    paddingVertical: touch() ? 12 : 8,
    borderRadius: 12,
    borderStyle: "solid",
  };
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
  const glass = useGlass();
  return (
    <Input
      {...props}
      class={classes(FRAME_CLASS, props.class)}
      style={[frame(glass()), props.style]}
      focusStyle={[primaryRing(), props.focusStyle]}
    />
  );
}

export function PasswordFieldFrame(props: TextFieldFrameProps): JSX.Element {
  return <TextFieldFrame {...props} masked autoCapitalize="none" autoCorrect={false} />;
}

export function MultilineFieldFrame(props: TextFieldFrameProps): JSX.Element {
  return <TextFieldFrame {...props} multiline autoCapitalize="sentences" style={[{ minHeight: MULTILINE_FLOOR }, props.style]} />;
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

function capsule(glass: boolean): ViewStyle {
  return {
    ...glassSurface(glass, "regular", null),
    height: fieldHeight() - (touch() ? 4 : 0),
    paddingHorizontal: touch() ? 14 : 12,
    gap: 8,
    borderRadius: (fieldHeight() - (touch() ? 4 : 0)) / 2,
  };
}

export function SearchField(props: SearchFieldProps): JSX.Element {
  const glass = useGlass();
  return (
    <View class="w-full flex-row items-center" style={capsule(glass())} focusWithinStyle={primaryRing()}>
      <Image src={svgUri(SEARCH)} style={{ width: touch() ? 18 : 15, height: touch() ? 18 : 15, tintColor: token("muted-foreground") } as ImageStyle} />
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
          ...ink(),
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
