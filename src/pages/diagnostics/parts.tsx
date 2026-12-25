import { View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../../ui/Button";
import { GroupCard, GroupSection } from "../../ui/GroupCard";
import { Divider } from "../../ui/Layout";
import { Muted } from "../../ui/Text";

export function Group(props: { title: string; testID?: string; children?: JSX.Element }) {
  return (
    <GroupSection title={props.title}>
      <GroupCard testID={props.testID}>{props.children}</GroupCard>
    </GroupSection>
  );
}

export function Block(props: { first?: boolean; children?: JSX.Element }) {
  return (
    <View class="w-full flex-col">
      <If when={!props.first}>
        <Divider />
      </If>
      <View class="w-full flex-col gap-3 py-3">{props.children}</View>
    </View>
  );
}

export function Note(props: { value: string; first?: boolean; class?: string }) {
  return (
    <View class="w-full flex-col">
      <If when={!props.first}>
        <Divider />
      </If>
      <View class="py-3">
        <Muted class={props.class}>{props.value}</Muted>
      </View>
    </View>
  );
}

export function Actions(props: { first?: boolean; children?: JSX.Element }) {
  return (
    <View class="w-full flex-col">
      <If when={!props.first}>
        <Divider />
      </If>
      <View class="flex-row flex-wrap gap-2 py-3">{props.children}</View>
    </View>
  );
}

export function Action(props: { label: string; testID?: string; disabled?: boolean; onPress: () => void }) {
  return (
    <View testID={props.testID}>
      <Button variant="outline" size="small" name={props.label} disabled={props.disabled} onPress={props.onPress}>
        {props.label}
      </Button>
    </View>
  );
}
