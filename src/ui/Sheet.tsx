import { Button as BaseButton, Sheet } from "nsh/base";
import { Image, platform, token, View } from "nsh";
import type { ImageStyle, JSX, Placement, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeButton } from "starter-native";
import { sheetGround, useGlass } from "./Glass";
import { focusRing, glassPress, toolbarHover, toolbarSurface } from "./GlassButton";
import { CLOSE, svgUri } from "./Icons";
import { backdrop } from "./Tokens";
import { safeAreaPlus } from "./Style";
import * as design from "./Design";
import { GlassPanel, LiquidGlass } from "./LiquidGlass";
import type { Corners } from "./LiquidGlass";

export interface SheetOfProps {
  open: Signal<boolean>;
  side: Placement;
  children?: JSX.Element;
}

function corners(side: Placement): ViewStyle {
  if (side === "right") return { borderTopLeftRadius: design.radius.overlay, borderBottomLeftRadius: design.radius.overlay };
  if (side === "left") return { borderTopRightRadius: design.radius.overlay, borderBottomRightRadius: design.radius.overlay };
  if (side === "top") return { borderBottomLeftRadius: design.radius.overlay, borderBottomRightRadius: design.radius.overlay };
  return { borderTopLeftRadius: design.radius.overlay, borderTopRightRadius: design.radius.overlay };
}

export function panelCorners(side: Placement): Corners {
  const r = design.radius.overlay;
  if (side === "right") return [r, 0, 0, r];
  if (side === "left") return [0, r, r, 0];
  if (side === "top") return [0, 0, r, r];
  return [r, r, 0, 0];
}

function extent(side: Placement): ViewStyle {
  return side === "left" || side === "right" ? { width: design.layout.sheetWidth, maxWidth: design.layout.sheetWidth, height: "100%" } : { width: "100%", maxHeight: design.layout.sheetMaxHeight };
}

export function sheetTop(side: Placement, padding: number): number {
  const underWindowButtons = side === "right" && (platform.os === "windows" || platform.os === "linux");
  return underWindowButtons ? design.layout.windowButtons : padding;
}

interface CloseProps {
  open: Signal<boolean>;
  top: number;
}

function Close(props: CloseProps): JSX.Element {
  const glass = useGlass();
  return (
    <If when={platform.os === "macos"} else={<DrawnClose open={props.open} top={props.top} />}>
      {() => (
        <View class="absolute" style={{ top: props.top, right: design.space.sheet.closeEnd }}>
          <NativeButton testID="sheet-close" style={{ width: design.height.sheetClose, height: design.height.sheetClose }} title="" label={t("ui.sheet.close")} symbol="xmark" variant={glass() ? "glass" : "gray"} onPress={() => props.open.set(false)} />
        </View>
      )}
    </If>
  );
}

function DrawnClose(props: CloseProps): JSX.Element {
  const glass = useGlass();
  return (
    <BaseButton
      testID="sheet-close"
      accessibilityLabel={t("ui.sheet.close")}
      onPress={() => props.open.set(false)}
      class="absolute items-center justify-center rounded-full"
      hitSlop={design.space.hitSlop.sheetClose}
      style={[toolbarSurface(glass()), { top: props.top, right: design.space.sheet.closeEnd, width: design.height.sheetClose, height: design.height.sheetClose, borderRadius: design.height.sheetClose / 2 }]}
      hoverStyle={toolbarHover(glass())}
      activeStyle={glassPress()}
      focusVisibleStyle={focusRing()}
    >
      <LiquidGlass radius={design.height.sheetClose / 2} />
      <Image src={svgUri(CLOSE)} style={{ width: design.icon.sheetClose, height: design.icon.sheetClose, tintColor: token(glass() ? "foreground" : "muted-foreground") } as ImageStyle} />
    </BaseButton>
  );
}

export function SheetOf(props: SheetOfProps): JSX.Element {
  const floating = () => platform.desktop && (props.side === "top" || props.side === "bottom");
  const top = () => sheetTop(props.side, design.space.sheet.padding);
  const panel = () => (
    <>
      <GlassPanel surface="dialog" radius={floating() ? design.radius.overlay : panelCorners(props.side)} />
      <View class="w-full flex-col gap-3" style={platform.desktop ? { padding: design.space.sheet.padding, paddingTop: top(), paddingRight: design.space.sheet.closeRoom } : safeAreaPlus(design.space.sheet.safeArea)}>
        {props.children}
      </View>
      <If when={platform.desktop}>
        <Close open={props.open} top={top() - design.space.sheet.padding + design.space.sheet.closeTop} />
      </If>
    </>
  );
  return (
    <Sheet
      open={props.open()}
      onOpenChange={(e) => props.open.set(e.open)}
      side={props.side}
      popupClass={floating() ? undefined : "shadow-lg text-card-foreground"}
      popupStyle={floating() ? { width: "100%", alignItems: "center", padding: design.space.sheet.padding, pointerEvents: "box-none" } : [sheetGround(), extent(props.side), corners(props.side)]}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <If when={floating()} else={panel()}>
        {() => (
          <View class="w-full max-w-[560px] rounded-(--radius-overlay) border border-border shadow-lg text-card-foreground" style={sheetGround()}>
            {panel()}
          </View>
        )}
      </If>
    </Sheet>
  );
}
