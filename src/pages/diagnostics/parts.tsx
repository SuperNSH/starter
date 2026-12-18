import { View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Layout";
import { Text } from "nsh";

export function Section(props: { title: string }) {
  return <Text role="header" class="text-xs font-semibold uppercase text-muted-foreground">{props.title}</Text>;
}

export function Panel(props: { children?: JSX.Element }) {
  return <Card>{props.children}</Card>;
}

export function Row(props: { label: string; value: string; tone?: string }) {
  return (
    <View class="w-full flex-row items-start gap-3">
      <Text class="w-[120px] shrink-0 text-sm text-muted-foreground">{props.label}</Text>
      <Text class="flex-1 text-sm" style={{ color: props.tone ?? undefined, numberOfLines: 3 }}>
        {props.value}
      </Text>
    </View>
  );
}

export function Actions(props: { children?: JSX.Element }) {
  return <View class="flex-row flex-wrap gap-2">{props.children}</View>;
}

export function Action(props: { name: string; label: string; testID?: string; disabled?: boolean; onPress: () => void }) {
  return (
    <View testID={props.testID}>
      <Button variant="outline" size="small" name={props.name} disabled={props.disabled} onPress={props.onPress}>
        {props.label}
      </Button>
    </View>
  );
}

export function Muted(props: { value: string; testID?: string }) {
  return <Text testID={props.testID} class="text-sm text-muted-foreground">{props.value}</Text>;
}
