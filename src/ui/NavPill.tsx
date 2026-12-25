import { Image, View, token, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button as BaseButton } from "nsh/base";
import { useGlass, useMaterial } from "./Glass";
import { BACK, CHEVRON_RIGHT, svgUri } from "./Icons";
import { controlSurface, glassSurface } from "./GlassButton";
import { disabledDim, focusRing, hoverWash, pressWash } from "./State";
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
      style={{ width: design.height.compact, height: design.height.compact, borderRadius: props.glass ? design.height.compact / 2 : design.radius.inner }}
      hoverStyle={props.disabled ? undefined : hoverWash()}
      activeStyle={props.disabled ? undefined : pressWash()}
      disabledStyle={disabledDim()}
      focusVisibleStyle={focusRing()}
    >
      <Image
        src={svgUri(props.svg)}
        style={{
          width: design.icon.small,
          height: design.icon.small,
          tintColor: token("foreground"),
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
}

export function NavPill(props: NavPillProps): JSX.Element {
  const glass = useGlass();
  const material = useMaterial();
  return (
    <View
      class="flex-row items-center"
      style={
        glass()
          ? { height: design.height.navPill, padding: design.space.inset, gap: design.space.tight, borderRadius: design.height.navPill / 2, ...glassSurface(true, "regular", null) }
          : { height: design.height.navPill, padding: design.space.inset, gap: design.space.tight, ...controlSurface(material()), borderRadius: design.radius.control }
      }
    >
      <LiquidGlass radius={design.height.navPill / 2} />
      <NavHalf svg={BACK} label={t("ui.nav.back")} disabled={!props.canBack} glass={glass()} onPress={props.onBack} testID="settings-back" />
      <View style={{ width: design.border.hairline, height: design.icon.small, backgroundColor: token("border") }} />
      <NavHalf svg={CHEVRON_RIGHT} label={t("ui.nav.forward")} disabled={!props.canForward} glass={glass()} onPress={props.onForward} testID="settings-forward" />
    </View>
  );
}
