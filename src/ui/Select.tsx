import { Combobox, Select } from "nsh/base";
import type { ComboboxProps, SelectEntry, SelectItem, SelectProps } from "nsh/base";
import { split, Text, token, View } from "nsh";
import type { Accessor, InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { focusRing } from "./Button";
import { PopupTriggerFrame, popupSurfaceProps } from "./Popups";
import { classes } from "./Style";

export function choice(value: string, title: string): SelectItem {
  return { value, title };
}

const ITEM_CLASS = "rounded-md focus:bg-accent selected:font-medium disabled:opacity-50";
const FIELD_CLASS = "w-full rounded-(--radius) border border-input bg-background transition-colors hover:bg-accent active:bg-accent";

function fieldStyle(): ViewStyle {
  return { height: 36, paddingHorizontal: 12 };
}

function searchStyle(): InputStyle {
  return { height: 36, paddingHorizontal: 12, fontSize: 14, borderBottomWidth: 1, borderBottomColor: token("border") };
}

export interface SelectFieldProps extends Omit<SelectProps, "value" | "onChange" | "items" | "trigger"> {
  name?: string | null;
  items: SelectItem[];
  value: Accessor<string | null>;
  onChange?: (next: string | null) => void;
}

const SELECT_OWN = ["name", "items", "value", "onChange"] as const;

export function SelectField(props: SelectFieldProps): JSX.Element {
  const [own, rest] = split(props, SELECT_OWN);
  const chosen = () => own.items.find((item) => item.value === own.value())?.title ?? rest.placeholder ?? "";
  return (
    <Select
      {...rest}
      items={own.items}
      value={own.value()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.value);
        else if ("set" in own.value) (own.value as Signal<string | null>).set(e.value);
      }}
      accessibilityLabel={own.name ?? undefined}
      offset={4}
      {...popupSurfaceProps()}
      itemClass={ITEM_CLASS}
      searchStyle={searchStyle()}
      renderItem={(item: SelectEntry) => (
        <View class="px-2 py-1.5">
          <Text class="text-sm text-popover-foreground">{item.title}</Text>
        </View>
      )}
      trigger={<PopupTriggerFrame summary={chosen()} chevron />}
    />
  );
}

export interface ComboboxFieldProps extends Omit<ComboboxProps, "value" | "onChange" | "items"> {
  name?: string | null;
  items: SelectItem[];
  value: Accessor<string[]>;
  onChange?: (next: string[]) => void;
}

const COMBOBOX_OWN = ["name", "items", "value", "onChange"] as const;

export function ComboboxField(props: ComboboxFieldProps): JSX.Element {
  const [own, rest] = split(props, COMBOBOX_OWN);
  return (
    <Combobox
      {...rest}
      items={own.items}
      value={own.value()}
      onChange={(e) => {
        if (own.onChange) own.onChange(e.value);
        else if ("set" in own.value) (own.value as Signal<string[]>).set(e.value);
      }}
      accessibilityLabel={own.name ?? undefined}
      offset={4}
      {...popupSurfaceProps()}
      itemClass={ITEM_CLASS}
      inputStyle={{ minHeight: 36, paddingHorizontal: 12, fontSize: 14, color: token("foreground") }}
      footerStyle={{ borderTopWidth: 1, borderTopColor: token("border") }}
      class={classes(FIELD_CLASS, rest.class)}
      style={[fieldStyle(), rest.style]}
      focusStyle={[{ borderColor: token("ring") }, focusRing(), rest.focusStyle]}
    />
  );
}
