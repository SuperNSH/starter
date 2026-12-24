import { focusRing } from "../../ui/Button";
import { View, platform, token } from "nsh";
import type { Accessor, JSX, Signal } from "nsh";
import { Section } from "../../ui/Layout";
import { SliderControl } from "../../ui/Slider";
import { Label, Muted } from "../../ui/Text";
import * as design from "../../ui/Design";

export function SwatchChip(props: { selected: Accessor<boolean>; name: string; fill: string; onPress: () => void }) {
  const side = platform.desktop ? 30 : 44;
  return (
    <View
      role="button"
      hoverStyle={{ opacity: design.demo.press.hover }}
      activeStyle={{ opacity: design.demo.press.active }}
      focusVisibleStyle={focusRing()}
      accessibilityLabel={props.name}
      accessibilityState={{ selected: props.selected() }}
      onPress={props.onPress}
      class="items-center justify-center rounded-full"
      style={{
        width: side,
        height: side,
        borderWidth: props.selected() ? design.border.strong : design.border.hairline,
        borderColor: props.selected() ? token("ring") : token("border"),
      }}
    >
      <View class="rounded-full" style={{ width: design.demo.swatch, height: design.demo.swatch, backgroundColor: props.fill, borderWidth: design.border.hairline, borderColor: token("border") }} />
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
