import { focusRing } from "../../ui/Button";
import { View, platform, token } from "nsh";
import type { Accessor, JSX, Signal } from "nsh";
import { Section } from "../../ui/Layout";
import { SliderControl } from "../../ui/Slider";
import { Label, Muted } from "../../ui/Text";

export function SwatchChip(props: { selected: Accessor<boolean>; name: string; fill: string; onPress: () => void }) {
  const side = platform.desktop ? 30 : 44;
  return (
    <View
      role="button"
      hoverStyle={{ opacity: 0.85 }}
      activeStyle={{ opacity: 0.7 }}
      focusVisibleStyle={focusRing()}
      accessibilityLabel={props.name}
      accessibilityState={{ selected: props.selected() }}
      onPress={props.onPress}
      class="items-center justify-center rounded-full"
      style={{
        width: side,
        height: side,
        borderWidth: props.selected() ? 2 : 1,
        borderColor: props.selected() ? token("ring") : token("border"),
      }}
    >
      <View class="rounded-full" style={{ width: 18, height: 18, backgroundColor: props.fill, borderWidth: 1, borderColor: token("border") }} />
    </View>
  );
}

export function SliderRow(props: { name: string; label: string; value: Signal<number>; min: number; max: number }) {
  return (
    <View class="gap-1">
      <View class="flex-row justify-between">
        <Label>{props.label}</Label>
        <View testID={`${props.name}-value`}>
          <Muted>{String(props.value())}</Muted>
        </View>
      </View>
      <SliderControl name={props.name} value={props.value} min={props.min} max={props.max} />
    </View>
  );
}

export function Panel(props: { title: string; children: JSX.Element }) {
  return <Section title={props.title}>{props.children}</Section>;
}
