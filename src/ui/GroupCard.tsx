import { Text, View, split, token, type JSX, type ViewProps } from "nsh";
import { classes } from "./Style";

export interface GroupSectionProps extends ViewProps {
  title?: string;
  footnote?: string;
  trailing?: JSX.Element;
}

const GROUP_SECTION_OWN = ["title", "footnote", "trailing", "children"] as const;

export function GroupSection(props: GroupSectionProps): JSX.Element {
  const [own, rest] = split(props, GROUP_SECTION_OWN);
  return (
    <View {...rest} class={classes("w-full flex-col gap-2", rest.class)}>
      <If when={own.title !== undefined && own.title.length > 0}>
        {() => (
          <View class="flex-row items-end gap-2 px-2.5">
            <Text role="header" class="flex-1 text-[13px] font-semibold" style={{ color: token("foreground") }}>
              {own.title ?? ""}
            </Text>
            {own.trailing}
          </View>
        )}
      </If>
      {own.children}
      <If when={own.footnote !== undefined && own.footnote.length > 0}>
        {() => (
          <Text class="px-2.5 text-[11px]" style={{ color: token("muted-foreground") }}>
            {own.footnote ?? ""}
          </Text>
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
      class={classes("w-full flex-col rounded-[10px] border border-border bg-card px-3 text-card-foreground", rest.class)}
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
        {() => <View class="h-px w-full bg-border" style={{ opacity: 0.65 }} />}
      </If>
      <View
        class="w-full flex-row items-center gap-3 py-2"
        style={{ minHeight: props.description ? 46 : 40 }}
      >
        {props.icon}
        <View class="flex-1 flex-col gap-0.5">
          <If
            when={props.labelTestID !== undefined}
            else={
              <Text class="text-[13px]" style={{ color: token("foreground") }}>
                {props.label}
              </Text>
            }
          >
            {() => (
              <View testID={props.labelTestID}>
                <Text class="text-[13px]" style={{ color: token("foreground") }}>
                  {props.label}
                </Text>
              </View>
            )}
          </If>
          <If when={props.description !== undefined && props.description.length > 0}>
            {() => (
              <Text class="text-[11px]" style={{ color: token("muted-foreground") }}>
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
