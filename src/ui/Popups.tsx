import { ContextMenu, HoverCard, Menu, MenuItem, MenuSeparator, Popover, Submenu, Tooltip } from "nsh/base";
import type { OpenChangeReason } from "nsh/base";
import { platform, split, Text, token, View } from "nsh";
import type { Accessor, JSX, ViewProps, ViewStyle } from "nsh";
import { Button, focusRing } from "./Button";
import { popoverGround } from "./Glass";
import { classes } from "./Style";
import { backdrop } from "./Tokens";

export const POPUP_SURFACE_CLASS = "min-w-[192px] rounded-lg border border-border p-1 shadow-lg";
const MOTION_CLASS = "transition-all duration-150 ease-out";
const POPUP_START = "opacity-0 scale-95";
const ITEM_CLASS = "rounded-sm px-2 py-1.5 transition-colors hover:bg-accent active:bg-accent focus:bg-accent disabled:opacity-50";

export function popupSurface(): ViewStyle {
  return popoverGround();
}

export function popupBackdrop(): ViewStyle {
  return { backgroundColor: backdrop() };
}

export function popupSurfaceProps(): { popupClass: string; popupStyle: ViewStyle; backdropStyle: ViewStyle } {
  return {
    popupClass: classes(POPUP_SURFACE_CLASS, MOTION_CLASS),
    popupStyle: popupSurface(),
    backdropStyle: popupBackdrop(),
  };
}

function popupMotion(): { popupStartingClass: string; popupEndingClass: string } {
  return { popupStartingClass: POPUP_START, popupEndingClass: POPUP_START };
}

function touch(): boolean {
  return !platform.desktop;
}

export interface PopupTriggerFrameProps extends ViewProps {
  summary: string;
  chevron?: boolean;
}

const TRIGGER_OWN = ["summary", "chevron", "children"] as const;

/** The field-like frame a `Select`, a `DatePicker` or a `Menu` opens from. */
export function PopupTriggerFrame(props: PopupTriggerFrameProps): JSX.Element {
  const [own, rest] = split(props, TRIGGER_OWN);
  return (
    <View
      {...rest}
      class={classes("flex-row items-center gap-2 rounded-(--radius) border border-input bg-background px-3 py-2 transition-colors", rest.class)}
      style={[{ minHeight: touch() ? 44 : 36 }, rest.style]}
      hoverStyle={{ backgroundColor: token("accent") }}
      activeStyle={{ backgroundColor: token("accent") }}
      focusStyle={[{ borderColor: token("ring") }, focusRing(), rest.focusStyle]}
    >
      <Text class="flex-1 text-sm text-foreground" style={{ numberOfLines: 1 }}>
        {own.summary}
      </Text>
      <If when={own.chevron}>
        <Text class="text-xs text-muted-foreground">▾</Text>
      </If>
    </View>
  );
}

export interface MenuEntryProps {
  onSelect?: () => void;
  disabled?: boolean;
  children?: JSX.Element;
}

export function MenuEntry(props: MenuEntryProps): JSX.Element {
  return (
    <MenuItem onSelect={props.onSelect} disabled={props.disabled} class={ITEM_CLASS}>
      <Text class="text-sm text-popover-foreground">{props.children}</Text>
    </MenuItem>
  );
}

export function DestructiveMenuEntry(props: MenuEntryProps): JSX.Element {
  return (
    <MenuItem
      onSelect={props.onSelect}
      disabled={props.disabled}
      destructive
      class="rounded-sm px-2 py-1.5 transition-colors hover:bg-destructive active:bg-destructive focus:bg-destructive disabled:opacity-50"
    >
      <Text class="text-sm text-destructive-foreground">{props.children}</Text>
    </MenuItem>
  );
}

export interface CheckableMenuEntryProps extends MenuEntryProps {
  checked: Accessor<boolean>;
  onChange: (checked: boolean) => void;
}

const CHECKABLE_OWN = ["checked", "onChange", "children"] as const;

export function CheckableMenuEntry(props: CheckableMenuEntryProps): JSX.Element {
  const [own, rest] = split(props, CHECKABLE_OWN);
  return (
    <MenuItem
      {...rest}
      checked={own.checked()}
      closeOnSelect={false}
      onSelect={() => own.onChange(!own.checked())}
      indicatorClass="opacity-0 checked:opacity-100"
      indicator={<Text class="text-xs text-popover-foreground">✓</Text>}
      class={ITEM_CLASS}
    >
      <Text class="text-sm text-popover-foreground">{own.children}</Text>
    </MenuItem>
  );
}

export function MenuDivider(props: Omit<ViewProps, "children">): JSX.Element {
  return <MenuSeparator {...props} class={classes("my-1 h-px bg-border", props.class)} />;
}

export interface SubmenuEntry {
  label: string;
  onSelect: () => void;
  destructive: boolean;
}

export interface SubmenuOfProps {
  label: string;
  items: SubmenuEntry[];
}

export function SubmenuOf(props: SubmenuOfProps): JSX.Element {
  return (
    <Submenu trigger={<MenuEntry>{props.label}</MenuEntry>}>
      <Each of={props.items} key="index">
        {(entry) => (
          <If when={entry().destructive} else={<MenuEntry onSelect={entry().onSelect}>{entry().label}</MenuEntry>}>
            <DestructiveMenuEntry onSelect={entry().onSelect}>{entry().label}</DestructiveMenuEntry>
          </If>
        )}
      </Each>
    </Submenu>
  );
}

export interface DropdownMenuProps {
  triggerLabel: string;
  children?: JSX.Element;
}

export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  return (
    <Menu {...popupSurfaceProps()} {...popupMotion()} offset={4} trigger={<DropdownTrigger label={props.triggerLabel} />}>
      {props.children}
    </Menu>
  );
}

function DropdownTrigger(props: { label: string }): JSX.Element {
  return (
    <Button variant="ghost" class="border border-input bg-background px-4" style={{ minHeight: touch() ? 44 : 36 }} onPress={() => {}}>
      {props.label}
    </Button>
  );
}

export interface ContextMenuOfProps {
  trigger: JSX.Element;
  children?: JSX.Element;
}

export function ContextMenuOf(props: ContextMenuOfProps): JSX.Element {
  return (
    <ContextMenu {...popupSurfaceProps()} {...popupMotion()} trigger={props.trigger}>
      {props.children}
    </ContextMenu>
  );
}

export interface PopoverOfProps {
  trigger: JSX.Element;
  onOpenChange: (open: boolean) => void;
  children?: JSX.Element;
}

export function PopoverOf(props: PopoverOfProps): JSX.Element {
  return (
    <Popover
      {...popupSurfaceProps()}
      {...popupMotion()}
      offset={6}
      margin={8}
      onOpenChange={(e) => props.onOpenChange(e.open)}
      trigger={props.trigger}
    >
      {props.children}
    </Popover>
  );
}

export interface HoverCardOfProps {
  trigger: JSX.Element;
  children?: JSX.Element;
}

export function HoverCardOf(props: HoverCardOfProps): JSX.Element {
  return (
    <HoverCard {...popupSurfaceProps()} {...popupMotion()} offset={6} margin={8} trigger={props.trigger}>
      {props.children}
    </HoverCard>
  );
}

export interface TooltipOfProps extends ViewProps {
  open?: Accessor<boolean>;
}

export function TooltipOf(props: TooltipOfProps): JSX.Element {
  return (
    <Tooltip open={props.open?.()} offset={6} startingClass={POPUP_START} endingClass={POPUP_START}>
      <View class="max-w-[240px] rounded-md border border-border bg-popover px-3 py-1.5 shadow-md">
        <Text class="text-xs text-popover-foreground">{props.children}</Text>
      </View>
    </Tooltip>
  );
}

export function wasCancelled(reason: OpenChangeReason): boolean {
  return reason === "cancel" || reason === "pressOutside" || reason === "backdropPress";
}
