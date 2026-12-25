import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger, Collapsible } from "nsh/base";
import { Image, split, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { Button } from "./Button";
import { CHEVRON_DOWN, svgUri } from "./Icons";
import { usePace } from "./Motion";
import { focusRing, hoverWash, pressWash } from "./State";
import { classes } from "./Style";
import { Muted, RowLabel } from "./Text";
import * as design from "./Design";

const SECTION_CLASS = "rounded-(--radius-card) border border-border bg-card";

export interface CollapsibleSectionProps {
  trigger: JSX.Element;
  open: Signal<boolean>;
  children?: JSX.Element;
}

const SECTION_OWN = ["trigger", "open", "children"] as const;

export function CollapsibleSection(props: CollapsibleSectionProps): JSX.Element {
  const [own] = split(props, SECTION_OWN);
  const pace = usePace();
  return (
    <Collapsible open={own.open()} reveal={pace("normal") > 0} class={classes(SECTION_CLASS, "px-4 py-2")} content={<View class="pt-1 pb-1">{own.children}</View>}>
      <Button variant="ghost" size="small" expanded={own.open()} style={{ paddingHorizontal: design.space.sm, marginHorizontal: -design.space.sm, backgroundColor: "transparent" }} hoverStyle={hoverWash()} activeStyle={{ ...pressWash(), opacity: 1 }} focusVisibleStyle={focusRing()} onPress={() => own.open.set(!own.open())}>
        <View class="w-full flex-row items-center justify-between">
          {typeof own.trigger === "string" ? <RowLabel>{own.trigger}</RowLabel> : own.trigger}
          <Image src={svgUri(CHEVRON_DOWN)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("muted-foreground"), transform: [{ rotate: own.open() ? "180deg" : "0deg" }] }} />
        </View>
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
  const pace = usePace();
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
          <AccordionItem value={entry().id} class={classes(SECTION_CLASS, "overflow-hidden")}>
            <AccordionHeader level={3}>
              <AccordionTrigger
                class="min-h-11 flex-row items-center justify-between px-4 py-2 transition-colors hover:bg-foreground/6 active:bg-foreground/12"
                focusVisibleStyle={focusRing(design.focus.inset)}
              >
                <RowLabel>{entry().title}</RowLabel>
                <Image src={svgUri(CHEVRON_DOWN)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("muted-foreground"), transform: [{ rotate: own.value().includes(entry().id) ? "180deg" : "0deg" }] }} />
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel reveal={pace("normal") > 0} keepMounted accessibilityLabel={entry().title}>
              <View class="px-4 pt-1 pb-3">
                <Muted>{entry().content}</Muted>
              </View>
            </AccordionPanel>
          </AccordionItem>
        )}
      </Each>
    </Accordion>
  );
}
