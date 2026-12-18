import { Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../../ui/Button";
import { Section } from "../../ui/Layout";
import { Muted } from "../../ui/Text";

export function seriesColor(series: number): string {
  return [token("chart-1"), token("chart-2"), token("chart-3")][series % 3];
}

export function roundAway(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

export interface DemoProps {
  title: string;
  subtitle: string;
  children: JSX.Element;
}

export function Demo(props: DemoProps): JSX.Element {
  return (
    <Section title={props.title}>
      <Muted>{props.subtitle}</Muted>
      <View class="flex-col gap-3 rounded-lg border border-border bg-card p-3.5">{props.children}</View>
    </Section>
  );
}

export interface CaptionProps {
  testID: string;
  text: () => string;
}

export function Caption(props: CaptionProps): JSX.Element {
  return (
    <View testID={props.testID}>
      <Muted>{props.text()}</Muted>
    </View>
  );
}

export interface ToolButtonProps {
  testID?: string;
  label: () => string;
  disabled?: () => boolean;
  onPress: () => void;
}

export function ToolButton(props: ToolButtonProps): JSX.Element {
  return (
    <Button testID={props.testID} variant="outline" size="small" disabled={props.disabled?.() ?? false} onPress={props.onPress}>
      <Text class="text-xs font-medium text-foreground">{props.label()}</Text>
    </Button>
  );
}
