import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { Slider } from "nsh/base";
import type { TranslationKey } from "nsh/i18n";
import { t } from "nsh/i18n";
import { text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { TabBar } from "../../ui/Tabs";
import { Label, Muted, SectionTitle } from "../../ui/Text";

export interface PanelProps {
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  children: JSX.Element;
}

export function Panel(props: PanelProps): JSX.Element {
  const title = text(props.titleKey);
  const subtitle = text(props.subtitleKey);
  return (
    <View class="flex-col gap-2">
      <SectionTitle>{title()}</SectionTitle>
      <Muted>{subtitle()}</Muted>
      <View class="flex-col gap-3 p-3.5 rounded-lg border border-border bg-card">{props.children}</View>
    </View>
  );
}

export interface ReadoutProps {
  testID: string;
  content: () => string;
}

export function Readout(props: ReadoutProps): JSX.Element {
  return (
    <View testID={props.testID}>
      <Text class="text-sm text-muted-foreground">{props.content()}</Text>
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
  step: number;
  value: () => number;
  max: () => number;
  onChange: (value: number) => void;
}

export function ValueSlider(props: ValueSliderProps): JSX.Element {
  return (
    <Slider
      accessibilityLabel={props.name}
      value={props.value()}
      min={props.min}
      max={props.max()}
      step={props.step}
      onChange={(event) => props.onChange(typeof event.value === "number" ? event.value : event.value[0])}
      class="flex-1 min-w-[100px] rounded-full"
      trackClass="h-6 justify-center"
      indicatorClass="h-1 rounded-full bg-muted"
      rangeClass="rounded-full bg-primary"
      thumbClass="size-4 rounded-full bg-background border-2 border-primary shadow-sm"
    />
  );
}

export interface FieldRowProps {
  label: () => string;
  children: JSX.Element;
}

export function FieldRow(props: FieldRowProps): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      <View class="w-[88px]">
        <Label>{props.label()}</Label>
      </View>
      <View class="flex-1 flex-row items-center gap-2">{props.children}</View>
    </View>
  );
}

export interface TabRowProps {
  selected: () => number;
  keys: readonly TranslationKey[];
  onSelect: (at: number) => void;
}

export function TabRow(props: TabRowProps): JSX.Element {
  return <TabBar selected={props.selected} labels={props.keys.map((key) => t(key))} onSelect={props.onSelect} />;
}

