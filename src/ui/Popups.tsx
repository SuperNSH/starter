import { ContextMenu, HoverCard, Menu, MenuItem, MenuSeparator, Popover, Submenu, Tooltip } from "nsh/base";
import { Image, platform, split, Text, token, View } from "nsh";
import type { MenuPresentation, OpenChangeReason } from "nsh/base";
import type { Accessor, Align, ImageStyle, JSX, Placement, ViewProps, ViewStyle, WindowsProps } from "nsh";
import { Button } from "./Button";
import { menuGround, popoverGround, popupWindowsProps } from "./Glass";
import { solidControl } from "./GlassButton";
import { CHECK, CHEVRON_RIGHT, lucide, svgUri } from "./Icons";
import { listSurface, MenuGlass, PopupGlass } from "./LiquidGlass";
import { usePace } from "./Motion";
import { focusRing, pressDim, disabledDim } from "./State";
import { classes } from "./Style";
import { Label } from "./Text";
import { glassHover, withAlpha } from "./Tokens";
import * as design from "./Design";

export const POPUP_SURFACE_CLASS = "min-w-[192px] rounded-(--radius-overlay) border border-border p-1 shadow-overlay";
const MOTION_CLASS = "transition-opacity ease-out";
const POPUP_START = "opacity-0";
const ITEM_SHAPE_CLASS = "rounded-(--radius-overlay-inner)";
export const DROPDOWN_ROW_CLASS = classes(ITEM_SHAPE_CLASS, "transition-colors hover:bg-foreground/10 active:bg-foreground/10 focus:bg-foreground/10 disabled:opacity-50");
const ITEM_CLASS = classes("px-3 py-1", DROPDOWN_ROW_CLASS);

function fading(): ViewStyle {
  const pace = usePace();
  return { transitionDuration: pace("fast") };
}

export function popupSurface(): ViewStyle {
  return { ...popoverGround(), ...fading() };
}

export interface PopupSurfaceProps {
  popupClass: string;
  popupStyle: ViewStyle;
  popupWindows: WindowsProps;
  popupStartingClass: string;
  popupEndingClass: string;
}

export function popupSurfaceProps(): PopupSurfaceProps {
  return {
    popupClass: classes(POPUP_SURFACE_CLASS, MOTION_CLASS),
    popupStyle: popupSurface(),
    popupWindows: popupWindowsProps(),
    popupStartingClass: POPUP_START,
    popupEndingClass: POPUP_START,
  };
}

export function dropdownSurface(): ViewStyle {
  return { ...listSurface(), ...fading() };
}

export interface DropdownSurfaceProps extends PopupSurfaceProps {
  presentation: MenuPresentation;
  margin: number;
}

export function dropdownSurfaceProps(): DropdownSurfaceProps {
  return { ...popupSurfaceProps(), popupStyle: dropdownSurface(), presentation: "popover", margin: design.space.sm };
}

export function menuSurfaceProps(): DropdownSurfaceProps {
  return { ...dropdownSurfaceProps(), popupStyle: { ...menuGround(), ...fading() } };
}

function itemHeight(): string {
  return touch() ? "min-h-11" : "min-h-8";
}

function menuRowClass(): string {
  return classes(ITEM_CLASS, itemHeight(), "flex-row items-center justify-between gap-3");
}

function touch(): boolean {
  return !platform.desktop;
}

const CHEVRONS: string = lucide('<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>');

export function triggerHeight(): number {
  return design.sized(design.height.control.medium);
}

export function fieldText(): number {
  return design.sized(design.font.control);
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
        { minHeight: triggerHeight(), paddingHorizontal: design.space.md, paddingVertical: design.sized(design.space.block), gap: design.space.sm },
        rest.style,
      ]}
      hoverStyle={[{ backgroundColor: glassHover() }, rest.hoverStyle]}
      activeStyle={[pressDim(), rest.activeStyle]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
      disabledStyle={[disabledDim(), rest.disabledStyle]}
    >
      <Text style={{ flexGrow: 1, flexShrink: 1, fontSize: fieldText(), numberOfLines: 1, color: own.muted ? token("muted-foreground") : token("foreground") }}>{own.summary}</Text>
      <If when={own.chevron}>
        <Image src={svgUri(CHEVRONS)} style={{ width: design.sized(design.icon.mark), height: design.sized(design.icon.mark), tintColor: withAlpha(token("foreground"), design.alpha.half) } as ImageStyle} />
      </If>
    </View>
  );
}

export interface MenuEntryProps {
  onSelect?: () => void;
  disabled?: boolean;
  name?: string;
  trailing?: JSX.Element;
  children?: JSX.Element;
}

export function MenuLabel(props: { children?: JSX.Element }): JSX.Element {
  return <Label class="px-3 pb-1 pt-2 text-muted-foreground">{props.children}</Label>;
}

export function MenuEntry(props: MenuEntryProps): JSX.Element {
  return (
    <MenuItem accessibilityLabel={props.name} onSelect={props.onSelect} disabled={props.disabled} class={menuRowClass()}>
      <Text class="flex-1 text-sm text-popover-foreground">{props.children}</Text>
      {props.trailing}
    </MenuItem>
  );
}

export function DestructiveMenuEntry(props: MenuEntryProps): JSX.Element {
  return (
    <MenuItem
      accessibilityLabel={props.name}
      onSelect={props.onSelect}
      disabled={props.disabled}
      destructive
      class={classes("group justify-center px-3 py-1", ITEM_SHAPE_CLASS, "transition-colors hover:bg-destructive active:bg-destructive focus:bg-destructive disabled:opacity-50", itemHeight())}
    >
      <Text class="text-sm text-destructive group-hover:text-destructive-foreground group-active:text-destructive-foreground group-focus:text-destructive-foreground">{props.children}</Text>
    </MenuItem>
  );
}

export interface CheckableMenuEntryProps extends MenuEntryProps {
  checked: Accessor<boolean>;
  onChange: (checked: boolean) => void;
  closeOnSelect?: boolean;
}

const CHECKABLE_OWN = ["checked", "onChange", "closeOnSelect", "name", "trailing", "children"] as const;

export function CheckableMenuEntry(props: CheckableMenuEntryProps): JSX.Element {
  const [own, rest] = split(props, CHECKABLE_OWN);
  return (
    <MenuItem
      {...rest}
      accessibilityLabel={own.name}
      checked={own.checked()}
      closeOnSelect={own.closeOnSelect ?? false}
      onSelect={() => own.onChange(!own.checked())}
      indicatorClass="opacity-0 checked:opacity-100"
      indicator={<Image src={svgUri(CHECK)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("popover-foreground") }} />}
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
  name?: string;
  onSelect: () => void;
  destructive: boolean;
}

export interface SubmenuOfProps {
  label: string;
  back?: string;
  items: SubmenuEntry[];
}

export function SubmenuOf(props: SubmenuOfProps): JSX.Element {
  return (
    <Submenu
      offset={design.space.xs}
      trigger={<MenuEntry trailing={<Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("muted-foreground") }} />}>{props.label}</MenuEntry>}
      back={props.back === undefined ? undefined : <MenuEntry>{props.back}</MenuEntry>}
    >
      <MenuGlass>
        <Each of={props.items} key="index">
          {(entry) => (
            <If when={entry().destructive} else={<MenuEntry name={entry().name} onSelect={entry().onSelect}>{entry().label}</MenuEntry>}>
              <DestructiveMenuEntry name={entry().name} onSelect={entry().onSelect}>{entry().label}</DestructiveMenuEntry>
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
  placement?: Placement;
  align?: Align;
  children?: JSX.Element;
}

export function DropdownMenu(props: DropdownMenuProps): JSX.Element {
  return (
    <Menu {...menuSurfaceProps()} placement={props.placement ?? "bottom"} align={props.align ?? "start"} offset={design.space.xs} trigger={props.trigger ?? <DropdownTrigger label={props.triggerLabel} />}>
      <MenuGlass>{props.children}</MenuGlass>
    </Menu>
  );
}

function DropdownTrigger(props: { label: string }): JSX.Element {
  return (
    <Button variant="outline">{props.label}</Button>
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
  onOpenChange: (open: boolean, reason: OpenChangeReason) => void;
  placement?: Placement;
  align?: Align;
  children?: JSX.Element;
}

export function PopoverOf(props: PopoverOfProps): JSX.Element {
  return (
    <Popover
      {...popupSurfaceProps()}
      placement={props.placement ?? "bottom"}
      align={props.align ?? "center"}
      offset={design.space.sm}
      margin={design.space.sm}
      onOpenChange={(e) => props.onOpenChange(e.open, e.reason)}
      trigger={props.trigger}
    >
      <PopupGlass />
      {props.children}
    </Popover>
  );
}

export interface HoverCardOfProps {
  trigger: JSX.Element;
  onOpenChange?: (open: boolean, reason: OpenChangeReason) => void;
  placement?: Placement;
  align?: Align;
  openDelay?: number;
  closeDelay?: number;
  children?: JSX.Element;
}

export function HoverCardOf(props: HoverCardOfProps): JSX.Element {
  return (
    <HoverCard
      {...popupSurfaceProps()}
      placement={props.placement ?? "bottom"}
      align={props.align ?? "center"}
      openDelay={props.openDelay ?? 600}
      closeDelay={props.closeDelay ?? 300}
      offset={design.space.sm}
      margin={design.space.sm}
      onOpenChange={(e) => props.onOpenChange?.(e.open, e.reason)}
      trigger={props.trigger}
    >
      <PopupGlass />
      {props.children}
    </HoverCard>
  );
}

export interface TooltipOfProps extends ViewProps {
  open?: Accessor<boolean>;
  placement?: Placement;
  onOpenChange?: (open: boolean) => void;
}

export function TooltipOf(props: TooltipOfProps): JSX.Element {
  return (
    <Tooltip open={props.open?.()} placement={props.placement ?? "top"} onOpenChange={(e) => props.onOpenChange?.(e.open)} offset={design.space.sm} class={MOTION_CLASS} style={fading()} startingClass={POPUP_START} endingClass={POPUP_START}>
      <View class="max-w-[240px] rounded-(--radius-control) border border-border px-3 py-1 shadow-overlay" style={popupSurface()}>
        <PopupGlass radius={design.radius.control} />
        <Text class="text-xs text-popover-foreground">{props.children}</Text>
      </View>
    </Tooltip>
  );
}
