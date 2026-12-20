import { Combobox, Select } from "nsh/base";
import type { ComboboxProps, SelectEntry, SelectItem, SelectProps } from "nsh/base";
import { platform, split, Text, token, View } from "nsh";
import type { Accessor, InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { NativePopup } from "starter-native";
import { focusRing } from "./Button";
import { nativeFor } from "./Mix";
import { fieldText, PopupTriggerFrame, popupSurface, popupSurfaceProps } from "./Popups";
import { classes } from "./Style";

export function choice(value: string, title: string): SelectItem {
  return { value, title };
}

const ITEM_CLASS = "group rounded-lg focus:bg-accent selected:font-medium disabled:opacity-50";

function touch(): boolean {
  return !platform.desktop;
}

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
  native?: boolean;
}

const SELECT_OWN = ["name", "items", "value", "onChange", "native"] as const;

export interface PopupChoices {
  titles: string[];
  offset: number;
  selected: number;
}

export function popupChoices(items: readonly SelectItem[], value: string | null, placeholder: string | null | undefined): PopupChoices {
  const titles = items.map((item) => item.title);
  const at = items.findIndex((item) => item.value === value);
  if (at >= 0) return { titles, offset: 0, selected: at };
  return { titles: [placeholder ?? "", ...titles], offset: 1, selected: 0 };
}

function rowStyle(): ViewStyle {
  return touch() ? { paddingHorizontal: 12, paddingVertical: 11, gap: 10 } : { paddingHorizontal: 10, paddingVertical: 6, gap: 8 };
}

export function SelectField(props: SelectFieldProps): JSX.Element {
  const [own, rest] = split(props, SELECT_OWN);
  const write = (next: string | null) => {
    if (own.onChange) own.onChange(next);
    else if ("set" in own.value) (own.value as Signal<string | null>).set(next);
  };
  const choices = () => popupChoices(own.items, own.value(), rest.placeholder);
  const pick = (index: number) => {
    const item = own.items[index - choices().offset];
    if (item !== undefined && !item.disabled && item.value !== own.value()) write(item.value);
  };
  const chosen = () => own.items.find((item) => item.value === own.value())?.title;
  const drawn = () => (
    <Select
      {...rest}
      items={own.items}
      value={own.value()}
      onChange={(e) => write(e.value)}
      accessibilityLabel={own.name ?? undefined}
      offset={6}
      {...popupSurfaceProps()}
      popupStyle={[popupSurface(), { borderRadius: 14, padding: 6, minWidth: 220 }]}
      itemClass={ITEM_CLASS}
      searchStyle={searchStyle()}
      renderItem={(item: SelectEntry) => (
        <View class="flex-row items-center" style={rowStyle()}>
          <Text style={{ flex: 1, fontSize: fieldText(), color: token("popover-foreground") }}>{item.title}</Text>
          <Text class="opacity-0 group-selected:opacity-100" style={{ fontSize: fieldText(), fontWeight: 600, color: token("primary") }}>
            ✓
          </Text>
        </View>
      )}
      trigger={<PopupTriggerFrame summary={chosen() ?? rest.placeholder ?? ""} muted={chosen() === undefined} chevron />}
    />
  );
  return (
    <If when={own.native ?? nativeFor("select")} else={drawn()}>
      {() => (
        <View class="self-start" style={{ opacity: rest.disabled ? 0.5 : 1, pointerEvents: rest.disabled ? "none" : "auto" }}>
          <NativePopup
            items={choices().titles}
            selected={choices().selected}
            tint={token("primary")}
            label={own.name}
            testID={rest.testID}
            style={rest.style}
            onChange={(e) => pick(e.index)}
          />
        </View>
      )}
    </If>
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
