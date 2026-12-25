import { Sheet } from "nsh/base";
import type { OpenChangeReason } from "nsh/base";
import { platform, View, windowSize } from "nsh";
import type { JSX, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeButton } from "starter-native";
import { sheetGround, useGlass } from "./Glass";
import { GlassIconButton } from "./GlassButton";
import { CLOSE } from "./Icons";
import { backdrop } from "./Tokens";
import { bottomSafeAreaPlus } from "./Style";
import * as design from "./Design";
import { GlassPanel } from "./LiquidGlass";
import { SectionTitle } from "./Text";

export interface SheetOfProps {
  open: Signal<boolean>;
  title: string;
  badge?: JSX.Element;
  height?: number;
  closeOnSwipe?: boolean;
  onClose?: (reason: OpenChangeReason) => void;
  children?: JSX.Element;
}

const ROUND = design.radius.overlay;
const FLOATS_FROM = design.layout.dialogWidth.large + 2 * design.space.xl;

function floating(): boolean {
  return platform.desktop || windowSize().width >= FLOATS_FROM;
}

function Close(props: { open: Signal<boolean> }): JSX.Element {
  const glass = useGlass();
  const close = () => props.open.set(false);
  return (
    <If when={platform.os === "macos"} else={<GlassIconButton testID="sheet-close" size="small" hitSlop={design.space.sm} svg={CLOSE} name={t("ui.sheet.close")} onPress={close} />}>
      {() => <NativeButton testID="sheet-close" style={{ width: design.height.compact, height: design.height.compact }} title="" label={t("ui.sheet.close")} symbol="xmark" variant={glass() ? "glass" : "gray"} onPress={close} />}
    </If>
  );
}

export function SheetOf(props: SheetOfProps): JSX.Element {
  const tall = (): ViewStyle => (props.height === undefined ? {} : { height: props.height });
  const panel = () => (
    <>
      <GlassPanel surface="dialog" radius={floating() ? ROUND : [ROUND, ROUND, 0, 0]} />
      <View class="w-full flex-col gap-3" style={floating() ? { padding: design.space.xl } : bottomSafeAreaPlus(design.space.lg)}>
        <View class="flex-row items-center gap-3">
          <View class="flex-1 flex-row items-center gap-3">
            <SectionTitle class="shrink">{props.title}</SectionTitle>
            {props.badge}
          </View>
          <Close open={props.open} />
        </View>
        {props.children}
      </View>
    </>
  );
  return (
    <Sheet
      open={props.open()}
      onOpenChange={(e) => {
        if (!e.open) props.onClose?.(e.reason);
        props.open.set(e.open);
      }}
      side="bottom"
      closeOnSwipe={props.closeOnSwipe}
      popupClass={floating() ? undefined : "shadow-overlay text-card-foreground"}
      popupStyle={
        floating()
          ? { width: "100%", alignItems: "center", padding: design.space.xl, pointerEvents: "box-none" }
          : [sheetGround(), { width: "100%", maxHeight: design.layout.sheetMaxHeight, borderTopLeftRadius: ROUND, borderTopRightRadius: ROUND }, tall()]
      }
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <If when={floating()} else={panel()}>
        {() => (
          <View class="w-full rounded-(--radius-overlay) border border-border shadow-overlay text-card-foreground" style={[sheetGround(), { maxWidth: design.layout.dialogWidth.large }, tall()]}>
            {panel()}
          </View>
        )}
      </If>
    </Sheet>
  );
}
