import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger, Collapsible } from "nsh/base";
import { split, Text, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { Button, focusRing } from "./Button";
import { classes } from "./Style";

const SECTION_CLASS = "rounded-(--radius) border border-border bg-card";

export interface CollapsibleSectionProps {
  trigger: JSX.Element;
  open: Signal<boolean>;
  children?: JSX.Element;
}

const SECTION_OWN = ["trigger", "open", "children"] as const;

export function CollapsibleSection(props: CollapsibleSectionProps): JSX.Element {
  const [own] = split(props, SECTION_OWN);
  return (
    <Collapsible open={own.open()} reveal class={classes(SECTION_CLASS, "px-4 py-2")} content={own.children}>
      <Button variant="ghost" size="small" onPress={() => own.open.set(!own.open())}>
        {own.trigger}
      </Button>
    </Collapsible>
  );
}

export interface AccordionEntry {
  id: string;
  title: string;
  content: string;
}

export interface AccordionOfProps {
  entries: AccordionEntry[];
  value: Signal<string[]>;
  multiple?: boolean;
  testID?: string;
  class?: string;
}

const ACCORDION_OWN = ["entries", "value", "multiple", "testID"] as const;

export function AccordionOf(props: AccordionOfProps): JSX.Element {
  const [own, rest] = split(props, ACCORDION_OWN);
  return (
    <Accordion
      {...rest}
      value={own.value()}
      multiple={own.multiple}
      onChange={(e) => own.value.set(e.value)}
      testID={own.testID}
      class={classes("flex-col gap-2", rest.class)}
    >
      <Each of={own.entries} key="index">
        {(entry) => (
          <AccordionItem value={entry().id} class={SECTION_CLASS}>
            <AccordionHeader level={3}>
              <AccordionTrigger
                class="min-h-11 flex-row items-center justify-between px-4 py-2 transition-colors hover:bg-accent active:opacity-80 aria-expanded:bg-accent"
                focusVisibleStyle={{ outlineWidth: 2, outlineOffset: -2, outlineColor: token("ring") }}
              >
                <Text class="text-sm font-medium text-card-foreground">{entry().title}</Text>
                <Text class="text-xs text-muted-foreground">▾</Text>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel reveal keepMounted accessibilityLabel={entry().title}>
              <View class="px-4 pb-3">
                <Text class="text-sm text-muted-foreground">{entry().content}</Text>
              </View>
            </AccordionPanel>
          </AccordionItem>
        )}
      </Each>
    </Accordion>
  );
}
