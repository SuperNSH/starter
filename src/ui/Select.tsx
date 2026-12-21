import { Combobox, Select } from "nsh/base";
import type { ComboboxProps, SelectEntry, SelectItem, SelectProps } from "nsh/base";
import { platform, split, Text, token, View, Image } from "nsh";
import type { Accessor, InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { focusRing } from "./Button";
import { fieldText, PopupTriggerFrame, popupSurface, popupSurfaceProps } from "./Popups";
import { classes } from "./Style";
import { svgUri, CHECK } from "./Icons";
import { fieldHeight, fieldSurface } from "./Field";

export function choice(value: string, title: string): SelectItem {
  return { value, title };
}

const ITEM_CLASS = "group rounded-lg focus:bg-accent selected:font-medium disabled:opacity-50";

function touch(): boolean {
  return !platform.desktop;
}

const FIELD_CLASS = "w-full transition-colors";

function fieldStyle(): ViewStyle {
  return { ...fieldSurface(), height: fieldHeight(), paddingHorizontal: 12 };
}

function searchStyle(): InputStyle {
  return { height: 36, paddingHorizontal: 12, fontSize: 14, placeholderColor: token("muted-foreground"), borderBottomWidth: 1, borderBottomColor: token("border") };
}

export interface SelectFieldProps extends Omit<SelectProps, "value" | "onChange" | "items" | "trigger"> {
  name?: string | null;
  items: SelectItem[];
  value: Accessor<string | null>;
  onChange?: (next: string | null) => void;
}

const SELECT_OWN = ["name", "items", "value", "onChange"] as const;

function rowStyle(): ViewStyle {
  return touch() ? { paddingHorizontal: 12, paddingVertical: 11, gap: 10 } : { paddingHorizontal: 10, paddingVertical: 6, gap: 8 };
}

export function SelectField(props: SelectFieldProps): JSX.Element {
  const [own, rest] = split(props, SELECT_OWN);
  const write = (next: string | null) => {
    if (own.onChange) own.onChange(next);
    else if ("set" in own.value) (own.value as Signal<string | null>).set(next);
  };
  const chosen = () => own.items.find((item) => item.value === own.value())?.title;
  return (
    <Select
      {...rest}
      items={own.items}
      value={own.value()}
      onChange={(e) => write(e.value)}
      accessibilityLabel={own.name ?? undefined}
      offset={6}
      {...popupSurfaceProps()}
      popupStyle={[popupSurface(), { minWidth: 220 }]}
      itemClass={ITEM_CLASS}
      searchStyle={searchStyle()}
      renderItem={(item: SelectEntry) => (
        <View class="flex-row items-center" style={rowStyle()}>
          <Text style={{ flex: 1, fontSize: fieldText(), color: token("popover-foreground") }}>{item.title}</Text>
          <Image src={svgUri(CHECK)} class="opacity-0 group-selected:opacity-100" style={{ width: 16, height: 16, tintColor: token("primary") }} />
        </View>
      )}
      trigger={<PopupTriggerFrame summary={chosen() ?? rest.placeholder ?? ""} muted={chosen() === undefined} chevron />}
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
      inputStyle={{ minHeight: fieldHeight(), paddingHorizontal: 0, fontSize: fieldText(), color: token("foreground"), placeholderColor: token("muted-foreground") }}
      footerStyle={{ borderTopWidth: 1, borderTopColor: token("border") }}
      class={classes(FIELD_CLASS, rest.class)}
      style={[fieldStyle(), rest.style]}
      focusStyle={[{ borderColor: token("ring") }, focusRing(), rest.focusStyle]}
    />
  );
}
