import { Image, platform, Text, View, split, token, type JSX, type ViewProps } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { focusRing } from "./Button";
import { CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import { SectionTitle } from "./Text";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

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
          <View class="flex-row items-center gap-2 pl-1">
            <View class="flex-1 flex-row items-baseline gap-2">
              <SectionTitle role="header">{own.title ?? ""}</SectionTitle>
              <If when={own.suffix !== undefined && own.suffix.length > 0}>
                {() => (
                  <Text class="text-xs font-normal" style={{ color: token("muted-foreground") }}>
                    {own.suffix ?? ""}
                  </Text>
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
          <Text class="px-1 text-xs" style={{ color: token("muted-foreground") }}>
            {own.footnote ?? ""}
          </Text>
        )}
      </If>
    </View>
  );
}

const CHILDREN = ["children"] as const;

function rowLabelClass(): string {
  return platform.desktop ? "text-sm font-medium" : "text-base font-medium";
}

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
        {() => <View class="h-px w-full bg-border" />}
      </If>
      <View
        class="w-full flex-row items-center gap-3 py-3"
        style={{ minHeight: props.description ? design.height.groupRowDetailed : design.height.groupRow }}
      >
        {props.icon}
        <View class="flex-1 flex-col gap-1">
          <If
            when={props.labelTestID !== undefined}
            else={
              <Text class={rowLabelClass()} style={{ color: token("foreground") }}>
                {props.label}
              </Text>
            }
          >
            {() => (
              <View testID={props.labelTestID}>
                <Text class={rowLabelClass()} style={{ color: token("foreground") }}>
                  {props.label}
                </Text>
              </View>
            )}
          </If>
          <If when={props.description !== undefined && props.description.length > 0}>
            {() => (
              <Text class="text-xs" style={{ color: token("muted-foreground") }}>
                {props.description ?? ""}
              </Text>
            )}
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
        {() => <View class="h-px w-full bg-border" />}
      </If>
      <BaseButton
        testID={props.testID}
        accessibilityLabel={props.label}
        onPress={props.onPress}
        class="-mx-2 flex-row items-center gap-3 rounded-(--radius-control) px-2 py-3 transition-colors"
        style={{ minHeight: props.description ? design.height.groupRowDetailed : design.height.groupRow }}
        hoverStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.rowHover) }}
        activeStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.rowPress) }}
        focusVisibleStyle={focusRing()}
      >
        <View class="flex-1 flex-col gap-1">
          <Text class={rowLabelClass()} style={{ color: token("foreground") }}>
            {props.label}
          </Text>
          <If when={props.description !== undefined && props.description.length > 0}>
            {() => (
              <Text class="text-xs" style={{ color: token("muted-foreground") }}>
                {props.description ?? ""}
              </Text>
            )}
          </If>
        </View>
        <If when={props.value !== undefined && props.value.length > 0}>
          {() => (
            <Text class="text-xs" style={{ color: token("muted-foreground") }}>
              {props.value ?? ""}
            </Text>
          )}
        </If>
        <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.icon.rowChevron, height: design.icon.rowChevron, tintColor: token("muted-foreground") }} />
      </BaseButton>
    </View>
  );
}
