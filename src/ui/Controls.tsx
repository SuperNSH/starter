import { Checkbox, Progress, Radio, RadioGroup, Switch } from "nsh/base";
import type { RadioGroupProps } from "nsh/base";
import { reduceMotion, split, Text, token, View, Image } from "nsh";
import type { Accessor, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeRadioGroup, NativeSwitch } from "starter-native";
import { nativeFor } from "./Mix";
import { rippleRoom } from "./RippleRoom";
import { disabledDim, focusRing } from "./State";
import { classes } from "./Style";
import { mixWithWhite, withAlpha } from "./Tokens";
import { svgUri, CHECK, MINUS } from "./Icons";
import * as design from "./Design";

const ROW_CLASS = "flex-row items-center rounded-(--radius-chip)";

function write(value: Accessor<boolean>, onChange: ((next: boolean) => void) | undefined, next: boolean): void {
  if (onChange) onChange(next);
  else if ("set" in value) (value as Signal<boolean>).set(next);
}

function rowLabel() {
  return { fontSize: design.sized(design.font.control), fontWeight: design.weight.medium, color: token("foreground") };
}

function rowHeight(): number {
  return design.sized(design.height.row);
}

export function white(): string {
  return mixWithWhite(token("background"), 0);
}

export function idle(alpha: number): string {
  return withAlpha(token("muted-foreground"), alpha);
}

function motion(property: string): ViewStyle {
  return reduceMotion() ? {} : { transitionProperty: property, transitionDuration: design.motion.control.duration, transitionTimingFunction: design.motion.control.spring };
}

export interface NativeRowProps {
  disabled?: boolean;
  class?: string;
  style?: ViewProps["style"];
  children: JSX.Element;
}

export function NativeRow(props: NativeRowProps): JSX.Element {
  return (
    <View
      class={classes(ROW_CLASS, "gap-3", props.class)}
      style={[{ minHeight: rowHeight(), opacity: props.disabled ? design.opacity.disabled : 1, pointerEvents: props.disabled ? "none" : "auto" }, props.style]}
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

function switchSize(): { width: number; height: number; thumb: number } {
  const { width, height, thumb } = design.layout.switch;
  return { width: design.sized(width), height: design.sized(height), thumb: design.sized(thumb) };
}

export function switchTrack(on: boolean): ViewStyle {
  const size = switchSize();
  return {
    width: size.width,
    height: size.height,
    padding: design.layout.switch.pad,
    borderRadius: size.height / 2,
    justifyContent: "center",
    backgroundColor: on ? token("primary") : idle(design.alpha.track),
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
    translate: on ? size.width - size.thumb - 2 * design.layout.switch.pad : 0,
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
          focusVisibleStyle={focusRing()}
          disabledStyle={disabledDim()}
          trackStyle={switchTrack(props.checked())}
          thumbClass="shadow-raised"
          thumbStyle={switchThumb(props.checked())}
        >
          <If when={props.label !== ""}>
            <Text style={rowLabel()}>{props.label}</Text>
          </If>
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
          <If when={props.label !== ""}>
            <View
              accessible={false}
              onPress={() => {
                if (!props.disabled) write(props.checked, props.onChange, !props.checked());
              }}
            >
              <Text style={rowLabel()}>{props.label}</Text>
            </View>
          </If>
        </NativeRow>
      )}
    </If>
  );
}

export function checkBox(filled: boolean): ViewStyle {
  const side = design.sized(design.height.check);
  return {
    width: side,
    height: side,
    borderRadius: design.radius.inner,
    borderWidth: filled ? 0 : design.border.strong,
    borderColor: idle(design.alpha.half),
    backgroundColor: filled ? token("primary") : "transparent",
    ...motion("colors"),
  };
}

function BoxMark(props: { mark: string | null }): JSX.Element {
  const side = design.sized(design.icon.mark);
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
      focusVisibleStyle={focusRing()}
      disabledStyle={disabledDim()}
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
      focusVisibleStyle={focusRing()}
      disabledStyle={disabledDim()}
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
  return { width: design.height.dot, height: design.height.dot, borderRadius: design.radius.pill, backgroundColor: on ? token("primary") : "transparent" };
}

function radioRing(on: boolean): ViewStyle {
  return { width: design.sized(design.height.check), height: design.sized(design.height.check), borderColor: on ? token("primary") : token("input") };
}

function radioFrame(): ViewStyle {
  return { borderWidth: design.border.strong, borderStyle: "solid" };
}

function RadioMark(props: { on: boolean }): JSX.Element {
  return (
    <View testID="radio-mark" class={DOT_CLASS} style={[radioFrame(), radioRing(props.on)]}>
      <View style={radioDot(props.on)} />
    </View>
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
  const pick = (next: string) => {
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
                  onChange={() => pick(option())}
                  disabled={own.disabled}
                  accessibilityLabel={option()}
                  class={classes(ROW_CLASS, "gap-2")}
                  style={{ minHeight: rowHeight() }}
                  focusVisibleStyle={focusRing()}
                  disabledStyle={disabledDim()}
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
            label={rest.accessibilityLabel}
            items={own.options}
            selected={own.options.indexOf(own.value())}
            accessibilityState={{ disabled: own.disabled }}
            testID={rest.testID}
            onChange={(e) => {
              const next = own.options[e.index];
              if (next !== undefined && !own.disabled) pick(next);
            }}
          />
        </NativeRow>
      )}
    </If>
  );
}

const PROGRESS_TRACK = "w-full h-2 rounded-full bg-border overflow-hidden";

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
      indicatorStyle={{ width: design.layout.progressSweep }}
    />
  );
}
