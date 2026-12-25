import { cleanup, keymap, platform, signal } from "nsh";
import type { JSX, ViewRef } from "nsh";
import { MenuButton } from "nsh/base";
import type { MenuButtonItem, SelectItem, SelectProps } from "nsh/base";
import { Menu } from "nsh/desktop";
import type { MenuItem } from "nsh/desktop";
import * as design from "./Design";
import { SelectTrigger } from "./SelectTrigger";
import { disabledDim } from "./State";

export interface SystemSelectProps {
  name: string;
  items: SelectItem[];
  value: string | null;
  onChoose: (next: string) => void;
  placeholder: string;
  disabled: boolean;
  testID?: string;
  class?: SelectProps["class"];
  style?: SelectProps["style"];
}

interface Section {
  title: string;
  items: SelectItem[];
}

export function sectionsOf(items: readonly SelectItem[]): Section[] {
  const sections: Section[] = [];
  for (const item of items) {
    const title = item.group ?? "";
    const last = sections.at(-1);
    if (last?.title === title) last.items.push(item);
    else sections.push({ title, items: [item] });
  }
  return sections;
}

function touchItems(items: readonly SelectItem[], value: string | null): MenuButtonItem[] {
  return sectionsOf(items).map((section) => ({
    id: "",
    label: section.title,
    inline: true,
    singleSelection: true,
    items: section.items.map((item) => ({ id: item.value, label: item.title, checked: item.value === value, disabled: item.disabled })),
  }));
}

function macItems(items: readonly SelectItem[], value: string | null, choose: (next: string) => void): MenuItem[] {
  return sectionsOf(items).flatMap((section, at): MenuItem[] => [
    ...(at > 0 ? [{ type: "separator" as const }] : []),
    ...(section.title === "" ? [] : [{ label: section.title, disabled: true }]),
    ...section.items.map((item) => ({ label: item.title, checked: item.value === value, disabled: item.disabled, onSelect: () => choose(item.value) })),
  ]);
}

function titleOf(props: SystemSelectProps): string | undefined {
  return props.items.find((item) => item.value === props.value)?.title;
}

export function SystemSelect(props: SystemSelectProps): JSX.Element {
  return (
    <If when={platform.os === "ios"} else={<MacSelect {...props} />}>
      {() => <TouchSelect {...props} />}
    </If>
  );
}

function TouchSelect(props: SystemSelectProps): JSX.Element {
  return (
    <MenuButton
      testID={props.testID}
      class={props.class}
      style={props.style}
      disabled={props.disabled}
      disabledStyle={disabledDim()}
      accessibilityLabel={[props.name, titleOf(props) ?? props.placeholder].filter((part) => part !== "").join(", ")}
      items={touchItems(props.items, props.value)}
      onSelect={(e) => props.onChoose(e.id)}
    >
      <SelectTrigger title={titleOf(props)} placeholder={props.placeholder} />
    </MenuButton>
  );
}

function MacSelect(props: SystemSelectProps): JSX.Element {
  const open = signal(false);
  let trigger: ViewRef | undefined;
  let unbindKeys: () => void = () => undefined;
  cleanup(() => unbindKeys());
  const show = async () => {
    if (props.disabled || open()) return;
    open.set(true);
    try {
      const at = await trigger?.measure();
      const below = at ? { x: at.pagePosition.x, y: at.pagePosition.y + at.bounds.size.height + design.space.xs } : undefined;
      await Menu.popup(macItems(props.items, props.value, props.onChoose), below);
    } finally {
      open.set(false);
    }
  };
  return (
    <SelectTrigger
      ref={(node: ViewRef) => (trigger = node)}
      testID={props.testID}
      class={props.class}
      style={props.style}
      title={titleOf(props)}
      placeholder={props.placeholder}
      accessible
      role="combobox"
      accessibilityLabel={props.name}
      accessibilityValue={{ text: titleOf(props) ?? props.placeholder }}
      accessibilityState={{ disabled: props.disabled, expanded: open(), hasPopup: true }}
      disabled={props.disabled}
      onPress={() => void show()}
      onFocus={() => {
        unbindKeys();
        unbindKeys = keymap.bind({ down: () => void show(), up: () => void show() }, { forFocus: true });
      }}
      onBlur={() => unbindKeys()}
    />
  );
}
