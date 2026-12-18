import { split, Text, token } from "nsh";
import { Tab, Tabs } from "nsh/base";
import type { Accessor, JSX, ViewProps } from "nsh";
import { classes } from "./Style";

export interface SegmentOption {
  value: string;
  label: string;
  testID?: string;
  disabled?: boolean;
}

export interface SegmentedProps extends ViewProps {
  options: readonly SegmentOption[];
  selected: Accessor<string>;
  onSelect: (value: string) => void;
}

const SEGMENTED_OWN = ["options", "selected", "onSelect", "children"] as const;

/** One choice out of a few, each option with its own test id; TabBar has no per-option ids. */
export function Segmented(props: SegmentedProps): JSX.Element {
  const [own, rest] = split(props, SEGMENTED_OWN);
  return (
    <Tabs {...rest} class={classes("flex-row self-start gap-1 rounded-(--radius) bg-muted p-1", rest.class)}>
      <Each of={own.options as SegmentOption[]} key="index">
        {(option) => {
          const on = () => own.selected() === option().value;
          return (
            <Tab
              testID={option().testID}
              disabled={option().disabled}
              selected={on()}
              onPress={() => own.onSelect(option().value)}
              class="rounded-sm px-3 py-1.5 active:opacity-80 disabled:opacity-50"
              focusStyle={{ outlineWidth: 2, outlineOffset: 1, outlineColor: token("ring") }}
            >
              <Text class="text-sm font-medium" style={{ color: on() ? token("foreground") : token("muted-foreground") }}>
                {option().label}
              </Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}
