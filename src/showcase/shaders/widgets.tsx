import { View } from "nsh";
import type { JSX, Signal } from "nsh";
import { Button } from "../../ui/Button";
import { Card, Section } from "../../ui/Layout";
import { SwitchRow } from "../../ui/Controls";
import { SliderControl } from "../../ui/Slider";
import { Label, Muted } from "../../ui/Text";

export interface SectionProps {
  title: string;
  about: string;
  children: JSX.Element;
}

export function ShaderSection(props: SectionProps): JSX.Element {
  return (
    <Section title={props.title}>
      <Muted>{props.about}</Muted>
      <Card>{props.children}</Card>
    </Section>
  );
}

export interface ActionProps {
  label: () => string;
  disabled?: () => boolean;
  onPress: () => void;
  testID?: string;
}

export function Action(props: ActionProps): JSX.Element {
  return (
    <Button testID={props.testID} variant="outline" size="small" disabled={props.disabled?.() ?? false} onPress={props.onPress}>
      {props.label()}
    </Button>
  );
}

export interface SliderRowProps {
  label: string;
  value: Signal<number>;
  min: number;
  max: number;
}

export function SliderRow(props: SliderRowProps): JSX.Element {
  return (
    <View class="flex-col gap-1">
      <View class="flex-row justify-between">
        <Label>{props.label}</Label>
        <Muted>{props.label + " " + Math.round(props.value() * 100) / 100}</Muted>
      </View>
      <SliderControl name={props.label} value={props.value} min={props.min} max={props.max} />
    </View>
  );
}

export interface ReadoutProps {
  testID: string;
  text: () => string;
}

export function Readout(props: ReadoutProps): JSX.Element {
  return (
    <View testID={props.testID}>
      <Muted>{props.text()}</Muted>
    </View>
  );
}

export interface SwitchProps {
  label: string;
  checked: () => boolean;
  onChange: (next: boolean) => void;
}

export function Switch(props: SwitchProps): JSX.Element {
  return <SwitchRow label={props.label} checked={props.checked} onChange={props.onChange} />;
}
