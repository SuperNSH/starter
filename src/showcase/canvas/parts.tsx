import { token, View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../../ui/Button";
import { Card, Section } from "../../ui/Layout";
import { Caption as Hint, Muted } from "../../ui/Text";

export function seriesColor(series: number): string {
  return [token("chart-1"), token("chart-2"), token("chart-3")][series % 3];
}

export function roundAway(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

export interface DemoProps {
  title: string;
  hint?: string;
  children: JSX.Element;
}

export function Demo(props: DemoProps): JSX.Element {
  return (
    <Section title={props.title}>
      <Card>
        {props.children}
        <If when={props.hint !== undefined}>{() => <Hint>{props.hint ?? ""}</Hint>}</If>
      </Card>
    </Section>
  );
}

export function Controls(props: { children: JSX.Element }): JSX.Element {
  return <View class="flex-row flex-wrap items-center gap-x-4 gap-y-2">{props.children}</View>;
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
      {props.label()}
    </Button>
  );
}
