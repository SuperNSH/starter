import { Text, token, View, type JSX } from "nsh";
import { Button } from "./Button";

export function middleTruncate(text: string, max: number): string {
  if (text.length <= max || max < 4) return text;
  const head = Math.ceil((max - 1) / 2);
  const tail = max - 1 - head;
  return `${text.slice(0, head)}…${text.slice(text.length - tail)}`;
}

export interface MetricProps {
  label: string;
  value: string;
  detail?: string;
  testID?: string;
}

export function Metric(props: MetricProps): JSX.Element {
  return (
    <View testID={props.testID} class="flex-col gap-0.5">
      <Text class="text-[11px] font-medium" style={{ color: token("muted-foreground"), numberOfLines: 1 }}>
        {props.label}
      </Text>
      <Text class="text-[16px] font-semibold" style={{ color: token("foreground"), numberOfLines: 1 }}>
        {props.value}
      </Text>
      <If when={props.detail !== undefined}>
        <Text class="text-[11px]" style={{ color: token("muted-foreground"), numberOfLines: 1 }}>
          {props.detail}
        </Text>
      </If>
    </View>
  );
}

export interface KeyValueProps {
  label: string;
  value: string;
  mono?: boolean;
  copy?: boolean;
  maxChars?: number;
  first?: boolean;
  testID?: string;
}

export interface StatusDotProps {
  color: string;
  size?: number;
  testID?: string;
}

