import { Checkbox, Progress, Radio, RadioGroup, Switch } from "nsh/base";
import type { RadioGroupProps } from "nsh/base";
import { platform, reduceMotion, split, Text, token, View, Image } from "nsh";
import type { Accessor, JSX, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeRadioGroup, NativeSwitch } from "starter-native";
import { nativeFor } from "./Mix";
import { rippleRoom } from "./RippleRoom";
import { classes } from "./Style";
import { mixWithWhite, withAlpha } from "./Tokens";
import { svgUri, CHECK, MINUS } from "./Icons";

const ROW_CLASS = "flex-row items-center rounded-sm";
const ROW_STYLE: ViewStyle = { outlineWidth: 2, outlineOffset: 2 };

export function focus(): ViewStyle {
  return { ...ROW_STYLE, outlineColor: token("ring") };
}

export function touch(): boolean {
  return !platform.desktop;
}

function write(value: Accessor<boolean>, onChange: ((next: boolean) => void) | undefined, next: boolean): void {
  if (onChange) onChange(next);
  else if ("set" in value) (value as Signal<boolean>).set(next);
}

function rowLabel(): { fontSize: number; color: string } {
  return { fontSize: touch() ? 17 : 14, color: token("foreground") };
}

function rowHeight(): number {
  return touch() ? 44 : 32;
}

export function white(): string {
  return mixWithWhite(token("background"), 0);
}

export function idle(alpha: number): string {
  return withAlpha(token("muted-foreground"), alpha);
}

function motion(property: string): ViewStyle {
  return reduceMotion() ? {} : { transitionProperty: property, transitionDuration: 240, transitionTimingFunction: "spring(380, 30)" };
}

export function NativeRow(props: { disabled?: boolean; children: JSX.Element }): JSX.Element {
  return (
    <View
      class={classes(ROW_CLASS, "gap-3")}
      style={{ minHeight: rowHeight(), opacity: props.disabled ? 0.5 : 1, pointerEvents: props.disabled ? "none" : "auto" }}
    >
      {props.children}
    </View>
  );
}

export interface SwitchRowProps {
  label: string;
  name?: string | null;
  checked: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
  native?: boolean;
}

const SWITCH_PAD = 2;

function switchSize(): { width: number; height: number; thumb: number } {
  return touch() ? { width: 51, height: 31, thumb: 27 } : { width: 40, height: 24, thumb: 20 };
}

export function switchTrack(on: boolean): ViewStyle {
  const size = switchSize();
  return {
    width: size.width,
    height: size.height,
    padding: SWITCH_PAD,
    borderRadius: size.height / 2,
    justifyContent: "center",
    backgroundColor: on ? token("primary") : idle(0.28),
    ...motion("colors"),
  };
}

export function switchThumb(on: boolean): ViewStyle {
  const size = switchSize();
  return {
    width: size.thumb,
    height: size.thumb,
    borderRadius: size.thumb / 2,
    backgroundColor: white(),
    translate: on ? size.width - size.thumb - 2 * SWITCH_PAD : 0,
    ...motion("translate"),
  };
}

export function SwitchRow(props: SwitchRowProps): JSX.Element {
  return (
    <If
      when={props.native !== false && nativeFor("switch")}
      else={
        <Switch
          checked={props.checked()}
          onChange={(e) => write(props.checked, props.onChange, e.checked)}
          disabled={props.disabled}
          accessibilityLabel={props.name ?? props.label}
          testID={props.testID}
          class={classes(ROW_CLASS, "gap-3")}
          style={{ minHeight: rowHeight() }}
          focusVisibleStyle={focus()}
          disabledStyle={{ opacity: 0.5 }}
          trackStyle={switchTrack(props.checked())}
          thumbClass="shadow-md"
          thumbStyle={switchThumb(props.checked())}
        >
          <Text style={rowLabel()}>{props.label}</Text>
        </Switch>
      }
    >
      {() => (
        <NativeRow disabled={props.disabled}>
          <NativeSwitch
            style={[rippleRoom("switch"), { alignSelf: "center" }]}
            on={props.checked()}
            tint={token("primary")}
            accessibilityLabel={props.name ?? props.label}
            role="switch"
            accessibilityState={{ checked: props.checked(), disabled: props.disabled }}
            testID={props.testID}
            onChange={(e) => {
              if (!props.disabled) write(props.checked, props.onChange, e.on);
            }}
          />
          <View
            accessible
            role="button"
            onPress={() => {
              if (!props.disabled) write(props.checked, props.onChange, !props.checked());
            }}
          >
            <Text style={rowLabel()}>{props.label}</Text>
          </View>
        </NativeRow>
      )}
    </If>
  );
}

export function checkBox(filled: boolean): ViewStyle {
  const side = touch() ? 22 : 20;
  return {
    width: side,
    height: side,
    borderRadius: 6,
    borderWidth: filled ? 0 : 1.5,
    borderColor: idle(0.5),
    backgroundColor: filled ? token("primary") : "transparent",
    ...motion("colors"),
  };
}

function BoxMark(props: { mark: string | null }): JSX.Element {
  const side = touch() ? 16 : 14;
  return (
    <If when={props.mark}>
      {(svg) => <Image testID="check-mark" src={svgUri(svg())} style={{ width: side, height: side, tintColor: token("primary-foreground") }} />}
    </If>
  );
}

export interface CheckboxRowProps {
  label: string;
  checked: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

export function CheckboxRow(props: CheckboxRowProps): JSX.Element {
  return (
    <Checkbox
      checked={props.checked()}
      onChange={(e) => write(props.checked, props.onChange, e.checked)}
      disabled={props.disabled}
      accessibilityLabel={props.label}
      testID={props.testID}
      class={classes(ROW_CLASS, "gap-3")}
      style={{ minHeight: rowHeight() }}
      focusVisibleStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
      indicatorClass="items-center justify-center"
      indicatorStyle={checkBox(props.checked())}
      indicator={<BoxMark mark={props.checked() ? CHECK : null} />}
    >
      <Text style={rowLabel()}>{props.label}</Text>
    </Checkbox>
  );
}

function mark(checked: boolean, indeterminate: boolean): string | null {
  if (checked) return CHECK;
  return indeterminate ? MINUS : null;
}

export interface CheckboxTriStateProps {
  label: string;
  selected: Signal<number>;
  total: number;
  disabled?: boolean;
  testID?: string;
}

export function CheckboxTriState(props: CheckboxTriStateProps): JSX.Element {
  const all = () => props.selected() === props.total;
  const some = () => props.selected() > 0 && props.selected() < props.total;
  return (
    <Checkbox
      checked={all()}
      indeterminate={some()}
      onChange={(e) => props.selected.set(e.checked ? props.total : 0)}
      disabled={props.disabled}
      accessibilityLabel={props.label}
      testID={props.testID}
      class={classes(ROW_CLASS, "gap-3")}
      style={{ minHeight: rowHeight() }}
      focusVisibleStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
      indicatorClass="items-center justify-center"
      indicatorStyle={checkBox(all() || some())}
      indicator={<BoxMark mark={mark(all(), some())} />}
    >
      <Text style={rowLabel()}>{props.label}</Text>
    </Checkbox>
  );
}

const DOT_CLASS = "items-center justify-center rounded-full border-2 transition-colors";

function radioDot(on: boolean): ViewStyle {
  return { width: 8, height: 8, borderRadius: 999, backgroundColor: on ? token("primary") : "transparent" };
}

function radioRing(on: boolean): ViewStyle {
  return { width: 18, height: 18, borderColor: on ? token("primary") : token("input") };
}

function radioFrame(): ViewStyle {
  return { borderWidth: 2, borderStyle: "solid" };
}

function RadioMark(props: { on: boolean }): JSX.Element {
  return (
    <View testID="radio-mark" class={DOT_CLASS} style={[radioFrame(), radioRing(props.on)]}>
      <View style={radioDot(props.on)} />
    </View>
  );
}

export interface RadioRowProps {
  label: string;
  checked: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

export function RadioRow(props: RadioRowProps): JSX.Element {
  return (
    <Radio
      checked={props.checked()}
      onChange={(e) => write(props.checked, props.onChange, e.checked)}
      disabled={props.disabled}
      accessibilityLabel={props.label}
      testID={props.testID}
      class={classes(ROW_CLASS, "gap-2")}
      style={{ minHeight: rowHeight() }}
      focusVisibleStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
    >
      <RadioMark on={props.checked()} />
      <Text style={rowLabel()}>{props.label}</Text>
    </Radio>
  );
}

export interface RadioGroupControlProps extends RadioGroupProps {
  options: string[];
  value: Signal<string>;
  onChange?: (next: string) => void;
  disabled?: boolean;
  native?: boolean;
}

const GROUP_OWN = ["options", "value", "onChange", "disabled", "native", "children"] as const;

export function RadioGroupControl(props: RadioGroupControlProps): JSX.Element {
  const [own, rest] = split(props, GROUP_OWN);
  const pick = (next: string | undefined) => {
    if (next === undefined) return;
    if (own.onChange) own.onChange(next);
    else own.value.set(next);
  };
  return (
    <If
      when={own.native !== false && nativeFor("radio")}
      else={
    <RadioGroup {...rest} class={classes("flex-col", rest.class)}>
      <Each of={own.options} key="index">
        {(option) => {
          const on = () => own.value() === option();
          return (
            <Radio
              checked={on()}
              onChange={() => (own.onChange ? own.onChange(option()) : own.value.set(option()))}
              disabled={own.disabled}
              accessibilityLabel={option()}
              class={classes(ROW_CLASS, "gap-2")}
              style={{ minHeight: rowHeight() }}
              focusVisibleStyle={focus()}
              disabledStyle={{ opacity: 0.5 }}
            >
              <RadioMark on={on()} />
              <Text style={rowLabel()}>{option()}</Text>
            </Radio>
          );
        }}
      </Each>
    </RadioGroup>
      }
    >
      {() => (
        <NativeRow disabled={own.disabled}>
          <NativeRadioGroup
            style={rippleRoom("radio")}
            tint={token("primary")}
            items={own.options}
            selected={own.options.indexOf(own.value())}
            testID={rest.testID}
            onChange={(e) => pick(own.options[e.index])}
          />
        </NativeRow>
      )}
    </If>
  );
}

const PROGRESS_TRACK = "w-full h-1.5 rounded-full bg-accent overflow-hidden";

export interface ProgressControlProps {
  value: number;
  testID?: string;
}

export function ProgressControl(props: ProgressControlProps): JSX.Element {
  return (
    <Progress
      value={props.value}
      accessibilityLabel={t("ui.controls.progress")}
      testID={props.testID}
      trackClass={PROGRESS_TRACK}
      indicatorClass="h-full rounded-full bg-primary"
    />
  );
}

export interface ProgressIndeterminateProps {
  testID?: string;
}

export function ProgressIndeterminate(props: ProgressIndeterminateProps): JSX.Element {
  return (
    <Progress
      indeterminate
      accessibilityLabel={t("ui.controls.working")}
      testID={props.testID}
      trackClass={PROGRESS_TRACK}
      indicatorClass="h-full rounded-full bg-primary"
      indicatorStyle={{ width: 64 }}
    />
  );
}
