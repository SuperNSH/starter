import { Combobox, Select } from "nsh/base";
import type { ComboboxProps, SelectEntry, SelectGroup, SelectItem, SelectProps } from "nsh/base";
import { split, Text, token, View, Image } from "nsh";
import type { Accessor, InputStyle, JSX, Signal, ViewStyle } from "nsh";
import { disabledDim, focusRing } from "./State";
import { DROPDOWN_ROW_CLASS, dropdownSurface, dropdownSurfaceProps, fieldText } from "./Popups";
import { SelectTrigger } from "./SelectTrigger";
import { SystemSelect } from "./SystemSelect";
import { nativeFor } from "./Mix";
import { Badge } from "./Layout";
import { classes } from "./Style";
import { svgUri, CHECK } from "./Icons";
import { fieldHeight, fieldSurface } from "./Field";
import * as design from "./Design";
import { placeholderInk } from "./Tokens";

export function choice(value: string, title: string): SelectItem {
  return { value, title };
}

const ITEM_CLASS = classes("group", DROPDOWN_ROW_CLASS);

const FIELD_CLASS = "w-full transition-colors";

function fieldStyle(): ViewStyle {
  return { ...fieldSurface(), height: fieldHeight(), paddingHorizontal: design.space.md };
}

function searchStyle(): InputStyle {
  return { height: fieldHeight(), paddingHorizontal: design.space.md, fontSize: design.font.body, placeholderColor: placeholderInk(), borderBottomWidth: design.border.hairline, borderBottomColor: token("border") };
}

export interface SelectFieldProps extends Omit<SelectProps, "value" | "onChange" | "items" | "trigger" | "presentation" | "cleanable"> {
  name?: string | null;
  items: SelectItem[];
  value: Accessor<string | null>;
  onChange?: (next: string | null) => void;
  native?: boolean;
}

const SELECT_OWN = ["name", "items", "value", "onChange", "native"] as const;

function rowStyle(): ViewStyle {
  return { minHeight: design.sized(design.height.row), paddingHorizontal: design.space.md, paddingVertical: design.sized(design.space.rowBlock), gap: design.space.sm };
}

function choose(props: SelectFieldProps, next: string | null): void {
  if (props.onChange) props.onChange(next);
  else if ("set" in props.value) (props.value as Signal<string | null>).set(next);
}

function ListRow(props: { title: string }): JSX.Element {
  return (
    <View class="flex-row items-center" style={rowStyle()}>
      <Image src={svgUri(CHECK)} class="opacity-0 group-selected:opacity-100" style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("popover-foreground") }} />
      <Text style={{ flex: 1, fontSize: fieldText(), color: token("popover-foreground") }}>{props.title}</Text>
    </View>
  );
}

function ListHeading(props: { title: string }): JSX.Element {
  return (
    <View class="justify-center" style={rowStyle()}>
      <Text style={{ fontSize: design.font.caption, fontWeight: design.weight.medium, color: token("muted-foreground") }}>{props.title}</Text>
    </View>
  );
}

export function SelectField(props: SelectFieldProps): JSX.Element {
  return (
    <If when={(props.native ?? true) && nativeFor("select") && !props.searchable} else={<DrawnSelect {...props} />}>
      {() => (
        <SystemSelect
          name={props.name ?? ""}
          items={props.items}
          value={props.value()}
          onChoose={(next) => choose(props, next)}
          placeholder={props.placeholder ?? ""}
          disabled={props.disabled ?? false}
          testID={props.testID}
          class={props.class}
          style={[{ maxWidth: design.layout.fieldMax }, props.style]}
        />
      )}
    </If>
  );
}

function DrawnSelect(props: SelectFieldProps): JSX.Element {
  const [own, rest] = split(props, SELECT_OWN);
  const chosen = () => own.items.find((item) => item.value === own.value())?.title;
  return (
    <Select
      {...rest}
      style={[{ maxWidth: design.layout.fieldMax }, rest.style]}
      items={own.items}
      value={own.value()}
      onChange={(e) => choose(props, e.value)}
      accessibilityLabel={own.name ?? undefined}
      offset={design.space.xs}
      {...dropdownSurfaceProps()}
      popupStyle={[dropdownSurface(), { minWidth: design.layout.selectMinWidth }]}
      itemClass={ITEM_CLASS}
      searchStyle={searchStyle()}
      renderItem={(item: SelectEntry) => <ListRow title={item.title} />}
      renderGroup={(group: SelectGroup) => <ListHeading title={group.title} />}
      trigger={<SelectTrigger title={chosen()} placeholder={rest.placeholder ?? ""} />}
    />
  );
}

export interface ComboboxFieldProps extends Omit<ComboboxProps, "value" | "onChange" | "items" | "presentation"> {
  name?: string | null;
  items: SelectItem[];
  value: Accessor<string[]>;
  onChange?: (next: string[]) => void;
}

const COMBOBOX_OWN = ["name", "items", "value", "onChange"] as const;

export function ComboboxField(props: ComboboxFieldProps): JSX.Element {
  const [own, rest] = split(props, COMBOBOX_OWN);
  const title = (value: string) => own.items.find((item) => item.value === value)?.title ?? value;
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
      offset={design.space.xs}
      disabledStyle={[disabledDim(), rest.disabledStyle]}
      placeholder={own.value().length === 0 ? rest.placeholder : null}
      prefix={
        <If when={own.value().length > 0}>
          <View class="flex-row items-center gap-1">
            <Each of={own.value()}>{(value) => <Badge class="self-center">{title(value())}</Badge>}</Each>
          </View>
        </If>
      }
      {...dropdownSurfaceProps()}
      itemClass={ITEM_CLASS}
      renderItem={(item: SelectEntry) => <ListRow title={item.title} />}
      renderGroup={(group: SelectGroup) => <ListHeading title={group.title} />}
      inputStyle={{ minHeight: fieldHeight() - design.border.strong, paddingHorizontal: 0, fontSize: fieldText(), color: token("foreground"), placeholderColor: placeholderInk() }}
      footerStyle={{ borderTopWidth: design.border.hairline, borderTopColor: token("border") }}
      class={classes(FIELD_CLASS, rest.class)}
      style={[fieldStyle(), { gap: design.space.sm, maxWidth: design.layout.fieldMax }, rest.style]}
      focusStyle={[focusRing(), rest.focusStyle]}
    />
  );
}
