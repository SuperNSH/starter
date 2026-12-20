import { Checkbox, Progress, Radio, RadioGroup, Slider, Switch } from "nsh/base";
import type { RadioGroupProps } from "nsh/base";
import { platform, reduceMotion, split, Text, token, View } from "nsh";
import type { Accessor, JSX, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeCheckbox, NativeProgress, NativeSlider, NativeSpinner, NativeSwitch } from "starter-native";
import { focusRing } from "./Button";
import { nativeFor } from "./Mix";
import { classes } from "./Style";
import { mixWithWhite, withAlpha } from "./Tokens";

const ROW_CLASS = "flex-row items-center rounded-sm";
const ROW_STYLE: ViewStyle = { outlineWidth: 2, outlineOffset: 2 };

function focus(): ViewStyle {
  return { ...ROW_STYLE, outlineColor: token("ring") };
}

function touch(): boolean {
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

function white(): string {
  return mixWithWhite(token("background"), 0);
}

function idle(alpha: number): string {
  return withAlpha(token("muted-foreground"), alpha);
}

function motion(property: string): ViewStyle {
  return reduceMotion() ? {} : { transitionProperty: property, transitionDuration: 240, transitionTimingFunction: "spring(380, 30)" };
}

function NativeRow(props: { disabled?: boolean; children: JSX.Element }): JSX.Element {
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

function BoxMark(props: { mark: string }): JSX.Element {
  return <Text style={{ fontSize: touch() ? 15 : 13, fontWeight: 700, color: token("primary-foreground") }}>{props.mark}</Text>;
}

export interface CheckboxRowProps {
  label: string;
  checked: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
  native?: boolean;
}

export function CheckboxRow(props: CheckboxRowProps): JSX.Element {
  return (
    <If
      when={props.native !== false && nativeFor("checkbox")}
      else={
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
          indicator={<BoxMark mark={props.checked() ? "✓" : ""} />}
        >
          <Text style={rowLabel()}>{props.label}</Text>
        </Checkbox>
      }
    >
      {() => (
        <NativeRow disabled={props.disabled}>
          <NativeCheckbox
            title={props.label}
            on={props.checked()}
            tint={token("primary")}
            testID={props.testID}
            onChange={(e) => {
              if (!props.disabled) write(props.checked, props.onChange, e.on);
            }}
          />
        </NativeRow>
      )}
    </If>
  );
}

function mark(checked: boolean, indeterminate: boolean, mixed: string): string {
  if (checked) return "✓";
  return indeterminate ? mixed : "";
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
      indicator={<BoxMark mark={mark(all(), some(), "–")} />}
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
      focusVisibleStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
    >
      <View class={classes(DOT_CLASS, "border-input")} style={[radioFrame(), radioRing(props.checked())]}>
        <View style={radioDot(props.checked())} />
      </View>
      <Text class="text-sm text-foreground">{props.label}</Text>
    </Radio>
  );
}

export interface RadioGroupControlProps extends RadioGroupProps {
  options: string[];
  value: Signal<string>;
  onChange?: (next: string) => void;
  disabled?: boolean;
}

const GROUP_OWN = ["options", "value", "onChange", "disabled", "children"] as const;

export function RadioGroupControl(props: RadioGroupControlProps): JSX.Element {
  const [own, rest] = split(props, GROUP_OWN);
  return (
    <RadioGroup {...rest} class={classes("flex-col gap-2", rest.class)}>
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
              focusVisibleStyle={focus()}
              disabledStyle={{ opacity: 0.5 }}
            >
              <View class={classes(DOT_CLASS, "border-input")} style={[radioFrame(), { borderColor: on() ? token("primary") : token("input") }]}>
                <View style={radioDot(on())} />
              </View>
              <Text class="text-sm text-foreground">{option()}</Text>
            </Radio>
          );
        }}
      </Each>
    </RadioGroup>
  );
}

export function sliderThumb(): ViewStyle {
  const side = touch() ? 28 : 24;
  return { width: side, height: side, borderRadius: side / 2, backgroundColor: white() };
}

function sliderRail(): ViewStyle {
  return { height: touch() ? 6 : 4, borderRadius: 3, backgroundColor: idle(0.25) };
}

export interface SliderControlProps {
  name?: string;
  value: Signal<number>;
  min: number;
  max: number;
  disabled?: boolean;
  testID?: string;
  native?: boolean;
}

export function SliderControl(props: SliderControlProps): JSX.Element {
  const label = () => props.name ?? t("ui.controls.value");
  return (
    <If
      when={props.native !== false && nativeFor("slider")}
      else={
        <Slider
          value={props.value()}
          onChange={(e) => props.value.set(typeof e.value === "number" ? e.value : e.value[0])}
          min={props.min}
          max={props.max}
          step={1}
          disabled={props.disabled}
          accessibilityLabel={label()}
          testID={props.testID}
          class="rounded-full"
          focusVisibleStyle={focus()}
          disabledStyle={{ opacity: 0.5 }}
          trackClass="justify-center"
          trackStyle={{ height: touch() ? 36 : 28 }}
          indicatorStyle={sliderRail()}
          rangeStyle={{ borderRadius: 3, backgroundColor: token("primary") }}
          thumbClass="shadow-md"
          thumbStyle={sliderThumb()}
        />
      }
    >
      {() => (
        <NativeRow disabled={props.disabled}>
          <NativeSlider
            value={props.value()}
            min={props.min}
            max={props.max}
            tint={token("primary")}
            label={label()}
            testID={props.testID}
            onChange={(e) => {
              if (!props.disabled) props.value.set(Math.round(e.value));
            }}
          />
        </NativeRow>
      )}
    </If>
  );
}

const PROGRESS_TRACK = "w-full h-1.5 rounded-full bg-muted overflow-hidden";

export interface ProgressControlProps {
  value: number;
  testID?: string;
  native?: boolean;
}

export function ProgressControl(props: ProgressControlProps): JSX.Element {
  const useNative = () => (props.native ?? true) && (platform.os === "ios" || platform.os === "macos");
  return (
    <If
      when={useNative()}
      else={
        <Progress
          value={props.value}
          accessibilityLabel={t("ui.controls.progress")}
          testID={props.testID}
          trackClass={PROGRESS_TRACK}
          indicatorClass="h-full rounded-full bg-primary"
        />
      }
    >
      {() => (
        <View testID={props.testID} class="w-full justify-center" style={{ minHeight: platform.os === "ios" ? 12 : 20 }}>
          <NativeProgress value={Math.max(0, Math.min(1, props.value / 100))} tint={token("primary")} accessibilityLabel={t("ui.controls.progress")} />
        </View>
      )}
    </If>
  );
}

export interface ProgressIndeterminateProps {
  testID?: string;
  native?: boolean;
}

export function ProgressIndeterminate(props: ProgressIndeterminateProps): JSX.Element {
  const useNative = () => (props.native ?? true) && (platform.os === "ios" || platform.os === "macos");
  return (
    <If
      when={useNative()}
      else={
        <Progress
          indeterminate
          accessibilityLabel={t("ui.controls.working")}
          testID={props.testID}
          trackClass={PROGRESS_TRACK}
          indicatorClass="h-full rounded-full bg-primary"
          indicatorStyle={{ width: 64 }}
        />
      }
    >
      {() => (
        <View testID={props.testID} class="items-center justify-center" style={{ minHeight: 20 }}>
          <NativeSpinner />
        </View>
      )}
    </If>
  );
}

