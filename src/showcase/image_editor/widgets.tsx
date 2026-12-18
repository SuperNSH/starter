import { View, Text, platform, token } from "nsh";
import type { Accessor, JSX, Signal } from "nsh";
import { Section } from "../../ui/Layout";
import { SliderControl } from "../../ui/Controls";
import { Muted } from "../../ui/Text";

export function SwatchChip(props: { selected: Accessor<boolean>; name: string; fill: string; onPress: () => void }) {
  const side = platform.desktop ? 30 : 44;
  return (
    <View
      role="button"
      accessibilityLabel={props.name}
      accessibilityState={{ selected: props.selected() }}
      onPress={props.onPress}
      activeStyle={{ opacity: 0.7 }}
      class="items-center justify-center rounded-full"
      style={{
        width: side,
        height: side,
        borderWidth: props.selected() ? 2 : 1,
        borderColor: props.selected() ? token("ring") : token("border"),
      }}
    >
      <View class="rounded-full" style={{ width: 18, height: 18, backgroundColor: props.fill }} />
    </View>
  );
}

export function SliderRow(props: { name: string; label: string; value: Signal<number>; min: number; max: number }) {
  return (
    <View class="gap-1">
      <View class="flex-row justify-between">
        <Text class="text-sm font-medium text-foreground">{props.label}</Text>
        <Muted>{`${props.label} ${props.value()}`}</Muted>
      </View>
      <SliderControl name={props.name} value={props.value} min={props.min} max={props.max} />
    </View>
  );
}

export function Divider() {
  return <View class="w-full bg-border" style={{ height: 1 }} />;
}

export function Panel(props: { title: string; children: JSX.Element }) {
  return <Section title={props.title}>{props.children}</Section>;
}
