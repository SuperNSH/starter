import { Button as BaseButton, Sheet } from "nsh/base";
import { Image, platform, token, View } from "nsh";
import type { ImageStyle, JSX, Placement, Signal, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { NativeButton } from "starter-native";
import { sheetGround, useLook } from "./Glass";
import { focusRing } from "./GlassButton";
import { CLOSE, svgUri } from "./Icons";
import { backdrop } from "./Tokens";
import { safeAreaPlus } from "./Style";

export interface SheetOfProps {
  open: Signal<boolean>;
  side: Placement;
  children?: JSX.Element;
}

function corners(side: Placement): ViewStyle {
  if (side === "right") return { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 };
  if (side === "left") return { borderTopRightRadius: 12, borderBottomRightRadius: 12 };
  if (side === "top") return { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 };
  return { borderTopLeftRadius: 12, borderTopRightRadius: 12 };
}

function extent(side: Placement): ViewStyle {
  return side === "left" || side === "right" ? { width: 320, maxWidth: 320, height: "100%" } : { width: "100%", maxHeight: "90%" };
}

function Close(props: { open: Signal<boolean> }): JSX.Element {
  return (
    <If when={platform.os === "macos"} else={<DrawnClose open={props.open} />}>
      {() => (
        <View class="absolute" style={{ top: 12, right: 12 }}>
          <NativeButton testID="sheet-close" style={{ width: 28, height: 28 }} title="" label={t("ui.sheet.close")} symbol="xmark" variant="gray" onPress={() => props.open.set(false)} />
        </View>
      )}
    </If>
  );
}

function DrawnClose(props: { open: Signal<boolean> }): JSX.Element {
  return (
    <BaseButton
      testID="sheet-close"
      accessibilityLabel={t("ui.sheet.close")}
      onPress={() => props.open.set(false)}
      class="absolute items-center justify-center rounded-full"
      hitSlop={8}
      style={{ top: 12, right: 12, width: 28, height: 28 }}
      hoverStyle={{ backgroundColor: token("accent") }}
      focusVisibleStyle={focusRing()}
    >
      <Image src={svgUri(CLOSE)} style={{ width: 16, height: 16, tintColor: token("muted-foreground") } as ImageStyle} />
    </BaseButton>
  );
}

export function SheetOf(props: SheetOfProps): JSX.Element {
  const look = useLook();
  const floating = () => platform.desktop && (props.side === "top" || props.side === "bottom");
  const ground = (): ViewStyle => (look() === "glass" ? sheetGround() : { backgroundColor: token("card") });
  const panel = () => (
    <>
      <View class="w-full flex-col gap-3" style={platform.desktop ? { padding: 24, paddingRight: 48 } : safeAreaPlus(16)}>
        {props.children}
      </View>
      <If when={platform.desktop}>
        <Close open={props.open} />
      </If>
    </>
  );
  return (
    <Sheet
      open={props.open()}
      onOpenChange={(e) => props.open.set(e.open)}
      side={props.side}
      popupClass={floating() ? undefined : "shadow-lg text-card-foreground"}
      popupStyle={floating() ? { width: "100%", alignItems: "center", padding: 24, pointerEvents: "box-none" } : [ground(), extent(props.side), corners(props.side)]}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <If when={floating()} else={panel()}>
        {() => (
          <View class="w-full max-w-[560px] rounded-xl border border-border shadow-lg text-card-foreground" style={ground()}>
            {panel()}
          </View>
        )}
      </If>
    </Sheet>
  );
}
