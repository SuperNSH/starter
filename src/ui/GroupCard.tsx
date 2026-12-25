import { View, split, type JSX, type ViewProps } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Divider, rowHeight } from "./Layout";
import { Chevron } from "./Nav";
import { focusRing, hoverWash, pressWash } from "./State";
import { classes } from "./Style";
import { Caption, RowLabel, SectionTitle } from "./Text";

export interface GroupSectionProps extends ViewProps {
  title?: string;
  suffix?: string;
  footnote?: string;
  trailing?: JSX.Element;
}

const GROUP_SECTION_OWN = ["title", "suffix", "footnote", "trailing", "children"] as const;

export function GroupSection(props: GroupSectionProps): JSX.Element {
  const [own, rest] = split(props, GROUP_SECTION_OWN);
  return (
    <View {...rest} class={classes("w-full flex-col gap-2", rest.class)}>
      <If when={own.title !== undefined && own.title.length > 0}>
        {() => (
          <View class="flex-row items-center gap-2">
            <View class="flex-1 flex-row items-baseline gap-2">
              <SectionTitle role="header">{own.title ?? ""}</SectionTitle>
              <If when={own.suffix !== undefined && own.suffix.length > 0}>
                {() => (
                  <Caption>{own.suffix ?? ""}</Caption>
                )}
              </If>
            </View>
            {own.trailing}
          </View>
        )}
      </If>
      {own.children}
      <If when={own.footnote !== undefined && own.footnote.length > 0}>
        {() => (
          <Caption>{own.footnote ?? ""}</Caption>
        )}
      </If>
    </View>
  );
}

const CHILDREN = ["children"] as const;

export function GroupCard(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View
      {...rest}
      class={classes("w-full flex-col rounded-(--radius-card) border border-border bg-card px-4 text-card-foreground", rest.class)}
    >
      {own.children}
    </View>
  );
}

export interface GroupRowProps {
  label: string;
  labelTestID?: string;
  description?: string;
  icon?: JSX.Element;
  control?: JSX.Element;
  first?: boolean;
  testID?: string;
}

export function GroupRow(props: GroupRowProps): JSX.Element {
  return (
    <View testID={props.testID} class="w-full flex-col">
      <If when={!props.first}>
        {() => <Divider />}
      </If>
      <View
        class="w-full flex-row items-center gap-3 py-2"
        style={{ minHeight: rowHeight(Boolean(props.description)) }}
      >
        {props.icon}
        <View class="flex-1 flex-col gap-1">
          <View testID={props.labelTestID}>
            <RowLabel>{props.label}</RowLabel>
          </View>
          <If when={props.description !== undefined && props.description.length > 0}>
            {() => <Caption>{props.description ?? ""}</Caption>}
          </If>
        </View>
        {props.control}
      </View>
    </View>
  );
}

export interface DisclosureRowProps {
  label: string;
  description?: string;
  value?: string;
  first?: boolean;
  testID?: string;
  onPress: () => void;
}

export function DisclosureRow(props: DisclosureRowProps): JSX.Element {
  return (
    <View class="w-full flex-col">
      <If when={!props.first}>
        {() => <Divider />}
      </If>
      <BaseButton
        testID={props.testID}
        accessibilityLabel={props.label}
        onPress={props.onPress}
        class="-mx-2 flex-row items-center gap-3 rounded-(--radius-control) px-2 py-2 transition-colors"
        style={{ minHeight: rowHeight(Boolean(props.description)) }}
        hoverStyle={hoverWash()}
        activeStyle={pressWash()}
        focusVisibleStyle={focusRing()}
      >
        <View class="flex-1 flex-col gap-1">
          <RowLabel>{props.label}</RowLabel>
          <If when={props.description !== undefined && props.description.length > 0}>
            {() => <Caption>{props.description ?? ""}</Caption>}
          </If>
        </View>
        <If when={props.value !== undefined && props.value.length > 0}>
          {() => <Caption>{props.value ?? ""}</Caption>}
        </If>
        <Chevron />
      </BaseButton>
    </View>
  );
}
