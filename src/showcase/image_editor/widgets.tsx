import { View } from "nsh";
import type { Signal } from "nsh";
import { SliderControl } from "../../ui/Slider";
import { Caption, RowLabel } from "../../ui/Text";
import * as design from "../../ui/Design";

export function SliderRow(props: { name: string; label: string; value: Signal<number>; min: number; max: number }) {
  return (
    <View class="gap-1" style={{ maxWidth: design.layout.fieldMax }}>
      <View class="flex-row items-center justify-between">
        <RowLabel>{props.label}</RowLabel>
        <View testID={`${props.name}-value`}>
          <Caption>{String(props.value())}</Caption>
        </View>
      </View>
      <SliderControl name={props.name} value={props.value} min={props.min} max={props.max} />
    </View>
  );
}
