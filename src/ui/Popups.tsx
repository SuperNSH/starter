import { ContextMenu, HoverCard, Menu, MenuItem, MenuSeparator, Popover, Submenu, Tooltip } from "nsh/base";
import { Image, platform, reduceMotion, split, Text, token, View } from "nsh";
import type { MenuPresentation } from "nsh/base";
import type { Accessor, ImageStyle, JSX, ViewProps, ViewStyle, WindowsProps } from "nsh";
import { Button } from "./Button";
import { listGround, menuGround, popoverGround, popupWindowsProps } from "./Glass";
import { solidControl } from "./GlassButton";
import { CHECK, lucide, svgUri } from "./Icons";
import { MenuGlass, PopupGlass } from "./LiquidGlass";
import { classes } from "./Style";
import { glassHover, withAlpha } from "./Tokens";
import * as design from "./Design";

export const POPUP_SURFACE_CLASS = "min-w-[192px] rounded-(--radius-overlay) border border-border p-1 shadow-lg";
const MOTION_CLASS = "transition-all duration-150 ease-out";
const POPUP_START = "opacity-0 scale-95";
const ITEM_SHAPE_CLASS = "rounded-(--radius-overlay-inner)";
export const DROPDOWN_ROW_CLASS = classes(ITEM_SHAPE_CLASS, "transition-colors hover:bg-foreground/10 active:bg-foreground/10 focus:bg-foreground/10 disabled:opacity-50");
const ITEM_CLASS = classes("px-3 py-1.5", DROPDOWN_ROW_CLASS);

export function popupSurface(): ViewStyle {
  return popoverGround();
}

export interface PopupSurfaceProps {
  popupClass: string;
  popupStyle: ViewStyle;
  popupWindows: WindowsProps;
}

export function popupSurfaceProps(): PopupSurfaceProps {
  return {
    popupClass: classes(POPUP_SURFACE_CLASS, MOTION_CLASS),
    popupStyle: popupSurface(),
    popupWindows: popupWindowsProps(),
  };
}

export function dropdownSurface(): ViewStyle {
  return listGround();
}

export interface DropdownSurfaceProps extends PopupSurfaceProps {
  presentation: MenuPresentation;
  margin: number;
  popupStartingClass: string;
  popupEndingClass: string;
}

export function dropdownSurfaceProps(): DropdownSurfaceProps {
  return { ...popupSurfaceProps(), ...popupMotion(), popupStyle: dropdownSurface(), presentation: "popover", margin: design.space.popup.margin };
}

export function menuSurfaceProps(): DropdownSurfaceProps {
  return { ...dropdownSurfaceProps(), popupStyle: menuGround() };
}

function itemHeight(): string | undefined {
  return touch() ? "min-h-11" : undefined;
}

export function menuRowClass(): string {
  return classes(ITEM_CLASS, itemHeight(), "flex-row items-center justify-between gap-3");
}

function popupMotion(): { popupStartingClass: string; popupEndingClass: string } {
  return { popupStartingClass: POPUP_START, popupEndingClass: POPUP_START };
}

function touch(): boolean {
  return !platform.desktop;
}

const CHEVRONS: string = lucide('<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>');

export function triggerHeight(): number {
  return design.sized(design.height.trigger);
}

export function fieldText(): number {
  return design.sized(design.font.field);
}

export function primaryRing(): ViewStyle {
  return { outlineWidth: design.focus.width, outlineOffset: design.focus.offset, outlineColor: token("ring") };
}

export interface PopupTriggerFrameProps extends ViewProps {
  summary: string;
  chevron?: boolean;
  muted?: boolean;
}

const TRIGGER_OWN = ["summary", "chevron", "muted", "children"] as const;

export function PopupTriggerFrame(props: PopupTriggerFrameProps): JSX.Element {
  const [own, rest] = split(props, TRIGGER_OWN);
  return (
    <View
      {...rest}
      class={classes("flex-row items-center transition-colors", rest.class)}
      style={[
        solidControl(),
        { minHeight: triggerHeight(), paddingHorizontal: design.space.field.side, paddingVertical: design.sized(design.space.field.block), gap: design.space.trigger.gap },
        rest.style,
      ]}
      hoverStyle={[{ backgroundColor: glassHover() }, rest.hoverStyle]}
      activeStyle={[reduceMotion() ? { opacity: design.opacity.triggerPressStill } : { opacity: design.opacity.triggerPress }, rest.activeStyle]}
      focusVisibleStyle={[primaryRing(), rest.focusVisibleStyle]}
    >
      <Text style={{ flex: 1, fontSize: fieldText(), numberOfLines: 1, color: own.muted ? token("muted-foreground") : token("foreground") }}>{own.summary}</Text>
      <If when={own.chevron}>
        <Image src={svgUri(CHEVRONS)} style={{ width: design.sized(design.icon.selectChevrons), height: design.sized(design.icon.selectChevrons), tintColor: withAlpha(token("foreground"), design.alpha.selectChevrons) } as ImageStyle} />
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
    <MenuItem onSelect={props.onSelect} disabled={props.disabled} class={classes(ITEM_CLASS, itemHeight(), "justify-center")}>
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
      class={classes("group justify-center px-3 py-1.5", ITEM_SHAPE_CLASS, "transition-colors hover:bg-destructive active:bg-destructive focus:bg-destructive disabled:opacity-50", itemHeight())}
    >
      <Text class="text-sm text-destructive group-hover:text-destructive-foreground group-active:text-destructive-foreground group-focus:text-destructive-foreground">{props.children}</Text>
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
      indicator={<Image src={svgUri(CHECK)} style={{ width: design.icon.menuCheck, height: design.icon.menuCheck, tintColor: token("popover-foreground") }} />}
      class={classes(ITEM_CLASS, itemHeight(), "flex-row items-center gap-2")}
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
      <MenuGlass>
        <Each of={props.items} key="index">
          {(entry) => (
            <If when={entry().destructive} else={<MenuEntry onSelect={entry().onSelect}>{entry().label}</MenuEntry>}>
              <DestructiveMenuEntry onSelect={entry().onSelect}>{entry().label}</DestructiveMenuEntry>
            </If>
          )}
        </Each>
      </MenuGlass>
    </Submenu>
  );
}

export interface DropdownMenuProps {
  triggerLabel: string;
  trigger?: JSX.Element;
  children?: JSX.Element;
}

export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  return (
    <Menu {...menuSurfaceProps()} offset={design.space.popup.menu} trigger={props.trigger ?? <DropdownTrigger label={props.triggerLabel} />}>
      <MenuGlass>{props.children}</MenuGlass>
    </Menu>
  );
}

function DropdownTrigger(props: { label: string }): JSX.Element {
  return (
    <Button variant="outline" onPress={() => {}}>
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
    <ContextMenu {...menuSurfaceProps()} trigger={props.trigger}>
      <MenuGlass>{props.children}</MenuGlass>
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
      offset={design.space.popup.popover}
      margin={design.space.popup.margin}
      onOpenChange={(e) => props.onOpenChange(e.open)}
      trigger={props.trigger}
    >
      <PopupGlass />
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
    <HoverCard {...popupSurfaceProps()} {...popupMotion()} offset={design.space.popup.popover} margin={design.space.popup.margin} trigger={props.trigger}>
      <PopupGlass />
      {props.children}
    </HoverCard>
  );
}

export interface TooltipOfProps extends ViewProps {
  open?: Accessor<boolean>;
}

export function TooltipOf(props: TooltipOfProps): JSX.Element {
  return (
    <Tooltip open={props.open?.()} offset={design.space.popup.popover} startingClass={POPUP_START} endingClass={POPUP_START}>
      <View class="max-w-[240px] rounded-(--radius-control) border border-border px-3 py-1.5 shadow-lg" style={popupSurface()}>
        <PopupGlass radius={design.radius.control} />
        <Text class="text-xs text-popover-foreground">{props.children}</Text>
      </View>
    </Tooltip>
  );
}
