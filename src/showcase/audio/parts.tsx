import { View } from "nsh";
import type { JSX, Signal } from "nsh";
import type { TranslationKey } from "nsh/i18n";
import { text } from "../../store/locale";
import { Button } from "../../ui/Button";
import * as design from "../../ui/Design";
import { Card, Section } from "../../ui/Layout";
import { SliderControl } from "../../ui/Slider";
import { Muted, RowLabel } from "../../ui/Text";

export interface PanelProps {
  titleKey: TranslationKey;
  children: JSX.Element;
}

export function Panel(props: PanelProps): JSX.Element {
  const title = text(props.titleKey);
  return (
    <Section title={title()}>
      <Card>{props.children}</Card>
    </Section>
  );
}

export interface ReadoutProps {
  testID: string;
  content: () => string;
}

export function Readout(props: ReadoutProps): JSX.Element {
  return (
    <View testID={props.testID}>
      <Muted>{props.content()}</Muted>
    </View>
  );
}

export interface SmallButtonProps {
  label: () => string;
  name: string;
  disabled?: () => boolean;
  onPress: () => void;
}

export function SmallButton(props: SmallButtonProps): JSX.Element {
  return (
    <Button variant="outline" size="small" name={props.name} disabled={props.disabled ? props.disabled() : false} onPress={props.onPress}>
      {props.label()}
    </Button>
  );
}

export interface ValueSliderProps {
  name: string;
  min: number;
  scale?: number;
  value: () => number;
  max: () => number;
  disabled?: () => boolean;
  onChange: (value: number) => void;
}

export function ValueSlider(props: ValueSliderProps): JSX.Element {
  const scale = (): number => props.scale ?? 1;
  const get = (): number => Math.round(props.value() * scale());
  const bound: Signal<number> = Object.assign((): number => get(), {
    set: (next: number) => props.onChange(next / scale()),
    update: (fn: (value: number) => number) => props.onChange(fn(get()) / scale()),
  });
  return (
    <View class="flex-1" style={{ minWidth: design.layout.panelMin, maxWidth: design.layout.fieldMax }}>
      <SliderControl name={props.name} value={bound} min={props.min * scale()} max={Math.round(props.max() * scale())} disabled={props.disabled?.()} />
    </View>
  );
}

export interface FieldRowProps {
  label: () => string;
  children: JSX.Element;
}

export function FieldRow(props: FieldRowProps): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      <View class="w-24">
        <RowLabel>{props.label()}</RowLabel>
      </View>
      <View class="flex-1 flex-row items-center gap-2">{props.children}</View>
    </View>
  );
}
