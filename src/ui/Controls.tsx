import { Checkbox, Progress, Radio, RadioGroup, Slider, Switch } from "nsh/base";
import type { RadioGroupProps } from "nsh/base";
import { split, Text, token, View } from "nsh";
import type { Accessor, JSX, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "./Button";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

const ROW_CLASS = "flex-row items-center rounded-sm";
const ROW_STYLE: ViewStyle = { outlineWidth: 2, outlineOffset: 2 };

function focus(): ViewStyle {
  return { ...ROW_STYLE, outlineColor: token("ring") };
}

/** Writes `next` through `onChange`, or straight into `value` when it is a signal and none is given. */
function write(value: Accessor<boolean>, onChange: ((next: boolean) => void) | undefined, next: boolean): void {
  if (onChange) onChange(next);
  else if ("set" in value) (value as Signal<boolean>).set(next);
}

export interface SwitchRowProps {
  label: string;
  name?: string | null;
  checked: Accessor<boolean>;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

export function SwitchRow(props: SwitchRowProps): JSX.Element {
  return (
    <Switch
      checked={props.checked()}
      onChange={(e) => write(props.checked, props.onChange, e.checked)}
      disabled={props.disabled}
      accessibilityLabel={props.name ?? props.label}
      testID={props.testID}
      class={classes(ROW_CLASS, "gap-3")}
      focusStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
      trackClass="rounded-full transition-colors checked:bg-primary"
      trackStyle={{ width: 44, height: 26, padding: 3, backgroundColor: withAlpha(token("muted-foreground"), 0.3) }}
      thumbClass="rounded-full shadow-sm transition-transform checked:translate-x-[18px]"
      thumbStyle={{ width: 20, height: 20, backgroundColor: token("background") }}
    >
      <Text class="text-sm text-foreground">{props.label}</Text>
    </Switch>
  );
}

const BOX_CLASS = "items-center justify-center rounded-sm border-2 transition-colors checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary";

function mark(checked: boolean, indeterminate: boolean, mixed: string): string {
  if (checked) return "✓";
  return indeterminate ? mixed : "";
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
      class={classes(ROW_CLASS, "gap-2")}
      focusStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
      indicatorClass={classes(BOX_CLASS, "border-input")}
      indicatorStyle={{ width: 18, height: 18 }}
      indicator={
        <If when={props.checked()}>
          <Text class="text-xs text-primary-foreground">✓</Text>
        </If>
      }
    >
      <Text class="text-sm text-foreground">{props.label}</Text>
    </Checkbox>
  );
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
      class={classes(ROW_CLASS, "gap-2")}
      focusStyle={focus()}
      disabledStyle={{ opacity: 0.5 }}
      indicatorClass={classes(BOX_CLASS, "border-input")}
      indicatorStyle={{ width: 18, height: 18 }}
      indicator={<Text class="text-xs text-primary-foreground">{mark(all(), some(), "–")}</Text>}
    >
      <Text class="text-sm text-foreground">{props.label}</Text>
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
      focusStyle={focus()}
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
              focusStyle={focus()}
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

const TRACK_CLASS = "rounded-full";
const THUMB_CLASS = "rounded-full border-2 border-primary shadow-sm";

function thumb(): ViewStyle {
  return { width: 18, height: 18, backgroundColor: token("background") };
}

export interface SliderControlProps {
  name?: string;
  value: Signal<number>;
  min: number;
  max: number;
  disabled?: boolean;
  testID?: string;
}

const SLIDER_OWN = ["name", "value", "min", "max", "disabled", "testID"] as const;

export function SliderControl(props: SliderControlProps): JSX.Element {
  const [own, rest] = split(props, SLIDER_OWN);
  return (
    <Slider
      {...rest}
      value={own.value()}
      onChange={(e) => own.value.set(typeof e.value === "number" ? e.value : e.value[0])}
      min={own.min}
      max={own.max}
      step={1}
      disabled={own.disabled}
      accessibilityLabel={own.name ?? t("ui.controls.value")}
      testID={own.testID}
      class="rounded-full"
      focusStyle={focus()}
      trackClass="h-6 justify-center"
      indicatorClass={classes(TRACK_CLASS, "bg-muted")}
      indicatorStyle={{ height: 6 }}
      rangeClass={classes(TRACK_CLASS, "bg-primary")}
      thumbClass={THUMB_CLASS}
      thumbStyle={thumb()}
    />
  );
}

const PROGRESS_TRACK = "w-full h-1.5 rounded-full bg-muted overflow-hidden";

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

