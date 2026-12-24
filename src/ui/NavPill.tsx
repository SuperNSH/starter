import { Image, View, token, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { useGlass, useMaterial } from "./Glass";
import { BACK, CHEVRON_RIGHT, svgUri } from "./Icons";
import { withAlpha } from "./Tokens";
import { controlSurface, focusRing, glassSurface } from "./GlassButton";
import * as design from "./Design";
import { LiquidGlass } from "./LiquidGlass";

function NavHalf(props: { svg: string; label: string; disabled: boolean; glass: boolean; onPress: () => void; testID: string }): JSX.Element {
  return (
    <BaseButton
      testID={props.testID}
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      class="flex-row items-center justify-center transition-colors"
      style={{ width: design.height.navPillHalf, height: design.height.navPillHalf, borderRadius: props.glass ? design.height.navPillHalf / 2 : design.radius.controlInner }}
      hoverStyle={props.disabled ? undefined : { backgroundColor: withAlpha(token("foreground"), design.alpha.navHover) }}
      activeStyle={props.disabled ? undefined : { backgroundColor: withAlpha(token("foreground"), design.alpha.navPress) }}
      focusVisibleStyle={focusRing()}
    >
      <Image
        src={svgUri(props.svg)}
        style={{
          width: design.icon.navPill,
          height: design.icon.navPill,
          tintColor: props.disabled ? withAlpha(token("muted-foreground"), design.alpha.navDisabled) : token("foreground"),
        }}
      />
    </BaseButton>
  );
}

export interface NavPillProps {
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  backLabel?: string;
  forwardLabel?: string;
}

export function NavPill(props: NavPillProps): JSX.Element {
  const glass = useGlass();
  const material = useMaterial();
  return (
    <View
      class="flex-row items-center"
      style={
        glass()
          ? { height: design.height.navPill, padding: design.space.navPill.inset, gap: design.space.navPill.gap, borderRadius: design.height.navPill / 2, ...glassSurface(true, "regular", null) }
          : { height: design.height.navPill, padding: design.space.navPill.inset, gap: design.space.navPill.gap, ...controlSurface(material()), borderRadius: design.radius.control }
      }
    >
      <LiquidGlass radius={design.height.navPill / 2} />
      <NavHalf svg={BACK} label={props.backLabel ?? "Back"} disabled={!props.canBack} glass={glass()} onPress={props.onBack} testID="settings-back" />
      <View style={{ width: design.border.hairline, height: design.height.navPillRule, backgroundColor: token("border") }} />
      <NavHalf svg={CHEVRON_RIGHT} label={props.forwardLabel ?? "Forward"} disabled={!props.canForward} glass={glass()} onPress={props.onForward} testID="settings-forward" />
    </View>
  );
}
