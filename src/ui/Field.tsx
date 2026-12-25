import { Input } from "nsh/base";
import { Image, platform, split, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { InputProps } from "nsh/base";
import type { ImageStyle, InputStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { solidControl } from "./GlassButton";
import { disabledDim, focusRing, hoverWash, pressWash } from "./State";
import { CLOSE, SEARCH, svgUri } from "./Icons";
import { fieldText } from "./Popups";
import { Label } from "./Text";
import { classes } from "./Style";
import { placeholderInk } from "./Tokens";
import * as design from "./Design";

export function fieldHeight(): number {
  return design.sized(design.height.control.medium);
}

function ink(): InputStyle {
  return {
    fontSize: fieldText(),
    color: token("foreground"),
    placeholderColor: placeholderInk(),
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
    maxWidth: design.layout.fieldMax,
    minHeight: fieldHeight(),
    paddingHorizontal: design.space.md,
    paddingVertical: design.sized(design.space.block),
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
    <View {...rest} class={classes("flex-col gap-2", rest.class)}>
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
      focusStyle={[focusRing(), props.focusStyle]}
      disabledStyle={[disabledDim(), props.disabledStyle]}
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
  return <TextField {...rest} multiline autoCapitalize="sentences" style={[{ minHeight: design.height.multiline, maxWidth: design.layout.noteMax }, own.style]} />;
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
  return { ...fieldSurface(), maxWidth: design.layout.fieldMax, height: fieldHeight(), paddingLeft: design.space.md, paddingRight: design.space.sm, gap: design.space.sm };
}

function glyph(side: number): ImageStyle {
  return { width: side, height: side, tintColor: token("muted-foreground") } as ImageStyle;
}

export function SearchField(props: SearchFieldProps): JSX.Element {
  return (
    <View class="w-full flex-row items-center" style={searchFrame()} focusWithinStyle={focusRing()}>
      <Image src={svgUri(SEARCH)} style={glyph(design.sized(design.icon.compact))} />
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
          hitSlop={design.space.hitSlop.field}
          style={{ width: design.height.mini, height: design.height.mini }}
          hoverStyle={hoverWash()}
          activeStyle={pressWash()}
          focusVisibleStyle={focusRing()}
        >
          <Image src={svgUri(CLOSE)} style={glyph(design.icon.small)} />
        </BaseButton>
      </If>
    </View>
  );
}
