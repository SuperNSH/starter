import { Sheet } from "nsh/base";
import type { OpenChangeReason } from "nsh/base";
import { effect, platform, safeArea, Scroll, signal, token, untracked, View, windowSize } from "nsh";
import type { JSX, ScrollEvent, Signal, ViewStyle } from "nsh";
import type { SheetDetent } from "nsh/types";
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
  detents?: SheetDetent[];
  expandOnScroll?: boolean;
  footer?: JSX.Element;
  closeOnSwipe?: boolean;
  onClose?: (reason: OpenChangeReason) => void;
  children?: JSX.Element;
}

const ROUND = design.radius.overlay;
const FLOATS_FROM = design.layout.dialogWidth.large + 2 * design.space.xl;

function wide(): boolean {
  return platform.desktop || windowSize().width >= FLOATS_FROM;
}

function heightOf(detent: SheetDetent): number {
  const screen = windowSize().height;
  const room = screen - safeArea().top;
  const height = detent === "medium" ? screen / 2 : detent === "large" ? room : "height" in detent ? detent.height : room * detent.fraction;
  return Math.min(Math.max(height, 0), room);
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

function Grabber(): JSX.Element {
  return <View class="h-1 w-8 rounded-full bg-muted-foreground/40" />;
}

export function SheetOf(props: SheetOfProps): JSX.Element {
  const picked = signal<SheetDetent | null>(null);
  const pulls = () => props.detents !== undefined;
  const floating = () => !pulls() && wide();
  const byHeight = () => [...(props.detents ?? [])].sort((a, b) => heightOf(a) - heightOf(b));
  const resting = () => picked() ?? byHeight()[0];
  const tallest = () => byHeight()[byHeight().length - 1];
  const hidden = () => (pulls() ? heightOf(tallest()) - heightOf(resting()) : 0);
  const atTallest = () => hidden() === 0;
  const tall = (): ViewStyle => (props.height === undefined || pulls() ? {} : { height: props.height });
  effect(() => {
    if (props.open()) untracked(() => picked.set(null));
  });
  const follow = (e: ScrollEvent) => {
    if (props.expandOnScroll && e.offset.y > 0 && !atTallest()) picked.set(tallest());
  };
  const header = () => (
    <View class="flex-row items-center gap-3">
      <View class="flex-1 flex-row items-center gap-3">
        <SectionTitle class="shrink">{props.title}</SectionTitle>
        {props.badge}
      </View>
      <Close open={props.open} />
    </View>
  );
  const fitted = () => (
    <View class="w-full flex-col gap-3" style={floating() ? { padding: design.space.xl } : [bottomSafeAreaPlus(design.space.lg), { paddingTop: design.space.xs }]}>
      {header()}
      {props.children}
      {props.footer}
    </View>
  );
  const scrolling = () => (
    <View class="w-full flex-1 min-h-0 flex-col gap-3" style={{ paddingHorizontal: design.space.lg }}>
      {header()}
      <Scroll testID="sheet-scroll" class="flex-1 min-h-0" onScroll={follow}>
        <View class="flex-col gap-3">{props.children}</View>
        <View testID="sheet-spare" style={{ height: hidden() + design.space.lg + ("footer" in props ? 0 : safeArea().bottom) }} />
      </Scroll>
    </View>
  );
  const panel = () => (
    <>
      <GlassPanel surface="dialog" radius={floating() ? ROUND : [ROUND, ROUND, 0, 0]} />
      <If when={pulls()} else={fitted()}>
        {scrolling}
      </If>
    </>
  );
  const pinned = () => (
    <View
      class="w-full"
      style={[
        sheetGround(),
        { borderTopWidth: design.border.hairline, borderTopColor: token("border") },
        bottomSafeAreaPlus(design.space.lg),
      ]}
    >
      <GlassPanel surface="dialog" radius={0} />
      {props.footer}
    </View>
  );
  const docked = (): ViewStyle => (wide() ? { maxWidth: design.layout.dialogWidth.large, marginLeft: "auto", marginRight: "auto" } : {});
  return (
    <Sheet
      open={props.open()}
      onOpenChange={(e) => {
        if (!e.open) props.onClose?.(e.reason);
        props.open.set(e.open);
      }}
      side="bottom"
      closeOnSwipe={floating() ? props.closeOnSwipe : (props.closeOnSwipe ?? true)}
      detents={props.detents}
      detent={pulls() ? resting() : undefined}
      onDetentChange={(e) => picked.set(e.detent)}
      grabber={!floating()}
      grabberClass="w-full items-center justify-center pt-2"
      grabberStyle={{ zIndex: 1 }}
      grabberContent={<Grabber />}
      grabberAccessibilityLabel={t("ui.sheet.grabber")}
      footer={pulls() && "footer" in props ? pinned() : undefined}
      popupClass={floating() ? undefined : "shadow-overlay text-card-foreground"}
      popupStyle={
        floating()
          ? { width: "100%", alignItems: "center", padding: design.space.xl, pointerEvents: "box-none" }
          : [
              sheetGround(),
              { width: "100%", borderTopLeftRadius: ROUND, borderTopRightRadius: ROUND },
              pulls() ? docked() : { maxHeight: design.layout.sheetMaxHeight },
              tall(),
            ]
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
