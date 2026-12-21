import { Input } from "nsh/base";
import { Image, platform, split, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { InputProps } from "nsh/base";
import type { ImageStyle, InputStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { solidControl } from "./GlassButton";
import { CLOSE, SEARCH, svgUri } from "./Icons";
import { fieldText, primaryRing } from "./Popups";
import { Label } from "./Text";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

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

export function fieldSurface(): ViewStyle {
  return solidControl();
}

function frame(): InputStyle {
  return {
    ...(fieldSurface() as InputStyle),
    ...ink(),
    minHeight: fieldHeight(),
    paddingHorizontal: 12,
    paddingVertical: touch() ? 10 : 8,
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
  return (
    <Input
      {...props}
      class={classes(FRAME_CLASS, props.class)}
      style={[frame(), props.style]}
      focusStyle={[primaryRing(), props.focusStyle]}
    />
  );
}

export interface TextFieldProps extends Omit<InputProps, "onChange"> {
  value: string;
  onChange: (text: string) => void;
}

const TEXT_FIELD_OWN = ["value", "onChange", "children"] as const;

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

function searchFrame(): ViewStyle {
  return { ...fieldSurface(), height: fieldHeight(), paddingLeft: 12, paddingRight: 6, gap: 8 };
}

function glyph(side: number): ImageStyle {
  return { width: side, height: side, tintColor: token("muted-foreground") } as ImageStyle;
}

export function SearchField(props: SearchFieldProps): JSX.Element {
  return (
    <View class="w-full flex-row items-center" style={searchFrame()} focusWithinStyle={primaryRing()}>
      <Image src={svgUri(SEARCH)} style={glyph(touch() ? 18 : 15)} />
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
      <If when={props.value.length > 0}>
        <BaseButton
          testID={props.testID ? `${props.testID}-clear` : undefined}
          accessibilityLabel={t("ui.field.clear")}
          onPress={() => props.onChange("")}
          class="items-center justify-center rounded-full"
          hitSlop={10}
          style={{ width: 24, height: 24 }}
          hoverStyle={{ backgroundColor: withAlpha(token("foreground"), 0.08) }}
          focusVisibleStyle={primaryRing()}
        >
          <Image src={svgUri(CLOSE)} style={glyph(14)} />
        </BaseButton>
      </If>
    </View>
  );
}
